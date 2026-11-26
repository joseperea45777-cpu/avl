"use client";

import { useId, useRef, useState } from "react";
import { COLOMBIA_PSE_BANKS, DOCUMENT_TYPES } from "@/lib/banks";
import {
  formatCop,
  stripNonDigits,
  validateDocumentNumber,
  validateEmail,
  validateUnicodeName,
} from "@/lib/validators";
import type {
  CheckoutSession,
  PaymentSubmissionPayload,
  PsePersonType,
} from "@/types/gateway";

interface PsePaymentProps {
  session: CheckoutSession;
  isSubmitting: boolean;
  isCancelling: boolean;
  onSubmitPayment: (payload: PaymentSubmissionPayload) => void;
  onCancel: () => void;
  onAnnounce: (message: string) => void;
}

type PseFieldKey = "bankCode" | "docType" | "docNumber" | "fullName" | "email";

export default function PsePayment({
  session,
  isSubmitting,
  isCancelling,
  onSubmitPayment,
  onCancel,
  onAnnounce,
}: PsePaymentProps) {
  const uid = useId().replace(/:/g, "");
  const headingId = `pse-heading-${uid}`;
  const bankId = `pse-bank-${uid}`;
  const bankErrorId = `pse-bank-err-${uid}`;
  const docTypeId = `pse-doctype-${uid}`;
  const docTypeErrorId = `pse-doctype-err-${uid}`;
  const docNumberId = `pse-docnum-${uid}`;
  const docNumberErrorId = `pse-docnum-err-${uid}`;
  const nameId = `pse-name-${uid}`;
  const nameErrorId = `pse-name-err-${uid}`;
  const emailId = `pse-email-${uid}`;
  const emailErrorId = `pse-email-err-${uid}`;

  const [personType, setPersonType] = useState<PsePersonType>("natural");
  const [bankCode, setBankCode] = useState("");
  const [docType, setDocType] = useState("CC");
  const [docNumber, setDocNumber] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState(session.payerEmail || "");

  const [touched, setTouched] = useState<Partial<Record<PseFieldKey, boolean>>>(
    {}
  );
  const [errors, setErrors] = useState<Partial<Record<PseFieldKey, string>>>(
    {}
  );

  const refs = useRef<Partial<Record<PseFieldKey, HTMLElement | null>>>({});

  const handlePersonTypeChange = (next: PsePersonType) => {
    setPersonType(next);
    if (next === "juridica") {
      setDocType("NIT");
    } else if (docType === "NIT") {
      setDocType("CC");
    }
  };

  const validateField = (
    field: PseFieldKey,
    value: string
  ): string | undefined => {
    switch (field) {
      case "bankCode":
        return value
          ? undefined
          : "Selecciona el banco desde donde realizarás el débito PSE.";
      case "docType":
        return value ? undefined : "Selecciona el tipo de documento.";
      case "docNumber":
        return validateDocumentNumber(value, docType);
      case "fullName":
        return validateUnicodeName(value);
      case "email":
        return validateEmail(value);
      default:
        return undefined;
    }
  };

  const handleBlur = (field: PseFieldKey, value: string) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const err = validateField(field, value);
    setErrors((prev) => ({ ...prev, [field]: err }));
    if (err) onAnnounce(err);
  };

  const clearIfValid = (field: PseFieldKey, value: string) => {
    if (errors[field] && !validateField(field, value)) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const fieldValues: Record<PseFieldKey, string> = {
      bankCode,
      docType,
      docNumber,
      fullName,
      email,
    };

    const orderKeys: PseFieldKey[] = [
      "bankCode",
      "docType",
      "docNumber",
      "fullName",
      "email",
    ];

    const nextTouched: Partial<Record<PseFieldKey, boolean>> = {};
    const nextErrors: Partial<Record<PseFieldKey, string>> = {};
    let firstInvalid: PseFieldKey | null = null;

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
          "Revisa los campos obligatorios para continuar a PSE."
      );
      return;
    }

    const bankName =
      COLOMBIA_PSE_BANKS.find((b) => b.code === bankCode)?.name ?? bankCode;

    onSubmitPayment({
      method: "pse",
      methodLabel: "PSE — Débito bancario",
      methodSummary: `PSE — ${bankName}`,
      payerEmail: email.trim(),
      details: [
        { label: "Banco seleccionado", value: bankName },
        {
          label: "Tipo de persona",
          value:
            personType === "natural" ? "Persona Natural" : "Persona Jurídica",
        },
        { label: "Documento", value: `${docType} ${docNumber.trim()}` },
        {
          label: personType === "natural" ? "Titular" : "Razón social",
          value: fullName.trim(),
        },
      ],
    });
  };

  const isErr = (key: PseFieldKey) => Boolean(touched[key] && errors[key]);
  const isOk = (key: PseFieldKey, val: string) =>
    Boolean(touched[key] && !errors[key] && val.trim());

  return (
    <section aria-labelledby={headingId}>
      <div className="gw-method-panel__head">
        <div>
          <h2 id={headingId} className="gw-method-panel__title">
            Autorización de pago PSE
          </h2>
          <p className="gw-method-panel__subtitle">
            Débito directo desde tu cuenta de ahorros, corriente o depósito
            electrónico en Colombia.
          </p>
        </div>
        <span className="gw-method-tag">ACH Colombia · CUS</span>
      </div>

      <form
        className="gw-form"
        method="POST"
        action={`/api/sessions/${session.sessionId}/process`}
        aria-labelledby={headingId}
        noValidate
        onSubmit={handleSubmit}
      >
        <fieldset className="gw-radio-fieldset">
          <legend className="gw-radio-legend">Tipo de persona</legend>
          <div className="gw-radio-grid">
            <label className="gw-radio-pill">
              <input
                type="radio"
                name="psePersonType"
                value="natural"
                checked={personType === "natural"}
                onChange={() => handlePersonTypeChange("natural")}
                className="gw-visually-hidden"
              />
              <span>Persona Natural</span>
            </label>

            <label className="gw-radio-pill">
              <input
                type="radio"
                name="psePersonType"
                value="juridica"
                checked={personType === "juridica"}
                onChange={() => handlePersonTypeChange("juridica")}
                className="gw-visually-hidden"
              />
              <span>Persona Jurídica</span>
            </label>
          </div>
        </fieldset>

        <div className="gw-field">
          <label htmlFor={bankId} className="gw-label">
            Entidad financiera (Banco){" "}
            <span className="gw-label__req" aria-hidden="true">
              *
            </span>
          </label>
          <div className="gw-input-wrap">
            <select
              ref={(el) => {
                refs.current.bankCode = el;
              }}
              id={bankId}
              name="pseBank"
              required
              value={bankCode}
              aria-invalid={isErr("bankCode") ? "true" : "false"}
              aria-describedby={isErr("bankCode") ? bankErrorId : undefined}
              className={`gw-input gw-select${
                isErr("bankCode") ? " is-error" : ""
              }${isOk("bankCode", bankCode) ? " is-valid" : ""}`}
              onChange={(e) => {
                setBankCode(e.target.value);
                clearIfValid("bankCode", e.target.value);
              }}
              onBlur={() => handleBlur("bankCode", bankCode)}
            >
              <option value="" disabled hidden>
                Selecciona tu banco...
              </option>
              {COLOMBIA_PSE_BANKS.map((bank) => (
                <option key={bank.code} value={bank.code}>
                  {bank.name}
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
          {isErr("bankCode") && (
            <p id={bankErrorId} className="gw-error-msg">
              <span className="gw-error-msg__icon" role="img" aria-label="Error">
                !
              </span>
              <span>{errors.bankCode}</span>
            </p>
          )}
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
                name="pseDocType"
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
                name="pseDocNumber"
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
                placeholder={docType === "NIT" ? "900123456" : "1020304050"}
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

        <div className="gw-form-row gw-form-row--2">
          <div className="gw-field">
            <label htmlFor={nameId} className="gw-label">
              {personType === "natural" ? "Nombre completo" : "Razón social"}{" "}
              <span className="gw-label__req" aria-hidden="true">
                *
              </span>
            </label>
            <div className="gw-input-wrap">
              <input
                ref={(el) => {
                  refs.current.fullName = el;
                }}
                id={nameId}
                name="pseFullName"
                type="text"
                autoComplete="name"
                enterKeyHint="next"
                maxLength={80}
                required
                value={fullName}
                placeholder={
                  personType === "natural"
                    ? "Nombre y apellidos"
                    : "Nombre de la empresa"
                }
                aria-invalid={isErr("fullName") ? "true" : "false"}
                aria-describedby={isErr("fullName") ? nameErrorId : undefined}
                className={`gw-input${isErr("fullName") ? " is-error" : ""}${
                  isOk("fullName", fullName) ? " is-valid" : ""
                }`}
                onChange={(e) => {
                  setFullName(e.target.value);
                  clearIfValid("fullName", e.target.value);
                }}
                onBlur={() => handleBlur("fullName", fullName)}
              />
            </div>
            {isErr("fullName") && (
              <p id={nameErrorId} className="gw-error-msg">
                <span
                  className="gw-error-msg__icon"
                  role="img"
                  aria-label="Error"
                >
                  !
                </span>
                <span>{errors.fullName}</span>
              </p>
            )}
          </div>

          <div className="gw-field">
            <label htmlFor={emailId} className="gw-label">
              Correo registrado en PSE{" "}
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
                name="pseEmail"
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

        <div className="gw-info-box">
          <svg
            viewBox="0 0 20 20"
            width="18"
            height="18"
            fill="none"
            aria-hidden="true"
            focusable="false"
          >
            <circle
              cx="10"
              cy="10"
              r="8.5"
              stroke="currentColor"
              strokeWidth="1.6"
            />
            <path
              d="M10 9V14M10 6.2H10.01"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
          <span>
            Serás dirigido al portal seguro de tu entidad financiera para
            autorizar el débito por{" "}
            <strong>{formatCop(session.amount)}</strong> y recibir tu código CUS.
          </span>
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
              ? "Conectando con PSE..."
              : `Continuar a PSE — ${formatCop(session.amount)}`}
          </button>
        </div>
      </form>
    </section>
  );
}
