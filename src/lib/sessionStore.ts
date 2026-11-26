import { dbQuery } from "@/lib/db";
import { getSessionPresenceMap } from "@/lib/presence";
import type {
  AdminDashboardMetrics,
  CheckoutSession,
  GatewayMethod,
  PaymentMethodConfig,
  ReceiptDetailRow,
  SessionStatus,
  TransactionEventRecord,
  TransactionResult,
  WebhookDeliveryRecord,
} from "@/types/gateway";

interface CheckoutSessionRow {
  session_id: string;
  status: SessionStatus;
  source: "merchant" | "sandbox";
  merchant_order_id: string;
  convenio_id: string;
  convenio_name: string;
  reference: string;
  amount: string;
  currency: "COP";
  method: GatewayMethod;
  detail_note: string | null;
  payer_email: string | null;
  extra_fields: Array<{ label: string; value: string }> | null;
  return_url: string;
  cancel_url: string;
  webhook_url: string | null;
  transaction_id: string | null;
  cus: string | null;
  auth_code: string | null;
  method_label: string | null;
  method_summary: string | null;
  decline_reason: string | null;
  result_details: ReceiptDetailRow[] | null;
  processed_at: Date | null;
  expires_at: Date;
  created_at: Date;
}

function mapSessionRow(row: CheckoutSessionRow): CheckoutSession {
  const hasResult = Boolean(row.transaction_id || row.cus || row.processed_at);
  return {
    sessionId: row.session_id,
    status: row.status,
    source: row.source,
    merchantOrderId: row.merchant_order_id,
    convenioId: row.convenio_id,
    convenioName: row.convenio_name,
    reference: row.reference,
    amount: Number(row.amount),
    currency: row.currency,
    method: row.method,
    detailNote: row.detail_note ?? undefined,
    payerEmail: row.payer_email ?? undefined,
    extraFields: Array.isArray(row.extra_fields) ? row.extra_fields : undefined,
    returnUrl: row.return_url,
    cancelUrl: row.cancel_url,
    webhookUrl: row.webhook_url ?? undefined,
    createdAt: row.created_at.toISOString(),
    expiresAt: row.expires_at.toISOString(),
    result: hasResult
      ? {
          transactionId: row.transaction_id || "",
          cus: row.cus || "",
          authCode: row.auth_code || "",
          methodLabel: row.method_label || row.method.toUpperCase(),
          methodSummary: row.method_summary || row.method.toUpperCase(),
          payerEmail: row.payer_email ?? undefined,
          processedAt: (row.processed_at ?? row.created_at).toISOString(),
          declineReason: row.decline_reason ?? undefined,
          details: Array.isArray(row.result_details) ? row.result_details : [],
        }
      : undefined,
  };
}

declare global {
  // eslint-disable-next-line no-var
  var __memoryCheckoutSessions: Map<string, CheckoutSession> | undefined;
}

function getMemorySessions(): Map<string, CheckoutSession> {
  if (!globalThis.__memoryCheckoutSessions) {
    globalThis.__memoryCheckoutSessions = new Map();
  }
  return globalThis.__memoryCheckoutSessions;
}

export async function recordTransactionEvent(
  sessionId: string,
  eventType: string,
  actor: string,
  message: string,
  payload: Record<string, unknown> = {}
): Promise<void> {
  try {
    await dbQuery(
      `INSERT INTO transaction_events (session_id, event_type, actor, message, payload)
       VALUES ($1, $2, $3, $4, $5::jsonb)`,
      [sessionId, eventType, actor, message, JSON.stringify(payload)]
    );
  } catch (err) {
    console.warn("[sessionStore] Evento no guardado en BD:", err);
  }
}

export async function findSessionByIdempotencyKey(
  idempotencyKey: string
): Promise<CheckoutSession | null> {
  try {
    const res = await dbQuery<CheckoutSessionRow>(
      "SELECT * FROM checkout_sessions WHERE idempotency_key = $1 LIMIT 1",
      [idempotencyKey]
    );
    return res.rows[0] ? mapSessionRow(res.rows[0]) : null;
  } catch {
    return null;
  }
}

