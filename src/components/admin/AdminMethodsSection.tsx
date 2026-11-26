"use client";

import { METHOD_META } from "@/components/admin/adminUtils";
import type { GatewayMethod, PaymentMethodConfig } from "@/types/gateway";

interface AdminMethodsSectionProps {
  methods: PaymentMethodConfig[];
  savingMethodCode: GatewayMethod | null;
  methodNotice: Partial<Record<GatewayMethod, { ok: boolean; text: string }>>;
  onUpdateMethod: (
    code: GatewayMethod,
    updater: (prev: PaymentMethodConfig) => PaymentMethodConfig
  ) => void;
  onBrebQrFileChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onSaveMethod: (
    method: PaymentMethodConfig,
    event: React.FormEvent<HTMLFormElement>
  ) => void;
}

export default function AdminMethodsSection({
  methods,
  savingMethodCode,
  methodNotice,
  onUpdateMethod,
  onBrebQrFileChange,
  onSaveMethod,
}: AdminMethodsSectionProps) {
  return (
    <section aria-label="Configuración de medios de pago">
      <div className="adm-config-grid">
        {methods.map((method) => {
          const meta = METHOD_META[method.methodCode];
          const isSaving = savingMethodCode === method.methodCode;
          const notice = methodNotice[method.methodCode];

          return (
            <form
              key={method.methodCode}
              className={`adm-method-config-card${
                method.methodCode === "breb"
                  ? " adm-method-config-card--featured"
                  : ""
              }`}
              method="POST"
              action={`/api/admin/methods/${method.methodCode}`}
              onSubmit={(e) => onSaveMethod(method, e)}
            >
              <div className="adm-method-config-card__top">
                <div className="adm-method-config-card__brand">
                  <img
                    src={meta.logo}
                    alt={meta.name}
                    className={meta.logoClass}
                  />
                  <span className="adm-cell-sub">{method.subtitle}</span>
                </div>

                <label className="adm-toggle-label">
                  <input
                    type="checkbox"
                    className="adm-toggle-input"
                    checked={method.isEnabled}
                    onChange={(e) =>
                      onUpdateMethod(method.methodCode, (m) => ({
                        ...m,
                        isEnabled: e.target.checked,
                      }))
                    }
                  />
                  <span
                    className={`adm-status-badge ${
                      method.isEnabled
                        ? "adm-status-badge--APPROVED"
                        : "adm-status-badge--CANCELLED"
                    }`}
                  >
                    {method.isEnabled ? "Activo" : "Inactivo"}
                  </span>
                </label>
              </div>

              <div className="adm-method-block">
                <p className="adm-method-block__label">Límites y comisiones</p>

                <div className="gw-form-row gw-form-row--2">
                  <div className="gw-field">
                    <label
                      htmlFor={`min-${method.methodCode}`}
                      className="gw-label"
                    >
                      Monto mínimo (COP)
                    </label>
                    <input
                      id={`min-${method.methodCode}`}
                      type="text"
                      inputMode="numeric"
                      className="gw-input"
                      value={String(method.minAmount)}
                      onChange={(e) => {
                        const n =
                          Number.parseInt(
                            e.target.value.replace(/\D/g, "") || "0",
                            10
                          ) || 0;
                        onUpdateMethod(method.methodCode, (m) => ({
                          ...m,
                          minAmount: n,
                        }));
                      }}
                    />
                  </div>

                  <div className="gw-field">
                    <label
                      htmlFor={`max-${method.methodCode}`}
                      className="gw-label"
                    >
                      Monto máximo (COP)
                    </label>
                    <input
                      id={`max-${method.methodCode}`}
                      type="text"
                      inputMode="numeric"
                      className="gw-input"
                      value={String(method.maxAmount)}
                      onChange={(e) => {
                        const n =
                          Number.parseInt(
                            e.target.value.replace(/\D/g, "") || "0",
                            10
                          ) || 0;
                        onUpdateMethod(method.methodCode, (m) => ({
                          ...m,
                          maxAmount: n,
                        }));
                      }}
                    />
                  </div>
                </div>

                <div className="gw-form-row gw-form-row--2">
                  <div className="gw-field">
                    <label
                      htmlFor={`pct-${method.methodCode}`}
                      className="gw-label"
                    >
                      Comisión (%)
                    </label>
                    <input
                      id={`pct-${method.methodCode}`}
                      type="text"
                      inputMode="decimal"
                      className="gw-input"
                      value={String(method.feePercent)}
                      onChange={(e) => {
                        const n = Number.parseFloat(e.target.value) || 0;
                        onUpdateMethod(method.methodCode, (m) => ({
                          ...m,
                          feePercent: n,
                        }));
                      }}
                    />
                  </div>

                  <div className="gw-field">
                    <label
                      htmlFor={`fix-${method.methodCode}`}
                      className="gw-label"
                    >
                      Fija (COP)
                    </label>
                    <input
                      id={`fix-${method.methodCode}`}
                      type="text"
                      inputMode="numeric"
                      className="gw-input"
                      value={String(method.feeFixed)}
                      onChange={(e) => {
                        const n =
                          Number.parseInt(
                            e.target.value.replace(/\D/g, "") || "0",
                            10
                          ) || 0;
                        onUpdateMethod(method.methodCode, (m) => ({
                          ...m,
                          feeFixed: n,
                        }));
                      }}
                    />
                  </div>
                </div>
              </div>

              {method.methodCode === "breb" && (
                <div className="adm-method-block">
                  <p className="adm-method-block__label">
                    Datos de recepción Bre-B (visibles al cliente)
                  </p>

                  <div className="gw-form-row gw-form-row--2">
                    <div className="gw-field">
                      <label htmlFor="breb-key-admin" className="gw-label">
                        Llave Bre-B receptora
                      </label>
                      <input
                        id="breb-key-admin"
                        type="text"
                        className="gw-input"
                        placeholder="@tumarca.pagos, celular o correo"
                        value={method.brebMerchantKey || ""}
                        onChange={(e) =>
                          onUpdateMethod("breb", (m) => ({
                            ...m,
                            brebMerchantKey: e.target.value,
                          }))
                        }
                      />
                    </div>

                    <div className="gw-field">
                      <label htmlFor="breb-name-admin" className="gw-label">
                        Titular / comercio Bre-B
                      </label>
                      <input
                        id="breb-name-admin"
                        type="text"
                        className="gw-input"
                        placeholder="Ej. TuMarca Pagos S.A.S."
                        value={method.brebRecipientName || ""}
                        onChange={(e) =>
                          onUpdateMethod("breb", (m) => ({
                            ...m,
                            brebRecipientName: e.target.value,
                          }))
                        }
                      />
                    </div>
                  </div>

                  <div className="gw-field">
                    <span className="gw-label">
                      Código QR Bre-B (PNG, JPG o WebP · máx. 1.5 MB)
                    </span>
                    <div className="adm-qr-uploader">
                      {method.brebQrImage ? (
                        <div className="adm-qr-preview-box">
                          <img
                            src={method.brebQrImage}
                            alt="Vista previa del código QR Bre-B"
                            className="adm-qr-preview-img"
                          />
                          <div className="adm-qr-preview-actions">
                            <label className="adm-file-label">
                              <span>Cambiar imagen QR</span>
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                className="gw-visually-hidden"
                                onChange={onBrebQrFileChange}
                              />
                            </label>
                            <button
                              type="button"
                              className="gw-btn-mini"
                              onClick={() =>
                                onUpdateMethod("breb", (m) => ({
                                  ...m,
                                  brebQrImage: null,
                                }))
                              }
                            >
                              Quitar QR
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="adm-qr-preview-actions">
                          <span className="gw-hint">
                            Aún no has subido una imagen QR para Bre-B.
                          </span>
                          <label className="adm-file-label">
                            <span>Subir imagen QR</span>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              className="gw-visually-hidden"
                              onChange={onBrebQrFileChange}
                            />
                          </label>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {notice && (
                <p
                  className={notice.ok ? "gw-hint" : "gw-alert-box"}
                  role={notice.ok ? "status" : "alert"}
                  style={
                    notice.ok
                      ? { color: "var(--color-dot-green)", fontWeight: 600, margin: 0 }
                      : { margin: 0 }
                  }
                >
                  {notice.text}
                </p>
              )}

              <div className="adm-method-config-card__foot">
                <button
                  type="submit"
                  className="gw-btn-primary"
                  disabled={isSaving}
                >
                  {isSaving ? "Guardando..." : `Guardar ${meta.name}`}
                </button>
              </div>
            </form>
          );
        })}
      </div>
    </section>
  );
}
