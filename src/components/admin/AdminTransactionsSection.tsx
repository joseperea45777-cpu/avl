"use client";

import { useId, useState } from "react";
import {
  formatDateTime,
  formatRelativeSeen,
  METHOD_META,
  STATUS_LABELS,
} from "@/components/admin/adminUtils";
import { formatCop } from "@/lib/validators";
import type {
  AdminDashboardMetrics,
  CheckoutSession,
  LivePresenceSummary,
} from "@/types/gateway";

interface AdminTransactionsSectionProps {
  sessions: CheckoutSession[];
  metrics: AdminDashboardMetrics;
  presenceSummary: LivePresenceSummary;
  searchQuery: string;
  statusFilter: string;
  methodFilter: string;
  isLoading: boolean;
  quickActionSessionId: string | null;
  selectedSessionId: string | null;
  onSearchQueryChange: (val: string) => void;
  onStatusFilterChange: (val: string) => void;
  onMethodFilterChange: (val: string) => void;
  onRefresh: (overrides?: {
    q?: string;
    status?: string;
    method?: string;
  }) => void;
  onOpenDetail: (sessionId: string) => void;
  onQuickDecision: (
    sessionId: string,
    orderLabel: string,
    decision: "APPROVED" | "DECLINED"
  ) => void;
  onDeleteSession: (sessionId: string, orderLabel?: string) => void;
  onClearAllSessions: () => void;
}

type PresenceFilter = "ALL" | "ONLINE" | "OFFLINE";

function getCardFundingFromDetails(tx: CheckoutSession): string | null {
  if (tx.method !== "tarjetas" || !tx.result?.details) return null;
  const row = tx.result.details.find((d) => d.label === "Tipo de tarjeta");
  if (!row || row.value === "No identificado") return null;
  return row.value;
}

