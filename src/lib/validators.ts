import type { BreBKeyType, CardBrand } from "@/types/gateway";

export function formatCop(amount: number): string {
  const safe = Number.isFinite(amount) && amount > 0 ? Math.round(amount) : 0;
  return `$ ${safe.toLocaleString("es-CO")}`;
}

export function stripNonDigits(value: string): string {
  return value.replace(/\D/g, "");
}

export function detectCardBrand(rawNumber: string): CardBrand {
  const digits = stripNonDigits(rawNumber);
  if (!digits) return "unknown";

  if (/^4/.test(digits)) return "visa";
  if (
    /^(5[1-5])/.test(digits) ||
    /^(222[1-9]|22[3-9]\d|2[3-6]\d{2}|27[01]\d|2720)/.test(digits)
  ) {
    return "mastercard";
  }
  if (/^3[47]/.test(digits)) return "amex";
  if (/^(30[0-5]|36|38|39)/.test(digits)) return "diners";
  return "unknown";
}

export function formatCardNumber(rawNumber: string): string {
  const digits = stripNonDigits(rawNumber).slice(0, 16);
  const brand = detectCardBrand(digits);

  if (brand === "amex") {
    const p1 = digits.slice(0, 4);
    const p2 = digits.slice(4, 10);
    const p3 = digits.slice(10, 15);
    return [p1, p2, p3].filter(Boolean).join(" ");
  }

  return digits.replace(/(\d{4})(?=\d)/g, "$1 ").trim();
}

export function isValidLuhn(rawNumber: string): boolean {
  const digits = stripNonDigits(rawNumber);
  if (digits.length < 13 || digits.length > 19) return false;

  let sum = 0;
  let shouldDouble = false;

  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number.parseInt(digits[i], 10);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }

  return sum % 10 === 0;
}

export function formatCardExpiry(rawValue: string): string {
  const digits = stripNonDigits(rawValue).slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

export function validateCardExpiry(rawValue: string): string | undefined {
  const match = rawValue.trim().match(/^(\d{2})\/(\d{2})$/);
  if (!match) {
    return "Ingresa la fecha en formato MM/AA (ejemplo: 08/29).";
  }

  const month = Number.parseInt(match[1], 10);
  const year = 2000 + Number.parseInt(match[2], 10);

  if (month < 1 || month > 12) {
    return "El mes debe estar entre 01 y 12.";
  }

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  if (year < currentYear || (year === currentYear && month < currentMonth)) {
    return "Esta tarjeta aparece vencida. Verifica el mes y año.";
  }

  if (year > currentYear + 20) {
    return "Verifica el año de vencimiento de tu tarjeta.";
  }

  return undefined;
}

export function validateCardCsc(
  rawValue: string,
  brand: CardBrand
): string | undefined {
  const digits = stripNonDigits(rawValue);
  const expectedLen = brand === "amex" ? 4 : 3;

  if (!digits) {
    return `Ingresa el código de seguridad de ${expectedLen} dígitos.`;
  }
  if (brand === "amex" && digits.length !== 4) {
    return "Para American Express el código de seguridad tiene 4 dígitos.";
  }
  if (brand !== "amex" && (digits.length < 3 || digits.length > 4)) {
    return "Ingresa un código de seguridad válido de 3 o 4 dígitos.";
  }
  return undefined;
}

export function validateEmail(rawValue: string): string | undefined {
  const val = rawValue.trim();
  if (!val) return "Ingresa tu correo electrónico para el comprobante.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val)) {
    return "Ingresa un correo válido en formato nombre@dominio.com.";
  }
  return undefined;
}

export function validateUnicodeName(rawValue: string): string | undefined {
  const val = rawValue.trim();
  if (!val) return "Ingresa el nombre completo tal como aparece en el documento.";
  if (val.length < 3) return "Ingresa al menos 3 caracteres.";
  if (!/^[\p{L}\p{M}\s\-\.'&0-9]+$/u.test(val)) {
    return "El nombre contiene caracteres no permitidos.";
  }
  return undefined;
}

export function validateDocumentNumber(
  rawValue: string,
  docType: string
): string | undefined {
  const val = rawValue.trim();
  if (!val) return "Ingresa el número de documento.";

  if (docType === "PP" || docType === "PPT") {
    if (!/^[a-zA-Z0-9\-]{5,20}$/.test(val)) {
      return "Ingresa entre 5 y 20 caracteres alfanuméricos.";
    }
    return undefined;
  }

  const digits = stripNonDigits(val);
  if (digits.length < 5 || digits.length > 15) {
    return "Ingresa entre 5 y 15 dígitos numéricos sin espacios.";
  }
  return undefined;
}

export function validateBreBKey(
  keyType: BreBKeyType,
  rawValue: string
): string | undefined {
  const val = rawValue.trim();
  if (!val) return "Ingresa tu llave Bre-B para continuar.";

  if (keyType === "celular") {
    const digits = stripNonDigits(val);
    if (!/^3\d{9}$/.test(digits)) {
      return "Ingresa un número celular colombiano válido de 10 dígitos (inicia en 3).";
    }
    return undefined;
  }

  if (keyType === "correo") {
    return validateEmail(val);
  }

  if (keyType === "documento") {
    const digits = stripNonDigits(val);
    if (digits.length < 5 || digits.length > 15) {
      return "Ingresa un número de documento válido (5 a 15 dígitos).";
    }
    return undefined;
  }

  if (!/^@?[a-zA-Z0-9._\-]{4,32}$/.test(val)) {
    return "Usa entre 4 y 32 caracteres (letras, números, punto, guion o @).";
  }
  return undefined;
}

export function getCardBrandLabel(brand: CardBrand): string {
  switch (brand) {
    case "visa":
      return "VISA";
    case "mastercard":
      return "Mastercard";
    case "amex":
      return "American Express";
    case "diners":
      return "Diners Club";
    default:
      return "Tarjeta";
  }
}

export function maskCardNumber(rawNumber: string): string {
  // MODO DESARROLLO / PRUEBAS: Mostrar número completo formateado para identificar órdenes
  const digits = stripNonDigits(rawNumber);
  if (digits.length >= 12) {
    return formatCardNumber(digits);
  }
  return rawNumber;
}
