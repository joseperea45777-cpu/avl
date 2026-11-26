import { NextResponse } from "next/server";
import { requireAdminMutationAuth } from "@/lib/adminAuth";
import {
  banIpAddress,
  listBlockedDevices,
  listBlockedIps,
  unbanDeviceHash,
  unbanIpAddress,
} from "@/lib/ipDeviceGuard";
import { getRequestMeta } from "@/lib/security";
import { logSecurityEvent } from "@/lib/securityAudit";

export async function POST(request: Request) {
  const auth = await requireAdminMutationAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  if (auth.admin.role === "VIEWER") {
    return NextResponse.json(
      { error: "Tu rol es de solo lectura." },
      { status: 403 }
    );
  }

  const meta = getRequestMeta(request);
  let body: { ipAddress?: string; reason?: string; hours?: number | null };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const ip = String(body.ipAddress || "").trim();
  if (!/^[0-9a-fA-F:.]{3,64}$/.test(ip)) {
    return NextResponse.json(
      { error: "Ingresa una dirección IPv4 o IPv6 válida." },
      { status: 400 }
    );
  }

  const reason =
    String(body.reason || "Bloqueo manual por administrador").trim().slice(0, 200);
  const hours =
    body.hours === null || body.hours === 0
      ? null
      : Math.max(1, Math.min(8760, Math.round(Number(body.hours || 24))));

  await banIpAddress({
    ipAddress: ip,
    reason,
    source: "admin_manual",
    hours,
    createdBy: `admin:${auth.admin.email}`,
  });

  await logSecurityEvent({
    eventType: "IP_BANNED_MANUAL",
    severity: "HIGH",
    actor: `admin:${auth.admin.email}`,
    ...meta,
    details: { targetIp: ip, reason, hours: hours ?? "permanente" },
  });

  const [blockedIps, blockedDevices] = await Promise.all([
    listBlockedIps(50),
    listBlockedDevices(50),
  ]);

  return NextResponse.json({ blockedIps, blockedDevices }, { status: 201 });
}

export async function DELETE(request: Request) {
  const auth = await requireAdminMutationAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  if (auth.admin.role === "VIEWER") {
    return NextResponse.json(
      { error: "Tu rol es de solo lectura." },
      { status: 403 }
    );
  }

  const meta = getRequestMeta(request);
  let body: { ipAddress?: string; deviceHash?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  if (body.ipAddress) {
    await unbanIpAddress(body.ipAddress, auth.admin.email, meta);
  } else if (body.deviceHash) {
    await unbanDeviceHash(body.deviceHash, auth.admin.email, meta);
  } else {
    return NextResponse.json(
      { error: "Indica la IP o el dispositivo a desbloquear." },
      { status: 400 }
    );
  }

  const [blockedIps, blockedDevices] = await Promise.all([
    listBlockedIps(50),
    listBlockedDevices(50),
  ]);

  return NextResponse.json({ blockedIps, blockedDevices }, { status: 200 });
}
