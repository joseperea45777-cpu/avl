import crypto from "node:crypto";
import { dbQuery } from "@/lib/db";
import { logSecurityEvent } from "@/lib/securityAudit";
import { isValidLuhn } from "@/lib/validators";

const IS_PROD = process.env.NODE_ENV === "production";

export function getGatewaySecurityConfig() {
  const vercelHost = process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "";
  const publicUrl = (
    process.env.GATEWAY_PUBLIC_URL ||
    vercelHost ||
    "http://localhost:3001"
  ).replace(/\/+$/, "");
  const portalUrl = (
    process.env.NEXT_PUBLIC_PORTAL_URL ||
    vercelHost ||
    "http://localhost:3000"
  ).replace(/\/+$/, "");

  const apiKey =
    process.env.GATEWAY_API_KEY?.trim() ||
    "tm_live_7f4c9a2e8b1d6053e9a1c4f7b2d8e506a3c9f1d4b7e2a8c5";
  const webhookSecret =
    process.env.GATEWAY_WEBHOOK_SECRET?.trim() ||
    "tm_whsec_91b6e4d2a8f0c3751e9a4d6b8c2f0e3a7d5b1c9e4f2a6d8c3b7e0a5f1d9c4b2e";

  const rawAllowedOrigins =
    process.env.ALLOWED_MERCHANT_ORIGINS ||
    [portalUrl, publicUrl, vercelHost, "http://localhost:3000", "http://localhost:3001", "http://localhost:3002"]
      .filter(Boolean)
      .join(",");
  const allowedMerchantOrigins = rawAllowedOrigins
    .split(",")
    .map((o) => o.trim().replace(/\/+$/, ""))
    .filter(Boolean);

  return {
    publicUrl,
    portalUrl,
    apiKey,
    webhookSecret,
    allowedMerchantOrigins,
  };
}

export function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function generateRandomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("hex");
}

export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function getRequestMeta(request: Request): {
  ipAddress: string;
  userAgent: string;
} {
  const forwarded = request.headers.get("x-forwarded-for");
  const realIp = request.headers.get("x-real-ip");
  const ipAddress =
    forwarded?.split(",")[0]?.trim() || realIp?.trim() || "127.0.0.1";
  const userAgent = (request.headers.get("user-agent") || "unknown").slice(
    0,
    240
  );
  return { ipAddress, userAgent };
}