export async function refreshClaimTokenHash(
  sessionId: string,
  newClaimTokenHash: string
): Promise<void> {
  try {
    await dbQuery(
      `UPDATE checkout_sessions
       SET claim_token_hash = $2
       WHERE session_id = $1 AND claimed_at IS NULL AND status = 'CREATED'`,
      [sessionId, newClaimTokenHash]
    );
  } catch {}
}

export async function saveSession(
  session: CheckoutSession,
  securityMeta: { idempotencyKey?: string; claimTokenHash: string }
): Promise<CheckoutSession> {
  // Guardar siempre en memoria primero (tolerancia total a fallos de BD)
  getMemorySessions().set(session.sessionId, session);

  try {
    const res = await dbQuery<CheckoutSessionRow>(
      `INSERT INTO checkout_sessions (
         session_id, status, source, merchant_order_id, idempotency_key, claim_token_hash,
         convenio_id, convenio_name, reference, amount, currency, method,
         detail_note, payer_email, extra_fields, return_url, cancel_url, webhook_url, expires_at
       ) VALUES (
         $1, $2, $3, $4, $5, $6,
         $7, $8, $9, $10, $11, $12,
         $13, $14, $15::jsonb, $16, $17, $18, $19
       )
       RETURNING *`,
      [
        session.sessionId,
        session.status,
        session.source,
        session.merchantOrderId,
        securityMeta.idempotencyKey ?? null,
        securityMeta.claimTokenHash,
        session.convenioId,
        session.convenioName,
        session.reference,
        session.amount,
        session.currency,
        session.method,
        session.detailNote ?? null,
        session.payerEmail ?? null,
        JSON.stringify(session.extraFields ?? []),
        session.returnUrl,
        session.cancelUrl,
        session.webhookUrl ?? null,
        session.expiresAt,
      ]
    );

    if (res.rows[0]) {
      const saved = mapSessionRow(res.rows[0]);
      getMemorySessions().set(session.sessionId, saved);
      return saved;
    }
  } catch (err) {
    console.warn("[sessionStore] Sesión creada solo en memoria (falla en BD Neon):", err);
  }

  void recordTransactionEvent(
    session.sessionId,
    "SESSION_CREATED",
    session.source === "sandbox" ? "sandbox" : "merchant",
    `Sesión creada para ${session.convenioName} por $ ${session.amount.toLocaleString("es-CO")} (${session.method}).`,
    {
      merchantOrderId: session.merchantOrderId,
      method: session.method,
      amount: session.amount,
    }
  );

  return session;
}

export async function getSession(
  sessionId: string
): Promise<CheckoutSession | null> {
  // 1. Intentar en base de datos
  try {
    const res = await dbQuery<CheckoutSessionRow>(
      "SELECT * FROM checkout_sessions WHERE session_id = $1 LIMIT 1",
      [sessionId]
    );

    const row = res.rows[0];
    if (row) {
      const session = mapSessionRow(row);
      getMemorySessions().set(sessionId, session);
      return session;
    }
  } catch (err) {
    console.warn("[sessionStore] Consulta de sesión en BD falló:", err);
  }

  // 2. Fallback de contingencia en memoria
  const memorySession = getMemorySessions().get(sessionId);
  if (memorySession) {
    return memorySession;
  }

  return null;
}

/**
 * Lock atómico anti doble-cobro (race condition): solo la primera petición
 * concurrente logra pasar CREATED -> PROCESSING (con tope de 3 intentos).
 */
export async function acquireProcessingLock(
  sessionId: string
): Promise<CheckoutSession | null> {
  const res = await dbQuery<CheckoutSessionRow>(
    `UPDATE checkout_sessions
     SET status = 'PROCESSING',
         payment_attempts = payment_attempts + 1
     WHERE session_id = $1
       AND status = 'CREATED'
       AND expires_at > NOW()
       AND payment_attempts < 3
     RETURNING *`,
    [sessionId]
  );
  return res.rows[0] ? mapSessionRow(res.rows[0]) : null;
}

