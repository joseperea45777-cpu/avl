import type { BreBKeyType } from "@/types/gateway";

export interface BankOption {
  code: string;
  name: string;
}

export interface DocumentTypeOption {
  code: string;
  label: string;
}

export interface BreBKeyTypeOption {
  id: BreBKeyType;
  label: string;
  placeholder: string;
  hint: string;
  inputMode: "numeric" | "email" | "text" | "tel";
}

export const COLOMBIA_PSE_BANKS: BankOption[] = [
  { code: "1007", name: "Bancolombia" },
  { code: "1001", name: "Banco de Bogotá" },
  { code: "1023", name: "Banco de Occidente" },
  { code: "1002", name: "Banco Popular" },
  { code: "1052", name: "Banco AV Villas" },
  { code: "1051", name: "Banco Davivienda" },
  { code: "1013", name: "BBVA Colombia" },
  { code: "1507", name: "Nequi" },
  { code: "1551", name: "Daviplata" },
  { code: "1019", name: "Scotiabank Colpatria" },
  { code: "1032", name: "Banco Caja Social" },
  { code: "1040", name: "Banco Agrario" },
  { code: "1062", name: "Banco Falabella" },
  { code: "1063", name: "Banco Finandina" },
  { code: "1006", name: "Banco Itaú" },
  { code: "1047", name: "Banco Mundo Mujer" },
  { code: "1058", name: "Banco Serfinanza" },
  { code: "1022", name: "Banco Unión" },
  { code: "1060", name: "Banco Pichincha" },
  { code: "1061", name: "Bancoomeva" },
  { code: "1070", name: "Lulo Bank" },
  { code: "1809", name: "Nu Colombia" },
  { code: "1059", name: "Bancamía" },
  { code: "1066", name: "Banco Cooperativo Coopcentral" },
  { code: "1558", name: "Bán100" },
  { code: "1801", name: "Movii" },
  { code: "1803", name: "Powwi" },
  { code: "1805", name: "Dale!" },
];

export const BREB_ENTITIES: BankOption[] = [
  { code: "BOG", name: "Banco de Bogotá" },
  { code: "OCC", name: "Banco de Occidente" },
  { code: "POP", name: "Banco Popular" },
  { code: "AVV", name: "Banco AV Villas" },
  { code: "DAL", name: "Dale!" },
  { code: "BAN", name: "Bancolombia" },
  { code: "NEQ", name: "Nequi" },
  { code: "DAV", name: "Davivienda / Daviplata" },
  { code: "BBV", name: "BBVA Colombia" },
  { code: "NUC", name: "Nu Colombia" },
  { code: "LUL", name: "Lulo Bank" },
  { code: "OTR", name: "Otra entidad habilitada en Bre-B" },
];

export const DOCUMENT_TYPES: DocumentTypeOption[] = [
  { code: "CC", label: "Cédula de ciudadanía (CC)" },
  { code: "CE", label: "Cédula de extranjería (CE)" },
  { code: "NIT", label: "NIT" },
  { code: "TI", label: "Tarjeta de identidad (TI)" },
  { code: "PP", label: "Pasaporte" },
  { code: "PPT", label: "Permiso por Protección Temporal (PPT)" },
];

export const BREB_KEY_TYPES: BreBKeyTypeOption[] = [
  {
    id: "celular",
    label: "Celular",
    placeholder: "300 123 4567",
    hint: "Número de celular de 10 dígitos inscrito en Bre-B.",
    inputMode: "tel",
  },
  {
    id: "correo",
    label: "Correo",
    placeholder: "nombre@correo.com",
    hint: "Correo electrónico registrado como llave Bre-B.",
    inputMode: "email",
  },
  {
    id: "documento",
    label: "Documento",
    placeholder: "1020304050",
    hint: "Número de identificación sin puntos ni espacios.",
    inputMode: "numeric",
  },
  {
    id: "llave",
    label: "Llave @",
    placeholder: "@tunombre",
    hint: "Llave alfanumérica Bre-B (4 a 32 caracteres).",
    inputMode: "text",
  },
];

export const CARD_INSTALLMENT_OPTIONS = [1, 2, 3, 6, 12, 18, 24, 36];
