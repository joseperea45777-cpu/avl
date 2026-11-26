import { NextResponse } from "next/server";
import {
  CHECKOUT_COOKIE_NAME,
  claimCheckoutSession,
  validateCheckoutCookieForPage,
} from "@/lib/checkoutAuth";
import { getGatewaySecurityConfig, getRequestMeta } from "@/lib/security";
import { consumeRateLimit, logSecurityEvent } from "@/lib/securityAudit";

export async function GET(request: Request) {
  const { publicUrl } = getGatewaySecurityConfig();
  const meta = getRequestMeta(request);
  const url = new URL(request.url);
  const sid = (url.searchParams.get("sid") || "").trim();
  const token = (url.searchParams.get("t") || "").trim();

  const limit = await consumeRateLimit({
    bucketKey: `claim:ip:${meta.ipAddress}`,
    maxHits: 25,
    windowSeconds: 60,
    blockSeconds: 180,
  });

  if (!limit.allowed) {
    await logSecurityEvent({
      eventType: "RATE_LIMIT_EXCEEDED",
      severity: "WARN",
      actor: "checkout-claim",
      ...meta,
      details: { bucket: "claim", sid },
    });
    return NextResponse.json(
      { error: "Demasiadas solicitudes. Intenta nuevamente en unos minutos." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }

  if (!sid || !/^cs_[a-f0-9]{24}$/.test(sid)) {
    return NextResponse.redirect(`${publicUrl}/`, 302);
  }

  // Si este mismo navegador ya reclamó antes la sesión, redirigir limpio sin error
  const existingCookie = await validateCheckoutCookieForPage(
    sid,
    meta.userAgent
  );
  if (existingCookie.valid) {
    return NextResponse.redirect(`${publicUrl}/checkout/${sid}`, 302);
  }

  if (!token || token.length < 32) {
    return NextResponse.redirect(`${publicUrl}/checkout/${sid}`, 302);
  }

  const claimed = await claimCheckoutSession(sid, token, request);
  if (!claimed.ok) {
    return NextResponse.redirect(`${publicUrl}/checkout/${sid}`, 302);
  }

  const response = NextResponse.redirect(`${publicUrl}/checkout/${sid}`, 302);
  response.cookies.set(CHECKOUT_COOKIE_NAME, claimed.cookieValue, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: claimed.expiresAt,
  });

  return response;
}
