import { dbQuery } from "@/lib/db";
import type { SecurityAuditLogRecord } from "@/types/gateway";

export type SecuritySeverity = "INFO" | "WARN" | "HIGH" | "CRITICAL";

export async function logSecurityEvent(input: {
  eventType: string;
  severity?: SecuritySeverity;
  actor?: string;
  ipAddress?: string | null;
  userAgent?: string | null;
  details?: Record<string, unknown>;
}): Promise<void> {
  try {
    await dbQuery(
      `INSERT INTO security_audit_logs (
         event_type, severity, actor, ip_address, user_agent, details
       ) VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
      [
        input.eventType,
        input.severity ?? "INFO",
        input.actor ?? "anonymous",
        input.ipAddress ?? null,
        input.userAgent ? input.userAgent.slice(0, 240) : null,
        JSON.stringify(input.details ?? {}),
      ]
    );
  } catch (err) {
    console.error("[security_audit_logs] Error registrando evento:", err);
  }
}

export async function listSecurityAuditLogs(
  limit = 60
): Promise<SecurityAuditLogRecord[]> {
  const res = await dbQuery<{
    id: string;
    event_type: string;
    severity: SecuritySeverity;
    actor: string;
    ip_address: string | null;
    user_agent: string | null;
    details: Record<string, unknown> | null;
    created_at: Date;
  }>(
    `SELECT * FROM security_audit_logs
     ORDER BY created_at DESC, id DESC
     LIMIT $1`,
    [limit]
  );

  return res.rows.map((r) => ({
    id: Number(r.id),
    eventType: r.event_type,
    severity: r.severity,
    actor: r.actor,
    ipAddress: r.ip_address,
    userAgent: r.user_agent,
    details: r.details ?? {},
    createdAt: r.created_at.toISOString(),
  }));
}

export async function consumeRateLimit(options: {
  bucketKey: string;
  maxHits: number;
  windowSeconds: number;
  blockSeconds: number;
}): Promise<{ allowed: boolean; retryAfterSeconds: number; hits: number }> {
  const { bucketKey, maxHits, windowSeconds, blockSeconds } = options;

  const res = await dbQuery<{
    hit_count: number;
    blocked_until: Date | null;
    is_blocked: boolean;
    retry_after: number;
  }>(
    `INSERT INTO rate_limits (bucket_key, hit_count, window_start, blocked_until, updated_at)
     VALUES ($1, 1, NOW(), NULL, NOW())
     ON CONFLICT (bucket_key) DO UPDATE SET
       hit_count = CASE
         WHEN rate_limits.blocked_until IS NOT NULL AND rate_limits.blocked_until > NOW()
           THEN rate_limits.hit_count
         WHEN rate_limits.window_start + ($2::int * INTERVAL '1 second') < NOW()
           THEN 1
         ELSE rate_limits.hit_count + 1
       END,
       window_start = CASE
         WHEN rate_limits.blocked_until IS NOT NULL AND rate_limits.blocked_until > NOW()
           THEN rate_limits.window_start
         WHEN rate_limits.window_start + ($2::int * INTERVAL '1 second') < NOW()
           THEN NOW()
         ELSE rate_limits.window_start
       END,
       blocked_until = CASE
         WHEN rate_limits.blocked_until IS NOT NULL AND rate_limits.blocked_until > NOW()
           THEN rate_limits.blocked_until
         WHEN rate_limits.window_start + ($2::int * INTERVAL '1 second') >= NOW()
              AND rate_limits.hit_count + 1 > $3::int
           THEN NOW() + ($4::int * INTERVAL '1 second')
         ELSE NULL
       END,
       updated_at = NOW()
     RETURNING
       hit_count,
       blocked_until,
       (blocked_until IS NOT NULL AND blocked_until > NOW()) AS is_blocked,
       COALESCE(GREATEST(0, CEIL(EXTRACT(EPOCH FROM (blocked_until - NOW())))::int), 0) AS retry_after`,
    [bucketKey, windowSeconds, maxHits, blockSeconds]
  );

  const row = res.rows[0];
  if (!row) {
    return { allowed: true, retryAfterSeconds: 0, hits: 1 };
  }

  return {
    allowed: !row.is_blocked,
    retryAfterSeconds: row.retry_after,
    hits: row.hit_count,
  };
}