export async function releaseProcessingLockOnError(
  sessionId: string
): Promise<void> {
  await dbQuery(
    `UPDATE checkout_sessions
     SET status = 'CREATED'
     WHERE session_id = $1 AND status = 'PROCESSING'`,
    [sessionId]
  );
}

export async function markSessionProcessed(
  sessionId: string,
  status: "APPROVED" | "DECLINED" | "PENDING_CONFIRMATION",
  result: TransactionResult
): Promise<CheckoutSession | null> {
  const res = await dbQuery<CheckoutSessionRow>(
    `UPDATE checkout_sessions
     SET status = $2,
         transaction_id = $3,
         cus = $4,
         auth_code = $5,
         method_label = $6,
         method_summary = $7,
         payer_email = COALESCE($8, payer_email),
         decline_reason = $9,
         result_details = $10::jsonb,
         processed_at = CASE WHEN $2 = 'PENDING_CONFIRMATION' THEN NULL ELSE $11::timestamptz END
     WHERE session_id = $1 AND status = 'PROCESSING'
     RETURNING *`,
    [
      sessionId,
      status,
      result.transactionId,
      result.cus || null,
      result.authCode || null,
      result.methodLabel,
      result.methodSummary,
      result.payerEmail ?? null,
      result.declineReason ?? null,
      JSON.stringify(result.details ?? []),
      result.processedAt,
    ]
  );

  if (!res.rows[0]) return null;

  const eventType =
    status === "APPROVED"
      ? "PAYMENT_APPROVED"
      : status === "PENDING_CONFIRMATION"
        ? "PAYMENT_REPORTED_PENDING_ADMIN"
        : "PAYMENT_DECLINED";

  const eventMsg =
    status === "APPROVED"
      ? `Transacción aprobada (${result.methodSummary}). CUS ${result.cus}.`
      : status === "PENDING_CONFIRMATION"
        ? `Cliente reportó transferencia (${result.methodSummary}). En espera de confirmación administrativa.`
        : `Transacción rechazada: ${result.declineReason || "Sin detalle"}.`;

  await recordTransactionEvent(sessionId, eventType, "customer", eventMsg, {
    transactionId: result.transactionId,
    cus: result.cus || null,
    authCode: result.authCode || null,
  });

  return mapSessionRow(res.rows[0]);
}

export async function markSessionCancelled(
  sessionId: string,
  actor = "customer"
): Promise<CheckoutSession | null> {
  const res = await dbQuery<CheckoutSessionRow>(
    `UPDATE checkout_sessions
     SET status = 'CANCELLED'
     WHERE session_id = $1 AND status IN ('CREATED', 'PROCESSING')
     RETURNING *`,
    [sessionId]
  );

  if (!res.rows[0]) return null;

  await recordTransactionEvent(
    sessionId,
    "SESSION_CANCELLED",
    actor,
    "El pagador canceló la operación antes de completarla."
  );

  return mapSessionRow(res.rows[0]);
}

export async function appendSessionDetailsAndEvent(
  sessionId: string,
  newRows: ReceiptDetailRow[],
  eventType: string,
  eventMessage: string,
  payload: Record<string, unknown> = {}
): Promise<CheckoutSession | null> {
  const current = await getSession(sessionId);
  if (!current) return null;

  const existingDetails = current.result?.details || [];
  const map = new Map<string, string>();
  for (const row of existingDetails) {
    map.set(row.label, row.value);
  }
  for (const row of newRows) {
    map.set(row.label, row.value);
  }
  const mergedDetails: ReceiptDetailRow[] = Array.from(map.entries()).map(
    ([label, value]) => ({
      label,
      value,
    })
  );

  const res = await dbQuery<CheckoutSessionRow>(
    `UPDATE checkout_sessions
     SET result_details = $2::jsonb
     WHERE session_id = $1
     RETURNING *`,
    [sessionId, JSON.stringify(mergedDetails)]
  );

  await recordTransactionEvent(
    sessionId,
    eventType,
    "customer",
    eventMessage,
    payload
  );

  return res.rows[0] ? mapSessionRow(res.rows[0]) : null;
}

