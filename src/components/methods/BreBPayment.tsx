"use client";

import { useId, useRef, useState } from "react";
import { formatCop, validateEmail } from "@/lib/validators";
import type {
  BreBPublicConfig,
  CheckoutSession,
  PaymentSubmissionPayload,
} from "@/types/gateway";

interface BreBPaymentProps {
  session: CheckoutSession;
  brebConfig: BreBPublicConfig;
  isSubmitting: boolean;
  isCancelling: boolean;
  onSubmitPayment: (payload: PaymentSubmissionPayload) => void;
  onCancel: () => void;
  onAnnounce: (message: string) => void;
}

export default function BreBPayment({
  session,
  brebConfig,
  isSubmitting,
  isCancelling,
  onSubmitPayment,
  onCancel,
  onAnnounce,
}: BreBPaymentProps) {
  const uid = useId().replace(/:/g, "");
  const headingId = `breb-heading-${uid}`;
  const emailId = `breb-email-${uid}`;
  const emailErrorId = `breb-email-error-${uid}`;
  const receiptRefId = `breb-ref-${uid}`;

  const [email, setEmail] = useState(session.payerEmail || "");
  const [transferRef, setTransferRef] = useState("");
  const [copiedField, setCopiedField] = useState<"key" | "amount" | null>(null);
  const [emailTouched, setEmailTouched] = useState(false);
  const [emailError, setEmailError] = useState<string | undefined>(undefined);

  const emailRef = useRef<HTMLInputElement>(null);

  const merchantKey = brebConfig.merchantKey || "@tumarca.pagos";

  const copyText = async (
    value: string,
    field: "key" | "amount",
    announceText: string
  ) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      onAnnounce(announceText);
      window.setTimeout(() => {
        setCopiedField((curr) => (curr === field ? null : curr));
      }, 2400);
    } catch {
      onAnnounce(`${announceText} (${value})`);
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const err = validateEmail(email);
    setEmailTouched(true);
    setEmailError(err);

    if (err) {
      emailRef.current?.focus();
      onAnnounce(err);
      return;
    }

    const details = [
      { label: "Llave Bre-B receptora", value: merchantKey },
      ...(brebConfig.recipientName
        ? [{ label: "Titular", value: brebConfig.recipientName }]
        : []),
      {
        label: "Modalidad",
        value: brebConfig.qrImage
          ? "Transferencia Bre-B (QR / Llave)"
          : "Transferencia a Llave Bre-B",
      },
      ...(transferRef.trim()
        ? [{ label: "Comprobante banco", value: transferRef.trim() }]
        : []),
    ];

    onSubmitPayment({
      method: "breb",
      methodLabel: "Bre-B — Pago inmediato",
      methodSummary: `Bre-B a llave ${merchantKey}`,
      payerEmail: email.trim(),
      details,
    });
  };

  const showEmailError = Boolean(emailTouched && emailError);

  return (
    <section aria-labelledby={headingId}>
      <div className="gw-method-panel__head">
        <div>
          <h2 id={headingId} className="gw-method-panel__title">
            Paga con Bre-B
          </h2>
          <p className="gw-method-panel__subtitle">
            Escanea el código QR o transfiere a nuestra llave Bre-B desde la app
            de tu banco o billetera.
          </p>
        </div>
        <span className="gw-method-tag gw-method-tag--instant">
          Pago inmediato · 0% comisión
        </span>
      </div>

      <form
        className="gw-form"
        method="POST"
        action={`/api/sessions/${session.sessionId}/process`}
        aria-labelledby={headingId}
        noValidate
        onSubmit={handleSubmit}
      >
        {/* Bloque principal: QR real subido en Admin + Llave Bre-B + Valor exacto */}
        <div
          className={`gw-breb-pay-card${
            brebConfig.qrImage ? "" : " gw-breb-pay-card--no-qr"
          }`}
        >
          {brebConfig.qrImage && (
            <div className="gw-breb-qr-frame">
              <img
                src={brebConfig.qrImage}
                alt={`Código QR Bre-B para transferir ${formatCop(session.amount)}`}
                className="gw-breb-qr-img"
              />
              <span className="gw-breb-qr-caption">Escanea con tu banco</span>
            </div>
          )}

          <div className="gw-breb-pay-details">
            {brebConfig.recipientName && (
              <div className="gw-breb-data-item">
                <span className="gw-breb-data-item__label">
                  Nombre / Comercio receptor
                </span>
                <strong className="gw-breb-data-item__text">
                  {brebConfig.recipientName}
                </strong>
              </div>
            )}

            <div className="gw-breb-data-item">
              <span className="gw-breb-data-item__label">
                Llave Bre-B para transferir
              </span>
              <div className="gw-copy-row">
                <code className="gw-copy-code">{merchantKey}</code>
                <button
                  type="button"
                  className="gw-btn-mini"
                  onClick={() =>
                    copyText(
                      merchantKey,
                      "key",
                      "Llave Bre-B copiada al portapapeles."
                    )
                  }
                >
                  {copiedField === "key" ? "Copiada ✓" : "Copiar llave"}
                </button>
              </div>
            </div>

            <div className="gw-breb-data-item">
              <span className="gw-breb-data-item__label">
                Valor exacto a transferir
              </span>
              <div className="gw-copy-row">
                <strong className="gw-breb-amount-highlight">
                  {formatCop(session.amount)}
                </strong>
                <button
                  type="button"
                  className="gw-btn-mini"
                  onClick={() =>
                    copyText(
                      String(Math.round(session.amount)),
                      "amount",
                      "Valor exacto copiado al portapapeles."
                    )
                  }
                >
                  {copiedField === "amount" ? "Copiado ✓" : "Copiar valor"}
                </button>
              </div>
            </div>

            <ol className="gw-breb-qr-steps">
              <li>Abre la app de tu banco o billetera y entra a Bre-B.</li>
              <li>
                {brebConfig.qrImage
                  ? "Escanea el código QR o ingresa la llave Bre-B por el valor exacto."
                  : "Ingresa la llave Bre-B mostrada arriba por el valor exacto."}
              </li>
              <li>
                Cuando finalices la transferencia, confirma tu pago abajo para
                generar tu comprobante.
              </li>
            </ol>
          </div>
        </div>

        {/* Correo y referencia opcional de la transferencia */}
        <div className="gw-form-row gw-form-row--2">
          <div className="gw-field">
            <label htmlFor={emailId} className="gw-label">
              Correo electrónico para comprobante{" "}
              <span className="gw-label__req" aria-hidden="true">
                *
              </span>
            </label>
            <div className="gw-input-wrap">
              <input
                ref={emailRef}
                id={emailId}
                name="brebEmail"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="next"
                required
                value={email}
                placeholder="tu@correo.com"
                aria-invalid={showEmailError ? "true" : "false"}
                aria-describedby={showEmailError ? emailErrorId : undefined}
                className={`gw-input${showEmailError ? " is-error" : ""}${
                  emailTouched && !emailError && email ? " is-valid" : ""
                }`}
                onChange={(e) => {
                  const val = e.target.value;
                  setEmail(val);
                  if (emailError && !validateEmail(val)) {
                    setEmailError(undefined);
                  }
                }}
                onBlur={() => {
                  setEmailTouched(true);
                  const err = validateEmail(email);
                  setEmailError(err);
                  if (err) onAnnounce(err);
                }}
              />
            </div>
            {showEmailError && (
              <p id={emailErrorId} className="gw-error-msg">
                <span
                  className="gw-error-msg__icon"
                  role="img"
                  aria-label="Error"
                >
                  !
                </span>
                <span>{emailError}</span>
              </p>
            )}
          </div>

          <div className="gw-field">
            <label htmlFor={receiptRefId} className="gw-label">
              Número de comprobante bancario (opcional)
            </label>
            <div className="gw-input-wrap">
              <input
                id={receiptRefId}
                name="brebTransferRef"
                type="text"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="done"
                maxLength={40}
                value={transferRef}
                placeholder="Ej. 000482910"
                className="gw-input"
                onChange={(e) => setTransferRef(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="gw-actions">
          <button
            type="button"
            className="gw-btn-outline"
            disabled={isSubmitting || isCancelling}
            onClick={onCancel}
          >
            {isCancelling ? "Cancelando..." : "Cancelar pago"}
          </button>

          <button
            type="submit"
            className="gw-btn-primary"
            disabled={isSubmitting || isCancelling}
          >
            {isSubmitting
              ? "Confirmando pago Bre-B..."
              : `Ya realicé el pago — ${formatCop(session.amount)}`}
          </button>
        </div>
      </form>
    </section>
  );
}
