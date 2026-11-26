import crypto from "node:crypto";

export type GatewayMethod = "breb" | "tarjetas" | "pse";

export interface InitGatewaySessionInput {
  merchantOrderId: string;
  convenioId: string;
  convenioName: string;
  reference: string;
  amount: number;
  currency: "COP";
  method: GatewayMethod;
  detailNote?: string;
  payerEmail?: string;
  extraFields?: Array<{ label: string; value: string }>;
  returnUrl: string;
  cancelUrl: string;
  webhookUrl: string;
}

export interface InitGatewaySessionResponse {
  sessionId: string;
  checkoutUrl: string;
  expiresAt: string;
}

export interface RemoteSessionStatus {
  sessionId: string;
  status:
    | "CREATED"
    | "PROCESSING"
    | "PENDING_CONFIRMATION"
    | "APPROVED"
    | "DECLINED"
    | "EXPIRED"
    | "CANCELLED"
    | "REFUNDED";
  method: GatewayMethod;
  merchantOrderId: string;
  convenioId: string;
  convenioName: string;
  reference: string;
  amount: number;
  currency: "COP";
  detailNote?: string;
  createdAt: string;
  expiresAt: string;
  result?: {
    transactionId: string;
    cus: string;
    authCode: string;
    methodLabel: string;
    methodSummary: string;
    payerEmail?: string;
    processedAt: string;
    declineReason?: string;
    details: Array<{ label: string; value: string }>;
  };
}

const IS_PROD = process.env.NODE_ENV === "production";
const seenWebhookNonces = new Map<string, number>();

export function getGatewayConfig() {
  const vercelHost = process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "";
  const baseUrl = (
    process.env.GATEWAY_URL ||
    process.env.GATEWAY_PUBLIC_URL ||
    vercelHost ||
    "http://localhost:3001"
  ).replace(/\/+$/, "");

  const apiKey =
    process.env.GATEWAY_API_KEY?.trim() ||
    "tm_live_7f4c9a2e8b1d6053e9a1c4f7b2d8e506a3c9f1d4b7e2a8c5";
  const secret =
    process.env.GATEWAY_WEBHOOK_SECRET?.trim() ||
    "tm_whsec_91b6e4d2a8f0c3751e9a4d6b8c2f0e3a7d5b1c9e4f2a6d8c3b7e0a5f1d9c4b2e";

  return {
    baseUrl,
    apiKey,
    secret,
  };
}

export function signGatewayPayload(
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

export function verifyGatewaySignature(
  timestamp: string | null,
  nonce: string | null,
  rawBody: string,
  signature: string | null
): boolean {
  if (!timestamp || !nonce || !signature) return false;

  const tsNum = Number.parseInt(timestamp, 10);
  const nowSec = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(tsNum) || Math.abs(nowSec - tsNum) > 300) {
    return false;
  }

  // Limpieza de nonces expirados (> 10 min) y verificación anti-replay
  const nowMs = Date.now();
  for (const [key, exp] of seenWebhookNonces.entries()) {
    if (exp < nowMs) seenWebhookNonces.delete(key);
  }
  if (seenWebhookNonces.has(nonce)) {
    return false;
  }

  const { secret } = getGatewayConfig();
  const expected = signGatewayPayload(timestamp, nonce, rawBody, secret);

  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature, "utf8");
  if (a.length !== b.length) return false;
  if (!crypto.timingSafeEqual(a, b)) return false;

  seenWebhookNonces.set(nonce, nowMs + 10 * 60 * 1000);
  return true;
}

export async function createGatewaySession(
  input: InitGatewaySessionInput,
  idempotencyKey?: string
): Promise<InitGatewaySessionResponse> {
  const { baseUrl, apiKey, secret } = getGatewayConfig();
  const rawBody = JSON.stringify(input);
  const timestamp = String(Math.floor(Date.now() / 1000));
  const nonce = crypto.randomBytes(16).toString("hex");
  const signature = signGatewayPayload(timestamp, nonce, rawBody, secret);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-Gateway-Key": apiKey,
    "X-Gateway-Timestamp": timestamp,
    "X-Gateway-Nonce": nonce,
    "X-Gateway-Signature": signature,
  };
  if (idempotencyKey) {
    headers["Idempotency-Key"] = idempotencyKey;
  }

  try {
    const res = await fetch(`${baseUrl}/api/sessions`, {
      method: "POST",
      headers,
      body: rawBody,
      cache: "no-store",
      signal: controller.signal,
    });

    if (!res.ok) {
      let gatewayMsg = "";
      try {
        const parsedErr = (await res.json()) as { error?: string };
        gatewayMsg = parsedErr.error || "";
      } catch {
        gatewayMsg = await res.text().catch(() => "");
      }
      const err = new Error(
        gatewayMsg || `La pasarela respondió con estado ${res.status}.`
      ) as Error & { statusCode?: number; isGatewayRejection?: boolean };
      err.statusCode = res.status;
      err.isGatewayRejection = true;
      throw err;
    }

    const data = (await res.json()) as Partial<InitGatewaySessionResponse>;
    if (!data.sessionId || !data.checkoutUrl) {
      throw new Error("Respuesta incompleta de la pasarela de pagos.");
    }

    return {
      sessionId: data.sessionId,
      checkoutUrl: data.checkoutUrl,
      expiresAt: data.expiresAt || "",
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function fetchGatewaySession(
  sessionId: string
): Promise<RemoteSessionStatus | null> {
  const { baseUrl, apiKey, secret } = getGatewayConfig();
  const timestamp = String(Math.floor(Date.now() / 1000));
  const nonce = crypto.randomBytes(16).toString("hex");
  const signedPayload = `GET:/api/sessions/${sessionId}`;
  const signature = signGatewayPayload(timestamp, nonce, signedPayload, secret);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 6000);

  try {
    const res = await fetch(
      `${baseUrl}/api/sessions/${encodeURIComponent(sessionId)}`,
      {
        method: "GET",
        headers: {
          "X-Gateway-Key": apiKey,
          "X-Gateway-Timestamp": timestamp,
          "X-Gateway-Nonce": nonce,
          "X-Gateway-Signature": signature,
        },
        cache: "no-store",
        signal: controller.signal,
      }
    );

    if (!res.ok) return null;
    return (await res.json()) as RemoteSessionStatus;
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}
