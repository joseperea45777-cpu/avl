"use client";

import { useId, useState } from "react";
import {
  formatDateTime,
  summarizeDetails,
  type SecuritySubTab,
} from "@/components/admin/adminUtils";
import type {
  AdminSessionInfo,
  BlockedDeviceRecord,
  BlockedIpRecord,
  SecurityAuditLogRecord,
} from "@/types/gateway";

interface AdminSecuritySectionProps {
  adminEmail: string;
  turnstileConfigured: boolean;
  blockedIps: BlockedIpRecord[];
  blockedDevices: BlockedDeviceRecord[];
  activeSessions: AdminSessionInfo[];
  securityLogs: SecurityAuditLogRecord[];
  manualBanIp: string;
  manualBanReason: string;
  isUpdatingBlocks: boolean;
  isRevokingSession: boolean;
  currentPassword: string;
  newPassword: string;
  isChangingPassword: boolean;
  onManualBanIpChange: (val: string) => void;
  onManualBanReasonChange: (val: string) => void;
  onManualBanSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  onUnban: (payload: { ipAddress?: string; deviceHash?: string }) => void;
  onRevokeSession: (payload: {
    sessionId?: string;
    revokeOthers?: boolean;
  }) => void;
  onCurrentPasswordChange: (val: string) => void;
  onNewPasswordChange: (val: string) => void;
  onPasswordSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
}