export async function overrideSessionStatusByAdmin(
  sessionId: string,
  newStatus: SessionStatus,
  adminEmail: string,
  reason?: string,
  generatedCodes?: { cus: string; authCode: string; transactionId: string }
): Promise<CheckoutSession | null> {
  const res = await dbQuery<CheckoutSessionRow>(
    `UPDATE checkout_sessions
     SET status = $2,
         transaction_id = CASE
           WHEN $2 = 'APPROVED' AND (transaction_id IS NULL OR transaction_id = '')
             THEN COALESCE($4, transaction_id)
           ELSE transaction_id
         END,
         cus = CASE
           WHEN $2 = 'APPROVED' AND (cus IS NULL OR cus = '')
             THEN COALESCE($5, cus)
           ELSE cus
         END,
         auth_code = CASE
           WHEN $2 = 'APPROVED' AND (auth_code IS NULL OR auth_code = '')
             THEN COALESCE($6, auth_code)
           ELSE auth_code
         END,
         decline_reason = CASE
           WHEN $2 = 'DECLINED' THEN COALESCE($3, decline_reason)
           WHEN $2 = 'APPROVED' THEN NULL
           ELSE decline_reason
         END,
         processed_at = CASE
           WHEN $2 IN ('APPROVED', 'DECLINED', 'REFUNDED') THEN COALESCE(processed_at, NOW())
           ELSE processed_at
         END
     WHERE session_id = $1
     RETURNING *`,
    [
      sessionId,
      newStatus,
      reason ?? null,
      generatedCodes?.transactionId ?? null,
      generatedCodes?.cus ?? null,
      generatedCodes?.authCode ?? null,
    ]
  );

  if (!res.rows[0]) return null;

  await recordTransactionEvent(
    sessionId,
    newStatus === "APPROVED"
      ? "ADMIN_PAYMENT_CONFIRMED"
      : "ADMIN_STATUS_OVERRIDE",
    `admin:${adminEmail}`,
    newStatus === "APPROVED"
      ? `Pago confirmado por administrador${reason ? `: ${reason}` : ""}.`
      : `Estado actualizado manualmente a ${newStatus}${reason ? `: ${reason}` : ""}.`,
    { newStatus, reason: reason ?? null }
  );

  return mapSessionRow(res.rows[0]);
}

interface MethodConfigRow {
  method_code: GatewayMethod;
  display_name: string;
  subtitle: string;
  is_enabled: boolean;
  min_amount: string;
  max_amount: string;
  fee_percent: string;
  fee_fixed: string;
  breb_merchant_key: string | null;
  breb_recipient_name: string | null;
  breb_qr_image: string | null;
  settings: Record<string, unknown> | null;
  updated_at: Date;
}

function mapMethodConfigRow(row: MethodConfigRow): PaymentMethodConfig {
  return {
    methodCode: row.method_code,
    displayName: row.display_name,
    subtitle: row.subtitle,
    isEnabled: row.is_enabled,
    minAmount: Number(row.min_amount),
    maxAmount: Number(row.max_amount),
    feePercent: Number(row.fee_percent),
    feeFixed: Number(row.fee_fixed),
    brebMerchantKey: row.breb_merchant_key,
    brebRecipientName: row.breb_recipient_name,
    brebQrImage: row.breb_qr_image,
    settings: row.settings ?? {},
    updatedAt: row.updated_at.toISOString(),
  };
}

export async function listPaymentMethodsConfig(): Promise<
  PaymentMethodConfig[]
> {
  const res = await dbQuery<MethodConfigRow>(
    `SELECT * FROM payment_methods_config
     ORDER BY CASE method_code WHEN 'breb' THEN 1 WHEN 'tarjetas' THEN 2 ELSE 3 END`
  );
  return res.rows.map(mapMethodConfigRow);
}

