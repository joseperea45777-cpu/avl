import { NextResponse } from "next/server";
import { getAuthenticatedAdmin } from "@/lib/adminAuth";
import {
  generateRandomToken,
  generateSessionId,
  getGatewaySecurityConfig,
  getRequestMeta,
  sha256Hex,
  validateSafeExternalUrl,
  verifyMerchantSignedRequest,
  verifySameOriginRequest,
} from "@/lib/security";
import { consumeRateLimit, logSecurityEvent } from "@/lib/securityAudit";
import {
  findSessionByIdempotencyKey,
  getGatewayRuntimeSettings,
  getPaymentMethodConfig,
  refreshClaimTokenHash,
  saveSession,
} from "@/lib/sessionStore";
import type { CheckoutSession, GatewayMethod } from "@/types/gateway";

interface CreateSessionPayload {
  source?: "merchant" | "sandbox";
  merchantOrderId?: string;
  convenioId?: string;
  convenioName?: string;
  reference?: string;
  amount?: number;
  currency?: string;
  method?: string;
  detailNote?: string;
  payerEmail?: string;
  extraFields?: Array<{ label: string; value: string }>;
  returnUrl?: string;
  cancelUrl?: string;
  webhookUrl?: string;
}

const VALID_METHODS = new Set<GatewayMethod>(["breb", "tarjetas", "pse"]);

