import { dbQuery } from "@/lib/db";
import {
  generateRandomToken,
  getGatewaySecurityConfig,
  signHmac,
  validateSafeExternalUrl,
} from "@/lib/security";
import { logSecurityEvent } from "@/lib/securityAudit";
import { recordTransactionEvent } from "@/lib/sessionStore";
import type { CheckoutSession } from "@/types/gateway";

export async function dispatchMerchantWebhook(
  session: CheckoutSession,
  actor = "system"
): Promise<{ success: boolean; httpStatus: number | null; error?: string }> {
  if (!session.webhookUrl) {
    return {
      success: false,
      httpStatus: null,
      error: "Sin webhookUrl configurado",
    };
  }

  // Defensa en profundidad anti-SSRF antes de emitir cualquier petición saliente
  const urlCheck = validateSafeExternalUrl(session.webhookUrl);
  if (!urlCheck.ok) {
    await logSecurityEvent({
      eventType: "SSRF_URL_BLOCKED",
      severity: "CRITICAL",
      actor,
      details: {
        sessionId: session.sessionId,
        webhookUrl: session.webhookUrl,
        reason: urlCheck.reason,
      },
    });
    return { success: false, httpStatus: null, error: urlCheck.reason };
  }

  const eventName = `session.${session.status.toLowerCase()}`;
  const { webhookSecret } = getGatewaySecurityConfig();
  const rawBody = JSON.stringify({
    event: eventName,
    sessionId: session.sessionId,
    merchantOrderId: session.merchantOrderId,
    status: session.status,
    amount: session.amount,
    currency: session.currency,
    method: session.method,
    result: session.result,
    timestamp: new Date().toISOString(),
  });

  const timestamp = String(Math.floor(Date.now() / 1000));
  const nonce = generateRandomToken(16);
  const signature = signHmac(timestamp, nonce, rawBody, webhookSecret);

  const prevRes = await dbQuery<{ total: string }>(
    "SELECT COUNT(*)::text AS total FROM webhook_deliveries WHERE session_id = $1",
    [session.sessionId]
  );
  const attemptNumber = Number(prevRes.rows[0]?.total || 0) + 1;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);

  let httpStatus: number | null = null;
  let success = false;
  let responseBody: string | null = null;
  let errorMessage: string | null = null;

  try {
    const res = await fetch(urlCheck.normalized, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Gateway-Timestamp": timestamp,
        "X-Gateway-Nonce": nonce,
        "X-Gateway-Signature": signature,
      },
      body: rawBody,
      redirect: "error",
      signal: controller.signal,
    });

    httpStatus = res.status;
    success = res.ok;
    const text = await res.text().catch(() => "");
    responseBody = text.slice(0, 600);
    if (!res.ok) {
      errorMessage = `HTTP ${res.status}`;
    }
  } catch (err) {
    errorMessage = err instanceof Error ? err.message : "Error de red";
  } finally {
    clearTimeout(timeout);
  }

  await dbQuery(
    `INSERT INTO webhook_deliveries (
       session_id, target_url, event_name, http_status, success,
       response_body, error_message, attempt_number
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      session.sessionId,
      urlCheck.normalized,
      eventName,
      httpStatus,
      success,
      responseBody,
      errorMessage,
      attemptNumber,
    ]
  );

  await recordTransactionEvent(
    session.sessionId,
    "WEBHOOK_DISPATCHED",
    actor,
    success
      ? `Webhook ${eventName} entregado correctamente (HTTP ${httpStatus}).`
      : `Fallo al entregar webhook ${eventName}: ${errorMessage || "Error"}.`,
    { targetUrl: urlCheck.normalized, httpStatus, success, attemptNumber }
  );

  return { success, httpStatus, error: errorMessage ?? undefined };
}
