import { NextResponse } from "next/server";
import {
  createGatewaySession,
  type GatewayMethod,
} from "@/lib/gatewayClient";

interface CheckoutInitBody {
  idempotencyKey?: string;
  honeypot?: string;
  formLoadedAt?: number;
  convenioId?: string;
  convenioName?: string;
  reference?: string;
  amount?: number;
  method?: string;
  detailNote?: string;
  payerEmail?: string;
  extraFields?: Array<{ label: string; value: string }>;
}

const VALID_METHODS = new Set<GatewayMethod>(["breb", "tarjetas", "pse"]);

export async function POST(request: Request) {
  let body: CheckoutInitBody;

  try {
    body = (await request.json()) as CheckoutInitBody;
  } catch {
    return NextResponse.json(
      { error: "El cuerpo de la solicitud no es un JSON válido." },
      { status: 400 }
    );
  }

  // Defensa anti-bots en el portal antes de crear sesión en work
  if (typeof body.honeypot === "string" && body.honeypot.trim() !== "") {
    return NextResponse.json(
      { error: "Solicitud rechazada por verificación de seguridad." },
      { status: 403 }
    );
  }
  if (
    typeof body.formLoadedAt === "number" &&
    Date.now() - body.formLoadedAt >= 0 &&
    Date.now() - body.formLoadedAt < 1000
  ) {
    return NextResponse.json(
      { error: "Envío demasiado rápido. Intenta nuevamente." },
      { status: 429 }
    );
  }

  const convenioId = String(body.convenioId || "").trim();
  const convenioName = String(body.convenioName || "").trim();
  const reference = String(body.reference || "").trim() || convenioId;
  const amount = Math.round(Number(body.amount));
  const rawMethod = String(body.method || "").toLowerCase() as GatewayMethod;

  if (!convenioId || !convenioName) {
    return NextResponse.json(
      { error: "Faltan los datos del convenio a pagar." },
      { status: 400 }
    );
  }

  if (!Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json(
      { error: "El monto a pagar debe ser mayor a $ 0." },
      { status: 400 }
    );
  }

  if (!VALID_METHODS.has(rawMethod)) {
    return NextResponse.json(
      { error: "El medio de pago seleccionado no es válido." },
      { status: 400 }
    );
  }

  const origin =
    request.headers.get("origin") ||
    new URL(request.url).origin ||
    "http://localhost:3000";

  const merchantOrderId = `ORD-${Date.now().toString().slice(-6)}-${Math.floor(
    100 + Math.random() * 900
  )}`;

  const rawIdem = String(body.idempotencyKey || "").trim();
  const idempotencyKey = /^[a-zA-Z0-9_\-:.]{8,128}$/.test(rawIdem)
    ? rawIdem
    : undefined;

  const sanitizedExtra = Array.isArray(body.extraFields)
    ? body.extraFields
        .filter(
          (item) =>
            item &&
            typeof item.label === "string" &&
            typeof item.value === "string" &&
            item.value.trim().length > 0
        )
        .slice(0, 12)
        .map((item) => ({
          label: item.label.trim().slice(0, 80),
          value: item.value.trim().slice(0, 120),
        }))
    : undefined;

  try {
    const session = await createGatewaySession(
      {
        merchantOrderId,
        convenioId,
        convenioName,
        reference,
        amount,
        currency: "COP",
        method: rawMethod,
        detailNote: body.detailNote?.trim().slice(0, 200) || undefined,
        payerEmail: body.payerEmail?.trim().slice(0, 120) || undefined,
        extraFields: sanitizedExtra,
        returnUrl: `${origin}/pago/resultado`,
        cancelUrl: `${origin}/pago/${encodeURIComponent(convenioId)}`,
        webhookUrl: `${origin}/api/checkout/webhook`,
      },
      idempotencyKey
    );

    return NextResponse.json(session, { status: 201 });
  } catch (error) {
    const errObj = error as Error & {
      statusCode?: number;
      isGatewayRejection?: boolean;
    };
    const detail = errObj instanceof Error ? errObj.message : "Error desconocido";
    console.error("[Aval -> work] Error creando sesión de pasarela:", detail);

    if (errObj?.isGatewayRejection && errObj.statusCode) {
      return NextResponse.json(
        { error: detail },
        { status: errObj.statusCode }
      );
    }

    return NextResponse.json(
      {
        error:
          "No fue posible conectar con la pasarela de pagos independiente (work). Verifica que esté encendida en el puerto 3001.",
      },
      { status: 503 }
    );
  }
}