export async function POST(request: Request) {
  const meta = getRequestMeta(request);

  const rate = await consumeRateLimit({
    bucketKey: `sessions:ip:${meta.ipAddress}`,
    maxHits: 30,
    windowSeconds: 60,
    blockSeconds: 180,
  });

  if (!rate.allowed) {
    await logSecurityEvent({
      eventType: "RATE_LIMIT_EXCEEDED",
      severity: "WARN",
      actor: "sessions-create",
      ...meta,
      details: { bucket: "sessions", hits: rate.hits },
    });
    return NextResponse.json(
      { error: "Demasiadas solicitudes de creación de sesión." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  const rawBody = await request.text();
  let body: CreateSessionPayload;

  try {
    body = JSON.parse(rawBody) as CreateSessionPayload;
  } catch {
    return NextResponse.json(
      { error: "JSON inválido al crear la sesión." },
      { status: 400 }
    );
  }

  const { publicUrl, portalUrl } = getGatewaySecurityConfig();
  const isSandboxRequest = body.source === "sandbox";

  if (isSandboxRequest) {
    if (!verifySameOriginRequest(request)) {
      await logSecurityEvent({
        eventType: "CSRF_BLOCKED",
        severity: "HIGH",
        actor: "sandbox",
        ...meta,
        details: { reason: "Origen externo intentó crear sesión sandbox" },
      });
      return NextResponse.json(
        { error: "Origen no autorizado para sesión sandbox." },
        { status: 403 }
      );
    }

    if (process.env.NODE_ENV === "production") {
      const admin = await getAuthenticatedAdmin();
      if (!admin) {
        return NextResponse.json(
          { error: "El sandbox solo está habilitado para administradores." },
          { status: 403 }
        );
      }
    }
  } else {
    const auth = await verifyMerchantSignedRequest(request, rawBody);
    if (!auth.ok) {
      return NextResponse.json(
        { error: auth.reason || "Credenciales o firma HMAC inválidas." },
        { status: 401 }
      );
    }
  }

  // Idempotencia para evitar órdenes duplicadas en reintentos de red
  const rawIdempotencyKey = request.headers.get("idempotency-key")?.trim();
  const idempotencyKey =
    rawIdempotencyKey && /^[a-zA-Z0-9_\-:.]{8,128}$/.test(rawIdempotencyKey)
      ? rawIdempotencyKey
      : undefined;

  if (idempotencyKey) {
    const existing = await findSessionByIdempotencyKey(idempotencyKey);
    if (existing) {
      const freshClaimToken = generateRandomToken(32);
      await refreshClaimTokenHash(existing.sessionId, sha256Hex(freshClaimToken));
      return NextResponse.json(
        {
          sessionId: existing.sessionId,
          checkoutUrl: `${publicUrl}/api/checkout/claim?sid=${existing.sessionId}&t=${freshClaimToken}`,
          expiresAt: existing.expiresAt,
          idempotentReplay: true,
        },
        { status: 200 }
      );
    }
  }

  const convenioId = String(body.convenioId || "DEMO").trim().slice(0, 60);
  const convenioName = String(body.convenioName || "").trim().slice(0, 140);
  const reference = String(body.reference || convenioId).trim().slice(0, 80);
  const amount = Math.round(Number(body.amount));
  const method = String(body.method || "").toLowerCase() as GatewayMethod;

  if (!convenioName) {
    return NextResponse.json(
      { error: "El nombre del convenio es obligatorio." },
      { status: 400 }
    );
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json(
      { error: "El valor de la transacción debe ser mayor a $ 0." },
      { status: 400 }
    );
  }
  if (!VALID_METHODS.has(method)) {
    return NextResponse.json(
      { error: "Método de pago no soportado. Usa breb, tarjetas o pse." },
      { status: 400 }
    );
  }

  // Validación estricta de URLs (Anti-SSRF y Anti-Open-Redirect / XSS)
  const rawReturnUrl = isSandboxRequest
    ? `${publicUrl}/`
    : body.returnUrl?.trim() || `${portalUrl}/pago/resultado`;
  const rawCancelUrl = isSandboxRequest
    ? `${publicUrl}/`
    : body.cancelUrl?.trim() || `${portalUrl}/`;
  const rawWebhookUrl = isSandboxRequest
    ? undefined
    : body.webhookUrl?.trim() || undefined;

  const returnCheck = validateSafeExternalUrl(rawReturnUrl, {
    allowGatewaySelf: isSandboxRequest,
  });
  const cancelCheck = validateSafeExternalUrl(rawCancelUrl, {
    allowGatewaySelf: isSandboxRequest,
  });
  const webhookCheck = rawWebhookUrl
    ? validateSafeExternalUrl(rawWebhookUrl, { allowGatewaySelf: false })
    : { ok: true as const, normalized: undefined };

  if (!returnCheck.ok || !cancelCheck.ok || !webhookCheck.ok) {
    const failedReason = !returnCheck.ok
      ? `returnUrl: ${returnCheck.reason}`
      : !cancelCheck.ok
        ? `cancelUrl: ${cancelCheck.reason}`
        : `webhookUrl: ${!webhookCheck.ok ? webhookCheck.reason : ""}`;

    await logSecurityEvent({
      eventType: "SSRF_URL_BLOCKED",
      severity: "HIGH",
      actor: isSandboxRequest ? "sandbox" : "merchant-api",
      ...meta,
      details: { failedReason },
    });

    return NextResponse.json(
      { error: `URL no autorizada (${failedReason}).` },
      { status: 400 }
    );
  }

  const [runtimeSettings, methodConfig] = await Promise.all([
    getGatewayRuntimeSettings(),
    getPaymentMethodConfig(method),
  ]);

  if (runtimeSettings.maintenanceMode) {
    return NextResponse.json(
      {
        error:
          "La pasarela de pagos se encuentra temporalmente en mantenimiento.",
      },
      { status: 503 }
    );
  }

  if (methodConfig && !methodConfig.isEnabled) {
    return NextResponse.json(
      {
        error: `El medio de pago ${methodConfig.displayName} está temporalmente deshabilitado.`,
      },
      { status: 422 }
    );
  }

  if (methodConfig) {
    if (amount < methodConfig.minAmount) {
      return NextResponse.json(
        {
          error: `El valor mínimo permitido para ${methodConfig.displayName} es $ ${methodConfig.minAmount.toLocaleString("es-CO")}.`,
        },
        { status: 422 }
      );
    }
    if (amount > methodConfig.maxAmount) {
      return NextResponse.json(
        {
          error: `El valor máximo permitido para ${methodConfig.displayName} es $ ${methodConfig.maxAmount.toLocaleString("es-CO")}.`,
        },
        { status: 422 }
      );
    }
  }

  const sessionId = generateSessionId();
  const rawClaimToken = generateRandomToken(32);
  const claimTokenHash = sha256Hex(rawClaimToken);
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + runtimeSettings.sessionTtlMinutes * 60 * 1000
  );

  const session: CheckoutSession = {
    sessionId,
    status: "CREATED",
    source: isSandboxRequest ? "sandbox" : "merchant",
    merchantOrderId:
      String(body.merchantOrderId || "").trim().slice(0, 60) ||
      `ORD-${Date.now().toString().slice(-6)}`,
    convenioId,
    convenioName,
    reference,
    amount,
    currency: "COP",
    method,
    detailNote: body.detailNote?.trim().slice(0, 200) || undefined,
    payerEmail: body.payerEmail?.trim().slice(0, 120) || undefined,
    extraFields: Array.isArray(body.extraFields)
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
      : undefined,
    returnUrl: returnCheck.normalized,
    cancelUrl: cancelCheck.normalized,
    webhookUrl: webhookCheck.normalized,
    createdAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
  };

  await saveSession(session, { idempotencyKey, claimTokenHash });

  return NextResponse.json(
    {
      sessionId: session.sessionId,
      checkoutUrl: `${publicUrl}/api/checkout/claim?sid=${session.sessionId}&t=${rawClaimToken}`,
      expiresAt: session.expiresAt,
    },
    { status: 201 }
  );
}
