"use client";

import { useId } from "react";
import { formatDateTime } from "@/components/admin/adminUtils";
import type { WebhookDeliveryRecord } from "@/types/gateway";

interface AdminWebhooksSectionProps {
  settings: { sessionTtlMinutes: number; maintenanceMode: boolean };
  webhooks: WebhookDeliveryRecord[];
  savingSettings: boolean;
  onSettingsChange: (next: {
    sessionTtlMinutes: number;
    maintenanceMode: boolean;
  }) => void;
  onSaveSettings: (event: React.FormEvent<HTMLFormElement>) => void;
}

export default function AdminWebhooksSection({
  settings,
  webhooks,
  savingSettings,
  onSettingsChange,
  onSaveSettings,
}: AdminWebhooksSectionProps) {
  const uid = useId().replace(/:/g, "");
  const whCaptionId = `adm-wh-caption-${uid}`;

  return (
    <div className="adm-stack">
      <section className="adm-card" aria-label="Ajustes globales de la pasarela">
        <div className="adm-card__head">
          <div>
            <h2 className="adm-card__title">Ajustes globales de la pasarela</h2>
            <p className="adm-card__sub">
              Control de vigencia de sesiones y modo mantenimiento en tiempo real
            </p>
          </div>
        </div>

        <form
          className="adm-settings-form"
          method="POST"
          action="/api/admin/settings"
          onSubmit={onSaveSettings}
        >
          <div className="gw-form-row gw-form-row--2">
            <div className="gw-field">
              <label htmlFor={`ttl-${uid}`} className="gw-label">
                Tiempo de expiración de sesión (minutos)
              </label>
              <input
                id={`ttl-${uid}`}
                type="text"
                inputMode="numeric"
                className="gw-input"
                value={String(settings.sessionTtlMinutes)}
                onChange={(e) => {
                  const n =
                    Number.parseInt(
                      e.target.value.replace(/\D/g, "") || "15",
                      10
                    ) || 15;
                  onSettingsChange({ ...settings, sessionTtlMinutes: n });
                }}
              />
            </div>

            <div className="gw-field" style={{ justifyContent: "flex-end" }}>
              <label className="adm-toggle-box">
                <input
                  type="checkbox"
                  className="adm-toggle-input"
                  checked={settings.maintenanceMode}
                  onChange={(e) =>
                    onSettingsChange({
                      ...settings,
                      maintenanceMode: e.target.checked,
                    })
                  }
                />
                <span>
                  <strong>Modo mantenimiento</strong>
                  <span className="adm-cell-sub">
                    Pausa temporalmente la creación de nuevas sesiones
                  </span>
                </span>
              </label>
            </div>
          </div>

          <div>
            <button
              type="submit"
              className="gw-btn-primary"
              disabled={savingSettings}
            >
              {savingSettings ? "Guardando..." : "Guardar ajustes"}
            </button>
          </div>
        </form>
      </section>

      <section className="adm-card" aria-labelledby={whCaptionId}>
        <div className="adm-card__head">
          <div>
            <h2 className="adm-card__title">Entregas de Webhook ({webhooks.length})</h2>
            <p className="adm-card__sub">
              Notificaciones servidor-a-servidor firmadas (HMAC-SHA256 + Nonce) hacia Aval
            </p>
          </div>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby={whCaptionId}
          className="adm-table-wrapper adm-table-wrapper--tall"
        >
          <table className="adm-table adm-table--webhooks">
            <caption id={whCaptionId}>
              Últimos envíos de webhook firmados hacia el comercio
            </caption>
            <thead>
              <tr>
                <th scope="col">Evento</th>
                <th scope="col">Sesión</th>
                <th scope="col">Destino</th>
                <th scope="col">HTTP</th>
                <th scope="col">Intento</th>
                <th scope="col">Fecha</th>
              </tr>
            </thead>
            <tbody>
              {webhooks.length === 0 ? (
                <tr>
                  <td colSpan={6} className="adm-empty">
                    Aún no se han despachado webhooks hacia el comercio.
                  </td>
                </tr>
              ) : (
                webhooks.map((wh) => (
                  <tr key={wh.id}>
                    <th scope="row">{wh.eventName}</th>
                    <td>
                      <code className="adm-mono">{wh.sessionId}</code>
                    </td>
                    <td>{wh.targetUrl}</td>
                    <td>
                      <span
                        className={`adm-status-badge ${
                          wh.success
                            ? "adm-status-badge--APPROVED"
                            : "adm-status-badge--DECLINED"
                        }`}
                      >
                        <span className="adm-status-dot" aria-hidden="true" />
                        {wh.httpStatus ?? "ERR"}{" "}
                        {wh.success ? "OK" : wh.errorMessage || "Fallo"}
                      </span>
                    </td>
                    <td>#{wh.attemptNumber}</td>
                    <td>{formatDateTime(wh.createdAt)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
