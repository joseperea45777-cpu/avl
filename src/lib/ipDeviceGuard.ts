import { cookies } from "next/headers";
import { dbQuery } from "@/lib/db";
import { getRequestMeta, sha256Hex } from "@/lib/security";
import { logSecurityEvent } from "@/lib/securityAudit";
import type { BlockedDeviceRecord, BlockedIpRecord } from "@/types/gateway";

export const DEVICE_BAN_COOKIE = "tumarca_dev_ban";
export const DEVICE_ID_COOKIE = "tumarca_dev_id";

const IS_PROD = process.env.NODE_ENV === "production";

export function isLoopbackIp(ip: string): boolean {
  const clean = ip.trim().toLowerCase();
  return (
    clean === "127.0.0.1" ||
    clean === "::1" ||
    clean === "::ffff:127.0.0.1" ||
    clean === "localhost"
  );
}

export async function banIpAddress(input: {
  ipAddress: string;
  reason: string;
  source: "auto_geo" | "auto_bot" | "auto_scanner" | "admin_manual";
  countryCode?: string | null;
  hours?: number | null; // null = permanente
  createdBy?: string;
}): Promise<boolean> {
  const ip = input.ipAddress.trim();
  if (!ip) return false;

  // En desarrollo local nunca auto-banear loopback para no encerrar al desarrollador
  if (!IS_PROD && input.source !== "admin_manual" && isLoopbackIp(ip)) {
    return false;
  }

  const expiresAt =
    typeof input.hours === "number" && input.hours > 0
      ? new Date(Date.now() + input.hours * 60 * 60 * 1000).toISOString()
      : null;

  await dbQuery(
    `INSERT INTO blocked_ips (
       ip_address, reason, source, country_code, hit_count, expires_at, created_by
     ) VALUES ($1, $2, $3, $4, 1, $5, $6)
     ON CONFLICT (ip_address) DO UPDATE SET
       reason = EXCLUDED.reason,
       source = EXCLUDED.source,
       country_code = COALESCE(EXCLUDED.country_code, blocked_ips.country_code),
       hit_count = blocked_ips.hit_count + 1,
       expires_at = EXCLUDED.expires_at,
       created_by = EXCLUDED.created_by`,
    [
      ip,
      input.reason.slice(0, 220),
      input.source,
      input.countryCode ?? null,
      expiresAt,
      input.createdBy ?? "system",
    ]
  );

  return true;
}

export async function banDeviceHash(input: {
  deviceHash: string;
  kind: "cookie_device" | "fingerprint";
  reason: string;
  lastIp?: string | null;
  userAgent?: string | null;
  hours?: number | null;
  createdBy?: string;
}): Promise<boolean> {
  const hash = input.deviceHash.trim().toLowerCase();
  if (!/^[a-f0-9]{16,128}$/.test(hash)) return false;

  const expiresAt =
    typeof input.hours === "number" && input.hours > 0
      ? new Date(Date.now() + input.hours * 60 * 60 * 1000).toISOString()
      : null;

  await dbQuery(
    `INSERT INTO blocked_devices (
       device_hash, kind, reason, last_ip, user_agent, hit_count, expires_at, created_by
     ) VALUES ($1, $2, $3, $4, $5, 1, $6, $7)
     ON CONFLICT (device_hash) DO UPDATE SET
       reason = EXCLUDED.reason,
       last_ip = COALESCE(EXCLUDED.last_ip, blocked_devices.last_ip),
       user_agent = COALESCE(EXCLUDED.user_agent, blocked_devices.user_agent),
       hit_count = blocked_devices.hit_count + 1,
       expires_at = EXCLUDED.expires_at,
       created_by = EXCLUDED.created_by`,
    [
      hash,
      input.kind,
      input.reason.slice(0, 220),
      input.lastIp ?? null,
      input.userAgent ? input.userAgent.slice(0, 220) : null,
      expiresAt,
      input.createdBy ?? "system",
    ]
  );

  return true;
}

export async function checkRequestBlockedInDb(
  request: Request,
  clientFingerprintHash?: string
): Promise<
  | { blocked: false }
  | { blocked: true; reason: string; matchType: "ip" | "device" }
