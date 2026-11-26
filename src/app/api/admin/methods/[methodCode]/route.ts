import { NextResponse } from "next/server";
import { requireAdminMutationAuth } from "@/lib/adminAuth";
import { updatePaymentMethodConfig } from "@/lib/sessionStore";
import type { GatewayMethod } from "@/types/gateway";

interface RouteContext {
  params: Promise<{ methodCode: string }>;
}

const VALID_METHODS = new Set<GatewayMethod>(["breb", "tarjetas", "pse"]);
const MAX_QR_BYTES = 3 * 1024 * 1024; // 3 MB máximo

function detectRasterMagicBytes(
  buffer: Buffer
): "png" | "jpeg" | "webp" | "gif" | null {
  if (buffer.length < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return "png";
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "jpeg";
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "webp";
  }

  // GIF: GIF87a / GIF89a
  const gifHead = buffer.subarray(0, 6).toString("ascii");
  if (gifHead === "GIF87a" || gifHead === "GIF89a") {
    return "gif";
  }

  return null;
}

function validateQrDataUrl(
  raw: string
): { ok: true; value: string } | { ok: false; error: string } {
  const match = raw.match(
    /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=\s]+)$/i
  );
  if (!match) {
    return {
      ok: false,
      error: "El código QR debe ser una imagen válida PNG, JPG o WebP.",
    };
  }

  const cleanBase64 = match[1].replace(/\s+/g, "");
  const buffer = Buffer.from(cleanBase64, "base64");

  if (buffer.length < 16 || buffer.length > MAX_QR_BYTES) {
    return {
      ok: false,
      error: "La imagen QR supera el límite máximo permitido de 3 MB.",
    };
  }

  // Confiar únicamente en los magic bytes reales del binario (ignora extensiones/MIME renombrados y bloquea SVG/XSS)
  const detectedFormat = detectRasterMagicBytes(buffer);
  if (!detectedFormat) {
    return {
      ok: false,
      error:
        "El archivo no corresponde a una imagen válida (PNG, JPG, WebP o GIF).",
    };
  }

  return {
    ok: true,
    value: `data:image/${detectedFormat};base64,${cleanBase64}`,
  };
}

export async function PATCH(request: Request, context: RouteContext) {
  const auth = await requireAdminMutationAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  if (auth.admin.role === "VIEWER") {
    return NextResponse.json(
      { error: "Tu rol es de solo lectura." },
      { status: 403 }
    );
  }

  const { methodCode } = await context.params;
  const code = methodCode.toLowerCase() as GatewayMethod;
  if (!VALID_METHODS.has(code)) {
    return NextResponse.json(
      { error: "Medio de pago inválido." },
      { status: 400 }
    );
  }

  let body: {
    isEnabled?: boolean;
    minAmount?: number;
    maxAmount?: number;
    feePercent?: number;
    feeFixed?: number;
    brebMerchantKey?: string | null;
    brebRecipientName?: string | null;
    brebQrImage?: string | null;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    console.warn("[admin/methods] 400: JSON inválido");
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const minAmount =
    body.minAmount !== undefined
      ? Math.max(0, Math.round(Number(body.minAmount)))
      : undefined;
  const maxAmount =
    body.maxAmount !== undefined
      ? Math.max(1000, Math.round(Number(body.maxAmount)))
      : undefined;
  const feePercent =
    body.feePercent !== undefined
      ? Math.min(25, Math.max(0, Number(body.feePercent)))
      : undefined;
  const feeFixed =
    body.feeFixed !== undefined
      ? Math.max(0, Math.round(Number(body.feeFixed)))
      : undefined;

  if (
    minAmount !== undefined &&
    maxAmount !== undefined &&
    minAmount > maxAmount
  ) {
    const error = "El monto mínimo no puede superar el monto máximo.";
    console.warn("[admin/methods] 400:", error);
    return NextResponse.json({ error }, { status: 400 });
  }

  let validatedQr: string | null | undefined = undefined;
  if (code === "breb" && body.brebQrImage !== undefined) {
    if (body.brebQrImage === null || body.brebQrImage === "") {
      validatedQr = null;
    } else if (typeof body.brebQrImage === "string") {
      const check = validateQrDataUrl(body.brebQrImage.trim());
      if (!check.ok) {
        console.warn("[admin/methods] 400 QR:", check.error);
        return NextResponse.json({ error: check.error }, { status: 400 });
      }
      validatedQr = check.value;
    } else {
      return NextResponse.json(
        { error: "Formato inválido para la imagen QR." },
        { status: 400 }
      );
    }
  }

  const updated = await updatePaymentMethodConfig(code, {
    isEnabled: typeof body.isEnabled === "boolean" ? body.isEnabled : undefined,
    minAmount,
    maxAmount,
    feePercent,
    feeFixed,
    brebMerchantKey:
      body.brebMerchantKey !== undefined
        ? body.brebMerchantKey?.trim().slice(0, 80) || null
        : undefined,
    brebRecipientName:
      body.brebRecipientName !== undefined
        ? body.brebRecipientName?.trim().slice(0, 80) || null
        : undefined,
    brebQrImage: validatedQr,
  });

  if (!updated) {
    return NextResponse.json(
      { error: "No se encontró el medio de pago." },
      { status: 404 }
    );
  }

  return NextResponse.json({ method: updated }, { status: 200 });
}
