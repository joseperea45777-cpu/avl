"use client";

import { useId, useState } from "react";
import { formatCop, stripNonDigits } from "@/lib/validators";
import type { GatewayMethod } from "@/types/gateway";

export default function SandboxLauncher() {
  const uid = useId().replace(/:/g, "");
  const nameId = `sb-name-${uid}`;
  const refId = `sb-ref-${uid}`;
  const amountId = `sb-amount-${uid}`;

  const [method, setMethod] = useState<GatewayMethod>("breb");
  const [convenioName, setConvenioName] = useState(
    "CAR Recaudo — Pago en Línea"
  );
  const [reference, setReference] = useState("REF-2026-084921");
  const [amountDigits, setAmountDigits] = useState("148500");
  const [isLaunching, setIsLaunching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const amountNum = Number.parseInt(amountDigits || "0", 10) || 0;

  const handleLaunch = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isLaunching) return;

    if (!convenioName.trim()) {
      setError("Ingresa el nombre del servicio o convenio de prueba.");
      return;
    }
    if (amountNum <= 0) {
      setError("Ingresa un valor a pagar mayor a $ 0.");
      return;
    }

    setError(null);
    setIsLaunching(true);

    try {
      const response = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "sandbox",
          convenioId: "00034938",
          convenioName: convenioName.trim(),
          reference: reference.trim() || "REF-DEMO",
          amount: amountNum,
          currency: "COP",
          method,
        }),
      });

      const data = (await response.json()) as {
        checkoutUrl?: string;
        error?: string;
      };

      if (!response.ok || !data.checkoutUrl) {
        throw new Error(data.error || "No se pudo crear la sesión de prueba.");
      }

      window.location.assign(data.checkoutUrl);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error creando la sesión sandbox."
      );
      setIsLaunching(false);
    }
  };

  return (
    <main className="gw-page">
      <header className="gw-header">
        <div className="gw-header__title-group">
          <p className="gw-header__eyebrow">Pasarela TuMarca — Entorno de Pagos</p>
          <h1 className="gw-header__title">Lanzador de pruebas — Pasarela</h1>
          <div className="color-dots" aria-hidden="true">
            <span className="color-dots__dot color-dots__dot--navy" />
            <span className="color-dots__dot color-dots__dot--red" />
            <span className="color-dots__dot color-dots__dot--blue" />
            <span className="color-dots__dot color-dots__dot--green" />
          </div>
        </div>

        <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
          <a
            href="/admin/login"
            className="gw-btn-outline"
            style={{
              padding: "6px 14px",
              fontSize: "0.85rem",
              textDecoration: "none",
              display: "inline-flex",
              alignItems: "center",
            }}
          >
            Panel Administrador
          </a>
          <span className="gw-pill-badge gw-pill-badge--secure">
            API activa
          </span>
        </div>
      </header>

      <section
        className="gw-main-card"
        style={{ maxInlineSize: "760px" }}
        aria-labelledby="sandbox-title"
      >
        <div className="gw-method-panel__head">
          <div>
            <h2 id="sandbox-title" className="gw-method-panel__title">
              Simular redirección desde la web
            </h2>
            <p className="gw-method-panel__subtitle">
              Elige cualquiera de los 3 medios para crear una sesión real y
              abrir exclusivamente ese flujo en <code>/checkout/[sessionId]</code>.
            </p>
          </div>
        </div>

        <form
          className="gw-form"
          method="POST"
          action="/api/sessions"
          noValidate
          onSubmit={handleLaunch}
        >
          <fieldset className="gw-methods-fieldset">
            <legend className="gw-methods-legend">
              Selecciona el medio de pago para continuar tu transacción:
            </legend>

            <div className="gw-methods-layout">
              <label className="gw-method-card gw-method-card--breb">
                <input
                  type="radio"
                  name="sandboxMethod"
                  value="breb"
                  checked={method === "breb"}
                  onChange={() => setMethod("breb")}
                  className="gw-visually-hidden"
                />
                <span className="gw-method-card__check" aria-hidden="true">
                  ✓
                </span>
                <img
                  src="/img/medios/bre-b.svg"
                  alt="Bre-B"
                  width={104}
                  height={32}
                  className="gw-method-logo gw-method-logo--breb"
                />
                <span className="gw-method-sub">Pago inmediato</span>
              </label>

              <div className="gw-methods-other-box">
                <p className="gw-methods-other-box__title">
                  Otros medios de pago:
                </p>

                <div className="gw-methods-other-grid">
                  <label className="gw-method-card gw-method-card--mini">
                    <input
                      type="radio"
                      name="sandboxMethod"
                      value="tarjetas"
                      checked={method === "tarjetas"}
                      onChange={() => setMethod("tarjetas")}
                      className="gw-visually-hidden"
                    />
                    <span className="gw-method-card__check" aria-hidden="true">
                      ✓
                    </span>
                    <img
                      src="/img/medios/visa-logo.png"
                      alt="Tarjetas Mastercard y VISA"
                      width={102}
                      height={26}
                      className="gw-method-logo gw-method-logo--cards"
                    />
                  </label>

                  <label className="gw-method-card gw-method-card--mini">
                    <input
                      type="radio"
                      name="sandboxMethod"
                      value="pse"
                      checked={method === "pse"}
                      onChange={() => setMethod("pse")}
                      className="gw-visually-hidden"
                    />
                    <span className="gw-method-card__check" aria-hidden="true">
                      ✓
                    </span>
                    <img
                      src="/img/medios/pse-logo.png"
                      alt="PSE"
                      width={84}
                      height={34}
                      className="gw-method-logo gw-method-logo--pse"
                    />
                  </label>
                </div>
              </div>
            </div>
          </fieldset>

          <div className="gw-form-row gw-form-row--2">
            <div className="gw-field">
              <label htmlFor={nameId} className="gw-label">
                Convenio / Servicio
              </label>
              <input
                id={nameId}
                name="convenioName"
                type="text"
                required
                className="gw-input"
                value={convenioName}
                onChange={(e) => setConvenioName(e.target.value)}
              />
            </div>

            <div className="gw-field">
              <label htmlFor={refId} className="gw-label">
                Referencia
              </label>
              <input
                id={refId}
                name="reference"
                type="text"
                className="gw-input"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
              />
            </div>
          </div>

          <div className="gw-field">
            <label htmlFor={amountId} className="gw-label">
              Valor de la transacción (COP)
            </label>
            <input
              id={amountId}
              name="amount"
              type="text"
              inputMode="numeric"
              required
              className="gw-input"
              value={amountNum > 0 ? formatCop(amountNum) : ""}
              onChange={(e) =>
                setAmountDigits(stripNonDigits(e.target.value).slice(0, 10))
              }
            />
          </div>

          {error && (
            <div className="gw-alert-box" role="alert">
              {error}
            </div>
          )}

          <div className="gw-actions">
            <button
              type="submit"
              className="gw-btn-primary"
              disabled={isLaunching}
            >
              {isLaunching
                ? "Creando sesión..."
                : `Abrir flujo exclusivo (${
                    method === "breb"
                      ? "Bre-B"
                      : method === "tarjetas"
                        ? "Mastercard / VISA"
                        : "PSE"
                  })`}
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
