import { NextResponse } from "next/server";
import { banDeviceHash, banIpAddress } from "@/lib/ipDeviceGuard";
import {
  getGatewaySecurityConfig,
  safeEqual,
  sha256Hex,
} from "@/lib/security";
import { logSecurityEvent } from "@/lib/securityAudit";

export async function POST(request: Request) {
  const { webhookSecret } = getGatewaySecurityConfig();
  const expectedToken = sha256Hex(`internal-ban:${webhookSecret}`);
  const providedToken = request.headers.get("x-internal-guard") || "";

  if (!providedToken || !safeEqual(expectedToken, providedToken)) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  let body: {
    eventType?: string;
    ipAddress?: string;
    userAgent?: string;
    countryCode?: string | null;
    deviceId?: string | null;
    reason?: string;
    source?: "auto_geo" | "auto_bot" | "auto_scanner";
    path?: string;
    dryRun?: boolean;
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const ip = String(body.ipAddress || "127.0.0.1").trim();
  const ua = String(body.userAgent || "unknown").slice(0, 220);
  const source = body.source || "auto_scanner";
  const reason =
    String(body.reason || "Bloqueo automático de seguridad").slice(0, 200);

  await logSecurityEvent({
    eventType: body.eventType || "EDGE_SECURITY_BLOCK",
    severity: source === "auto_geo" ? "WARN" : "HIGH",
    actor: "edge-middleware",
    ipAddress: ip,
    userAgent: ua,
    details: {
      countryCode: body.countryCode ?? null,
      path: body.path ?? null,
      reason,
      dryRun: Boolean(body.dryRun),
    },
  });

  if (!body.dryRun) {
    await banIpAddress({
      ipAddress: ip,
      reason,
      source,
      countryCode: body.countryCode ?? null,
      hours: source === "auto_geo" ? 72 : 24,
      createdBy: "edge-middleware",
    });

    if (body.deviceId) {
      await banDeviceHash({
        deviceHash: sha256Hex(body.deviceId),
        kind: "cookie_device",
        reason,
        lastIp: ip,
        userAgent: ua,
        hours: 72,
        createdBy: "edge-middleware",
      });
    }
  }

  return NextResponse.json({ ok: true }, { status: 200 });
}
