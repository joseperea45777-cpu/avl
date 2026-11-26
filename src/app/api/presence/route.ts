import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { CHECKOUT_COOKIE_NAME } from "@/lib/checkoutAuth";
import { markVisitorOffline, recordVisitorHeartbeat } from "@/lib/presence";
import {
  getRequestMeta,
  verifyMerchantSignedRequest,
  verifySameOriginRequest,
} from "@/lib/security";
import { consumeRateLimit } from "@/lib/securityAudit";

interface PresencePayload {
  action?: "ping" | "leave";
  visitorId?: string;
  surface?: "portal" | "checkout";
  path?: string;
  sessionId?: string | null;
  clientIp?: string;
  clientUserAgent?: string;
}

export async function POST(request: Request) {
  const meta = getRequestMeta(request);
  const rawBody = await request.text();

  if (!rawBody || rawBody.length > 4096) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  // Acepta llamadas firmadas desde Aval (servidor-a-servidor) o mismo origen desde work/
  const hasGatewayKey = Boolean(request.headers.get("x-gateway-key"));
  let trustedSurface: "portal" | "checkout" = "checkout";

  if (hasGatewayKey) {
    const sig = await verifyMerchantSignedRequest(request, rawBody);
    if (!sig.ok) {
      return NextResponse.json({ ok: false }, { status: 401 });
    }
    trustedSurface = "portal";
  } else {
    const cookieStore = await cookies();
    const hasCheckoutCookie = Boolean(
      cookieStore.get(CHECKOUT_COOKIE_NAME)?.value
    );
    if (!verifySameOriginRequest(request) && !hasCheckoutCookie) {
      return NextResponse.json({ ok: false }, { status: 403 });
    }

    const rate = await consumeRateLimit({
      bucketKey: `presence:ip:${meta.ipAddress}`,
      maxHits: 120,
      windowSeconds: 60,
      blockSeconds: 60,
    });
    if (!rate.allowed) {
      return NextResponse.json({ ok: false }, { status: 429 });
    }
  }

  let body: PresencePayload;
  try {
    body = JSON.parse(rawBody) as PresencePayload;
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const visitorId = String(body.visitorId || "").trim();
  if (!visitorId) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  // Nunca contar tráfico administrativo del panel /admin
  const cleanPath = String(body.path || "/").trim();
  if (cleanPath.startsWith("/admin")) {
    return new NextResponse(null, { status: 204 });
  }

  if (body.action === "leave") {
    await markVisitorOffline(visitorId);
    return new NextResponse(null, { status: 204 });
  }

  await recordVisitorHeartbeat({
    visitorId,
    appSurface: trustedSurface,
    currentPath: cleanPath,
    sessionId: trustedSurface === "checkout" ? body.sessionId || null : null,
    ipAddress: hasGatewayKey && body.clientIp ? body.clientIp : meta.ipAddress,
    userAgent:
      hasGatewayKey && body.clientUserAgent
        ? body.clientUserAgent
        : meta.userAgent,
  });

  return new NextResponse(null, { status: 204 });
}
