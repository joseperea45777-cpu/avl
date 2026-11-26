import { dbQuery } from "@/lib/db";
import type {
  LivePresenceSummary,
  SessionPresenceInfo,
} from "@/types/gateway";

const ONLINE_WINDOW_SECONDS = 30;

function sanitizeVisitorId(raw: string): string | null {
  const clean = raw.trim().replace(/[^a-zA-Z0-9_\-]/g, "");
  if (clean.length < 8 || clean.length > 80) return null;
  return clean;
}

function sanitizePath(raw?: string | null): string {
  const clean = String(raw || "/").trim();
  if (!clean.startsWith("/")) return "/";
  return clean.slice(0, 180);
}

/**
 * Registra o actualiza el latido en vivo de un visitante (Portal Aval o Checkout).
 */
export async function recordVisitorHeartbeat(input: {
  visitorId: string;
  appSurface: "portal" | "checkout";
  currentPath?: string | null;
  sessionId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}): Promise<boolean> {
  const visitorId = sanitizeVisitorId(input.visitorId);
  if (!visitorId) return false;

  const surface = input.appSurface === "portal" ? "portal" : "checkout";
  const path = sanitizePath(input.currentPath);
  const rawSessionId = input.sessionId?.trim().slice(0, 64) || null;

  // Limpieza oportunista de registros viejos (> 48h) sin bloquear el heartbeat
  if (Math.random() < 0.05) {
    void dbQuery(
      `DELETE FROM live_visitors WHERE last_seen_at < NOW() - INTERVAL '48 hours'`
    ).catch(() => {});
  }

  await dbQuery(
    `INSERT INTO live_visitors (
       visitor_id, app_surface, current_path, session_id, ip_address, user_agent,
       first_seen_at, last_seen_at, disconnected_at
     ) VALUES (
       $1,
       $2,
       $3,
       CASE
         WHEN $4::text IS NOT NULL AND EXISTS (
           SELECT 1 FROM checkout_sessions WHERE session_id = $4::text
         ) THEN $4::text
         ELSE NULL
       END,
       $5,
       $6,
       NOW(),
       NOW(),
       NULL
     )
     ON CONFLICT (visitor_id) DO UPDATE SET
       app_surface = EXCLUDED.app_surface,
       current_path = EXCLUDED.current_path,
       session_id = EXCLUDED.session_id,
       ip_address = EXCLUDED.ip_address,
       user_agent = EXCLUDED.user_agent,
       last_seen_at = NOW(),
       disconnected_at = NULL`,
    [
      visitorId,
      surface,
      path,
      rawSessionId,
      input.ipAddress?.slice(0, 80) || null,
      input.userAgent?.slice(0, 220) || null,
    ]
  );

  return true;
}

/**
 * Marca un visitante como Offline al instante (disparado con navigator.sendBeacon al cerrar pestaña).
 */
export async function markVisitorOffline(rawVisitorId: string): Promise<void> {
  const visitorId = sanitizeVisitorId(rawVisitorId);
  if (!visitorId) return;

  await dbQuery(
    `UPDATE live_visitors
     SET disconnected_at = NOW()
     WHERE visitor_id = $1`,
    [visitorId]
  );
}

/**
 * Resumen global en tiempo real de usuarios Online vs Offline (últimas 24h)
 * en todo el proyecto (Portal Aval + Pasarela work/).
 */
export async function getLivePresenceSummary(): Promise<LivePresenceSummary> {
  const res = await dbQuery<{
    online_total: number;
    online_portal: number;
    online_checkout: number;
    offline_recent: number;
    total_24h: number;
  }>(
    `SELECT
       COUNT(*) FILTER (
         WHERE disconnected_at IS NULL
           AND last_seen_at >= NOW() - ($1::int * INTERVAL '1 second')
       )::int AS online_total,
       COUNT(*) FILTER (
         WHERE app_surface = 'portal'
           AND disconnected_at IS NULL
           AND last_seen_at >= NOW() - ($1::int * INTERVAL '1 second')
       )::int AS online_portal,
       COUNT(*) FILTER (
         WHERE app_surface = 'checkout'
           AND disconnected_at IS NULL
           AND last_seen_at >= NOW() - ($1::int * INTERVAL '1 second')
       )::int AS online_checkout,
       COUNT(*) FILTER (
         WHERE disconnected_at IS NOT NULL
            OR last_seen_at < NOW() - ($1::int * INTERVAL '1 second')
       )::int AS offline_recent,
       COUNT(*)::int AS total_24h
     FROM live_visitors
     WHERE last_seen_at >= NOW() - INTERVAL '24 hours'`,
    [ONLINE_WINDOW_SECONDS]
  );

  const row = res.rows[0];
  return {
    onlineTotal: Number(row?.online_total ?? 0),
    onlinePortal: Number(row?.online_portal ?? 0),
    onlineCheckout: Number(row?.online_checkout ?? 0),
    offlineRecent: Number(row?.offline_recent ?? 0),
    totalVisitors24h: Number(row?.total_24h ?? 0),
  };
}

/**
 * Obtiene el estado Online/Offline de cada sesión de checkout listada en /admin.
 */
export async function getSessionPresenceMap(
  sessionIds: string[]
): Promise<Map<string, SessionPresenceInfo>> {
  const map = new Map<string, SessionPresenceInfo>();
  if (sessionIds.length === 0) return map;

  const res = await dbQuery<{
    session_id: string;
    is_online: boolean;
    last_seen_at: Date;
    app_surface: "portal" | "checkout";
    current_path: string;
  }>(
    `SELECT DISTINCT ON (session_id)
       session_id,
       (disconnected_at IS NULL AND last_seen_at >= NOW() - ($2::int * INTERVAL '1 second')) AS is_online,
       last_seen_at,
       app_surface,
       current_path
     FROM live_visitors
     WHERE session_id = ANY($1::text[])
     ORDER BY
       session_id,
       (disconnected_at IS NULL AND last_seen_at >= NOW() - ($2::int * INTERVAL '1 second')) DESC,
       last_seen_at DESC`,
    [sessionIds, ONLINE_WINDOW_SECONDS]
  );

  for (const row of res.rows) {
    map.set(row.session_id, {
      isOnline: Boolean(row.is_online),
      lastSeenAt: row.last_seen_at.toISOString(),
      surface: row.app_surface,
      currentPath: row.current_path,
    });
  }

  return map;
}
