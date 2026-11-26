"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import type { ConvenioFormSchema, FormFieldSchema } from "@/lib/convenioForms";
import type { ConvenioRecord } from "@/lib/convenios";

interface PaymentFormProps {
  convenio: ConvenioRecord;
  displayName: string;
  schema: ConvenioFormSchema;
}

type PaymentMethod = "breb" | "tarjetas" | "pse";

const STOP_WORDS = new Set([
  "DE",
  "DEL",
  "LA",
  "LAS",
  "EL",
  "LOS",
  "Y",
  "E",
  "EN",
  "POR",
  "PARA",
  "CON",
]);

function getInitials(name: string): string {
  const clean = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .trim()
    .toUpperCase();

  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length === 0) return "CV";

  const significant = words.filter((w, i) => i === 0 || !STOP_WORDS.has(w));
  if (significant.length >= 2) {
    return `${significant[0][0]}${significant[1][0]}`;
  }
  return significant[0].slice(0, 2);
}

function formatCopDigits(digits: string): string {
  if (!digits) return "";
  const num = Number.parseInt(digits, 10);
  if (!Number.isFinite(num) || num <= 0) return "";
  return num.toLocaleString("es-CO");
}

function StepperConvenioLogo({ logo, name }: { logo: string; name: string }) {
  const isDefaultUrl =
    !logo || logo.toLowerCase().includes("agreement-default");
  const [failed, setFailed] = useState(isDefaultUrl);

  useEffect(() => {
    setFailed(!logo || logo.toLowerCase().includes("agreement-default"));
  }, [logo]);

  if (failed) {
    return (
      <div className="pay-stepper-logo-fallback" aria-hidden="true">
        {getInitials(name)}
      </div>
    );
  }

  return (
    <img
      className="pay-stepper-logo-img"
      src={logo}
      alt={`Logo de ${name}`}
      loading="eager"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  );
}