> {
  const meta = getRequestMeta(request);
  const cookieStore = await cookies();
  const deviceBanCookie = cookieStore.get(DEVICE_BAN_COOKIE)?.value;
  const deviceIdCookie = cookieStore.get(DEVICE_ID_COOKIE)?.value;

  if (deviceBanCookie) {
    return {
      blocked: true,
      reason: "Este dispositivo tiene restringido el acceso por seguridad.",
      matchType: "device",
    };
  }

  // 1. Verificar IP bloqueada en Neon
  if (IS_PROD || !isLoopbackIp(meta.ipAddress)) {
    const ipRes = await dbQuery<{ reason: string }>(
      `SELECT reason FROM blocked_ips
       WHERE ip_address = $1
         AND (expires_at IS NULL OR expires_at > NOW())
       LIMIT 1`,
      [meta.ipAddress]
    );
    if (ipRes.rows[0]) {
      dbQuery(
        "UPDATE blocked_ips SET hit_count = hit_count + 1 WHERE ip_address = $1",
        [meta.ipAddress]
      ).catch(() => {});
      return {
        blocked: true,
        reason: ipRes.rows[0].reason,
        matchType: "ip",
      };
    }
  }

  // 2. Verificar huella de dispositivo o device_id en Neon
  const candidateHashes: string[] = [];
  if (
    clientFingerprintHash &&
    /^[a-f0-9]{16,128}$/i.test(clientFingerprintHash.trim())
  ) {
    candidateHashes.push(clientFingerprintHash.trim().toLowerCase());
  }
  if (deviceIdCookie) {
    candidateHashes.push(sha256Hex(deviceIdCookie));
  }

  if (candidateHashes.length > 0) {
    const devRes = await dbQuery<{ device_hash: string; reason: string }>(
      `SELECT device_hash, reason FROM blocked_devices
       WHERE device_hash = ANY($1::text[])
         AND (expires_at IS NULL OR expires_at > NOW())
       LIMIT 1`,
      [candidateHashes]
    );
    if (devRes.rows[0]) {
      dbQuery(
        "UPDATE blocked_devices SET hit_count = hit_count + 1, last_ip = $2 WHERE device_hash = $1",
        [devRes.rows[0].device_hash, meta.ipAddress]
      ).catch(() => {});
      return {
        blocked: true,
        reason: devRes.rows[0].reason,
        matchType: "device",
      };
    }
  }

  return { blocked: false };
}

export async function unbanIpAddress(
  ipAddress: string,
  adminEmail: string,
  meta: { ipAddress: string; userAgent: string }
): Promise<boolean> {
  const res = await dbQuery("DELETE FROM blocked_ips WHERE ip_address = $1", [
    ipAddress.trim(),
  ]);
  if ((res.rowCount ?? 0) > 0) {
    await logSecurityEvent({
      eventType: "IP_UNBANNED",
      severity: "INFO",
      actor: `admin:${adminEmail}`,
      ...meta,
      details: { unbannedIp: ipAddress.trim() },
    });
    return true;
  }
  return false;
}

export async function unbanDeviceHash(
  deviceHash: string,
  adminEmail: string,
  meta: { ipAddress: string; userAgent: string }
): Promise<boolean> {
  const res = await dbQuery(
    "DELETE FROM blocked_devices WHERE device_hash = $1",
    [deviceHash.trim().toLowerCase()]
  );
  if ((res.rowCount ?? 0) > 0) {
    await logSecurityEvent({
      eventType: "DEVICE_UNBANNED",
      severity: "INFO",
      actor: `admin:${adminEmail}`,
      ...meta,
      details: { deviceHash: deviceHash.trim().slice(0, 16) },
    });
    return true;
  }
  return false;
}

export async function listBlockedIps(limit = 50): Promise<BlockedIpRecord[]> {
  const res = await dbQuery<{
    ip_address: string;
    reason: string;
    source: BlockedIpRecord["source"];
    country_code: string | null;
    hit_count: number;
    expires_at: Date | null;
    created_by: string;
    created_at: Date;
  }>(
    `SELECT * FROM blocked_ips
     WHERE expires_at IS NULL OR expires_at > NOW()
     ORDER BY updated_at DESC
     LIMIT $1`,
    [limit]
  );

  return res.rows.map((r) => ({
    ipAddress: r.ip_address,
    reason: r.reason,
    source: r.source,
    countryCode: r.country_code,
    hitCount: r.hit_count,
    expiresAt: r.expires_at ? r.expires_at.toISOString() : null,
    createdBy: r.created_by,
    createdAt: r.created_at.toISOString(),
  }));
}

export async function listBlockedDevices(
  limit = 50
): Promise<BlockedDeviceRecord[]> {
  const res = await dbQuery<{
    device_hash: string;
    kind: BlockedDeviceRecord["kind"];
    reason: string;
    last_ip: string | null;
    user_agent: string | null;
    hit_count: number;
    expires_at: Date | null;
    created_by: string;
    created_at: Date;
  }>(
    `SELECT * FROM blocked_devices
     WHERE expires_at IS NULL OR expires_at > NOW()
     ORDER BY updated_at DESC
     LIMIT $1`,
    [limit]
  );

  return res.rows.map((r) => ({
    deviceHash: r.device_hash,
    kind: r.kind,
    reason: r.reason,
    lastIp: r.last_ip,
    userAgent: r.user_agent,
    hitCount: r.hit_count,
    expiresAt: r.expires_at ? r.expires_at.toISOString() : null,
    createdBy: r.created_by,
    createdAt: r.created_at.toISOString(),
  }));
}
