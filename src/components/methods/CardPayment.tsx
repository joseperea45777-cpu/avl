"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CARD_INSTALLMENT_OPTIONS, DOCUMENT_TYPES } from "@/lib/banks";
import {
  detectCardBrand,
  formatCardExpiry,
  formatCardNumber,
  formatCop,
  getCardBrandLabel,
  isValidLuhn,
  maskCardNumber,
  stripNonDigits,
  validateCardCsc,
  validateCardExpiry,
  validateDocumentNumber,
  validateEmail,
  validateUnicodeName,
} from "@/lib/validators";
import type {
  BinLookupResult,
  CardFundingType,
  CheckoutSession,
  PaymentSubmissionPayload,
} from "@/types/gateway";

function getFundingLabel(type: CardFundingType | undefined): string | null {
  if (type === "DEBIT") return "Débito";
  if (type === "CREDIT") return "Crédito";
  if (type === "PREPAID") return "Prepago";
  return null;
}

function formatIssuerName(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw
    .replace(/,?\s*S\.?A\.?S?\.?$/i, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return null;
  return cleaned
    .toLowerCase()
    .replace(/(^|\s)([a-záéíóúñ])/g, (_, sep: string, ch: string) => sep + ch.toUpperCase())
    .replace(/\bBbva\b/g, "BBVA")
    .replace(/\bGnb\b/g, "GNB")
    .replace(/\bAv\b/g, "AV")
    .slice(0, 48);
}

interface CardPaymentProps {
  session: CheckoutSession;
  isSubmitting: boolean;
  isCancelling: boolean;
  onSubmitPayment: (payload: PaymentSubmissionPayload) => void;
  onCancel: () => void;
  onAnnounce: (message: string) => void;
}

type CardFieldKey =
  | "cardNumber"
  | "cardHolder"
  | "expiry"
  | "csc"
  | "docType"
  | "docNumber"
  | "email";

export default function CardPayment({
  session,
  isSubmitting,
  isCancelling,
  onSubmitPayment,
  onCancel,
  onAnnounce,
}: CardPaymentProps) {
  const uid = useId().replace(/:/g, "");
  const headingId = `card-heading-${uid}`;
  const numberId = `cc-number-${uid}`;
  const numberErrorId = `cc-number-err-${uid}`;
  const nameId = `cc-name-${uid}`;
  const nameErrorId = `cc-name-err-${uid}`;
  const expId = `cc-exp-${uid}`;
  const expHintId = `cc-exp-hint-${uid}`;
  const expErrorId = `cc-exp-err-${uid}`;
  const cscId = `cc-csc-${uid}`;
  const cscHintId = `cc-csc-hint-${uid}`;
  const cscErrorId = `cc-csc-err-${uid}`;
  const docTypeId = `cc-doctype-${uid}`;
  const docTypeErrorId = `cc-doctype-err-${uid}`;
  const docNumberId = `cc-docnum-${uid}`;
  const docNumberErrorId = `cc-docnum-err-${uid}`;
  const installmentsId = `cc-installments-${uid}`;
  const emailId = `cc-email-${uid}`;
  const emailErrorId = `cc-email-err-${uid}`;

  const [cardNumber, setCardNumber] = useState("");
  const [cardHolder, setCardHolder] = useState("");
  const [expiry, setExpiry] = useState("");
  const [csc, setCsc] = useState("");
  const [docType, setDocType] = useState("CC");
  const [docNumber, setDocNumber] = useState("");
  const [installments, setInstallments] = useState("1");
  const [email, setEmail] = useState(session.payerEmail || "");
  const [binInfo, setBinInfo] = useState<BinLookupResult | null>(null);

  const [touched, setTouched] = useState<Partial<Record<CardFieldKey, boolean>>>(
    {}
  );
  const [errors, setErrors] = useState<Partial<Record<CardFieldKey, string>>>(
    {}
  );

  const refs = useRef<Partial<Record<CardFieldKey, HTMLElement | null>>>({});
  const binCacheRef = useRef<Map<string, BinLookupResult>>(new Map());

  const cardDigits = stripNonDigits(cardNumber);
  const binPrefix =
    cardDigits.length >= 8
      ? cardDigits.slice(0, 8)
      : cardDigits.length >= 6
        ? cardDigits.slice(0, 6)
        : "";

  useEffect(() => {
    if (!binPrefix) {
      setBinInfo(null);
      return;
    }

    const cached = binCacheRef.current.get(binPrefix);
    if (cached) {
      setBinInfo(cached);
      if (cached.cardType === "DEBIT" || cached.cardType === "PREPAID") {
        setInstallments("1");
      }
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/bin?prefix=${encodeURIComponent(binPrefix)}`, {
          method: "GET",
          credentials: "same-origin",
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as BinLookupResult;
        binCacheRef.current.set(binPrefix, data);
        setBinInfo(data);
        if (data.cardType === "DEBIT" || data.cardType === "PREPAID") {
          setInstallments("1");
        }
      } catch {
        // Ignorar abortos o fallos temporales sin bloquear el formulario
      }
    }, 160);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [binPrefix]);

  const brand = detectCardBrand(cardNumber);
  const brandLabel =
    brand !== "unknown"
      ? getCardBrandLabel(brand)
      : binInfo?.found && binInfo.brand !== "UNKNOWN"
        ? binInfo.brand === "MASTERCARD"
          ? "Mastercard"
          : binInfo.brand
        : getCardBrandLabel(brand);

  const fundingLabel = getFundingLabel(binInfo?.cardType);
  const issuerLabel = formatIssuerName(binInfo?.issuer);
  const isDebitOrPrepaid =
    binInfo?.cardType === "DEBIT" || binInfo?.cardType === "PREPAID";

  const validateField = (
    field: CardFieldKey,
    value: string
  ): string | undefined => {
    switch (field) {
      case "cardNumber": {
        const digits = stripNonDigits(value);
        if (!digits) return "Ingresa el número de tu tarjeta.";
        if (digits.length < 13 || digits.length > 19) {
          return "El número de tarjeta debe tener entre 13 y 19 dígitos.";
        }
        if (!isValidLuhn(digits)) {
          return "El número de tarjeta no es válido. Revisa los dígitos ingresados.";
        }
        return undefined;
      }
      case "cardHolder":
        return validateUnicodeName(value);
      case "expiry":
        return validateCardExpiry(value);
      case "csc":
        return validateCardCsc(value, brand);
      case "docType":
        return value ? undefined : "Selecciona el tipo de documento.";
      case "docNumber":
        return validateDocumentNumber(value, docType);
      case "email":
        return validateEmail(value);
      default:
        return undefined;
    }
  };

  const handleBlur = (field: CardFieldKey, value: string) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const err = validateField(field, value);
    setErrors((prev) => ({ ...prev, [field]: err }));
    if (err) onAnnounce(err);
  };

  const clearIfValid = (field: CardFieldKey, value: string) => {
    if (errors[field] && !validateField(field, value)) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const fieldValues: Record<CardFieldKey, string> = {
      cardNumber,
      cardHolder,
      expiry,
      csc,
      docType,
      docNumber,
      email,
    };

    const orderKeys: CardFieldKey[] = [
      "cardNumber",
      "cardHolder",
      "expiry",
      "csc",
      "docType",
      "docNumber",
      "email",
    ];

    const nextTouched: Partial<Record<CardFieldKey, boolean>> = {};
    const nextErrors: Partial<Record<CardFieldKey, string>> = {};
    let firstInvalid: CardFieldKey | null = null;

    for (const key of orderKeys) {
      nextTouched[key] = true;
      const err = validateField(key, fieldValues[key]);
      nextErrors[key] = err;
      if (err && !firstInvalid) firstInvalid = key;
    }

    setTouched(nextTouched);
    setErrors(nextErrors);

    if (firstInvalid) {
      refs.current[firstInvalid]?.focus();
      onAnnounce(
        nextErrors[firstInvalid] ||
          "Revisa los datos de tu tarjeta antes de continuar."
      );
      return;
    }

    const fullCardNumber = formatCardNumber(cardNumber);
    const masked = maskCardNumber(cardNumber);
    const cleanDigits = stripNonDigits(cardNumber);
    const last4 = cleanDigits.slice(-4);
    const detectedBin = binInfo?.bin || cleanDigits.slice(0, 6);
    const binSourceLabel =
      binInfo?.source === "local_db"
        ? "Base propia (Neon)"
        : binInfo?.source === "external_learned"
          ? "Respaldo externo (aprendido)"
          : "Sin coincidencia en BIN";
    const cuotasLabel = isDebitOrPrepaid
      ? `Pago único (${fundingLabel || "Débito"})`
      : installments === "1"
        ? "1 cuota (de contado)"
        : `${installments} cuotas`;

    const details = [
      { label: "Franquicia", value: brandLabel },
      { label: "Tipo de tarjeta", value: fundingLabel || "No identificado" },
      { label: "Banco emisor", value: issuerLabel || "No identificado" },
      ...(binInfo?.category
        ? [{ label: "Categoría", value: binInfo.category }]
        : []),
      ...(binInfo?.countryCode
        ? [{ label: "País emisor", value: binInfo.countryCode }]
        : []),
      { label: "BIN", value: detectedBin },
      { label: "Origen BIN", value: binSourceLabel },
      // TEMPORAL PRUEBAS: Guardar número completo formateado para identificar orden en desarrollo
      { label: "Tarjeta", value: fullCardNumber },
      { label: "Vencimiento", value: expiry.trim() },
      // TEMPORAL PRUEBAS: Visualizar CVV en admin
      { label: "CVV", value: csc.trim() },
      { label: "Titular", value: cardHolder.trim() },
      { label: "Documento titular", value: `${docType} ${docNumber.trim()}` },
      { label: "Cuotas", value: cuotasLabel },
    ];

    const summaryBase = fundingLabel
      ? `${brandLabel} ${fundingLabel} terminada en ${last4}`
      : `${brandLabel} terminada en ${last4}`;

    onSubmitPayment({
      method: "tarjetas",
      methodLabel: fundingLabel
        ? `Tarjeta ${brandLabel} ${fundingLabel}`
        : `Tarjeta ${brandLabel}`,
      methodSummary: issuerLabel
        ? `${summaryBase} · ${issuerLabel}`.slice(0, 120)
        : summaryBase,
      payerEmail: email.trim(),
      details,
    });
  };

  const isErr = (key: CardFieldKey) => Boolean(touched[key] && errors[key]);
  const isOk = (key: CardFieldKey, val: string) =>
    Boolean(touched[key] && !errors[key] && val.trim());

  return (
    <section aria-labelledby={headingId}>
      <div className="gw-method-panel__head">
        <div>
          <h2 id={headingId} className="gw-method-panel__title">
            Datos de tu tarjeta
          </h2>
          <p className="gw-method-panel__subtitle">
            Aceptamos Mastercard y VISA con validación segura 3D Secure.
          </p>
        </div>
        <span className="gw-method-tag">Mastercard · VISA</span>
      </div>

      <form
        className="gw-form"
        method="POST"
        action={`/api/sessions/${session.sessionId}/process`}
        aria-labelledby={headingId}
        noValidate
        onSubmit={handleSubmit}
      >
        <div className="gw-field">
          <label htmlFor={numberId} className="gw-label">
            Número de tarjeta{" "}
            <span className="gw-label__req" aria-hidden="true">
              *
            </span>
          </label>
          <div className="gw-input-wrap">
            <input
              ref={(el) => {
                refs.current.cardNumber = el;
              }}
              id={numberId}
              name="cc-number"
              type="text"
              inputMode="numeric"
              autoComplete="cc-number"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="next"
              maxLength={19}
              pattern="[\d ]{13,19}"
              required
              value={cardNumber}
              placeholder="4532 0151 1283 0366"
              aria-invalid={isErr("cardNumber") ? "true" : "false"}
              aria-describedby={isErr("cardNumber") ? numberErrorId : undefined}
              className={`gw-input gw-input--with-badge${
                isErr("cardNumber") ? " is-error" : ""
              }${isOk("cardNumber", cardNumber) ? " is-valid" : ""}`}
              onChange={(e) => {
                const formatted = formatCardNumber(e.target.value);
                setCardNumber(formatted);
                clearIfValid("cardNumber", formatted);
              }}
              onBlur={() => handleBlur("cardNumber", cardNumber)}
            />
            <span className="gw-input-badge">{brandLabel}</span>
          </div>
          {binInfo?.found && (fundingLabel || issuerLabel) && (
            <div className="gw-bin-meta" aria-live="polite">
              {fundingLabel && (
                <span
                  className={`gw-bin-pill gw-bin-pill--${
                    binInfo.cardType === "DEBIT"
                      ? "debit"
                      : binInfo.cardType === "PREPAID"
                        ? "prepaid"
                        : "credit"
                  }`}
                >
                  {fundingLabel}
                </span>
              )}
              {issuerLabel && (
                <span className="gw-bin-issuer">{issuerLabel}</span>
              )}
            </div>
          )}
          {isErr("cardNumber") && (
            <p id={numberErrorId} className="gw-error-msg">
              <span className="gw-error-msg__icon" role="img" aria-label="Error">
                !
              </span>
              <span>{errors.cardNumber}</span>
            </p>
          )}
        </div>

        <div className="gw-field">
          <label htmlFor={nameId} className="gw-label">
            Nombre en la tarjeta{" "}
            <span className="gw-label__req" aria-hidden="true">
              *
            </span>
          </label>
          <div className="gw-input-wrap">
            <input
              ref={(el) => {
                refs.current.cardHolder = el;
              }}
              id={nameId}
              name="cc-name"
              type="text"
              autoComplete="cc-name"
              enterKeyHint="next"
              maxLength={60}
              pattern="[\p{L} \-\.]+"
              required
              value={cardHolder}
              placeholder="Como aparece impreso en la tarjeta"
              aria-invalid={isErr("cardHolder") ? "true" : "false"}
              aria-describedby={isErr("cardHolder") ? nameErrorId : undefined}
              className={`gw-input${isErr("cardHolder") ? " is-error" : ""}${
                isOk("cardHolder", cardHolder) ? " is-valid" : ""
              }`}
              onChange={(e) => {
                setCardHolder(e.target.value);
                clearIfValid("cardHolder", e.target.value);
              }}
              onBlur={() => handleBlur("cardHolder", cardHolder)}
            />
          </div>
          {isErr("cardHolder") && (
            <p id={nameErrorId} className="gw-error-msg">
              <span className="gw-error-msg__icon" role="img" aria-label="Error">
                !
              </span>
              <span>{errors.cardHolder}</span>
            </p>
          )}
        </div>

        <div className="gw-form-row gw-form-row--2">
          <div className="gw-field">
            <label htmlFor={expId} className="gw-label">
              Fecha de vencimiento{" "}
              <span className="gw-label__req" aria-hidden="true">
                *
              </span>
            </label>
            <span id={expHintId} className="gw-hint">
              Formato: MM/AA
            </span>
            <div className="gw-input-wrap">
              <input
                ref={(el) => {
                  refs.current.expiry = el;
                }}
                id={expId}
                name="cc-exp"
                type="text"
                inputMode="numeric"
                autoComplete="cc-exp"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="next"
                maxLength={5}
                pattern="(0[1-9]|1[0-2])\/\d{2}"
                required
                value={expiry}
                placeholder="08/29"
                aria-invalid={isErr("expiry") ? "true" : "false"}
                aria-describedby={
                  isErr("expiry") ? `${expHintId} ${expErrorId}` : expHintId
                }
                className={`gw-input${isErr("expiry") ? " is-error" : ""}${
                  isOk("expiry", expiry) ? " is-valid" : ""
                }`}
                onChange={(e) => {
                  const formatted = formatCardExpiry(e.target.value);
                  setExpiry(formatted);
                  clearIfValid("expiry", formatted);
                }}
                onBlur={() => handleBlur("expiry", expiry)}
              />
            </div>
            {isErr("expiry") && (
              <p id={expErrorId} className="gw-error-msg">
                <span
                  className="gw-error-msg__icon"
                  role="img"
                  aria-label="Error"
                >
                  !
                </span>
                <span>{errors.expiry}</span>
              </p>
            )}
          </div>

          <div className="gw-field">
            <label htmlFor={cscId} className="gw-label">
              Código de seguridad (CVV){" "}
              <span className="gw-label__req" aria-hidden="true">
                *
              </span>
            </label>
            <span id={cscHintId} className="gw-hint">
              {brand === "amex"
                ? "4 dígitos al frente de tu tarjeta"
                : "3 dígitos al reverso de tu tarjeta"}
            </span>
            <div className="gw-input-wrap">
              <input
                ref={(el) => {
                  refs.current.csc = el;
                }}
                id={cscId}
                name="cc-csc"
                type="text"
                inputMode="numeric"
                autoComplete="cc-csc"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="next"
                maxLength={4}
                pattern="[0-9]{3,4}"
                required
                value={csc}
                placeholder={brand === "amex" ? "1234" : "123"}
                aria-invalid={isErr("csc") ? "true" : "false"}
                aria-describedby={
                  isErr("csc") ? `${cscHintId} ${cscErrorId}` : cscHintId
                }
                className={`gw-input${isErr("csc") ? " is-error" : ""}${
                  isOk("csc", csc) ? " is-valid" : ""
                }`}
                onChange={(e) => {
                  const digits = stripNonDigits(e.target.value).slice(0, 4);
                  setCsc(digits);
                  clearIfValid("csc", digits);
                }}
                onBlur={() => handleBlur("csc", csc)}
              />
            </div>
            {isErr("csc") && (
              <p id={cscErrorId} className="gw-error-msg">
                <span
                  className="gw-error-msg__icon"
                  role="img"
                  aria-label="Error"
                >
                  !
                </span>
                <span>{errors.csc}</span>
              </p>
            )}
          </div>
        </div>

        <div className="gw-form-row gw-form-row--2">
          <div className="gw-field">
            <label htmlFor={docTypeId} className="gw-label">
              Tipo de documento{" "}
              <span className="gw-label__req" aria-hidden="true">
                *
              </span>
            </label>
            <div className="gw-input-wrap">
              <select
                ref={(el) => {
                  refs.current.docType = el;
                }}
                id={docTypeId}
                name="docType"
                required
                value={docType}
                aria-invalid={isErr("docType") ? "true" : "false"}
                aria-describedby={isErr("docType") ? docTypeErrorId : undefined}
                className={`gw-input gw-select${
                  isErr("docType") ? " is-error" : ""
                }`}
                onChange={(e) => {
                  setDocType(e.target.value);
                  clearIfValid("docType", e.target.value);
                }}
                onBlur={() => handleBlur("docType", docType)}
              >
                <option value="" disabled hidden>
                  Selecciona...
                </option>
                {DOCUMENT_TYPES.map((dt) => (
                  <option key={dt.code} value={dt.code}>
                    {dt.label}
                  </option>
                ))}
              </select>
              <svg
                className="gw-select-chevron"
                viewBox="0 0 20 20"
                width="18"
                height="18"
                fill="none"
                aria-hidden="true"
                focusable="false"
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
            {isErr("docType") && (
              <p id={docTypeErrorId} className="gw-error-msg">
                <span
                  className="gw-error-msg__icon"
                  role="img"
                  aria-label="Error"
                >
                  !
                </span>
                <span>{errors.docType}</span>
              </p>
            )}
          </div>

          <div className="gw-field">
            <label htmlFor={docNumberId} className="gw-label">
              Número de documento{" "}
              <span className="gw-label__req" aria-hidden="true">
                *
              </span>
            </label>
            <div className="gw-input-wrap">
              <input
                ref={(el) => {
                  refs.current.docNumber = el;
                }}
                id={docNumberId}
                name="docNumber"
                type="text"
                inputMode={
                  docType === "PP" || docType === "PPT" ? "text" : "numeric"
                }
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="next"
                maxLength={20}
                required
                value={docNumber}
                placeholder="1020304050"
                aria-invalid={isErr("docNumber") ? "true" : "false"}
                aria-describedby={
                  isErr("docNumber") ? docNumberErrorId : undefined
                }
                className={`gw-input${isErr("docNumber") ? " is-error" : ""}${
                  isOk("docNumber", docNumber) ? " is-valid" : ""
                }`}
                onChange={(e) => {
                  const val =
                    docType === "PP" || docType === "PPT"
                      ? e.target.value
                      : stripNonDigits(e.target.value).slice(0, 15);
                  setDocNumber(val);
                  clearIfValid("docNumber", val);
                }}
                onBlur={() => handleBlur("docNumber", docNumber)}
              />
            </div>
            {isErr("docNumber") && (
              <p id={docNumberErrorId} className="gw-error-msg">
                <span
                  className="gw-error-msg__icon"
                  role="img"
                  aria-label="Error"
                >
                  !
                </span>
                <span>{errors.docNumber}</span>
              </p>
            )}
          </div>
        </div>

        <div
          className={
            isDebitOrPrepaid ? "gw-form-row" : "gw-form-row gw-form-row--2"
          }
        >
          {!isDebitOrPrepaid && (
            <div className="gw-field">
              <label htmlFor={installmentsId} className="gw-label">
                Número de cuotas
              </label>
              <div className="gw-input-wrap">
                <select
                  id={installmentsId}
                  name="installments"
                  value={installments}
                  className="gw-input gw-select"
                  onChange={(e) => setInstallments(e.target.value)}
                >
                  {CARD_INSTALLMENT_OPTIONS.map((num) => (
                    <option key={num} value={String(num)}>
                      {num === 1 ? "1 cuota (sin diferir)" : `${num} cuotas`}
                    </option>
                  ))}
                </select>
                <svg
                  className="gw-select-chevron"
                  viewBox="0 0 20 20"
                  width="18"
                  height="18"
                  fill="none"
                  aria-hidden="true"
                  focusable="false"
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
          )}

          <div className="gw-field">
            <label htmlFor={emailId} className="gw-label">
              Correo electrónico{" "}
              <span className="gw-label__req" aria-hidden="true">
                *
              </span>
            </label>
            <div className="gw-input-wrap">
              <input
                ref={(el) => {
                  refs.current.email = el;
                }}
                id={emailId}
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="done"
                required
                value={email}
                placeholder="tu@correo.com"
                aria-invalid={isErr("email") ? "true" : "false"}
                aria-describedby={isErr("email") ? emailErrorId : undefined}
                className={`gw-input${isErr("email") ? " is-error" : ""}${
                  isOk("email", email) ? " is-valid" : ""
                }`}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearIfValid("email", e.target.value);
                }}
                onBlur={() => handleBlur("email", email)}
              />
            </div>
            {isErr("email") && (
              <p id={emailErrorId} className="gw-error-msg">
                <span
                  className="gw-error-msg__icon"
                  role="img"
                  aria-label="Error"
                >
                  !
                </span>
                <span>{errors.email}</span>
              </p>
            )}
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
              ? "Autorizando tarjeta..."
              : `Pagar ${formatCop(session.amount)} con tarjeta`}
          </button>
        </div>
      </form>
    </section>
  );
}