export default function PaymentForm({
  convenio,
  displayName,
  schema,
}: PaymentFormProps) {
  const baseId = useId().replace(/:/g, "");
  const detailSwitchId = `detail-switch-${baseId}`;
  const detailTextId = `detail-text-${baseId}`;
  const termsId = `terms-${baseId}`;
  const lookupAmountId = `lookup-amount-${baseId}`;

  const [step, setStep] = useState<1 | 2 | 3>(1);

  const [values, setValues] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const f of schema.fields) {
      init[f.id] = "";
    }
    return init;
  });

  // Para convenios en modo "lookup", el valor se consulta/ingresa en el paso 2
  const [lookupAmountDigits, setLookupAmountDigits] = useState("");
  const [showDetail, setShowDetail] = useState(false);
  const [detailNote, setDetailNote] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    schema.showBreB ? "breb" : "pse"
  );
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [statusMessage, setStatusMessage] = useState("");
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [gatewayError, setGatewayError] = useState<string | null>(null);
  const [honeypot, setHoneypot] = useState("");
  const formLoadedAtRef = useRef<number>(Date.now());

  const fieldRefs = useRef<Record<string, HTMLElement | null>>({});
  const termsRef = useRef<HTMLInputElement>(null);
  const lookupAmountRef = useRef<HTMLInputElement>(null);
  const step2HeadingRef = useRef<HTMLHeadingElement>(null);
  const step3HeadingRef = useRef<HTMLHeadingElement>(null);
  const idempotencyKeyRef = useRef<string>(
    `idem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  );

  // Polyfill condicional obligatorio para <input type="checkbox" switch>
  useEffect(() => {
    if (
      schema.showDetailSwitch &&
      typeof HTMLInputElement !== "undefined" &&
      !("switch" in HTMLInputElement.prototype)
    ) {
      import("input-switch-polyfill").catch(() => {});
    }
  }, [schema.showDetailSwitch]);

  const currencyField = schema.fields.find((f) => f.kind === "currency");
  const activeAmountDigits = currencyField
    ? values[currencyField.id] || ""
    : lookupAmountDigits;
  const formattedAmount = formatCopDigits(activeAmountDigits);

  const validateSingleField = (
    field: FormFieldSchema,
    rawValue: string
  ): string | undefined => {
    const val = rawValue.trim();

    if (field.required && !val) {
      if (field.kind === "select") {
        return `Selecciona una opción en ${field.label}.`;
      }
      if (field.kind === "currency") {
        return `Ingresa un ${field.label.toLowerCase()} mayor a $ 0.`;
      }
      return `Completa el campo ${field.label}.`;
    }

    if (!val) return undefined;

    if (field.kind === "currency") {
      const n = Number.parseInt(val, 10);
      if (!Number.isFinite(n) || n <= 0) {
        return "Ingresa un valor mayor a $ 0.";
      }
    }

    if (field.kind === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
      return "Ingresa un correo electrónico válido.";
    }

    return undefined;
  };

  const handleFieldBlur = (field: FormFieldSchema) => {
    setTouched((prev) => ({ ...prev, [field.id]: true }));
    const err = validateSingleField(field, values[field.id] ?? "");
    setErrors((prev) => ({ ...prev, [field.id]: err }));
  };

  const handleFieldChange = (field: FormFieldSchema, rawInput: string) => {
    const nextVal =
      field.kind === "currency"
        ? rawInput.replace(/\D/g, "").slice(0, 10)
        : rawInput;

    setValues((prev) => ({ ...prev, [field.id]: nextVal }));

    if (errors[field.id]) {
      const err = validateSingleField(field, nextVal);
      if (!err) {
        setErrors((prev) => ({ ...prev, [field.id]: undefined }));
      }
    }
  };

  const handleStep1Submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const nextTouched: Record<string, boolean> = {};
    const nextErrors: Record<string, string | undefined> = {};
    let firstInvalidId: string | null = null;

    for (const field of schema.fields) {
      nextTouched[field.id] = true;
      const err = validateSingleField(field, values[field.id] ?? "");
      nextErrors[field.id] = err;
      if (err && !firstInvalidId) {
        firstInvalidId = field.id;
      }
    }

    if (schema.showTermsInStep1) {
      nextTouched.terms = true;
      if (!acceptedTerms) {
        nextErrors.terms =
          "Debes aceptar los términos y condiciones para continuar.";
        if (!firstInvalidId) firstInvalidId = "terms";
      }
    }

    setTouched((prev) => ({ ...prev, ...nextTouched }));
    setErrors(nextErrors);

    if (firstInvalidId) {
      if (firstInvalidId === "terms") {
        termsRef.current?.focus();
      } else {
        fieldRefs.current[firstInvalidId]?.focus();
      }
      setStatusMessage(
        nextErrors[firstInvalidId] ?? "Revisa los campos obligatorios."
      );
      return;
    }

    setStatusMessage(
      "Datos validados. Revisa el resumen para completar tu pago."
    );
    setStep(2);
    window.requestAnimationFrame(() => {
      step2HeadingRef.current?.focus();
    });
  };

  const handleStep2Confirm = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    if (isRedirecting) return;

    if (schema.mode === "lookup") {
      const amountNum = Number.parseInt(lookupAmountDigits, 10);
      if (!Number.isFinite(amountNum) || amountNum <= 0) {
        setTouched((prev) => ({ ...prev, lookupAmount: true }));
        setErrors((prev) => ({
          ...prev,
          lookupAmount: "Ingresa el valor a pagar para confirmar.",
        }));
        lookupAmountRef.current?.focus();
        return;
      }
      if (!acceptedTerms) {
        setTouched((prev) => ({ ...prev, terms: true }));
        setErrors((prev) => ({
          ...prev,
          terms: "Debes aceptar los términos y condiciones para continuar.",
        }));
        termsRef.current?.focus();
        return;
      }
    }

    const amountNum = Number.parseInt(activeAmountDigits, 10) || 0;
    const refField = schema.fields.find(
      (f) => f.kind !== "currency" && f.kind !== "email" && values[f.id]?.trim()
    );
    const emailField = schema.fields.find(
      (f) => f.kind === "email" && values[f.id]?.trim()
    );
    const extraFields = schema.fields
      .filter((f) => f.kind !== "currency" && values[f.id]?.trim())
      .map((f) => ({ label: f.label, value: values[f.id].trim() }));

    setGatewayError(null);
    setIsRedirecting(true);
    setStatusMessage("Conectando con la pasarela de pagos segura...");

    try {
      const response = await fetch("/api/checkout/init", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: idempotencyKeyRef.current,
          honeypot,
          formLoadedAt: formLoadedAtRef.current,
          convenioId: convenio.idConv,
          convenioName: displayName,
          reference: refField ? values[refField.id].trim() : convenio.idConv,
          amount: amountNum,
          method: paymentMethod,
          detailNote:
            showDetail && detailNote.trim() ? detailNote.trim() : undefined,
          payerEmail: emailField ? values[emailField.id].trim() : undefined,
          extraFields,
        }),
      });

      const data = (await response.json()) as {
        checkoutUrl?: string;
        error?: string;
      };

      if (!response.ok || !data.checkoutUrl) {
        throw new Error(
          data.error ||
            "No fue posible iniciar la sesión en la pasarela de pagos."
        );
      }

      window.location.assign(data.checkoutUrl);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "No pudimos conectar con la pasarela de pagos.";
      setGatewayError(msg);
      setStatusMessage(msg);
      setIsRedirecting(false);
    }
  };

  const methodLabel =
    paymentMethod === "breb"
      ? "Bre-B"
      : paymentMethod === "tarjetas"
        ? "Tarjetas de Crédito / Débito"
        : "PSE";

  const switchAttrProps = { switch: "" } as Record<string, unknown>;

  return (
    <div className="pay-grid">
      {/* Columna izquierda: Stepper de 3 pasos + Logo del convenio */}
      <aside className="pay-stepper-col">
        <nav aria-label="Progreso del pago">
          <ol className="pay-stepper">
            <li
              className={`pay-step${step === 1 ? " is-active" : ""}${
                step > 1 ? " is-done" : ""
              }`}
              aria-current={step === 1 ? "step" : undefined}
            >
              <span className="pay-step__circle" aria-hidden="true">
                {step > 1 ? "✓" : "1"}
              </span>
              <div className="pay-step__body">
                <p className="pay-step__title">Datos de tu pago</p>
                {step === 1 && (
                  <p className="pay-step__desc">{schema.stepperHelpText}</p>
                )}
              </div>
            </li>

            <li
              className={`pay-step${step === 2 ? " is-active" : ""}${
                step > 2 ? " is-done" : ""
              }`}
              aria-current={step === 2 ? "step" : undefined}
            >
              <span className="pay-step__circle" aria-hidden="true">
                {step > 2 ? "✓" : "2"}
              </span>
              <div className="pay-step__body">
                <p className="pay-step__title">Realiza tu pago seguro</p>
                {step === 2 && (
                  <p className="pay-step__desc">
                    Verifica los datos del servicio y confirma tu transacción.
                  </p>
                )}
              </div>
            </li>

            <li
              className={`pay-step${step === 3 ? " is-active" : ""}`}
              aria-current={step === 3 ? "step" : undefined}
            >
              <span className="pay-step__circle" aria-hidden="true">
                3
              </span>
              <div className="pay-step__body">
                <p className="pay-step__title">Recibe tu comprobante</p>
                {step === 3 && (
                  <p className="pay-step__desc">
                    Guarda o descarga el soporte de tu pago.
                  </p>
                )}
              </div>
            </li>
          </ol>
        </nav>

        {schema.showLogoInStepper && (
          <div className="pay-stepper-logo">
            <StepperConvenioLogo logo={convenio.logo} name={displayName} />
          </div>
        )}
      </aside>

      {/* Columna derecha: Formulario dinámico según el convenio */}
      <div className="pay-form-col">
        <div className="pay-service-header">
          <p className="pay-service-eyebrow">Servicio a pagar</p>
          <h2 className="pay-service-name" id="pay-service-heading">
            {displayName}
          </h2>
        </div>

        {/* Paso 1: Formulario dinámico */}
        <form
          className="pay-form"
          aria-labelledby="pay-service-heading"
          method="POST"
          action={`/pago/${encodeURIComponent(convenio.idConv)}`}
          noValidate
          hidden={step !== 1}
          onSubmit={handleStep1Submit}
        >
          {/* Caja celeste de Ubicación (cuando aplica al convenio) */}
          {schema.location && (
            <div className="pay-location-box">
              <strong>Ubicación:</strong> {schema.location}
            </div>
          )}

          {/* Campos dinámicos propios del convenio */}
          {schema.fields.map((field, index) => {
            const inputDomId = `${field.id}-${baseId}`;
            const rawVal = values[field.id] ?? "";
            const displayVal =
              field.kind === "currency"
                ? rawVal
                  ? `$ ${formatCopDigits(rawVal)}`
                  : ""
                : rawVal;
            const fieldError = touched[field.id] ? errors[field.id] : undefined;
            const isLastField = index === schema.fields.length - 1;

            if (field.kind === "select") {
              return (
                <div className="pay-field" key={field.id}>
                  <div className="pay-input-wrap pay-input-wrap--select">
                    <label htmlFor={inputDomId} className="pay-float-label">
                      {field.label}
                      {field.required && <span aria-hidden="true"> *</span>}
                    </label>
                    <select
                      ref={(el) => {
                        fieldRefs.current[field.id] = el;
                      }}
                      id={inputDomId}
                      name={field.id}
                      required={field.required}
                      value={rawVal}
                      aria-invalid={Boolean(fieldError)}
                      aria-describedby={
                        fieldError ? `${inputDomId}-error` : undefined
                      }
                      className={`pay-input pay-select${
                        rawVal ? " has-value" : ""
                      }${fieldError ? " is-error" : ""}`}
                      onChange={(e) => handleFieldChange(field, e.target.value)}
                      onBlur={() => handleFieldBlur(field)}
                    >
                      <option value="" disabled hidden />
                      {(field.options ?? []).map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                    <svg
                      className="pay-select-chevron"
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
                  {fieldError && (
                    <p className="pay-field-error" id={`${inputDomId}-error`}>
                      {fieldError}
                    </p>
                  )}
                </div>
              );
            }

            const inputType =
              field.kind === "email"
                ? "email"
                : field.kind === "tel"
                  ? "tel"
                  : "text";

            const inputMode =
              field.kind === "currency" || field.kind === "numeric"
                ? "numeric"
                : field.kind === "tel"
                  ? "tel"
                  : field.kind === "email"
                    ? "email"
                    : "text";

            const isIdentifier =
              field.kind === "numeric" ||
              field.kind === "email" ||
              field.kind === "currency";

            return (
              <div className="pay-field" key={field.id}>
                <div className="pay-input-wrap">
                  <label htmlFor={inputDomId} className="pay-float-label">
                    {field.label}
                    {field.required && <span aria-hidden="true"> *</span>}
                  </label>
                  <input
                    ref={(el) => {
                      fieldRefs.current[field.id] = el;
                    }}
                    id={inputDomId}
                    name={field.id}
                    type={inputType}
                    inputMode={inputMode}
                    autoComplete={
                      field.kind === "email"
                        ? "email"
                        : field.kind === "tel"
                          ? "tel"
                          : undefined
                    }
                    autoCorrect={isIdentifier ? "off" : undefined}
                    autoCapitalize={isIdentifier ? "none" : undefined}
                    spellCheck={isIdentifier ? false : undefined}
                    enterKeyHint={isLastField ? "done" : "next"}
                    maxLength={field.maxLength ?? 60}
                    required={field.required}
                    value={displayVal}
                    aria-invalid={Boolean(fieldError)}
                    aria-describedby={
                      fieldError ? `${inputDomId}-error` : undefined
                    }
                    placeholder=" "
                    className={`pay-input${fieldError ? " is-error" : ""}`}
                    onChange={(e) => handleFieldChange(field, e.target.value)}
                    onBlur={() => handleFieldBlur(field)}
                  />
                </div>
                {fieldError && (
                  <p className="pay-field-error" id={`${inputDomId}-error`}>
                    {fieldError}
                  </p>
                )}
              </div>
            );
          })}

          {/* Valor de la transacción (solo en convenios de valor abierto) */}
          {schema.mode === "open-amount" && (
            <div className="pay-total-row">
              <span className="pay-total-row__label">
                Valor de la transacción
              </span>
              <span className="pay-total-row__value">
                $ {formattedAmount || "0"}
              </span>
            </div>
          )}

          {/* Switch "Agregar detalle del pago" (solo en convenios de valor abierto) */}
          {schema.showDetailSwitch && (
            <div className="pay-detail-toggle-block">
              <label htmlFor={detailSwitchId} className="pay-switch-row">
                <span className="pay-switch-row__label">
                  Agregar detalle del pago
                </span>
                <input
                  id={detailSwitchId}
                  name="addDetail"
                  type="checkbox"
                  className="pay-switch-input"
                  checked={showDetail}
                  aria-expanded={showDetail}
                  aria-controls={showDetail ? detailTextId : undefined}
                  onChange={(e) => setShowDetail(e.target.checked)}
                  {...switchAttrProps}
                />
              </label>

              {showDetail && (
                <div className="pay-detail-note">
                  <label
                    htmlFor={detailTextId}
                    className="pay-detail-note__label"
                  >
                    Detalle adicional (opcional)
                  </label>
                  <textarea
                    id={detailTextId}
                    name="detailNote"
                    rows={2}
                    maxLength={200}
                    value={detailNote}
                    placeholder="Escribe una nota o descripción para tu comprobante"
                    className="pay-textarea"
                    onChange={(e) => setDetailNote(e.target.value)}
                  />
                </div>
              )}
            </div>
          )}

          {/* Selector de medios de pago */}
          <fieldset className="pay-methods-fieldset">
            <legend className="pay-methods-legend">
              {schema.mode === "open-amount"
                ? "Selecciona el medio de pago para continuar tu transacción:"
                : "Medios de pago:"}
            </legend>

            <div
              className={`pay-methods-layout${
                !schema.showBreB ? " pay-methods-layout--compact" : ""
              }`}
            >
              {schema.showBreB && (
                <label className="pay-method-card pay-method-card--breb">
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="breb"
                    checked={paymentMethod === "breb"}
                    onChange={() => setPaymentMethod("breb")}
                    className="sr-only"
                  />
                  <span className="pay-method-card__check" aria-hidden="true">
                    ✓
                  </span>
                  <img
                    src="/img/medios/bre-b.svg"
                    alt="Bre-B"
                    width={92}
                    height={28}
                    className="pay-method-logo pay-method-logo--breb"
                  />
                  <span className="pay-method-sub">Pago inmediato</span>
                </label>
              )}

              <div className="pay-methods-other-box">
                <p className="pay-methods-other-box__title">
                  {schema.mode === "open-amount"
                    ? "Otros medios de pago:"
                    : "Otros medios de pago"}
                </p>
                <div className="pay-methods-other-grid">
                  <label className="pay-method-card pay-method-card--mini">
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="tarjetas"
                      checked={paymentMethod === "tarjetas"}
                      onChange={() => setPaymentMethod("tarjetas")}
                      className="sr-only"
                    />
                    <span className="pay-method-card__check" aria-hidden="true">
                      ✓
                    </span>
                    <img
                      src="/img/medios/visa-logo.png"
                      alt="Tarjetas Mastercard y VISA"
                      width={96}
                      height={25}
                      className="pay-method-logo pay-method-logo--cards"
                    />
                  </label>

                  <label className="pay-method-card pay-method-card--mini">
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="pse"
                      checked={paymentMethod === "pse"}
                      onChange={() => setPaymentMethod("pse")}
                      className="sr-only"
                    />
                    <span className="pay-method-card__check" aria-hidden="true">
                      ✓
                    </span>
                    <img
                      src="/img/medios/pse-logo.png"
                      alt="PSE"
                      width={78}
                      height={31}
                      className="pay-method-logo pay-method-logo--pse"
                    />
                  </label>
                </div>
              </div>
            </div>
          </fieldset>

          {/* Términos y botones según modo */}
          {schema.showTermsInStep1 ? (
            <>
              <div className="pay-terms-block">
                <div className="pay-terms-row">
                  <input
                    ref={termsRef}
                    id={termsId}
                    name="terms"
                    type="checkbox"
                    required
                    checked={acceptedTerms}
                    aria-invalid={touched.terms && Boolean(errors.terms)}
                    aria-describedby={
                      errors.terms ? `${termsId}-error` : undefined
                    }
                    className="pay-terms-checkbox"
                    onChange={(e) => {
                      setAcceptedTerms(e.target.checked);
                      if (e.target.checked && errors.terms) {
                        setErrors((prev) => ({ ...prev, terms: undefined }));
                      }
                    }}
                  />
                  <label htmlFor={termsId} className="pay-terms-label">
                    Acepto{" "}
                    <Link
                      href="#terminos"
                      className="pay-terms-link"
                      onClick={(e) => e.preventDefault()}
                    >
                      términos y condiciones
                    </Link>
                  </label>
                </div>
                {touched.terms && errors.terms && (
                  <p className="pay-field-error" id={`${termsId}-error`}>
                    {errors.terms}
                  </p>
                )}
              </div>

              <p className="pay-register-note">
                ¡Agiliza tu pago si ya te encuentras registrado en nuestro
                portal!
              </p>

              <div className="pay-actions">
                <button type="submit" className="pay-btn-primary">
                  {formattedAmount ? `Pagar $ ${formattedAmount}` : "Pagar"}
                </button>
                <button
                  type="button"
                  className="pay-btn-primary"
                  onClick={() =>
                    setStatusMessage(
                      "Inicia sesión desde tu cuenta para agilizar pagos frecuentes."
                    )
                  }
                >
                  Agiliza tu pago
                </button>
              </div>
            </>
          ) : (
            <div className="pay-actions pay-actions--lookup">
              <button type="submit" className="pay-btn-primary">
                Continuar
              </button>
            </div>
          )}
        </form>

        {/* Paso 2: Confirmación / Valor de factura */}
        {step === 2 && (
          <form
            className="pay-summary-card"
            aria-labelledby="step2-title"
            noValidate
            onSubmit={handleStep2Confirm}
          >
            <h3
              id="step2-title"
              ref={step2HeadingRef}
              tabIndex={-1}
              className="pay-summary-card__title"
            >
              Confirma los datos de tu pago
            </h3>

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
                name="business_website"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
              />
            </div>

            <dl className="pay-summary-list">
              <div className="pay-summary-row">
                <dt>Convenio</dt>
                <dd>{displayName}</dd>
              </div>
              {schema.location && (
                <div className="pay-summary-row">
                  <dt>Ubicación</dt>
                  <dd>{schema.location}</dd>
                </div>
              )}
              {schema.fields.map((field) => {
                const rawVal = values[field.id]?.trim();
                if (!rawVal) return null;
                return (
                  <div className="pay-summary-row" key={field.id}>
                    <dt>{field.label}</dt>
                    <dd>
                      {field.kind === "currency"
                        ? `$ ${formatCopDigits(rawVal)}`
                        : rawVal}
                    </dd>
                  </div>
                );
              })}
              {showDetail && detailNote.trim() && (
                <div className="pay-summary-row">
                  <dt>Detalle</dt>
                  <dd>{detailNote}</dd>
                </div>
              )}
              <div className="pay-summary-row">
                <dt>Medio de pago</dt>
                <dd>{methodLabel}</dd>
              </div>
              {schema.mode === "open-amount" && (
                <div className="pay-summary-row pay-summary-row--total">
                  <dt>Valor total</dt>
                  <dd>$ {formattedAmount}</dd>
                </div>
              )}
            </dl>

            {/* En modo consulta (lookup), pedir el valor y aceptación de términos antes de pagar */}
            {schema.mode === "lookup" && (
              <div className="pay-lookup-confirm-fields">
                <div className="pay-field">
                  <div className="pay-input-wrap">
                    <label htmlFor={lookupAmountId} className="pay-float-label">
                      Valor a pagar <span aria-hidden="true">*</span>
                    </label>
                    <input
                      ref={lookupAmountRef}
                      id={lookupAmountId}
                      name="lookupAmount"
                      type="text"
                      inputMode="numeric"
                      autoCorrect="off"
                      spellCheck={false}
                      required
                      value={formattedAmount ? `$ ${formattedAmount}` : ""}
                      aria-invalid={
                        touched.lookupAmount && Boolean(errors.lookupAmount)
                      }
                      aria-describedby={
                        errors.lookupAmount
                          ? `${lookupAmountId}-error`
                          : undefined
                      }
                      placeholder=" "
                      className={`pay-input${
                        touched.lookupAmount && errors.lookupAmount
                          ? " is-error"
                          : ""
                      }`}
                      onChange={(e) => {
                        const digits = e.target.value
                          .replace(/\D/g, "")
                          .slice(0, 10);
                        setLookupAmountDigits(digits);
                        if (Number.parseInt(digits, 10) > 0 && errors.lookupAmount) {
                          setErrors((prev) => ({
                            ...prev,
                            lookupAmount: undefined,
                          }));
                        }
                      }}
                    />
                  </div>
                  {touched.lookupAmount && errors.lookupAmount && (
                    <p
                      className="pay-field-error"
                      id={`${lookupAmountId}-error`}
                    >
                      {errors.lookupAmount}
                    </p>
                  )}
                </div>

                <div className="pay-terms-block">
                  <div className="pay-terms-row">
                    <input
                      ref={termsRef}
                      id={termsId}
                      name="terms"
                      type="checkbox"
                      required
                      checked={acceptedTerms}
                      aria-invalid={touched.terms && Boolean(errors.terms)}
                      aria-describedby={
                        errors.terms ? `${termsId}-error` : undefined
                      }
                      className="pay-terms-checkbox"
                      onChange={(e) => {
                        setAcceptedTerms(e.target.checked);
                        if (e.target.checked && errors.terms) {
                          setErrors((prev) => ({ ...prev, terms: undefined }));
                        }
                      }}
                    />
                    <label htmlFor={termsId} className="pay-terms-label">
                      Acepto{" "}
                      <Link
                        href="#terminos"
                        className="pay-terms-link"
                        onClick={(e) => e.preventDefault()}
                      >
                        términos y condiciones
                      </Link>
                    </label>
                  </div>
                  {touched.terms && errors.terms && (
                    <p className="pay-field-error" id={`${termsId}-error`}>
                      {errors.terms}
                    </p>
                  )}
                </div>
              </div>
            )}

            {gatewayError && (
              <p
                className="pay-field-error"
                role="alert"
                style={{ marginBlockEnd: "12px", paddingInlineStart: 0 }}
              >
                {gatewayError}
              </p>
            )}

            <div className="pay-actions">
              <button
                type="button"
                className="pay-btn-outline"
                disabled={isRedirecting}
                onClick={() => {
                  setGatewayError(null);
                  idempotencyKeyRef.current = `idem-${Date.now()}-${Math.random()
                    .toString(36)
                    .slice(2, 10)}`;
                  setStep(1);
                }}
              >
                Editar datos
              </button>
              <button
                type="submit"
                className="pay-btn-primary"
                disabled={isRedirecting}
              >
                {isRedirecting
                  ? "Redirigiendo a la pasarela..."
                  : formattedAmount
                    ? `Confirmar pago $ ${formattedAmount}`
                    : "Confirmar pago"}
              </button>
            </div>
          </form>
        )}

        {/* Paso 3: Comprobante */}
        {step === 3 && (
          <section className="pay-summary-card" aria-labelledby="step3-title">
            <div className="pay-receipt-badge" aria-hidden="true">
              ✓
            </div>
            <h3
              id="step3-title"
              ref={step3HeadingRef}
              tabIndex={-1}
              className="pay-summary-card__title"
            >
              Comprobante de transacción
            </h3>
            <p className="pay-receipt-subtitle">
              Tu solicitud de pago para <strong>{displayName}</strong> por{" "}
              <strong>$ {formattedAmount}</strong> vía{" "}
              <strong>{methodLabel}</strong> quedó lista.
            </p>
            <div className="pay-actions">
              <Link href="/" className="pay-btn-primary">
                Volver al inicio
              </Link>
              <button
                type="button"
                className="pay-btn-outline"
                onClick={() => setStep(1)}
              >
                Realizar otro pago
              </button>
            </div>
          </section>
        )}

        <p className="sr-only" role="status" aria-live="polite">
          {statusMessage}
        </p>
      </div>
    </div>
  );
}