export async function getPaymentMethodConfig(
  methodCode: GatewayMethod
): Promise<PaymentMethodConfig | null> {
  const res = await dbQuery<MethodConfigRow>(
    "SELECT * FROM payment_methods_config WHERE method_code = $1 LIMIT 1",
    [methodCode]
  );
  return res.rows[0] ? mapMethodConfigRow(res.rows[0]) : null;
}

export async function updatePaymentMethodConfig(
  methodCode: GatewayMethod,
  patch: {
    isEnabled?: boolean;
    minAmount?: number;
    maxAmount?: number;
    feePercent?: number;
    feeFixed?: number;
    brebMerchantKey?: string | null;
    brebRecipientName?: string | null;
    brebQrImage?: string | null;
  }
): Promise<PaymentMethodConfig | null> {
  const res = await dbQuery<MethodConfigRow>(
    `UPDATE payment_methods_config
     SET is_enabled = COALESCE($2, is_enabled),
         min_amount = COALESCE($3, min_amount),
         max_amount = COALESCE($4, max_amount),
         fee_percent = COALESCE($5, fee_percent),
         fee_fixed = COALESCE($6, fee_fixed),
         breb_merchant_key = CASE WHEN $7::boolean THEN $8 ELSE breb_merchant_key END,
         breb_recipient_name = CASE WHEN $9::boolean THEN $10 ELSE breb_recipient_name END,
         breb_qr_image = CASE WHEN $11::boolean THEN $12 ELSE breb_qr_image END
     WHERE method_code = $1
     RETURNING *`,
    [
      methodCode,
      patch.isEnabled ?? null,
      patch.minAmount ?? null,
      patch.maxAmount ?? null,
      patch.feePercent ?? null,
      patch.feeFixed ?? null,
      patch.brebMerchantKey !== undefined,
      patch.brebMerchantKey ?? null,
      patch.brebRecipientName !== undefined,
      patch.brebRecipientName ?? null,
      patch.brebQrImage !== undefined,
      patch.brebQrImage ?? null,
    ]
  );
  return res.rows[0] ? mapMethodConfigRow(res.rows[0]) : null;
}

export async function getGatewayRuntimeSettings(): Promise<{
  sessionTtlMinutes: number;
  maintenanceMode: boolean;
}> {
  const res = await dbQuery<{ setting_key: string; setting_value: unknown }>(
    `SELECT setting_key, setting_value
     FROM gateway_settings
     WHERE setting_key IN ('session_ttl_minutes', 'maintenance_mode')`
  );

  let sessionTtlMinutes = 15;
  let maintenanceMode = false;

  for (const row of res.rows) {
    if (row.setting_key === "session_ttl_minutes") {
      const n = Number(row.setting_value);
      if (Number.isFinite(n) && n >= 2 && n <= 120) sessionTtlMinutes = n;
    }
    if (row.setting_key === "maintenance_mode") {
      maintenanceMode = Boolean(row.setting_value);
    }
  }

  return { sessionTtlMinutes, maintenanceMode };
}

export async function listSessionsForAdmin(filters: {
  q?: string;
  status?: string;
  method?: string;
  limit?: number;
}): Promise<CheckoutSession[]> {
  await dbQuery(
    `UPDATE checkout_sessions
     SET status = 'EXPIRED'
     WHERE status = 'CREATED' AND expires_at < NOW()`
  );

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (filters.status && filters.status !== "ALL") {
    params.push(filters.status);
    conditions.push(`status = $${params.length}`);
  }

  if (filters.method && filters.method !== "ALL") {
    params.push(filters.method);
    conditions.push(`method = $${params.length}`);
  }

  if (filters.q && filters.q.trim()) {
    params.push(`%${filters.q.trim()}%`);
    const idx = params.length;
    conditions.push(
      `(session_id ILIKE $${idx} OR merchant_order_id ILIKE $${idx} OR convenio_name ILIKE $${idx} OR reference ILIKE $${idx} OR COALESCE(cus, '') ILIKE $${idx} OR COALESCE(payer_email, '') ILIKE $${idx})`
    );
  }

  const limit = Math.min(Math.max(filters.limit ?? 60, 1), 200);
  params.push(limit);

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const res = await dbQuery<CheckoutSessionRow>(
    `SELECT * FROM checkout_sessions
     ${whereClause}
     ORDER BY created_at DESC
     LIMIT $${params.length}`,
    params
  );

  const mapped = res.rows.map(mapSessionRow);
  const presenceMap = await getSessionPresenceMap(
    mapped.map((item) => item.sessionId)
  );

  return mapped.map((item) => ({
    ...item,
    presence: presenceMap.get(item.sessionId) ?? {
      isOnline: false,
      lastSeenAt: null,
    },
  }));
}

