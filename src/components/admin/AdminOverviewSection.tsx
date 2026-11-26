"use client";

import {
  formatDateTime,
  METHOD_META,
  STATUS_LABELS,
  type AdminSection,
} from "@/components/admin/adminUtils";
import { formatCop } from "@/lib/validators";
import type {
  AdminDashboardMetrics,
  BinCatalogStats,
  CheckoutSession,
  GatewayMethod,
  LivePresenceSummary,
} from "@/types/gateway";

interface AdminOverviewSectionProps {
  metrics: AdminDashboardMetrics;
  recentSessions: CheckoutSession[];
  binStats: BinCatalogStats;
  presenceSummary: LivePresenceSummary;
  highSeverityCount: number;
  blockedTotal: number;
  quickActionSessionId: string | null;
  selectedSessionId: string | null;
  onNavigateSection: (section: AdminSection) => void;
  onFilterTransactions: (filters: { status?: string; method?: string }) => void;
  onOpenDetail: (sessionId: string) => void;
  onQuickDecision: (
    sessionId: string,
    orderLabel: string,
    decision: "APPROVED" | "DECLINED"
  ) => void;
}

export default function AdminOverviewSection({
  metrics,
  recentSessions,
  binStats,
  presenceSummary,
  highSeverityCount,
  blockedTotal,
  quickActionSessionId,
  selectedSessionId,
  onNavigateSection,
  onFilterTransactions,
  onOpenDetail,
  onQuickDecision,
}: AdminOverviewSectionProps) {
  const totalVol = Math.max(metrics.approvedVolumeTotal, 1);

  return (
    <div className="adm-stack">
      {metrics.awaitingConfirmationCount > 0 && (
        <div className="adm-pending-banner" role="status" aria-live="polite">
          <div className="adm-pending-banner__text">
            <span className="adm-pulse-dot" aria-hidden="true" />
            <span>
              Tienes{" "}
              <strong>
                {metrics.awaitingConfirmationCount}{" "}
                {metrics.awaitingConfirmationCount === 1
                  ? "pago Bre-B esperando"
                  : "pagos Bre-B esperando"}
              </strong>{" "}
              confirmación administrativa.
            </span>
          </div>
          <button
            type="button"
            className="adm-btn-approve"
            onClick={() =>
              onFilterTransactions({
                status: "PENDING_CONFIRMATION",
                method: "ALL",
              })
            }
          >
            Revisar pendientes ({metrics.awaitingConfirmationCount})
          </button>
        </div>
      )}

      {/* KPIs principales */}
      <section className="adm-kpi-grid" aria-label="Indicadores principales">
        <article className="adm-kpi-card adm-kpi-card--hero">
          <span className="adm-kpi-card__label">Volumen aprobado total</span>
          <span className="adm-kpi-card__value">
            {formatCop(metrics.approvedVolumeTotal)}
          </span>
          <span className="adm-kpi-card__meta">
            Hoy: <strong>{formatCop(metrics.approvedVolumeToday)}</strong>
          </span>
        </article>

        <article className="adm-kpi-card">
          <span className="adm-kpi-card__label">Sesiones registradas</span>
          <span className="adm-kpi-card__value">{metrics.totalSessions}</span>
          <span className="adm-kpi-card__meta">
            {metrics.approvedCount} aprobadas ·{" "}
            {metrics.awaitingConfirmationCount} por confirmar ·{" "}
            {metrics.pendingCount} abiertas
          </span>
        </article>

        <article className="adm-kpi-card">
          <span className="adm-kpi-card__label">Tasa de aprobación</span>
          <span className="adm-kpi-card__value">{metrics.approvalRate}%</span>
          <span className="adm-kpi-card__meta">
            {metrics.failedOrCancelledCount} rechazadas / canceladas / expiradas
          </span>
        </article>

        <article className="adm-kpi-card">
          <span className="adm-kpi-card__label">Salud y Seguridad</span>
          <span className="adm-kpi-card__value">
            {highSeverityCount === 0
              ? "Estable"
              : `${highSeverityCount} alertas`}
          </span>
          <span className="adm-kpi-card__meta">
            Webhooks: {metrics.webhooksSuccessCount} ok ·{" "}
            {metrics.webhooksFailedCount} fallo · {blockedTotal} bloqueos
          </span>
        </article>
      </section>

      {/* Desglose por método + estado rápido de plataforma */}
      <div className="adm-overview-grid">
        <section className="adm-card" aria-label="Volumen por medio de pago">
          <div className="adm-card__head">
            <div>
              <h2 className="adm-card__title">Desglose por medio de pago</h2>
              <p className="adm-card__sub">
                Haz clic en un medio para filtrar sus transacciones al instante
              </p>
            </div>
            <button
              type="button"
              className="adm-link-btn"
              onClick={() => onNavigateSection("methods")}
            >
              Configurar medios →
            </button>
          </div>

          <div className="adm-method-bars">
            {metrics.byMethod.map((item) => {
              const meta = METHOD_META[item.method as GatewayMethod];
              const pct =
                metrics.approvedVolumeTotal > 0
                  ? Math.round((item.approvedVolume / totalVol) * 100)
                  : 0;
              return (
                <button
                  type="button"
                  key={item.method}
                  className="adm-method-row-card"
                  onClick={() =>
                    onFilterTransactions({ status: "ALL", method: item.method })
                  }
                >
                  <div className="adm-method-row-card__top">
                    <div className="adm-method-row-card__brand">
                      <img
                        src={meta.logo}
                        alt={meta.name}
                        className={meta.logoClass}
                      />
                      <span className="adm-cell-sub">
                        {item.count} {item.count === 1 ? "sesión" : "sesiones"}
                      </span>
                    </div>
                    <div className="adm-method-row-card__nums">
                      <strong>{formatCop(item.approvedVolume)}</strong>
                      <span>{pct}% del volumen</span>
                    </div>
                  </div>
                  <div className="adm-progress-track" aria-hidden="true">
                    <div
                      className={`adm-progress-fill adm-progress-fill--${item.method}`}
                      style={{ inlineSize: `${Math.max(pct, item.approvedVolume > 0 ? 4 : 0)}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="adm-card" aria-label="Accesos rápidos de plataforma">
          <div className="adm-card__head">
            <div>
              <h2 className="adm-card__title">Estado de la plataforma</h2>
              <p className="adm-card__sub">
                Resumen de catálogo BINs, webhooks y escudo perimetral
              </p>
            </div>
          </div>

          <div className="adm-quick-tiles">
            <button
              type="button"
              className="adm-quick-tile adm-quick-tile--online"
              onClick={() =>
                onFilterTransactions({ status: "ALL", method: "ALL" })
              }
            >
              <span className="adm-quick-tile__label">Usuarios en vivo</span>
              <strong className="adm-quick-tile__val">
                {presenceSummary.onlineTotal} en línea ·{" "}
                {presenceSummary.offlineRecent} offline
              </strong>
              <span className="adm-quick-tile__sub">
                {presenceSummary.onlinePortal} en portal ·{" "}
                {presenceSummary.onlineCheckout} en pasarela (24h:{" "}
                {presenceSummary.totalVisitors24h})
              </span>
            </button>

            <button
              type="button"
              className="adm-quick-tile"
              onClick={() => onNavigateSection("bins")}
            >
              <span className="adm-quick-tile__label">Base propia de BINs</span>
              <strong className="adm-quick-tile__val">
                {binStats.total.toLocaleString("es-CO")}
              </strong>
              <span className="adm-quick-tile__sub">
                {binStats.debit} débito · {binStats.credit} crédito ·{" "}
                {binStats.externalLearned} aprendidos
              </span>
            </button>

            <button
              type="button"
              className="adm-quick-tile"
              onClick={() => onNavigateSection("security")}
            >
              <span className="adm-quick-tile__label">Perímetro Solo CO</span>
              <strong className="adm-quick-tile__val">
                {blockedTotal} bloqueos
              </strong>
              <span className="adm-quick-tile__sub">
                Regla fija en middleware · {highSeverityCount} eventos altos
              </span>
            </button>

            <button
              type="button"
              className="adm-quick-tile"
              onClick={() => onNavigateSection("webhooks")}
            >
              <span className="adm-quick-tile__label">Entregas Webhook</span>
              <strong className="adm-quick-tile__val">
                {metrics.webhooksSuccessCount} exitosas
              </strong>
              <span className="adm-quick-tile__sub">
                {metrics.webhooksFailedCount} fallidas · Firma HMAC + Nonce
              </span>
            </button>
          </div>
        </section>
      </div>

      {/* Últimas transacciones */}
      <section className="adm-card" aria-label="Últimas transacciones">
        <div className="adm-card__head">
          <div>
            <h2 className="adm-card__title">Actividad reciente</h2>
            <p className="adm-card__sub">
              Últimas {Math.min(recentSessions.length, 8)} sesiones registradas en Neon
            </p>
          </div>
          <button
            type="button"
            className="adm-link-btn"
            onClick={() =>
              onFilterTransactions({ status: "ALL", method: "ALL" })
            }
          >
            Ver todas las transacciones →
          </button>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-label="Tabla de actividad reciente"
          className="adm-table-wrapper"
        >
          <table className="adm-table adm-table--recent">
            <thead>
              <tr>
                <th scope="col">Orden / Presencia</th>
                <th scope="col" className="adm-col-convenio">Convenio</th>
                <th scope="col">Medio</th>
                <th scope="col" className="adm-th-end">Monto</th>
                <th scope="col">Estado</th>
                <th scope="col" className="adm-th-end">Acción</th>
              </tr>
            </thead>
            <tbody>
              {recentSessions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="adm-empty">
                    Aún no hay transacciones registradas.
                  </td>
                </tr>
              ) : (
                recentSessions.slice(0, 8).map((tx) => {
                  const isOnline = Boolean(tx.presence?.isOnline);
                  const isSelected = selectedSessionId === tx.sessionId;
                  return (
                    <tr
                      key={tx.sessionId}
                      className={`${isOnline ? "adm-row--online" : ""}${
                        isSelected ? " adm-row--selected" : ""
                      }`.trim() || undefined}
                    >
                      <th scope="row">
                        <div className="adm-tx-order-top">
                          <span className="adm-order-id">
                            {tx.merchantOrderId}
                          </span>
                          <span
                            className={`adm-presence-pill ${
                              isOnline
                                ? "adm-presence-pill--online"
                                : "adm-presence-pill--offline"
                            }`}
                          >
                            <span
                              className={`adm-presence-dot ${
                                isOnline ? "is-online" : "is-offline"
                              }`}
                              aria-hidden="true"
                            />
                            {isOnline ? "Online" : "Offline"}
                          </span>
                        </div>
                        <span className="adm-cell-sub">
                          {formatDateTime(tx.createdAt)} · {tx.source}
                        </span>
                      </th>
                      <td className="adm-col-convenio">
                        <strong
                          className="adm-truncate"
                          title={tx.convenioName}
                        >
                          {tx.convenioName}
                        </strong>
                        <span className="adm-cell-sub">Ref: {tx.reference}</span>
                      </td>
                      <td>
                        <strong>
                          {tx.result?.methodLabel || METHOD_META[tx.method].name}
                        </strong>
                        {tx.result?.methodSummary && (
                          <span
                            className="adm-cell-sub adm-truncate"
                            title={tx.result.methodSummary}
                          >
                            {tx.result.methodSummary}
                          </span>
                        )}
                      </td>
                      <td className="adm-td-amount">
                        <span className="adm-amount">
                          {formatCop(tx.amount)}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`adm-status-badge adm-status-badge--${tx.status}`}
                        >
                          <span className="adm-status-dot" aria-hidden="true" />
                          {STATUS_LABELS[tx.status]}
                        </span>
                      </td>
                      <td className="adm-td-actions">
                        <div className="adm-row-actions">
                          {tx.status === "PENDING_CONFIRMATION" && (
                            <>
                              <button
                                type="button"
                                className="adm-btn-approve"
                                disabled={quickActionSessionId === tx.sessionId}
                                onClick={() =>
                                  onQuickDecision(
                                    tx.sessionId,
                                    tx.merchantOrderId,
                                    "APPROVED"
                                  )
                                }
                              >
                                {quickActionSessionId === tx.sessionId
                                  ? "..."
                                  : "Confirmar"}
                              </button>
                              <button
                                type="button"
                                className="adm-btn-reject"
                                disabled={quickActionSessionId === tx.sessionId}
                                onClick={() =>
                                  onQuickDecision(
                                    tx.sessionId,
                                    tx.merchantOrderId,
                                    "DECLINED"
                                  )
                                }
                              >
                                Rechazar
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            className={
                              isSelected
                                ? "gw-btn-mini adm-btn-mini--active"
                                : "gw-btn-mini"
                            }
                            aria-pressed={isSelected}
                            onClick={() => onOpenDetail(tx.sessionId)}
                          >
                            {isSelected ? "Viendo" : "Detalle"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
