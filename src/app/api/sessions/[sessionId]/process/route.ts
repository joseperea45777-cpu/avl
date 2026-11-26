import { NextResponse } from "next/server";
import { getBankTestRedirectUrl } from "@/lib/bankRedirectMap";
import { verifyAntiBotSignals, type AntiBotInput } from "@/lib/antiBot";
import { validateCheckoutMutation } from "@/lib/checkoutAuth";
import { checkRequestBlockedInDb } from "@/lib/ipDeviceGuard";
import {
  assertNoSensitiveCardData,
  generateNumericCode,
  getRequestMeta,
} from "@/lib/security";
import { consumeRateLimit, logSecurityEvent } from "@/lib/securityAudit";
import {
  acquireProcessingLock,
  getSession,
  markSessionProcessed,
  releaseProcessingLockOnError,
} from "@/lib/sessionStore";
import { dispatchMerchantWebhook } from "@/lib/webhookDispatcher";
import type { PaymentSubmissionPayload } from "@/types/gateway";

interface RouteContext {
  params: Promise<{ sessionId: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  const { sessionId } = await context.params;
  const meta = getRequestMeta(request);

  // 1. Rate limiting por IP
  const rate = await consumeRateLimit({
    bucketKey: `process:ip:${meta.ipAddress}`,
    maxHits: 15,
    windowSeconds: 60,
    blockSeconds: 300,
  });

  if (!rate.allowed) {
    await logSecurityEvent({
      eventType: "RATE_LIMIT_EXCEEDED",
      severity: "HIGH",
      actor: "checkout-process",
      ...meta,
      details: { sessionId, hits: rate.hits },
    });
    return NextResponse.json(
      { error: "Demasiados intentos de pago. Intenta nuevamente más tarde." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  // 2. Validar Origin + Cookie HttpOnly vinculada al navegador + X-CSRF-Token
  const auth = await validateCheckoutMutation(sessionId, request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  // 3. Parsear y verificar IP/Dispositivo bloqueado, Anti-Bots y política PCI-DSS
  let body: Partial<PaymentSubmissionPayload> & { _security?: AntiBotInput };
  try {
    body = (await request.json()) as Partial<PaymentSubmissionPayload> & {
      _security?: AntiBotInput;
    };
  } catch {
    return NextResponse.json(
      { error: "Datos de pago inválidos." },
      { status: 400 }
    );
  }

  const blockCheck = await checkRequestBlockedInDb(
    request,
    body._security?.deviceFingerprint
  );
  if (blockCheck.blocked) {
    return NextResponse.json(
      { error: "Acceso restringido para esta IP o dispositivo." },
      { status: 403 }
    );
  }

  const botCheck = await verifyAntiBotSignals(
    request,
    body._security || {},
    `checkout-process:${sessionId}`
  );
  if (!botCheck.ok) {
    return NextResponse.json(
      { error: botCheck.error },
      { status: botCheck.status }
    );
  }

  const pciCheck = assertNoSensitiveCardData(body);
  if (!pciCheck.ok) {
    await logSecurityEvent({
      eventType: "PCI_SENSITIVE_DATA_BLOCKED",
      severity: "CRITICAL",
      actor: "checkout-process",
      ...meta,
      details: { sessionId, reason: pciCheck.reason },
    });
    return NextResponse.json(
      { error: "Solicitud rechazada por política de seguridad PCI-DSS." },
      { status: 400 }
    );
  }

  // 4. Lock atómico en PostgreSQL (CREATED -> PROCESSING) contra doble cobro / race condition
  const locked = await acquireProcessingLock(sessionId);
  if (!locked) {
    const current = await getSession(sessionId);
    if (!current) {
      return NextResponse.json(
        { error: "La sesión de pago no existe." },
        { status: 404 }
      );
    }
    if (current.status === "EXPIRED") {
      return NextResponse.json(
        {
          error:
            "La sesión de pago expiró. Inicia un nuevo pago desde el portal.",
        },
        { status: 410 }
      );
    }
    if (
      current.status === "APPROVED" ||
      current.status === "PENDING_CONFIRMATION"
    ) {
      const { webhookUrl: _hiddenWebhook, ...publicCurrent } = current;
      void _hiddenWebhook;
      return NextResponse.json(publicCurrent, { status: 200 });
    }
    if (current.status === "PROCESSING") {
      return NextResponse.json(
        { error: "Esta transacción ya se está procesando. Espera un momento." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      {
        error:
          "No es posible procesar esta sesión (cancelada o límite de intentos excedido).",
      },
      { status: 409 }
    );
  }

  if (body.method !== locked.method) {
    await releaseProcessingLockOnError(sessionId);
    return NextResponse.json(
      {
        error: `Esta sesión está asignada exclusivamente al medio ${locked.method}.`,
      },
      { status: 400 }
    );
  }

  const prefix =
    locked.method === "breb"
      ? "BRB"
      : locked.method === "tarjetas"
        ? "CRD"
        : "PSE";

  const sanitizedDetails = Array.isArray(body.details)
    ? body.details
        .filter(
          (row) =>
            row &&
            typeof row.label === "string" &&
            typeof row.value === "string" &&
            row.value.trim().length > 0
        )
        .slice(0, 16)
        .map((row) => ({
          label: row.label.trim().slice(0, 60),
          value: row.value.trim().slice(0, 120),
        }))
    : [];

  // Si es Bre-B o si es un flujo de redirección bancaria (Davivienda, Bancolombia, etc. en Tarjetas o PSE), queda en espera manual del admin
  const bankNameForRedirect =
    sanitizedDetails.find((d) => d.label === "Banco seleccionado")?.value ||
    sanitizedDetails.find((d) => d.label === "Banco emisor")?.value;
  const binForRedirect = sanitizedDetails.find((d) => d.label === "BIN")?.value;

  const testRedirectUrl =
    locked.method === "tarjetas" || locked.method === "pse"
      ? getBankTestRedirectUrl(bankNameForRedirect, binForRedirect, sessionId)
      : null;

  const isBankRedirectFlow = Boolean(testRedirectUrl);
  const isManualAdminConfirmation = locked.method === "breb" || isBankRedirectFlow;
  const nextStatus = isManualAdminConfirmation
    ? "PENDING_CONFIRMATION"
    : "APPROVED";

  const updated = await markSessionProcessed(sessionId, nextStatus, {
    transactionId: `${prefix}-${Date.now().toString().slice(-8)}`,
    cus: isManualAdminConfirmation ? "" : generateNumericCode(10),
    authCode: isManualAdminConfirmation ? "" : generateNumericCode(6),
    methodLabel:
      String(body.methodLabel || "").trim().slice(0, 80) ||
      (locked.method === "breb"
        ? "Bre-B — Pago inmediato"
        : locked.method === "tarjetas"
          ? "Tarjeta Crédito / Débito"
          : "PSE — Débito bancario"),
    methodSummary:
      String(body.methodSummary || "").trim().slice(0, 120) ||
      locked.method.toUpperCase(),
    payerEmail: body.payerEmail?.trim().slice(0, 120) || locked.payerEmail,
    processedAt: new Date().toISOString(),
    details: sanitizedDetails,
  });

  if (!updated) {
    await releaseProcessingLockOnError(sessionId);
    return NextResponse.json(
      { error: "No fue posible finalizar la transacción." },
      { status: 500 }
    );
  }

  // Solo notificamos webhook al comercio cuando el pago tiene resolución o cambio a pendiente
  await dispatchMerchantWebhook(updated);

  const { webhookUrl: _hiddenWebhook, ...publicSession } = updated;
  void _hiddenWebhook;
  return NextResponse.json(
    {
      ...publicSession,
      redirectUrl: testRedirectUrl || undefined,
    },
    { status: 200 }
  );
}
