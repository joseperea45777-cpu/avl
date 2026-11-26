import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  authenticateAdmin,
  createAdminSession,
} from "@/lib/adminAuth";
import { verifyAntiBotSignals } from "@/lib/antiBot";
import { checkRequestBlockedInDb } from "@/lib/ipDeviceGuard";
import { getRequestMeta, verifySameOriginRequest } from "@/lib/security";
import { consumeRateLimit, logSecurityEvent } from "@/lib/securityAudit";

export async function POST(request: Request) {
  const meta = getRequestMeta(request);

  if (!verifySameOriginRequest(request)) {
    await logSecurityEvent({
      eventType: "CSRF_BLOCKED",
      severity: "HIGH",
      actor: "admin-login",
      ...meta,
      details: { reason: "Origin inválido en login admin" },
    });
    return NextResponse.json(
      { error: "Origen de solicitud no autorizado." },
      { status: 403 }
    );
  }

  let body: {
    email?: string;
    password?: string;
    honeypot?: string;
    formLoadedAt?: number;
    turnstileToken?: string;
    deviceFingerprint?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { error: "Solicitud inválida." },
      { status: 400 }
    );
  }

  const blockCheck = await checkRequestBlockedInDb(
    request,
    body.deviceFingerprint
  );
  if (blockCheck.blocked) {
    return NextResponse.json(
      { error: "Acceso bloqueado para esta IP o dispositivo." },
      { status: 403 }
    );
  }

  const botCheck = await verifyAntiBotSignals(
    request,
    {
      honeypot: body.honeypot,
      formLoadedAt: body.formLoadedAt,
      turnstileToken: body.turnstileToken,
      deviceFingerprint: body.deviceFingerprint,
    },
    "admin-login"
  );
  if (!botCheck.ok) {
    return NextResponse.json(
      { error: botCheck.error },
      { status: botCheck.status }
    );
  }

  const rate = await consumeRateLimit({
    bucketKey: `admin_login:ip:${meta.ipAddress}`,
    maxHits: 10,
    windowSeconds: 900,
    blockSeconds: 900,
  });

  if (!rate.allowed) {
    await logSecurityEvent({
      eventType: "RATE_LIMIT_EXCEEDED",
      severity: "CRITICAL",
      actor: "admin-login",
      ...meta,
      details: { bucket: "admin_login", hits: rate.hits },
    });
    return NextResponse.json(
      {
        error:
          "Demasiados intentos de acceso desde esta IP. Intenta nuevamente más tarde.",
      },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  const email = String(body.email || "").trim();
  const password = String(body.password || "");

  if (!email || !password) {
    return NextResponse.json(
      { error: "Ingresa tu correo y contraseña." },
      { status: 400 }
    );
  }

  const auth = await authenticateAdmin(email, password, meta);
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.error },
      { status: auth.locked ? 423 : 401 }
    );
  }

  const { rawToken, expiresAt } = await createAdminSession(
    auth.admin.id,
    meta.ipAddress,
    meta.userAgent
  );

  const response = NextResponse.json({ admin: auth.admin }, { status: 200 });
  response.cookies.set(ADMIN_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });

  return response;
}
