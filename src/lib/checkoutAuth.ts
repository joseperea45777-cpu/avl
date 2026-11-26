import { cookies } from "next/headers";
import { dbQuery } from "@/lib/db";
import {
  generateRandomToken,
  getRequestMeta,
  safeEqual,
  sha256Hex,
  verifySameOriginRequest,
} from "@/lib/security";
import { logSecurityEvent } from "@/lib/securityAudit";

export const CHECKOUT_COOKIE_NAME = "tumarca_chk_session";

function parseCheckoutCookie(
  rawCookie: string | undefined
): { sessionId: string; rawToken: string } | null {
  if (!rawCookie) return null;
  const dotIdx = rawCookie.indexOf(".");
  if (dotIdx <= 0) return null;
  const sessionId = rawCookie.slice(0, dotIdx);
  const rawToken = rawCookie.slice(dotIdx + 1);
  if (!sessionId || rawToken.length < 32) return null;
  return { sessionId, rawToken };
}

/**
 * Reclama el token de un solo uso emitido al crear la sesión y emite una cookie
 * HttpOnly + SameSite=Strict vinculada a la sesión y al navegador del pagador.
 */
export async function claimCheckoutSession(
  sessionId: string,
  rawClaimToken: string,
  request: Request
): Promise<
  | { ok: true; cookieValue: string; expiresAt: Date }
  | { ok: false; reason: string; status: number }
> {
  const meta = getRequestMeta(request);
  const claimHash = sha256Hex(rawClaimToken);

  // Quemar el claim token atómicamente (solo funciona una única vez)
  const claimRes = await dbQuery<{
    session_id: string;
    expires_at: Date;
    status: string;
  }>(
    `UPDATE checkout_sessions
     SET claim_token_hash = NULL,
         claimed_at = NOW()
     WHERE session_id = $1
       AND claim_token_hash = $2
       AND claimed_at IS NULL
       AND status = 'CREATED'
       AND expires_at > NOW()
     RETURNING session_id, expires_at, status`,
    [sessionId, claimHash]
  );

  const row = claimRes.rows[0];
  if (!row) {
    await logSecurityEvent({
      eventType: "CHECKOUT_TOKEN_INVALID",
      severity: "HIGH",
      actor: "checkout-claim",
      ...meta,
      details: { sessionId, reason: "Claim token inválido, usado o expirado" },
    });
    return {
      ok: false,
      reason: "El enlace de checkout es inválido, ya fue utilizado o expiró.",
      status: 403,
    };
  }

  const rawAccessToken = generateRandomToken(32);
  const tokenHash = sha256Hex(rawAccessToken);
  const csrfToken = generateRandomToken(24);
  const uaHash = sha256Hex(meta.userAgent);

  // El acceso del comprobante puede durar hasta 2h aunque el pago venza en 15 min
  const cookieExpiresAt = new Date(
    Math.max(row.expires_at.getTime(), Date.now() + 2 * 60 * 60 * 1000)
  );

  await dbQuery(
    `INSERT INTO checkout_access_tokens (
       session_id, token_hash, csrf_token, bound_user_agent_hash, bound_ip, expires_at
     ) VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (session_id) DO UPDATE SET
       token_hash = EXCLUDED.token_hash,
       csrf_token = EXCLUDED.csrf_token,
       bound_user_agent_hash = EXCLUDED.bound_user_agent_hash,
       bound_ip = EXCLUDED.bound_ip,
       expires_at = EXCLUDED.expires_at`,
    [
      sessionId,
      tokenHash,
      csrfToken,
      uaHash,
      meta.ipAddress,
      cookieExpiresAt.toISOString(),
    ]
  );

  await logSecurityEvent({
    eventType: "CHECKOUT_SESSION_CLAIMED",
    severity: "INFO",
    actor: "customer",
    ...meta,
    details: { sessionId },
  });

  return {
    ok: true,
    cookieValue: `${sessionId}.${rawAccessToken}`,
    expiresAt: cookieExpiresAt,
  };
}

/**
 * Valida la cookie HttpOnly del pagador en el Server Component /checkout/[sessionId].
 */