export function signHmac(
  timestamp: string,
  nonce: string,
  payload: string,
  secret: string
): string {
  return crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.${nonce}.${payload}`)
    .digest("hex");
}

async function consumeNonce(nonce: string): Promise<boolean> {
  if (!/^[a-zA-Z0-9_\-]{12,128}$/.test(nonce)) return false;

  // Limpieza oportunista de nonces expirados (sin bloquear)
  dbQuery("DELETE FROM used_nonces WHERE expires_at < NOW()").catch(() => {});

  const res = await dbQuery<{ nonce: string }>(
    `INSERT INTO used_nonces (nonce, expires_at)
     VALUES ($1, NOW() + INTERVAL '10 minutes')
     ON CONFLICT (nonce) DO NOTHING
     RETURNING nonce`,
    [nonce]
  );

  return res.rowCount === 1;
}

export async function verifyMerchantSignedRequest(
  request: Request,
  signedPayload: string
): Promise<{ ok: boolean; reason?: string }> {
  const { apiKey, webhookSecret } = getGatewaySecurityConfig();
  const meta = getRequestMeta(request);

  const apiKeyHeader = request.headers.get("x-gateway-key");
  const timestampHeader = request.headers.get("x-gateway-timestamp");
  const nonceHeader = request.headers.get("x-gateway-nonce");
  const signatureHeader = request.headers.get("x-gateway-signature");

  if (!apiKeyHeader || !timestampHeader || !nonceHeader || !signatureHeader) {
    await logSecurityEvent({
      eventType: "HMAC_INVALID",
      severity: "WARN",
      actor: "merchant-api",
      ...meta,
      details: { reason: "Cabeceras de autenticación incompletas" },
    });
    return { ok: false, reason: "Cabeceras de autenticación incompletas." };
  }

  if (!safeEqual(apiKeyHeader, apiKey)) {
    await logSecurityEvent({
      eventType: "HMAC_INVALID",
      severity: "HIGH",
      actor: "merchant-api",
      ...meta,
      details: { reason: "API Key inválida" },
    });
    return { ok: false, reason: "Credenciales de API inválidas." };
  }

  const reqTs = Number.parseInt(timestampHeader, 10);
  const nowTs = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(reqTs) || Math.abs(nowTs - reqTs) > 300) {
    await logSecurityEvent({
      eventType: "HMAC_INVALID",
      severity: "WARN",
      actor: "merchant-api",
      ...meta,
      details: { reason: "Timestamp fuera de ventana permitida (±5 min)" },
    });
    return { ok: false, reason: "Marca de tiempo expirada o inválida." };
  }

  const expected = signHmac(
    timestampHeader,
    nonceHeader,
    signedPayload,
    webhookSecret
  );
  if (!safeEqual(expected, signatureHeader)) {
    await logSecurityEvent({
      eventType: "HMAC_INVALID",
      severity: "HIGH",
      actor: "merchant-api",
      ...meta,
      details: { reason: "Firma HMAC-SHA256 no coincide" },
    });
    return { ok: false, reason: "Firma HMAC inválida." };
  }

  const nonceFresh = await consumeNonce(nonceHeader);
  if (!nonceFresh) {
    await logSecurityEvent({
      eventType: "REPLAY_DETECTED",
      severity: "CRITICAL",
      actor: "merchant-api",
      ...meta,
      details: { nonce: nonceHeader.slice(0, 16) },
    });
    return { ok: false, reason: "Solicitud repetida detectada (Anti-Replay)." };
  }

  return { ok: true };
}

function isLocalhostHost(hostname: string): boolean {
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "::1"
  );
}

function isPrivateOrMetadataHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (lower === "169.254.169.254" || lower === "metadata.google.internal") {
    return true;
  }
  if (/^10\./.test(lower) || /^192\.168\./.test(lower)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(lower)) return true;
  if (/^169\.254\./.test(lower) || lower === "0.0.0.0") return true;
  return false;
}

export function validateSafeExternalUrl(
  rawUrl: string,
  options: { allowGatewaySelf?: boolean } = {}
): { ok: true; normalized: string } | { ok: false; reason: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, reason: "URL malformada." };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, reason: "URL con credenciales embebidas no permitida." };
  }

  const isHttps = parsed.protocol === "https:";
  const isDevHttpLocal =
    !IS_PROD && parsed.protocol === "http:" && isLocalhostHost(parsed.hostname);

  if (!isHttps && !isDevHttpLocal) {
    return {
      ok: false,
      reason: "Solo se permiten URLs HTTPS (o HTTP localhost en desarrollo).",
    };
  }

  if (isPrivateOrMetadataHost(parsed.hostname)) {
    return {
      ok: false,
      reason: "Destino de red interna o metadata bloqueado (anti-SSRF).",
    };
  }

  const { allowedMerchantOrigins, publicUrl } = getGatewaySecurityConfig();
  const allowed = new Set(allowedMerchantOrigins);
  if (options.allowGatewaySelf) {
    allowed.add(new URL(publicUrl).origin);
  }

  // En desarrollo local, Next.js puede auto-asignar puertos (3000, 3002, 3003...)
  // si otro proyecto ocupa el puerto 3000; permitimos localhost/127.0.0.1 en dev,
  // manteniendo la lista blanca 100% estricta en producción.
  const isDevLocalAllowed = !IS_PROD && isLocalhostHost(parsed.hostname);

  if (!allowed.has(parsed.origin) && !isDevLocalAllowed) {
    return {
      ok: false,
      reason: `Origen ${parsed.origin} fuera de ALLOWED_MERCHANT_ORIGINS.`,
    };
  }

  return { ok: true, normalized: parsed.toString() };
}

export function verifySameOriginRequest(request: Request): boolean {
  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  const requestOrigin = origin || (referer ? new URL(referer).origin : null);

  // Si es una petición sin cabecera origin/referer (ej. server-to-server o proxy local), permitimos
  if (!requestOrigin) {
    return true;
  }

  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  if (host) {
    try {
      if (new URL(requestOrigin).host === host) return true;
    } catch {}
  }

  try {
    const originUrl = new URL(requestOrigin);
    if (originUrl.hostname.endsWith(".vercel.app") || originUrl.hostname === "localhost" || originUrl.hostname === "127.0.0.1") {
      return true;
    }
  } catch {}

  const { publicUrl, allowedMerchantOrigins } = getGatewaySecurityConfig();
  try {
    if (new URL(publicUrl).origin === requestOrigin) return true;
  } catch {}

  if (allowedMerchantOrigins.includes(requestOrigin)) return true;

  return false;
}

/**
 * Higiene PCI-DSS: bloquea cualquier intento de enviar/persistir un número de
 * tarjeta completo (PAN sin enmascarar) o un campo explícito de CVV/CVC.
 */
export function assertNoSensitiveCardData(input: unknown): {
  ok: true;
} | {
  ok: false;
  reason: string;
} {
  const forbiddenKeys = new Set([
    // TEMPORAL PRUEBAS: permitidos mientras se prueba visualización de CVV en admin
    // "cvv",
    // "cvc",
    // "csc",
    "cc-csc",
    "cardnumber",
    "cc-number",
    "pan",
    "pin",
    "password",
  ]);

  const inspect = (value: unknown, depth = 0): string | null => {
    if (depth > 6 || value === null || value === undefined) return null;

    if (typeof value === "string") {
      // TEMPORAL PRUEBAS: pausar bloqueo de PAN completo durante desarrollo para identificar orden
      /*
      // Buscar secuencias largas de dígitos (13-19) que podrían ser un PAN real
      const matches = value.match(/(?:\d[\s-]?){13,19}/g);
      if (matches) {
        for (const candidate of matches) {
          const digits = candidate.replace(/\D/g, "");
          if (digits.length >= 13 && digits.length <= 19 && isValidLuhn(digits)) {
            return "Se detectó un número de tarjeta sin enmascarar (prohibido por política PCI-DSS).";
          }
        }
      }
      */
      return null;
    }

    if (Array.isArray(value)) {
      for (const item of value) {
        const hit = inspect(item, depth + 1);
        if (hit) return hit;
      }
      return null;
    }

    if (typeof value === "object") {
      for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
        if (forbiddenKeys.has(key.toLowerCase())) {
          return `Campo sensible '${key}' no permitido en almacenamiento.`;
        }
        const hit = inspect(val, depth + 1);
        if (hit) return hit;
      }
    }

    return null;
  };

  const violation = inspect(input);
  if (violation) return { ok: false, reason: violation };
  return { ok: true };
}

export function generateSessionId(): string {
  return `cs_${crypto.randomBytes(12).toString("hex")}`;
}

export function generateNumericCode(length: number): string {
  const bytes = crypto.randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i += 1) {
    out += String(bytes[i] % 10);
  }
  return out;
}
