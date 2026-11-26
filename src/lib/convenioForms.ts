import type { ConvenioRecord } from "@/lib/convenios";

export type FieldKind = "text" | "numeric" | "email" | "tel" | "currency" | "select";

export interface FormFieldSchema {
  id: string;
  label: string;
  required: boolean;
  kind: FieldKind;
  options?: string[];
  maxLength?: number;
}

export type PaymentFormMode = "lookup" | "open-amount";

export interface ConvenioFormSchema {
  mode: PaymentFormMode;
  location?: string;
  showLogoInStepper: boolean;
  showBreB: boolean;
  showDetailSwitch: boolean;
  showTermsInStep1: boolean;
  stepperHelpText: string;
  fields: FormFieldSchema[];
}

const DEFAULT_INTENTS = [
  "Pago total",
  "Pago parcial",
  "Abono a obligación",
  "Cuota periódica",
  "Otro concepto",
];

/**
 * Overrides opcionales por idConv para convenios con campos extendidos o ubicación
 * que no venían poblados en el volcado original de convenios_db.js.
 */
const CONVENIO_FORM_OVERRIDES: Record<string, Partial<ConvenioFormSchema>> = {
  // Car Recaudo (captura de pago abierto con 6 campos)
  "00034938": {
    mode: "open-amount",
    showLogoInStepper: false,
    showBreB: true,
    showDetailSwitch: true,
    showTermsInStep1: true,
    stepperHelpText:
      "Completa los campos obligatorios (*). Lee y acepta términos y condiciones.",
    fields: [
      { id: "nit_o_cc", label: "Nit o cc", required: true, kind: "numeric", maxLength: 20 },
      {
        id: "intencion_de_pago",
        label: "Intención de pago",
        required: true,
        kind: "select",
        options: DEFAULT_INTENTS,
      },
      { id: "concepto_de_pago", label: "Concepto de pago", required: false, kind: "text", maxLength: 80 },
      { id: "referencia_de_pago", label: "Referencia de pago", required: false, kind: "text", maxLength: 40 },
      { id: "telefono", label: "Teléfono", required: false, kind: "tel", maxLength: 15 },
      { id: "valor_a_pagar", label: "Valor a pagar", required: true, kind: "currency", maxLength: 15 },
    ],
  },
  // Acueducto Emp Pub Puerto Boyaca (captura de consulta por código interno + ubicación)
  "00005442": {
    mode: "lookup",
    location: "Puerto Boyaca - Boyacá",
    showLogoInStepper: true,
    showBreB: false,
    showDetailSwitch: false,
    showTermsInStep1: false,
    stepperHelpText:
      "Ingresa los datos necesarios para realizar tu pago, recuerda que los campos con asterisco son obligatorios. Lee y acepta términos y condiciones.",
    fields: [
      {
        id: "digite_codigo_interno",
        label: "Digite código interno",
        required: true,
        kind: "numeric",
        maxLength: 30,
      },
    ],
  },
};

function normalizeForMatch(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function cleanFieldLabel(rawLabel: string): { label: string; required: boolean } {
  const required = rawLabel.includes("*");
  const label = rawLabel.replace(/\s*\*\s*/g, "").trim();
  return { label: label || "Referencia de pago", required };
}

function inferFieldKind(label: string): FieldKind {
  const norm = normalizeForMatch(label);

  if (norm.includes("correo") || norm.includes("email") || norm.includes("e-mail")) {
    return "email";
  }
  if (norm.includes("telefono") || norm.includes("celular") || norm.includes("movil")) {
    return "tel";
  }
  if (norm.includes("valor") || norm.includes("monto") || norm.includes("importe")) {
    return "currency";
  }
  if (norm.includes("intencion de pago")) {
    return "select";
  }
  if (
    norm.includes("nit") ||
    norm.includes("cedula") ||
    norm.includes("documento") ||
    norm.includes("identificacion") ||
    norm.includes("factura") ||
    norm.includes("codigo") ||
    norm.includes("cuenta") ||
    norm.includes("obligacion") ||
    norm.includes("tarjeta") ||
    norm.includes("referencia") ||
    norm.includes("ano")
  ) {
    return "numeric";
  }
  return "text";
}

function toSafeId(rawId: string, idx: number): string {
  const cleaned = rawId
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
  return cleaned || `campo_${idx + 1}`;
}

export function buildConvenioFormSchema(
  convenio: ConvenioRecord
): ConvenioFormSchema {
  const override = CONVENIO_FORM_OVERRIDES[convenio.idConv];
  if (override && override.fields) {
    return {
      mode: override.mode ?? "lookup",
      location: override.location ?? (convenio.location || undefined),
      showLogoInStepper: override.showLogoInStepper ?? true,
      showBreB: override.showBreB ?? false,
      showDetailSwitch: override.showDetailSwitch ?? false,
      showTermsInStep1: override.showTermsInStep1 ?? false,
      stepperHelpText:
        override.stepperHelpText ??
        "Ingresa los datos necesarios para realizar tu pago, recuerda que los campos con asterisco son obligatorios. Lee y acepta términos y condiciones.",
      fields: override.fields,
    };
  }

  const rawInputs =
    convenio.inputs && convenio.inputs.length > 0
      ? convenio.inputs
      : [{ label: `${convenio.refLabel || "Referencia de pago"} *`, id: "referencia" }];

  // Deduplicar IDs y mapear cada input real de convenios.json
  const usedIds = new Set<string>();
  const fields: FormFieldSchema[] = rawInputs.map((inp, idx) => {
    const { label, required } = cleanFieldLabel(inp.label);
    const kind = inferFieldKind(label);
    let id = toSafeId(inp.id || label, idx);
    if (usedIds.has(id)) {
      id = `${id}_${idx + 1}`;
    }
    usedIds.add(id);

    return {
      id,
      label,
      required,
      kind,
      options: kind === "select" ? DEFAULT_INTENTS : undefined,
      maxLength:
        kind === "currency"
          ? 15
          : kind === "tel"
            ? 15
            : kind === "email"
              ? 80
              : 60,
    };
  });

  const hasCurrencyField = fields.some((f) => f.kind === "currency");
  const isObligacion =
    normalizeForMatch(convenio.category).includes("obligaciones") ||
    convenio.idConv.toUpperCase().startsWith("O0");

  // Obligaciones financieras o convenios con campo de valor usan flujo de valor abierto
  const mode: PaymentFormMode =
    isObligacion || hasCurrencyField ? "open-amount" : "lookup";

  if (mode === "open-amount" && !hasCurrencyField) {
    fields.push({
      id: "valor_a_pagar",
      label: "Valor a pagar",
      required: true,
      kind: "currency",
      maxLength: 15,
    });
  }

  return {
    mode,
    location: convenio.location || undefined,
    showLogoInStepper: true,
    showBreB: mode === "open-amount",
    showDetailSwitch: mode === "open-amount",
    showTermsInStep1: mode === "open-amount",
    stepperHelpText:
      mode === "open-amount"
        ? "Completa los campos obligatorios (*). Lee y acepta términos y condiciones."
        : "Ingresa los datos necesarios para realizar tu pago, recuerda que los campos con asterisco son obligatorios. Lee y acepta términos y condiciones.",
    fields,
  };
}