export async function validateCheckoutCookieForPage(
  sessionId: string,
  userAgent: string
): Promise<{ valid: true; csrfToken: string } | { valid: false; reason: string }> {
  const cookieStore = await cookies();
  const parsed = parseCheckoutCookie(cookieStore.get(CHECKOUT_COOKIE_NAME)?.value);

  if (!parsed || parsed.sessionId !== sessionId) {
    return { valid: false, reason: "Cookie de checkout ausente o de otra sesión." };
  }

  const tokenHash = sha256Hex(parsed.rawToken);
  const res = await dbQuery<{
    csrf_token: string;
    bound_user_agent_hash: string;
    expires_at: Date;
  }>(
    `SELECT csrf_token, bound_user_agent_hash, expires_at
     FROM checkout_access_tokens
     WHERE session_id = $1 AND token_hash = $2 AND expires_at > NOW()
     LIMIT 1`,
    [sessionId, tokenHash]
  );

  const row = res.rows[0];
  if (!row) {
    return { valid: false, reason: "Token de checkout no reconocido o vencido." };
  }

  const currentUaHash = sha256Hex(userAgent.slice(0, 240));
  if (!safeEqual(row.bound_user_agent_hash, currentUaHash)) {
    return {
      valid: false,
      reason: "Esta sesión de pago está vinculada a otro navegador.",
    };
  }

  return { valid: true, csrfToken: row.csrf_token };
}

/**
 * Valida Origin + Cookie HttpOnly + User-Agent binding + X-CSRF-Token en
 * mutaciones del pagador (/process y /cancel).
 */
export async function validateCheckoutMutation(
  sessionId: string,
  request: Request
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const meta = getRequestMeta(request);

  if (!verifySameOriginRequest(request)) {
    await logSecurityEvent({
      eventType: "CSRF_BLOCKED",
      severity: "HIGH",
      actor: "checkout-mutation",
      ...meta,
      details: { sessionId, reason: "Origin inválido en checkout" },
    });
    return {
      ok: false,
      status: 403,
      error: "Origen de solicitud no autorizado.",
    };
  }

  const cookieStore = await cookies();
  const parsed = parseCheckoutCookie(cookieStore.get(CHECKOUT_COOKIE_NAME)?.value);
  const csrfHeader = request.headers.get("x-csrf-token");

  if (!parsed || parsed.sessionId !== sessionId || !csrfHeader) {
    await logSecurityEvent({
      eventType: "CHECKOUT_TOKEN_INVALID",
      severity: "HIGH",
      actor: "checkout-mutation",
      ...meta,
      details: { sessionId, reason: "Falta cookie de sesión o X-CSRF-Token" },
    });
    return {
      ok: false,
      status: 403,
      error: "Sesión de pago no verificada. Recarga desde el enlace original.",
    };
  }

  const tokenHash = sha256Hex(parsed.rawToken);
  const res = await dbQuery<{
    csrf_token: string;
    bound_user_agent_hash: string;
  }>(
    `SELECT csrf_token, bound_user_agent_hash
     FROM checkout_access_tokens
     WHERE session_id = $1 AND token_hash = $2 AND expires_at > NOW()
     LIMIT 1`,
    [sessionId, tokenHash]
  );

  const row = res.rows[0];
  if (!row || !safeEqual(row.csrf_token, csrfHeader)) {
    await logSecurityEvent({
      eventType: "CSRF_BLOCKED",
      severity: "HIGH",
      actor: "checkout-mutation",
      ...meta,
      details: { sessionId, reason: "Token CSRF de checkout inválido" },
    });
    return {
      ok: false,
      status: 403,
      error: "Token de seguridad inválido para esta transacción.",
    };
  }

  const currentUaHash = sha256Hex(meta.userAgent);
  if (!safeEqual(row.bound_user_agent_hash, currentUaHash)) {
    await logSecurityEvent({
      eventType: "CHECKOUT_TOKEN_INVALID",
      severity: "CRITICAL",
      actor: "checkout-mutation",
      ...meta,
      details: { sessionId, reason: "Posible robo de cookie (User-Agent distinto)" },
    });
    return {
      ok: false,
      status: 403,
      error: "Esta sesión de pago pertenece a otro navegador.",
    };
  }

  return { ok: true };
}