export default function AdminSecuritySection({
  adminEmail,
  turnstileConfigured,
  blockedIps,
  blockedDevices,
  activeSessions,
  securityLogs,
  manualBanIp,
  manualBanReason,
  isUpdatingBlocks,
  isRevokingSession,
  currentPassword,
  newPassword,
  isChangingPassword,
  onManualBanIpChange,
  onManualBanReasonChange,
  onManualBanSubmit,
  onUnban,
  onRevokeSession,
  onCurrentPasswordChange,
  onNewPasswordChange,
  onPasswordSubmit,
}: AdminSecuritySectionProps) {
  const uid = useId().replace(/:/g, "");
  const blocksCaptionId = `adm-blocks-caption-${uid}`;
  const sessCaptionId = `adm-sess-caption-${uid}`;
  const secCaptionId = `adm-sec-caption-${uid}`;

  const [subTab, setSubTab] = useState<SecuritySubTab>("shield");
  const [sevFilter, setSevFilter] = useState<"ALL" | "HIGH" | "WARN" | "INFO">(
    "ALL"
  );

  const filteredLogs = securityLogs.filter((log) => {
    if (sevFilter === "ALL") return true;
    if (sevFilter === "HIGH") {
      return log.severity === "HIGH" || log.severity === "CRITICAL";
    }
    return log.severity === sevFilter;
  });

  const totalBlocked = blockedIps.length + blockedDevices.length;

  return (
    <div className="adm-stack">
      {/* Sub-navegación limpia dentro de Seguridad */}
      <div
        className="adm-subtabs"
        role="tablist"
        aria-label="Subsecciones de seguridad"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === "shield"}
          className="adm-subtab-btn"
          onClick={() => setSubTab("shield")}
        >
          Escudo e IPs bloqueadas ({totalBlocked})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === "sessions"}
          className="adm-subtab-btn"
          onClick={() => setSubTab("sessions")}
        >
          Sesiones y Contraseña ({activeSessions.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === "audit"}
          className="adm-subtab-btn"
          onClick={() => setSubTab("audit")}
        >
          Bitácora SIEM ({securityLogs.length})
        </button>
      </div>

      {/* SUB-PESTAÑA 1: Escudo geográfico + IPs y dispositivos bloqueados */}
      {subTab === "shield" && (
        <div className="adm-stack">
          <div className="adm-shield-banner">
            <div>
              <strong>
                Escudo geográfico obligatorio: Solo Colombia (CO)
              </strong>
              <span className="adm-cell-sub">
                Regla fija en middleware (sin opción de desactivarse desde el
                panel). Bloquea automáticamente tráfico extranjero, bots,
                honeypots y escáneres.
              </span>
            </div>
            <span
              className={`adm-status-badge ${
                turnstileConfigured
                  ? "adm-status-badge--APPROVED"
                  : "adm-status-badge--CREATED"
              }`}
            >
              <span className="adm-status-dot" aria-hidden="true" />
              {turnstileConfigured
                ? "Turnstile: ACTIVO"
                : "Turnstile: listo (pendiente de llaves)"}
            </span>
          </div>

          <details className="adm-disclosure">
            <summary className="adm-disclosure__summary">
              <span>+ Bloquear una IP manualmente</span>
              <span className="adm-disclosure__hint">
                Bloqueo permanente en Neon
              </span>
            </summary>

            <form
              className="adm-disclosure__body"
              method="POST"
              action="/api/admin/security/blocks"
              onSubmit={onManualBanSubmit}
            >
              <div className="gw-form-row gw-form-row--2">
                <div className="gw-field">
                  <label htmlFor={`ban-ip-${uid}`} className="gw-label">
                    Dirección IP a bloquear *
                  </label>
                  <input
                    id={`ban-ip-${uid}`}
                    type="text"
                    className="gw-input"
                    placeholder="Ej. 185.220.101.4"
                    value={manualBanIp}
                    onChange={(e) => onManualBanIpChange(e.target.value)}
                  />
                </div>
                <div className="gw-field">
                  <label htmlFor={`ban-rs-${uid}`} className="gw-label">
                    Motivo
                  </label>
                  <input
                    id={`ban-rs-${uid}`}
                    type="text"
                    className="gw-input"
                    placeholder="Ej. Intentos sospechosos de fraude"
                    value={manualBanReason}
                    onChange={(e) => onManualBanReasonChange(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <button
                  type="submit"
                  className="adm-btn-reject"
                  style={{ minBlockSize: "42px", paddingInline: "20px" }}
                  disabled={isUpdatingBlocks || !manualBanIp.trim()}
                >
                  {isUpdatingBlocks ? "Guardando..." : "Bloquear IP"}
                </button>
              </div>
            </form>
          </details>

          <section className="adm-card" aria-labelledby={blocksCaptionId}>
            <div className="adm-card__head">
              <div>
                <h2 className="adm-card__title">
                  IPs ({blockedIps.length}) y Dispositivos ({blockedDevices.length}) bloqueados
                </h2>
                <p className="adm-card__sub">
                  Reglas activas aplicadas en middleware y endpoints de pago
                </p>
              </div>
            </div>

            <div
              tabIndex={0}
              role="region"
              aria-labelledby={blocksCaptionId}
              className="adm-table-wrapper"
            >
              <table className="adm-table adm-table--blocks">
                <caption id={blocksCaptionId}>
                  Lista activa de IPs y dispositivos bloqueados en Neon
                </caption>
                <thead>
                  <tr>
                    <th scope="col">IP / Dispositivo</th>
                    <th scope="col">Motivo</th>
                    <th scope="col">Origen / Hits</th>
                    <th scope="col">Vigencia</th>
                    <th scope="col">Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {blockedIps.length === 0 && blockedDevices.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="adm-empty">
                        No hay IPs ni dispositivos bloqueados actualmente.
                      </td>
                    </tr>
                  ) : (
                    <>
                      {blockedIps.map((item) => (
                        <tr key={`ip-${item.ipAddress}`}>
                          <th scope="row">
                            <code className="adm-mono">{item.ipAddress}</code>
                            {item.countryCode && (
                              <span className="adm-cell-sub">
                                País: {item.countryCode}
                              </span>
                            )}
                          </th>
                          <td>{item.reason}</td>
                          <td>
                            {item.source} · {item.hitCount}x
                          </td>
                          <td>
                            {item.expiresAt
                              ? formatDateTime(item.expiresAt)
                              : "Permanente"}
                          </td>
                          <td>
                            <button
                              type="button"
                              className="gw-btn-mini"
                              disabled={isUpdatingBlocks}
                              onClick={() =>
                                onUnban({ ipAddress: item.ipAddress })
                              }
                            >
                              Desbloquear
                            </button>
                          </td>
                        </tr>
                      ))}

                      {blockedDevices.map((dev) => (
                        <tr key={`dev-${dev.deviceHash}`}>
                          <th scope="row">
                            Dispositivo: {dev.deviceHash.slice(0, 14)}…
                            <span className="adm-cell-sub">
                              {dev.kind} · IP: {dev.lastIp || "—"}
                            </span>
                          </th>
                          <td>{dev.reason}</td>
                          <td>{dev.hitCount}x</td>
                          <td>
                            {dev.expiresAt
                              ? formatDateTime(dev.expiresAt)
                              : "Permanente"}
                          </td>
                          <td>
                            <button
                              type="button"
                              className="gw-btn-mini"
                              disabled={isUpdatingBlocks}
                              onClick={() =>
                                onUnban({ deviceHash: dev.deviceHash })
                              }
                            >
                              Desbloquear
                            </button>
                          </td>
                        </tr>
                      ))}
                    </>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* SUB-PESTAÑA 2: Sesiones activas + Cambio de contraseña */}
      {subTab === "sessions" && (
        <div className="adm-stack">
          <section className="adm-card" aria-labelledby={sessCaptionId}>
            <div className="adm-card__head">
              <div>
                <h2 className="adm-card__title">
                  Sesiones activas de {adminEmail}
                </h2>
                <p className="adm-card__sub">
                  Cookie HttpOnly, CSRF único por sesión e inactividad máxima de 30 min
                </p>
              </div>
              {activeSessions.length > 1 && (
                <button
                  type="button"
                  className="gw-btn-outline"
                  disabled={isRevokingSession}
                  onClick={() => onRevokeSession({ revokeOthers: true })}
                >
                  Cerrar otras sesiones
                </button>
              )}
            </div>

            <div
              tabIndex={0}
              role="region"
              aria-labelledby={sessCaptionId}
              className="adm-table-wrapper"
            >
              <table className="adm-table adm-table--sessions">
                <caption id={sessCaptionId}>
                  Sesiones activas del administrador en Neon
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Sesión</th>
                    <th scope="col">IP</th>
                    <th scope="col">Navegador</th>
                    <th scope="col">Última actividad</th>
                    <th scope="col">Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {activeSessions.map((sess) => (
                    <tr key={sess.sessionId}>
                      <th scope="row">
                        <code className="adm-mono">{sess.sessionId}</code>
                        {sess.isCurrent && (
                          <span className="adm-cell-sub">Sesión actual</span>
                        )}
                      </th>
                      <td>{sess.ipAddress || "—"}</td>
                      <td>{(sess.userAgent || "Desconocido").slice(0, 65)}</td>
                      <td>{formatDateTime(sess.lastSeenAt)}</td>
                      <td>
                        {sess.isCurrent ? (
                          <span className="adm-status-badge adm-status-badge--APPROVED">
                            <span className="adm-status-dot" aria-hidden="true" />
                            Activa ahora
                          </span>
                        ) : (
                          <button
                            type="button"
                            className="gw-btn-mini"
                            disabled={isRevokingSession}
                            onClick={() =>
                              onRevokeSession({ sessionId: sess.sessionId })
                            }
                          >
                            Revocar
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="adm-card" aria-label="Cambiar contraseña">
            <div className="adm-card__head">
              <div>
                <h2 className="adm-card__title">Cambiar contraseña</h2>
                <p className="adm-card__sub">
                  Mínimo 10 caracteres, mayúscula, minúscula y número. Al actualizarla se cierran las demás sesiones.
                </p>
              </div>
            </div>

            <form
              className="adm-settings-form"
              method="POST"
              action="/api/admin/security/password"
              onSubmit={onPasswordSubmit}
            >
              <div className="gw-form-row gw-form-row--2">
                <div className="gw-field">
                  <label htmlFor={`cur-pw-${uid}`} className="gw-label">
                    Contraseña actual
                  </label>
                  <input
                    id={`cur-pw-${uid}`}
                    name="currentPassword"
                    type="password"
                    autoComplete="current-password"
                    required
                    className="gw-input"
                    value={currentPassword}
                    onChange={(e) => onCurrentPasswordChange(e.target.value)}
                  />
                </div>
                <div className="gw-field">
                  <label htmlFor={`new-pw-${uid}`} className="gw-label">
                    Nueva contraseña
                  </label>
                  <input
                    id={`new-pw-${uid}`}
                    name="newPassword"
                    type="password"
                    autoComplete="new-password"
                    minLength={10}
                    required
                    className="gw-input"
                    value={newPassword}
                    onChange={(e) => onNewPasswordChange(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <button
                  type="submit"
                  className="gw-btn-primary"
                  disabled={isChangingPassword}
                >
                  {isChangingPassword
                    ? "Actualizando contraseña..."
                    : "Actualizar contraseña"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* SUB-PESTAÑA 3: Bitácora SIEM */}
      {subTab === "audit" && (
        <section className="adm-card" aria-labelledby={secCaptionId}>
          <div className="adm-card__head">
            <div>
              <h2 className="adm-card__title">
                Bitácora de seguridad ({filteredLogs.length})
              </h2>
              <p className="adm-card__sub">
                Accesos, fuerza bruta, CSRF, HMAC/replay, SSRF, bots y cambios en BINs
              </p>
            </div>
            <div className="adm-chip-bar" style={{ margin: 0 }}>
              {(
                [
                  ["ALL", "Todas"],
                  ["HIGH", "Alta / Crítica"],
                  ["WARN", "Advertencia"],
                  ["INFO", "Info"],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  className={`adm-filter-chip${
                    sevFilter === val ? " is-active" : ""
                  }`}
                  onClick={() => setSevFilter(val)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-labelledby={secCaptionId}
            className="adm-table-wrapper adm-table-wrapper--tall"
          >
            <table className="adm-table adm-table--security">
              <caption id={secCaptionId}>
                Eventos defensivos registrados en security_audit_logs
              </caption>
              <thead>
                <tr>
                  <th scope="col">Evento</th>
                  <th scope="col">Severidad</th>
                  <th scope="col">Actor / IP</th>
                  <th scope="col">Detalle</th>
                  <th scope="col">Fecha</th>
                </tr>
              </thead>
              <tbody>
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="adm-empty">
                      No hay eventos con el filtro de severidad seleccionado.
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((log) => (
                    <tr key={log.id}>
                      <th scope="row">
                        <code className="adm-mono">{log.eventType}</code>
                      </th>
                      <td>
                        <span
                          className={`adm-sev-badge adm-sev-badge--${log.severity}`}
                        >
                          {log.severity}
                        </span>
                      </td>
                      <td>
                        <div>
                          <strong>{log.actor}</strong>
                          <span className="adm-cell-sub">
                            IP: {log.ipAddress || "—"}
                          </span>
                        </div>
                      </td>
                      <td>{summarizeDetails(log.details)}</td>
                      <td>{formatDateTime(log.createdAt)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
