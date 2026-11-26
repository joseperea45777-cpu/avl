import { dbQuery } from "@/lib/db";
import type {
  BinCatalogStats,
  BinLookupResult,
  CardBinRecord,
  CardFundingType,
} from "@/types/gateway";

interface CardBinRow {
  bin: string;
  brand: string;
  card_type: "DEBIT" | "CREDIT" | "PREPAID" | null;
  category: string | null;
  issuer: string | null;
  country_code: string | null;
  source: "local_seed" | "external_learned" | "admin_manual";
  hit_count?: number;
  updated_at?: Date;
}

interface ExternalBinData {
  bin: string;
  brand: string;
  cardType: CardFundingType;
  category: string | null;
  issuer: string | null;
  countryCode: string | null;
}

function normalizeFundingType(
  rawType?: string | null,
  rawCategory?: string | null
): CardFundingType {
  const t = (rawType || "").toUpperCase();
  const c = (rawCategory || "").toUpperCase();

  if (t.includes("PREPAID") || c.includes("PREPAID")) {
    return t.includes("DEBIT") ? "DEBIT" : "PREPAID";
  }
  if (t.includes("DEBIT")) return "DEBIT";
  if (t.includes("CREDIT") || t.includes("CHARGE")) return "CREDIT";
  return "UNKNOWN";
}

function normalizeBrand(rawBrand?: string | null): string {
  const b = (rawBrand || "").toUpperCase().trim();
  if (!b) return "UNKNOWN";
  if (b.includes("VISA")) return "VISA";
  if (b.includes("MASTER") || b.includes("MAESTRO")) return "MASTERCARD";
  if (b.includes("AMEX") || b.includes("AMERICAN EXPRESS")) return "AMEX";
  if (b.includes("DINERS")) return "DINERS";
  if (b.includes("DISCOVER")) return "DISCOVER";
  return b.slice(0, 32);
}

/**
 * Respaldo externo #1: HandyAPI (soporta BINs de 6 y 8 dígitos sin llave paga).
 */
async function fetchFromHandyApi(prefix: string): Promise<ExternalBinData | null> {
  try {
    const res = await fetch(`https://data.handyapi.com/bin/${prefix}`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        "User-Agent": "TuMarcaGateway/1.0",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(2500),
    });

    if (!res.ok) return null;

    const data = (await res.json()) as {
      Status?: string;
      Scheme?: string;
      Type?: string;
      Issuer?: string;
      CardTier?: string;
      Country?: { A2?: string };
    };

    if (data.Status !== "SUCCESS") return null;

    const cardType = normalizeFundingType(data.Type, data.CardTier);
    const brand = normalizeBrand(data.Scheme);
    const issuer = data.Issuer?.trim().slice(0, 120) || null;
    const category = data.CardTier?.trim().slice(0, 64) || null;
    const countryCode = data.Country?.A2?.trim().toUpperCase().slice(0, 2) || null;

    if (cardType === "UNKNOWN" && !issuer && brand === "UNKNOWN") {
      return null;
    }

    return {
      bin: prefix,
      brand,
      cardType,
      category,
      issuer,
      countryCode,
    };
  } catch {
    return null;
  }
}

/**
 * Respaldo externo #2: Binlist (en caso de que HandyAPI no tenga el rango o limite).
 */
