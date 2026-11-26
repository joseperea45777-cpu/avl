"use client";

import { useEffect, useRef, useState } from "react";
import PaymentReceipt from "@/components/PaymentReceipt";
import PresenceTracker from "@/components/PresenceTracker";
import TurnstileWidget from "@/components/TurnstileWidget";
import BreBPayment from "@/components/methods/BreBPayment";
import CardPayment from "@/components/methods/CardPayment";
import PsePayment from "@/components/methods/PsePayment";
import { computeDeviceFingerprint } from "@/lib/deviceFingerprint";
import { formatCop, maskCardNumber } from "@/lib/validators";
import type {
  BreBPublicConfig,
  CheckoutSession,
  PaymentSubmissionPayload,
} from "@/types/gateway";

interface CheckoutFlowProps {
  initialSession: CheckoutSession;
  csrfToken: string;
  brebConfig?: BreBPublicConfig;
}

function getRemainingSeconds(expiresAtIso: string): number {
  const diff = Math.floor((new Date(expiresAtIso).getTime() - Date.now()) / 1000);
  return Math.max(0, diff);
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function CheckoutFlow({
  initialSession,
  csrfToken,
  brebConfig,
}: CheckoutFlowProps) {
  const [session, setSession] = useState<CheckoutSession>(initialSession);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [secondsLeft, setSecondsLeft] = useState<number>(() =>
    getRemainingSeconds(initialSession.expiresAt)
  );
  const [honeypot, setHoneypot] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [deviceFingerprint, setDeviceFingerprint] = useState("");
  const formLoadedAtRef = useRef<number>(Date.now());

  useEffect(() => {
    formLoadedAtRef.current = Date.now();
    void computeDeviceFingerprint().then(setDeviceFingerprint);
  }, []);

  // Polling seguro cada 3s mientras Bre-B espera confirmación en /admin
  useEffect(() => {
    if (session.status !== "PENDING_CONFIRMATION") return;

    let cancelled = false;

    const checkStatus = async () => {
      try {
        const res = await fetch(
          `/api/checkout/status?sid=${encodeURIComponent(session.sessionId)}`,
          { cache: "no-store" }
        );
        if (!res.ok || cancelled) return;
        const latest = (await res.json()) as CheckoutSession;
        if (latest.status !== "PENDING_CONFIRMATION") {
          setSession(latest);
          if (latest.status === "APPROVED") {
            setAnnouncement(
              `Pago confirmado por ${formatCop(latest.amount)}. Comprobante disponible.`
            );
          } else if (latest.status === "DECLINED") {
            setAnnouncement(
              "Tu pago no pudo ser confirmado. Revisa los detalles en pantalla."
            );
          }
        }
      } catch {
        // Ignorar fallos momentáneos de red y reintentar en el próximo ciclo
      }
    };

    const interval = window.setInterval(checkStatus, 3000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [session.status, session.sessionId]);

  const handleManualStatusCheck = async () => {
    if (isCheckingStatus) return;
    setIsCheckingStatus(true);
    try {
      const res = await fetch(
        `/api/checkout/status?sid=${encodeURIComponent(session.sessionId)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const latest = (await res.json()) as CheckoutSession;
        setSession(latest);
        if (latest.status === "PENDING_CONFIRMATION") {
          setAnnouncement(
            "Aún estamos validando tu transferencia en el panel administrador."
          );
        }
      }
    } finally {
      setIsCheckingStatus(false);
    }
  };

  useEffect(() => {
    if (session.status !== "CREATED") return;
    if (secondsLeft <= 0) {
      setSession((prev) => ({ ...prev, status: "EXPIRED" }));
      return;
    }

    const timer = window.setInterval(() => {
      const next = getRemainingSeconds(session.expiresAt);
      setSecondsLeft(next);
      if (next <= 0) {
        setSession((prev) => ({ ...prev, status: "EXPIRED" }));
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [session.status, session.expiresAt, secondsLeft]);

  const methodMeta =
    session.method === "breb"
      ? {
          title: "Pago inmediato Bre-B",
          logo: "/img/medios/bre-b.svg",
          logoAlt: "Bre-B",
          logoClass: "gw-method-logo gw-method-logo--breb",
          processingText: "Validando autorización inmediata en Bre-B...",
        }
      : session.method === "tarjetas"
        ? {
            title: "Tarjetas Mastercard / VISA",
            logo: "/img/medios/visa-logo.png",
            logoAlt: "Mastercard y VISA",
            logoClass: "gw-method-logo gw-method-logo--cards",
            processingText: "Verificando tarjeta y validación 3D Secure...",
          }
        : {
            title: "Pago en línea PSE",
            logo: "/img/medios/pse-logo.png",
            logoAlt: "PSE",
            logoClass: "gw-method-logo gw-method-logo--pse",
            processingText: "Conectando con tu entidad financiera vía PSE...",
          };

  const handleSubmitPayment = async (payload: PaymentSubmissionPayload) => {
    if (isProcessing || session.status !== "CREATED") return;

    setErrorMessage(null);
    setIsProcessing(true);
    setAnnouncement(methodMeta.processingText);

    try {
      const [response] = await Promise.all([
        fetch(`/api/sessions/${encodeURIComponent(session.sessionId)}/process`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": csrfToken,
          },
          body: JSON.stringify({
            ...payload,
            _security: {
              honeypot,
              formLoadedAt: formLoadedAtRef.current,
              turnstileToken,
              deviceFingerprint,
            },
          }),
        }),
        new Promise((resolve) => window.setTimeout(resolve, 750)),
      ]);

      const data = (await response.json()) as CheckoutSession & {
        error?: string;
        redirectUrl?: string;
      };

      if (!response.ok) {
        throw new Error(
          data.error || "No fue posible procesar la transacción."
        );
      }

      if (data.redirectUrl) {
        window.location.assign(data.redirectUrl);
        return;
      }

      setSession(data);
      if (data.status === "PENDING_CONFIRMATION") {
        setAnnouncement(
          "Recibimos tu reporte de pago Bre-B. Esperando confirmación del administrador."
        );
      } else {
        setAnnouncement(
          `Transacción aprobada por ${formatCop(data.amount)}. CUS ${
            data.result?.cus || ""
          }.`
        );
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Ocurrió un error al procesar el pago.";
      setErrorMessage(msg);
      setAnnouncement(msg);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCancel = async () => {
    if (isCancelling || isProcessing) return;
    setIsCancelling(true);
    try {
      const res = await fetch(
        `/api/sessions/${encodeURIComponent(session.sessionId)}/cancel`,
        {
          method: "POST",
          headers: { "X-CSRF-Token": csrfToken },
        }
      );
      const data = (await res.json()) as { cancelUrl?: string };
      window.location.assign(data.cancelUrl || session.cancelUrl);
    } catch {
      window.location.assign(session.cancelUrl);
    }
  };

  const isLowTime = secondsLeft > 0 && secondsLeft <= 120;

  return (
    <main className="gw-page">
      <PresenceTracker sessionId={session.sessionId} />
      <header className="gw-header">
        <div className="gw-header__title-group">
          <p className="gw-header__eyebrow">Pasarela de pagos independiente</p>
          <h1 className="gw-header__title">{methodMeta.title}</h1>
          <div className="color-dots" aria-hidden="true">
            <span className="color-dots__dot color-dots__dot--navy" />
            <span className="color-dots__dot color-dots__dot--red" />
            <span className="color-dots__dot color-dots__dot--blue" />
            <span className="color-dots__dot color-dots__dot--green" />
          </div>
        </div>

        <div className="gw-header__meta">
          <span className="gw-pill-badge gw-pill-badge--secure">
            <svg
              viewBox="0 0 20 20"
              width="15"
              height="15"
              fill="none"
              aria-hidden="true"
              focusable="false"
            >
              <path
                d="M6.5 9V6.8C6.5 4.8 8 3.2 10 3.2C12 3.2 13.5 4.8 13.5 6.8V9M5.2 9H14.8C15.5 9 16 9.5 16 10.2V15.4C16 16.1 15.5 16.6 14.8 16.6H5.2C4.5 16.6 4 16.1 4 15.4V10.2C4 9.5 4.5 9 5.2 9Z"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>Sesión cifrada</span>
          </span>

          {session.status === "CREATED" && (
            <span
              className={`gw-pill-badge gw-pill-badge--timer${
                isLowTime ? " gw-pill-badge--warning" : ""
              }`}
            >
              Expira en: {formatClock(secondsLeft)}
            </span>
          )}
        </div>
      </header>

      <div className="gw-layout">
        {/* Resumen de la orden recibida desde la web */}
        <aside className="gw-order-card" aria-label="Resumen de la orden">
          <p className="gw-order-card__eyebrow">Orden recibida</p>
          <h2 className="gw-order-card__title">{session.convenioName}</h2>

          <div className="gw-order-amount-box">
            <span className="gw-order-amount-box__label">Valor a pagar</span>
            <span className="gw-order-amount-box__value">
              {formatCop(session.amount)}
            </span>
          </div>

          <div className="gw-order-method-banner">
            <span className="gw-order-method-banner__label">Medio elegido</span>
            <img
              src={methodMeta.logo}
              alt={methodMeta.logoAlt}
              className={methodMeta.logoClass}
            />
          </div>

          <dl className="gw-order-list">
            <div className="gw-order-row">
              <dt>Orden</dt>
              <dd>{session.merchantOrderId}</dd>
            </div>
            <div className="gw-order-row">
              <dt>Referencia</dt>
              <dd>{session.reference}</dd>
            </div>
            {session.detailNote && (
              <div className="gw-order-row">
                <dt>Concepto</dt>
                <dd>{session.detailNote}</dd>
              </div>
            )}
            {session.extraFields?.map((item) => (
              <div className="gw-order-row" key={`${item.label}-${item.value}`}>
                <dt>{item.label}</dt>
                <dd>{item.value}</dd>
              </div>
            ))}
          </dl>

          <div className="gw-order-trust">
            <svg
              viewBox="0 0 20 20"
              width="20"
              height="20"
              fill="none"
              aria-hidden="true"
              focusable="false"
            >
              <path
                d="M10 2.5L16.5 5.2V9.8C16.5 13.7 13.7 16.9 10 18C6.3 16.9 3.5 13.7 3.5 9.8V5.2L10 2.5Z"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <path
                d="M7.3 10.2L9.2 12.1L12.9 8.3"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>
              Este entorno de pago opera separado del portal. No almacenamos
              CVV ni credenciales bancarias.
            </span>
          </div>
        </aside>

        {/* Panel derecho: SOLO el flujo del método elegido */}
        <div className="gw-main-card">
          {errorMessage && (
            <div
              className="gw-alert-box"
              role="alert"
              style={{ marginBlockEnd: "16px" }}
            >
              {errorMessage}
            </div>
          )}

          {session.status === "EXPIRED" ? (
            <div className="gw-processing-card">
              <div
                className="gw-receipt-badge gw-receipt-badge--error"
                aria-hidden="true"
              >
                !
              </div>
              <h2 className="gw-processing-card__title">Sesión expirada</h2>
              <p className="gw-processing-card__desc">
                El tiempo de esta sesión finalizó por seguridad. Regresa al
                portal para iniciar un nuevo intento de pago.
              </p>
              <a href={session.cancelUrl} className="gw-btn-primary">
                Volver al portal
              </a>
            </div>
          ) : isProcessing ? (
            <div className="gw-processing-card" role="status">
              <span className="gw-spinner" aria-hidden="true" />
              <h2 className="gw-processing-card__title">
                {methodMeta.processingText}
              </h2>
              <p className="gw-processing-card__desc">
                Confirmando transacción por{" "}
                <strong>{formatCop(session.amount)}</strong>. No cierres ni
                recargues esta ventana.
              </p>
            </div>
          ) : session.status === "PENDING_CONFIRMATION" ? (
            <div className="gw-processing-card" role="status">
              <span className="gw-spinner" aria-hidden="true" />
              <span className="gw-method-tag">
                Esperando confirmación administrativa
              </span>
              <h2 className="gw-processing-card__title">
                Verificando tu transferencia Bre-B
              </h2>
              <p className="gw-processing-card__desc">
                Recibimos tu aviso de pago por{" "}
                <strong>{formatCop(session.amount)}</strong>. Nuestro equipo
                está confirmando el ingreso en cuenta; esta pantalla se
                actualizará automáticamente apenas sea aprobado.
              </p>

              <dl
                className="gw-receipt-grid"
                style={{ inlineSize: "100%", maxInlineSize: "460px", textAlign: "start" }}
              >
                <div className="gw-order-row">
                  <dt>Orden</dt>
                  <dd>{session.merchantOrderId}</dd>
                </div>
                {session.result?.methodSummary && (
                  <div className="gw-order-row">
                    <dt>Destino</dt>
                    <dd>{session.result.methodSummary}</dd>
                  </div>
                )}
                {session.payerEmail && (
                  <div className="gw-order-row">
                    <dt>Correo comprobante</dt>
                    <dd>{session.payerEmail}</dd>
                  </div>
                )}
                {session.result?.details
                  .filter((row) => row.label !== "CVV")
                  .map((row) => (
                  <div className="gw-order-row" key={`${row.label}-${row.value}`}>
                    <dt>{row.label}</dt>
                    <dd>{row.label === "Tarjeta" ? maskCardNumber(row.value) : row.value}</dd>
                  </div>
                ))}
              </dl>

              <div className="gw-actions" style={{ justifyContent: "center" }}>
                <button
                  type="button"
                  className="gw-btn-outline"
                  disabled={isCheckingStatus}
                  onClick={handleManualStatusCheck}
                >
                  {isCheckingStatus
                    ? "Consultando..."
                    : "Verificar estado ahora"}
                </button>
              </div>
            </div>
          ) : session.status === "DECLINED" ? (
            <div className="gw-processing-card" role="alert">
              <div
                className="gw-receipt-badge gw-receipt-badge--error"
                aria-hidden="true"
              >
                !
              </div>
              <h2 className="gw-processing-card__title">
                Pago no confirmado
              </h2>
              <p className="gw-processing-card__desc">
                {session.result?.declineReason ||
                  "No fue posible confirmar el ingreso de tu transferencia Bre-B. Verifica tu movimiento bancario o intenta nuevamente."}
              </p>
              <a href={session.cancelUrl} className="gw-btn-primary">
                Volver al portal
              </a>
            </div>
          ) : session.status === "APPROVED" && session.result ? (
            <PaymentReceipt session={session} />
          ) : (
            <>
              {/* Campo trampa anti-bots (invisible para humanos y lectores de pantalla) */}
              <div
                aria-hidden="true"
                style={{
                  position: "absolute",
                  insetInlineStart: "-9999px",
                  opacity: 0,
                  pointerEvents: "none",
                }}
              >
                <input
                  type="text"
                  name="org_url_verify"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              <TurnstileWidget onToken={setTurnstileToken} />

              {session.method === "breb" && (
                <BreBPayment
                  session={session}
                  brebConfig={
                    brebConfig ?? {
                      merchantKey: "@tumarca.pagos",
                      recipientName: null,
                      qrImage: null,
                    }
                  }
                  isSubmitting={isProcessing}
                  onSubmitPayment={handleSubmitPayment}
                  onCancel={handleCancel}
                  isCancelling={isCancelling}
                  onAnnounce={setAnnouncement}
                />
              )}

              {session.method === "tarjetas" && (
                <CardPayment
                  session={session}
                  isSubmitting={isProcessing}
                  onSubmitPayment={handleSubmitPayment}
                  onCancel={handleCancel}
                  isCancelling={isCancelling}
                  onAnnounce={setAnnouncement}
                />
              )}

              {session.method === "pse" && (
                <PsePayment
                  session={session}
                  isSubmitting={isProcessing}
                  onSubmitPayment={handleSubmitPayment}
                  onCancel={handleCancel}
                  isCancelling={isCancelling}
                  onAnnounce={setAnnouncement}
                />
              )}
            </>
          )}
        </div>
      </div>

      <p
        className="gw-visually-hidden"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {announcement}
      </p>
    </main>
  );
}