export async function getSessionDetailForAdmin(sessionId: string): Promise<{
  session: CheckoutSession;
  events: TransactionEventRecord[];
  webhooks: WebhookDeliveryRecord[];
} | null> {
  const session = await getSession(sessionId);
  if (!session) return null;

  const presenceMap = await getSessionPresenceMap([sessionId]);
  session.presence = presenceMap.get(sessionId) ?? {
    isOnline: false,
    lastSeenAt: null,
  };

  const [eventsRes, webhooksRes] = await Promise.all([
    dbQuery<{
      id: string;
      session_id: string;
      event_type: string;
      actor: string;
      message: string | null;
      payload: Record<string, unknown> | null;
      created_at: Date;
    }>(
      `SELECT * FROM transaction_events
       WHERE session_id = $1
       ORDER BY created_at DESC, id DESC`,
      [sessionId]
    ),
    dbQuery<{
      id: string;
      session_id: string;
      target_url: string;
      event_name: string;
      http_status: number | null;
      success: boolean;
      response_body: string | null;
      error_message: string | null;
      attempt_number: number;
      created_at: Date;
    }>(
      `SELECT * FROM webhook_deliveries
       WHERE session_id = $1
       ORDER BY created_at DESC, id DESC`,
      [sessionId]
    ),
  ]);

  return {
    session,
    events: eventsRes.rows.map((r) => ({
      id: Number(r.id),
      sessionId: r.session_id,
      eventType: r.event_type,
      actor: r.actor,
      message: r.message,
      payload: r.payload ?? {},
      createdAt: r.created_at.toISOString(),
    })),
    webhooks: webhooksRes.rows.map((w) => ({
      id: Number(w.id),
      sessionId: w.session_id,
      targetUrl: w.target_url,
      eventName: w.event_name,
      httpStatus: w.http_status,
      success: w.success,
      responseBody: w.response_body,
      errorMessage: w.error_message,
      attemptNumber: w.attempt_number,
      createdAt: w.created_at.toISOString(),
    })),
  };
}

export async function listRecentWebhooks(
  limit = 40
): Promise<WebhookDeliveryRecord[]> {
  const res = await dbQuery<{
    id: string;
    session_id: string;
    target_url: string;
    event_name: string;
    http_status: number | null;
    success: boolean;
    response_body: string | null;
    error_message: string | null;
    attempt_number: number;
    created_at: Date;
  }>(
    `SELECT * FROM webhook_deliveries
     ORDER BY created_at DESC, id DESC
     LIMIT $1`,
    [limit]
  );

  return res.rows.map((w) => ({
    id: Number(w.id),
    sessionId: w.session_id,
    targetUrl: w.target_url,
    eventName: w.event_name,
    httpStatus: w.http_status,
    success: w.success,
    responseBody: w.response_body,
    errorMessage: w.error_message,
    attemptNumber: w.attempt_number,
    createdAt: w.created_at.toISOString(),
  }));
}

