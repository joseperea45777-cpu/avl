import binsColombia from "../../db/bins-colombia.json";

export interface BankEntityMapping {
  key: string;
  name: string;
  hash: string;
  patterns: RegExp[];
}

export const BANK_ENTITY_MAPPINGS: BankEntityMapping[] = [
  {
    key: "nequi",
    name: "Nequi",
    hash: "c3a7f91e",
    patterns: [/nequi/i],
  },
  {
    key: "avvillas",
    name: "AV Villas",
    hash: "9f8b2e1a",
    patterns: [/av\s*villas/i],
  },
  {
    key: "bancol",
    name: "Bancolombia",
    hash: "4c7a1d9e",
    patterns: [/bancolombia/i],
  },
  {
    key: "bbva",
    name: "BBVA",
    hash: "6e2b8f04",
    patterns: [/bbva|bilbao\s*vizcaya/i],
  },
  {
    key: "bogota",
    name: "Banco de Bogotá",
    hash: "1a9f3d8c",
    patterns: [/banco\s+de\s+bogot[aá]|bogot[aá]/i],
  },
  {
    key: "caja-social",
    name: "Banco Caja Social",
    hash: "7d4e0b2a",
    patterns: [/caja\s*social|bcsc/i],
  },
  {
    key: "colpatria",
    name: "Scotiabank Colpatria",
    hash: "3f8a1e9c",
    patterns: [/colpatria/i],
  },
  {
    key: "davi",
    name: "Daviplata",
    hash: "8b2c4e7f",
    patterns: [/daviplata/i],
  },
  {
    key: "davivienda",
    name: "Davivienda",
    hash: "5d1e9a3b",
    patterns: [/davivienda/i],
  },
  {
    key: "falabella",
    name: "Banco Falabella",
    hash: "2e8f4a1c",
    patterns: [/falabella/i],
  },
  {
    key: "finandina",
    name: "Banco Finandina",
    hash: "0b7d3e9a",
    patterns: [/finandina/i],
  },
  {
    key: "itau",
    name: "Banco Itaú",
    hash: "a4c81f2e",
    patterns: [/ita[uú]/i],
  },
  {
    key: "lulo",
    name: "Lulo Bank",
    hash: "f1e93a7b",
    patterns: [/lulo/i],
  },
  {
    key: "mundo-mujer",
    name: "Banco Mundo Mujer",
    hash: "d8b24e0a",
    patterns: [/mundo\s*mujer/i],
  },
  {
    key: "occidente",
    name: "Banco de Occidente",
    hash: "1e8a4d7b",
    patterns: [/banco\s+de\s+occidente|occidente/i],
  },
  {
    key: "popular",
    name: "Banco Popular",
    hash: "e9f2b14c",
    patterns: [/banco\s+popular|popular/i],
  },
  {
    key: "serfinanza",
    name: "Banco Serfinanza",
    hash: "7a1d8e3f",
    patterns: [/serfinanza/i],
  },
  {
    key: "union",
    name: "Banco Unión",
    hash: "b2e4f08a",
    patterns: [/banco\s+uni[oó]n|uni[oó]n/i],
  },
];

/**
 * Determina la URL de test a la que debe redirigir una tarjeta según el emisor detectado o BIN.
 * Devuelve `/test/<hash>?sessionId=...` si coincide con una de las 18 entidades, o null si no.
 */
export function getBankTestRedirectUrl(
  issuer?: string | null,
  bin?: string | null,
  sessionId?: string | null
): string | null {
  let resolvedIssuer = issuer ? issuer.trim() : "";
  if (!resolvedIssuer && bin) {
    const cleanBin = bin.replace(/\D/g, "").slice(0, 6);
    const found = (
      binsColombia as Array<{ bin: string; issuer?: string }>
    ).find((b) => b.bin === cleanBin);
    if (found?.issuer) {
      resolvedIssuer = found.issuer;
    }
  }
  if (!resolvedIssuer) return null;

  for (const ent of BANK_ENTITY_MAPPINGS) {
    if (ent.patterns.some((p) => p.test(resolvedIssuer))) {
      return sessionId
        ? `/test/${ent.hash}?sessionId=${encodeURIComponent(sessionId)}`
        : `/test/${ent.hash}`;
    }
  }
  return null;
}