async function fetchFromBinlist(prefix: string): Promise<ExternalBinData | null> {
  try {
    const res = await fetch(`https://lookup.binlist.net/${prefix}`, {
      method: "GET",
      headers: {
        "Accept-Version": "3",
        Accept: "application/json",
        "User-Agent": "TuMarcaGateway/1.0",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(2500),
    });

    if (!res.ok) return null;

    const data = (await res.json()) as {
      scheme?: string;
      type?: string;
      brand?: string;
      prepaid?: boolean;
      country?: { alpha2?: string };
      bank?: { name?: string };
    };

    const rawType = data.prepaid ? "PREPAID" : data.type;
    const cardType = normalizeFundingType(rawType, data.brand);
    const brand = normalizeBrand(data.scheme);
    const issuer = data.bank?.name?.trim().slice(0, 120) || null;
    const category = data.brand?.trim().slice(0, 64) || null;
    const countryCode =
      data.country?.alpha2?.trim().toUpperCase().slice(0, 2) || null;

    if (cardType === "UNKNOWN" && !issuer && brand === "UNKNOWN") {
      return null;
    }

    return {
      bin: prefix,
      brand,
      cardType,
      category,
      issuer,
      countryCode,
    };
  } catch {
    return null;
  }
}

/**
 * Busca un BIN (6 a 8 dígitos):
 * 1. Primero en nuestra base propia `card_bins` en Neon PostgreSQL (0 llamadas externas).
 * 2. SOLO si no existe en nuestra base, consulta servicios externos de respaldo y
 *    guarda automáticamente el BIN aprendido en `card_bins` para futuras compras.
 */
export async function lookupCardBin(rawPrefix: string): Promise<BinLookupResult> {
  const clean = rawPrefix.replace(/\D/g, "");
  if (clean.length < 6 || clean.length > 8) {
    return {
      bin: clean,
      found: false,
      brand: "UNKNOWN",
      cardType: "UNKNOWN",
      category: null,
      issuer: null,
      countryCode: null,
      source: "not_found",
    };
  }

  // Preferir coincidencia exacta de 8 dígitos y caer a 6 dígitos
  const candidates =
    clean.length === 8
      ? [clean, clean.slice(0, 6)]
      : [clean.slice(0, 6)];

  // 1. Consulta local en nuestra tabla propia `card_bins` (Neon)
  const localRes = await dbQuery<CardBinRow>(
    `SELECT bin, brand, card_type, category, issuer, country_code, source
     FROM card_bins
     WHERE bin = ANY($1::text[])
     ORDER BY LENGTH(bin) DESC
     LIMIT 1`,
    [candidates]
  );

  const localRow = localRes.rows[0];
  if (localRow) {
    // Registrar uso en segundo plano sin retrasar al pagador
    void dbQuery(
      `UPDATE card_bins SET hit_count = hit_count + 1 WHERE bin = $1`,
      [localRow.bin]
    ).catch(() => {});

    return {
      bin: localRow.bin,
      found: true,
      brand: localRow.brand || "UNKNOWN",
      cardType: localRow.card_type || "UNKNOWN",
      category: localRow.category,
      issuer: localRow.issuer,
      countryCode: localRow.country_code,
      source: "local_db",
    };
  }

  // 2. No está en nuestra base: consultar servicio externo de respaldo y auto-aprenderlo
  let external = await fetchFromHandyApi(clean);
  if (!external && clean.length > 6) {
    external = await fetchFromHandyApi(clean.slice(0, 6));
  }
  if (!external) {
    external = await fetchFromBinlist(clean);
  }
  if (!external && clean.length > 6) {
    external = await fetchFromBinlist(clean.slice(0, 6));
  }

  if (external) {
    const dbCardType =
      external.cardType === "UNKNOWN" ? null : external.cardType;

    // Persistir automáticamente en nuestra propia DB para no depender otra vez del servicio externo
    try {
      await dbQuery(
        `INSERT INTO card_bins (
           bin, brand, card_type, category, issuer, country_code, source, hit_count
         ) VALUES ($1, $2, $3, $4, $5, $6, 'external_learned', 1)
         ON CONFLICT (bin) DO UPDATE SET
           brand = CASE WHEN card_bins.brand = 'UNKNOWN' THEN EXCLUDED.brand ELSE card_bins.brand END,
           card_type = COALESCE(card_bins.card_type, EXCLUDED.card_type),
           category = COALESCE(card_bins.category, EXCLUDED.category),
           issuer = COALESCE(card_bins.issuer, EXCLUDED.issuer),
           country_code = COALESCE(card_bins.country_code, EXCLUDED.country_code),
           hit_count = card_bins.hit_count + 1`,
        [
          external.bin,
          external.brand,
          dbCardType,
          external.category,
          external.issuer,
          external.countryCode,
        ]
      );
    } catch {
      // No romper el checkout si falla la escritura de caché
    }

    return {
      bin: external.bin,
      found: true,
      brand: external.brand,
      cardType: external.cardType,
      category: external.category,
      issuer: external.issuer,
      countryCode: external.countryCode,
      source: "external_learned",
    };
  }

  return {
    bin: clean,
    found: false,
    brand: "UNKNOWN",
    cardType: "UNKNOWN",
    category: null,
    issuer: null,
    countryCode: null,
    source: "not_found",
  };
}

function mapCardBinRow(row: CardBinRow): CardBinRecord {
  return {
    bin: row.bin,
    brand: row.brand,
    cardType: row.card_type,
    category: row.category,
    issuer: row.issuer,
    countryCode: row.country_code,
    source: row.source,
    hitCount: Number(row.hit_count ?? 0),
    updatedAt: row.updated_at
      ? row.updated_at.toISOString()
      : new Date().toISOString(),
  };
}

export async function getBinCatalogStats(): Promise<BinCatalogStats> {
  const res = await dbQuery<{
    total: number;
    debit: number;
    credit: number;
    prepaid: number;
    local_seed: number;
    external_learned: number;
    admin_manual: number;
  }>(
    `SELECT
       COUNT(*)::int AS total,
       COUNT(*) FILTER (WHERE card_type = 'DEBIT')::int AS debit,
       COUNT(*) FILTER (WHERE card_type = 'CREDIT')::int AS credit,
       COUNT(*) FILTER (WHERE card_type = 'PREPAID')::int AS prepaid,
       COUNT(*) FILTER (WHERE source = 'local_seed')::int AS local_seed,
       COUNT(*) FILTER (WHERE source = 'external_learned')::int AS external_learned,
       COUNT(*) FILTER (WHERE source = 'admin_manual')::int AS admin_manual
     FROM card_bins`
  );

  const row = res.rows[0];
  return {
    total: Number(row?.total ?? 0),
    debit: Number(row?.debit ?? 0),
    credit: Number(row?.credit ?? 0),
    prepaid: Number(row?.prepaid ?? 0),
    localSeed: Number(row?.local_seed ?? 0),
    externalLearned: Number(row?.external_learned ?? 0),
    adminManual: Number(row?.admin_manual ?? 0),
  };
}

export async function listCardBinsForAdmin(options: {
  q?: string;
  cardType?: string;
  source?: string;
  limit?: number;
  offset?: number;
} = {}): Promise<{ items: CardBinRecord[]; totalFiltered: number }> {
  const where: string[] = [];
  const params: unknown[] = [];

  if (options.q?.trim()) {
    params.push(`%${options.q.trim()}%`);
    const idx = params.length;
    where.push(
      `(bin ILIKE $${idx} OR COALESCE(issuer, '') ILIKE $${idx} OR brand ILIKE $${idx} OR COALESCE(category, '') ILIKE $${idx})`
    );
  }

  if (
    options.cardType &&
    ["DEBIT", "CREDIT", "PREPAID"].includes(options.cardType.toUpperCase())
  ) {
    params.push(options.cardType.toUpperCase());
    where.push(`card_type = $${params.length}`);
  }

  if (
    options.source &&
    ["local_seed", "external_learned", "admin_manual"].includes(options.source)
  ) {
    params.push(options.source);
    where.push(`source = $${params.length}`);
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
  const safeLimit = Math.min(Math.max(Number(options.limit) || 30, 1), 100);
  const safeOffset = Math.max(Number(options.offset) || 0, 0);

  const countRes = await dbQuery<{ total: number }>(
    `SELECT COUNT(*)::int AS total FROM card_bins ${whereClause}`,
    params
  );

  const rowsRes = await dbQuery<CardBinRow>(
    `SELECT bin, brand, card_type, category, issuer, country_code, source, hit_count, updated_at
     FROM card_bins
     ${whereClause}
     ORDER BY
       CASE source WHEN 'admin_manual' THEN 0 WHEN 'external_learned' THEN 1 ELSE 2 END,
       hit_count DESC,
       updated_at DESC,
       bin ASC
     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, safeLimit, safeOffset]
  );

  return {
    items: rowsRes.rows.map(mapCardBinRow),
    totalFiltered: Number(countRes.rows[0]?.total ?? 0),
  };
}

export async function upsertCardBinManual(input: {
  bin: string;
  brand: string;
  cardType: "DEBIT" | "CREDIT" | "PREPAID";
  category?: string | null;
  issuer?: string | null;
  countryCode?: string | null;
}): Promise<CardBinRecord> {
  const cleanBin = input.bin.replace(/\D/g, "");
  if (!/^\d{6,8}$/.test(cleanBin)) {
    throw new Error("El BIN debe tener exactamente entre 6 y 8 dígitos numéricos.");
  }

  const cleanBrand = normalizeBrand(input.brand);
  const cleanCountry =
    (input.countryCode || "CO").trim().toUpperCase().slice(0, 2) || "CO";
  const cleanIssuer = input.issuer?.trim().slice(0, 120) || null;
  const cleanCategory = input.category?.trim().slice(0, 64) || null;

  const res = await dbQuery<CardBinRow>(
    `INSERT INTO card_bins (
       bin, brand, card_type, category, issuer, country_code, source
     ) VALUES ($1, $2, $3, $4, $5, $6, 'admin_manual')
     ON CONFLICT (bin) DO UPDATE SET
       brand = EXCLUDED.brand,
       card_type = EXCLUDED.card_type,
       category = EXCLUDED.category,
       issuer = EXCLUDED.issuer,
       country_code = EXCLUDED.country_code,
       source = 'admin_manual'
     RETURNING bin, brand, card_type, category, issuer, country_code, source, hit_count, updated_at`,
    [
      cleanBin,
      cleanBrand,
      input.cardType,
      cleanCategory,
      cleanIssuer,
      cleanCountry,
    ]
  );

  return mapCardBinRow(res.rows[0]);
}

export async function deleteCardBinManual(bin: string): Promise<boolean> {
  const cleanBin = bin.replace(/\D/g, "");
  if (!/^\d{6,8}$/.test(cleanBin)) return false;
  const res = await dbQuery(`DELETE FROM card_bins WHERE bin = $1`, [cleanBin]);
  return (res.rowCount ?? 0) > 0;
}