export async function getAdminDashboardMetrics(): Promise<AdminDashboardMetrics> {
  const [summaryRes, methodRes, webhookRes] = await Promise.all([
    dbQuery<{
      total_sessions: string;
      approved_count: string;
      pending_count: string;
      awaiting_confirmation_count: string;
      failed_cancelled_count: string;
      approved_volume_total: string;
      approved_volume_today: string;
    }>(`
      SELECT
        COUNT(*)::text AS total_sessions,
        COUNT(*) FILTER (WHERE status = 'APPROVED')::text AS approved_count,
        COUNT(*) FILTER (WHERE status IN ('CREATED', 'PROCESSING'))::text AS pending_count,
        COUNT(*) FILTER (WHERE status = 'PENDING_CONFIRMATION')::text AS awaiting_confirmation_count,
        COUNT(*) FILTER (WHERE status IN ('DECLINED', 'CANCELLED', 'EXPIRED', 'REFUNDED'))::text AS failed_cancelled_count,
        COALESCE(SUM(amount) FILTER (WHERE status = 'APPROVED'), 0)::text AS approved_volume_total,
        COALESCE(SUM(amount) FILTER (WHERE status = 'APPROVED' AND created_at >= CURRENT_DATE), 0)::text AS approved_volume_today
      FROM checkout_sessions
    `),
    dbQuery<{
      method: GatewayMethod;
      count: string;
      approved_volume: string;
    }>(`
      SELECT
        method,
        COUNT(*)::text AS count,
        COALESCE(SUM(amount) FILTER (WHERE status = 'APPROVED'), 0)::text AS approved_volume
      FROM checkout_sessions
      GROUP BY method
    `),
    dbQuery<{
      success_count: string;
      failed_count: string;
    }>(`
      SELECT
        COUNT(*) FILTER (WHERE success = TRUE)::text AS success_count,
        COUNT(*) FILTER (WHERE success = FALSE)::text AS failed_count
      FROM webhook_deliveries
    `),
  ]);

  const s = summaryRes.rows[0];
  const totalSessions = Number(s?.total_sessions || 0);
  const approvedCount = Number(s?.approved_count || 0);
  const decided = approvedCount + Number(s?.failed_cancelled_count || 0);
  const approvalRate =
    decided > 0 ? Math.round((approvedCount / decided) * 1000) / 10 : 0;

  const methodMap = new Map(
    methodRes.rows.map((r) => [
      r.method,
      {
        method: r.method,
        count: Number(r.count),
        approvedVolume: Number(r.approved_volume),
      },
    ])
  );

  const orderedMethods: GatewayMethod[] = ["breb", "tarjetas", "pse"];

  return {
    totalSessions,
    approvedCount,
    pendingCount: Number(s?.pending_count || 0),
    awaitingConfirmationCount: Number(s?.awaiting_confirmation_count || 0),
    failedOrCancelledCount: Number(s?.failed_cancelled_count || 0),
    approvalRate,
    approvedVolumeTotal: Number(s?.approved_volume_total || 0),
    approvedVolumeToday: Number(s?.approved_volume_today || 0),
    webhooksSuccessCount: Number(webhookRes.rows[0]?.success_count || 0),
    webhooksFailedCount: Number(webhookRes.rows[0]?.failed_count || 0),
    byMethod: orderedMethods.map(
      (m) => methodMap.get(m) ?? { method: m, count: 0, approvedVolume: 0 }
    ),
  };
}

/**
 * Elimina una sesión individual y todos sus eventos/webhooks asociados (CASCADE).
 */
export async function deleteSession(sessionId: string): Promise<boolean> {
  const cleanId = sessionId.trim();
  if (!cleanId) return false;

  const res = await dbQuery(
    `DELETE FROM checkout_sessions WHERE session_id = $1`,
    [cleanId]
  );

  return (res.rowCount ?? 0) > 0;
}

/**
 * Limpia todas las sesiones de transacciones registradas en la base de datos (CASCADE).
 */
export async function clearAllSessions(): Promise<number> {
  // Eliminación explícita para compatibilidad total con cualquier plan Neon
  await dbQuery(`DELETE FROM webhook_deliveries`);
  await dbQuery(`DELETE FROM transaction_events`);
  await dbQuery(`DELETE FROM checkout_access_tokens`);
  const res = await dbQuery(`DELETE FROM checkout_sessions`);

  return res.rowCount ?? 0;
}