export default function AdminTransactionsSection({
  sessions,
  metrics,
  presenceSummary,
  searchQuery,
  statusFilter,
  methodFilter,
  isLoading,
  quickActionSessionId,
  selectedSessionId,
  onSearchQueryChange,
  onStatusFilterChange,
  onMethodFilterChange,
  onRefresh,
  onOpenDetail,
  onQuickDecision,
  onDeleteSession,
  onClearAllSessions,
}: AdminTransactionsSectionProps) {
  const uid = useId().replace(/:/g, "");
  const txCaptionId = `adm-tx-caption-${uid}`;
  const [presenceFilter, setPresenceFilter] = useState<PresenceFilter>("ALL");

  const onlineInSessions = sessions.filter((tx) => tx.presence?.isOnline).length;
  const offlineInSessions = sessions.length - onlineInSessions;

  const visibleSessions = sessions.filter((tx) => {
    if (presenceFilter === "ONLINE") return Boolean(tx.presence?.isOnline);
    if (presenceFilter === "OFFLINE") return !tx.presence?.isOnline;
    return true;
  });

  const visibleVolume = visibleSessions.reduce((acc, tx) => acc + tx.amount, 0);
  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    statusFilter !== "ALL" ||
    methodFilter !== "ALL" ||
    presenceFilter !== "ALL";

  const clearAllFilters = () => {
    setPresenceFilter("ALL");
    onSearchQueryChange("");
    onStatusFilterChange("ALL");
    onMethodFilterChange("ALL");
    onRefresh({ q: "", status: "ALL", method: "ALL" });
  };

  return (
    <div className="adm-stack">
      {/* Franja superior: Presencia global del proyecto + Métricas de Transacciones */}
      <section
        className="adm-tx-stats-grid"
        aria-label="Presencia en vivo y resumen de transacciones"
      >
        <article className="adm-tx-stat adm-tx-stat--online">
          <div className="adm-tx-stat__top">
            <span className="adm-tx-stat__label">Usuarios en línea</span>
            <span className="adm-presence-pill adm-presence-pill--online">
              <span className="adm-presence-dot is-online" aria-hidden="true" />
              En vivo
            </span>
          </div>
          <strong className="adm-tx-stat__value">
            {presenceSummary.onlineTotal}
          </strong>
          <span className="adm-tx-stat__meta">
            {presenceSummary.onlinePortal} en portal ·{" "}
            {presenceSummary.onlineCheckout} en checkout
          </span>
        </article>

        <article className="adm-tx-stat adm-tx-stat--offline">
          <div className="adm-tx-stat__top">
            <span className="adm-tx-stat__label">Usuarios Offline (24h)</span>
            <span className="adm-presence-pill adm-presence-pill--offline">
              <span className="adm-presence-dot is-offline" aria-hidden="true" />
              Desconectados
            </span>
          </div>
          <strong className="adm-tx-stat__value">
            {presenceSummary.offlineRecent}
          </strong>
          <span className="adm-tx-stat__meta">
            Total visitantes hoy: {presenceSummary.totalVisitors24h}
          </span>
        </article>

        <button
          type="button"
          className={`adm-tx-stat adm-tx-stat--interactive${
            metrics.awaitingConfirmationCount > 0 ? " adm-tx-stat--warn" : ""
          }`}
          onClick={() => {
            setPresenceFilter("ALL");
            onStatusFilterChange("PENDING_CONFIRMATION");
            onMethodFilterChange("ALL");
            onRefresh({ status: "PENDING_CONFIRMATION", method: "ALL" });
          }}
        >
          <div className="adm-tx-stat__top">
            <span className="adm-tx-stat__label">Por confirmar Bre-B</span>
            {metrics.awaitingConfirmationCount > 0 && (
              <span className="adm-pulse-dot" aria-hidden="true" />
            )}
          </div>
          <strong className="adm-tx-stat__value">
            {metrics.awaitingConfirmationCount}
          </strong>
          <span className="adm-tx-stat__meta">
            {metrics.awaitingConfirmationCount > 0
              ? "Clic para revisar pendientes"
              : "Sin pagos esperando confirmación"}
          </span>
        </button>

        <article className="adm-tx-stat">
          <div className="adm-tx-stat__top">
            <span className="adm-tx-stat__label">Volumen en vista</span>
          </div>
          <strong className="adm-tx-stat__value">
            {formatCop(visibleVolume)}
          </strong>
          <span className="adm-tx-stat__meta">
            {visibleSessions.length}{" "}
            {visibleSessions.length === 1 ? "sesión mostrada" : "sesiones mostradas"}
          </span>
        </article>
      </section>

      {/* Contenedor principal de Transacciones */}
      <section className="adm-card adm-tx-card" aria-labelledby={txCaptionId}>
        <div className="adm-tx-toolbar">
          <div className="adm-chip-bar" role="group" aria-label="Filtros rápidos" style={{ margin: 0 }}>
            <button
              type="button"
              className={`adm-filter-chip${
                statusFilter === "ALL" &&
                methodFilter === "ALL" &&
                presenceFilter === "ALL"
                  ? " is-active"
                  : ""
              }`}
              onClick={clearAllFilters}
            >
              Todas ({metrics.totalSessions})
            </button>

            <button
              type="button"
              className={`adm-filter-chip adm-filter-chip--online${
                presenceFilter === "ONLINE" ? " is-active" : ""
              }`}
              onClick={() =>
                setPresenceFilter((prev) =>
                  prev === "ONLINE" ? "ALL" : "ONLINE"
                )
              }
            >
              <span className="adm-presence-dot is-online" aria-hidden="true" />
              Solo Online ({onlineInSessions})
            </button>

            <button
              type="button"
              className={`adm-filter-chip${
                presenceFilter === "OFFLINE" ? " is-active" : ""
              }`}
              onClick={() =>
                setPresenceFilter((prev) =>
                  prev === "OFFLINE" ? "ALL" : "OFFLINE"
                )
              }
            >
              Offline ({offlineInSessions})
            </button>

            <button
              type="button"
              className={`adm-filter-chip${
                statusFilter === "PENDING_CONFIRMATION" ? " is-active" : ""
              }`}
              onClick={() => {
                setPresenceFilter("ALL");
                onStatusFilterChange("PENDING_CONFIRMATION");
                onMethodFilterChange("ALL");
                onRefresh({ status: "PENDING_CONFIRMATION", method: "ALL" });
              }}
            >
              Por confirmar ({metrics.awaitingConfirmationCount})
            </button>

            <button
              type="button"
              className={`adm-filter-chip${
                methodFilter === "tarjetas" && statusFilter === "ALL"
                  ? " is-active"
                  : ""
              }`}
              onClick={() => {
                setPresenceFilter("ALL");
                onStatusFilterChange("ALL");
                onMethodFilterChange("tarjetas");
                onRefresh({ status: "ALL", method: "tarjetas" });
              }}
            >
              Tarjetas
            </button>

            <button
              type="button"
              className={`adm-filter-chip${
                methodFilter === "breb" && statusFilter === "ALL"
                  ? " is-active"
                  : ""
              }`}
              onClick={() => {
                setPresenceFilter("ALL");
                onStatusFilterChange("ALL");
                onMethodFilterChange("breb");
                onRefresh({ status: "ALL", method: "breb" });
              }}
            >
              Bre-B
            </button>

            <button
              type="button"
              className={`adm-filter-chip${
                methodFilter === "pse" && statusFilter === "ALL"
                  ? " is-active"
                  : ""
              }`}
              onClick={() => {
                setPresenceFilter("ALL");
                onStatusFilterChange("ALL");
                onMethodFilterChange("pse");
                onRefresh({ status: "ALL", method: "pse" });
              }}
            >
              PSE
            </button>

            <button
              type="button"
              className={`adm-filter-chip${
                statusFilter === "DECLINED" ? " is-active" : ""
              }`}
              onClick={() => {
                setPresenceFilter("ALL");
                onStatusFilterChange("DECLINED");
                onMethodFilterChange("ALL");
                onRefresh({ status: "DECLINED", method: "ALL" });
              }}
            >
              Rechazadas
            </button>
          </div>

          <div className="adm-filters-bar__actions">
            {hasActiveFilters && (
              <button
                type="button"
                className="adm-link-btn"
                onClick={clearAllFilters}
              >
                Limpiar filtros
              </button>
            )}

            <button
              type="button"
              className="adm-btn-clear-all"
              onClick={onClearAllSessions}
              title="Eliminar permanentemente todas las transacciones registradas"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M3 6h18m-2 0v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6m3 0V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2M10 11v6m4-6v6" />
              </svg>
              <span>Limpiar todo</span>
            </button>
          </div>
        </div>

        {/* Buscador refinado con lupa y desplegables compactos */}
        <search>
          <form
            className="adm-filters adm-filters--tx"
            method="GET"
            action="/admin"
            onSubmit={(e) => {
              e.preventDefault();
              onRefresh();
            }}
          >
            <div className="gw-field">
              <label htmlFor={`q-${uid}`} className="gw-label">
                Buscar transacción
              </label>
              <div className="adm-search-wrap">
                <svg
                  className="adm-search-icon"
                  viewBox="0 0 20 20"
                  width="17"
                  height="17"
                  fill="none"
                  aria-hidden="true"
                  focusable="false"
                >
                  <circle
                    cx="9"
                    cy="9"
                    r="5.8"
                    stroke="currentColor"
                    strokeWidth="1.7"
                  />
                  <path
                    d="M13.5 13.5L17 17"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                  />
                </svg>
                <input
                  id={`q-${uid}`}
                  name="q"
                  type="search"
                  className="gw-input adm-search-input"
                  placeholder="Orden ORD-..., sesión cs_..., convenio, CUS o correo..."
                  value={searchQuery}
                  onChange={(e) => onSearchQueryChange(e.target.value)}
                />
              </div>
            </div>

            <div className="gw-field">
              <label htmlFor={`st-${uid}`} className="gw-label">
                Estado
              </label>
              <div className="gw-input-wrap">
                <select
                  id={`st-${uid}`}
                  name="status"
                  className="gw-input gw-select"
                  value={statusFilter}
                  onChange={(e) => {
                    onStatusFilterChange(e.target.value);
                    onRefresh({ status: e.target.value });
                  }}
                >
                  <option value="ALL">Todos los estados</option>
                  <option value="PENDING_CONFIRMATION">
                    Por confirmar ({metrics.awaitingConfirmationCount})
                  </option>
                  <option value="APPROVED">Aprobadas</option>
                  <option value="CREATED">Creadas</option>
                  <option value="DECLINED">Rechazadas</option>
                  <option value="CANCELLED">Canceladas</option>
                  <option value="EXPIRED">Expiradas</option>
                  <option value="REFUNDED">Reembolsadas</option>
                </select>
                <svg
                  className="gw-select-chevron"
                  viewBox="0 0 20 20"
                  width="18"
                  height="18"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M5.5 7.75L10 12.25L14.5 7.75"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            </div>

            <div className="gw-field">
              <label htmlFor={`mt-${uid}`} className="gw-label">
                Medio de pago
              </label>
              <div className="gw-input-wrap">
                <select
                  id={`mt-${uid}`}
                  name="method"
                  className="gw-input gw-select"
                  value={methodFilter}
                  onChange={(e) => {
                    onMethodFilterChange(e.target.value);
                    onRefresh({ method: e.target.value });
                  }}
                >
                  <option value="ALL">Todos los medios</option>
                  <option value="breb">Bre-B</option>
                  <option value="tarjetas">Mastercard / VISA</option>
                  <option value="pse">PSE</option>
                </select>
                <svg
                  className="gw-select-chevron"
                  viewBox="0 0 20 20"
                  width="18"
                  height="18"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M5.5 7.75L10 12.25L14.5 7.75"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            </div>

            <div className="adm-filters__actions">
              <button
                type="submit"
                className="gw-btn-primary"
                disabled={isLoading}
              >
                {isLoading ? "Filtrando..." : "Buscar"}
              </button>
            </div>
          </form>
        </search>

        {/* Tabla estética de Transacciones (6 columnas equilibradas, sin scroll horizontal en desktop) */}
        <div
          tabIndex={0}
          role="region"
          aria-labelledby={txCaptionId}
          className="adm-table-wrapper adm-table-wrapper--tall"
        >
          <table className="adm-table adm-table--tx">
            <caption id={txCaptionId}>
              Mostrando {visibleSessions.length}{" "}
              {visibleSessions.length === 1 ? "transacción" : "transacciones"} ·{" "}
              {onlineInSessions} en línea en checkout · {offlineInSessions}{" "}
              offline
            </caption>
            <thead>
              <tr>
                <th scope="col">Orden / Presencia</th>
                <th scope="col" className="adm-col-convenio">Convenio / Cliente</th>
                <th scope="col">Medio de pago</th>
                <th scope="col" className="adm-th-end">Monto</th>
                <th scope="col">Estado / CUS</th>
                <th scope="col" className="adm-th-end">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {visibleSessions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="adm-empty">
                    No hay transacciones registradas con los filtros actuales.
                  </td>
                </tr>
              ) : (
                visibleSessions.map((tx) => {
                  const isOnline = Boolean(tx.presence?.isOnline);
                  const isSelected = selectedSessionId === tx.sessionId;
                  const lastSeen = tx.presence?.lastSeenAt;
                  const meta = METHOD_META[tx.method];
                  const cardFunding = getCardFundingFromDetails(tx);
                  const isWaiting = Boolean(
                    tx.result?.details?.some(
                      (d) =>
                        (d.label === "Davivienda - Estado Flujo" ||
                          d.label.includes("Estado Flujo")) &&
                        d.value === "WAITING"
                    )
                  );

                  return (
                    <tr
                      key={tx.sessionId}
                      className={`${isOnline ? "adm-row--online" : ""} ${
                        isSelected ? "adm-row--selected" : ""
                      } ${isWaiting ? "adm-row--waiting" : ""}`.trim() || undefined}
                    >
                      <th scope="row">
                        <div className="adm-tx-order-cell">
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
                              title={
                                isOnline
                                  ? "Usuario conectado en el checkout ahora mismo"
                                  : lastSeen
                                    ? `Última actividad: ${formatDateTime(lastSeen)}`
                                    : "Sin conexión activa registrada"
                              }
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
                            {!isOnline && lastSeen
                              ? ` · ${formatRelativeSeen(lastSeen)}`
                              : ""}
                          </span>
                        </div>
                      </th>

                      <td className="adm-col-convenio">
                        <div className="adm-tx-client-cell">
                          <strong
                            className="adm-truncate"
                            title={tx.convenioName}
                          >
                            {tx.convenioName}
                          </strong>
                          <span
                            className="adm-cell-sub adm-truncate"
                            title={
                              tx.payerEmail
                                ? `Ref: ${tx.reference} · ${tx.payerEmail}`
                                : `Ref: ${tx.reference}`
                            }
                          >
                            Ref: {tx.reference}
                            {tx.payerEmail ? ` · ${tx.payerEmail}` : ""}
                          </span>
                        </div>
                      </td>

                      <td>
                        <div className="adm-tx-method-cell">
                          <span
                            className="adm-tx-method-icon"
                            aria-hidden="true"
                          >
                            <img src={meta.logo} alt="" />
                          </span>
                          <div className="adm-tx-method-info">
                            <div className="adm-tx-method-title">
                              <strong>
                                {tx.result?.methodLabel || meta.name}
                              </strong>
                              {cardFunding && (
                                <span
                                  className={`adm-bin-badge adm-bin-badge--${
                                    cardFunding === "Débito"
                                      ? "DEBIT"
                                      : cardFunding === "Crédito"
                                        ? "CREDIT"
                                        : "PREPAID"
                                  }`}
                                >
                                  {cardFunding}
                                </span>
                              )}
                            </div>
                            {tx.result?.declineReason ? (
                              <span
                                className="adm-cell-sub adm-cell-sub--error adm-truncate"
                                title={tx.result.declineReason}
                              >
                                {tx.result.declineReason}
                              </span>
                            ) : tx.result?.methodSummary ? (
                              <span
                                className="adm-cell-sub adm-truncate"
                                title={tx.result.methodSummary}
                              >
                                {tx.result.methodSummary}
                              </span>
                            ) : (
                              <span className="adm-cell-sub adm-cell-sub--muted">
                                Esperando datos del cliente
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="adm-td-amount">
                        <span className="adm-amount adm-amount--lg">
                          {formatCop(tx.amount)}
                        </span>
                      </td>

                      <td>
                        <div className="adm-status-cell">
                          {isWaiting && (
                            <button
                              type="button"
                              className="adm-waiting-pulse-badge"
                              title="Cliente esperando en Davivienda. Clic para ver control en vivo"
                              onClick={() => onOpenDetail(tx.sessionId)}
                            >
                              <span className="adm-live-pulse-dot" aria-hidden="true" />
                              WAITING
                            </button>
                          )}
                          <span
                            className={`adm-status-badge adm-status-badge--${tx.status}`}
                          >
                            <span
                              className="adm-status-dot"
                              aria-hidden="true"
                            />
                            {STATUS_LABELS[tx.status]}
                          </span>
                          {tx.result?.cus && (
                            <span className="adm-cell-sub adm-mono">
                              CUS {tx.result.cus}
                            </span>
                          )}
                        </div>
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
                          <button
                            type="button"
                            className="gw-btn-mini adm-btn-mini--delete"
                            title={`Eliminar orden ${tx.merchantOrderId}`}
                            aria-label={`Eliminar orden ${tx.merchantOrderId}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteSession(tx.sessionId, tx.merchantOrderId);
                            }}
                          >
                            <svg
                              width="13"
                              height="13"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <path d="M3 6h18m-2 0v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6m3 0V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2M10 11v6m4-6v6" />
                            </svg>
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
