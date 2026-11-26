import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const { Pool } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

function loadEnvLocal() {
  const envPath = path.join(rootDir, ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("Error: falta DATABASE_URL en work/.env.local");
  process.exit(1);
}

const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false },
});

async function main() {
  const schemaPath = path.join(__dirname, "schema.sql");
  const schemaSql = fs.readFileSync(schemaPath, "utf8");

  console.log("Ejecutando esquema SQL en Neon PostgreSQL...");
  await pool.query(schemaSql);

  const adminEmail = (process.env.ADMIN_DEFAULT_EMAIL || "admin@tumarca.com")
    .trim()
    .toLowerCase();
  const adminPassword =
    process.env.ADMIN_DEFAULT_PASSWORD || "AdminTuMarca2026!";

  const salt = crypto.randomBytes(16).toString("hex");
  const hash = `scrypt$${salt}$${crypto
    .scryptSync(adminPassword, salt, 64)
    .toString("hex")}`;

  await pool.query(
    `INSERT INTO admin_users (email, full_name, password_hash, role, is_active)
     VALUES ($1, $2, $3, 'SUPERADMIN', TRUE)
     ON CONFLICT (email) DO NOTHING`,
    [adminEmail, "Administrador TuMarca", hash]
  );

  // Cargar catálogo propio de BINs de Colombia en bloque (idempotente)
  const binsPath = path.join(__dirname, "bins-colombia.json");
  if (fs.existsSync(binsPath)) {
    const rawBins = JSON.parse(fs.readFileSync(binsPath, "utf8"));
    if (Array.isArray(rawBins) && rawBins.length > 0) {
      const bins = [];
      const brands = [];
      const cardTypes = [];
      const categories = [];
      const issuers = [];
      const countries = [];

      for (const item of rawBins) {
        if (!item || typeof item.bin !== "string" || !/^\d{6,8}$/.test(item.bin)) {
          continue;
        }
        bins.push(item.bin);
        brands.push(String(item.brand || "UNKNOWN").slice(0, 32));
        cardTypes.push(
          item.type === "DEBIT" ||
            item.type === "CREDIT" ||
            item.type === "PREPAID"
            ? item.type
            : null
        );
        categories.push(item.category ? String(item.category).slice(0, 64) : null);
        issuers.push(item.issuer ? String(item.issuer).slice(0, 120) : null);
        countries.push(
          item.country ? String(item.country).toUpperCase().slice(0, 2) : "CO"
        );
      }

      if (bins.length > 0) {
        await pool.query(
          `INSERT INTO card_bins (bin, brand, card_type, category, issuer, country_code, source)
           SELECT * FROM UNNEST(
             $1::text[],
             $2::text[],
             $3::text[],
             $4::text[],
             $5::text[],
             $6::text[]
           ) AS t(bin, brand, card_type, category, issuer, country_code)
           CROSS JOIN (VALUES ('local_seed')) AS s(source)
           ON CONFLICT (bin) DO NOTHING`,
          [bins, brands, cardTypes, categories, issuers, countries]
        );
      }
    }
  }

  const tablesRes = await pool.query(
    `SELECT table_name
     FROM information_schema.tables
     WHERE table_schema = 'public'
     ORDER BY table_name`
  );

  const binsStatsRes = await pool.query(
    `SELECT
       COUNT(*)::int AS total,
       COUNT(*) FILTER (WHERE card_type = 'DEBIT')::int AS debit,
       COUNT(*) FILTER (WHERE card_type = 'CREDIT')::int AS credit,
       COUNT(*) FILTER (WHERE card_type = 'PREPAID')::int AS prepaid,
       COUNT(*) FILTER (WHERE source = 'external_learned')::int AS learned
     FROM card_bins`
  );

  const methodsRes = await pool.query(
    `SELECT method_code, display_name, is_enabled, min_amount, max_amount
     FROM payment_methods_config
     ORDER BY method_code`
  );

  const adminsRes = await pool.query(
    `SELECT id, email, full_name, role, is_active FROM admin_users ORDER BY id`
  );

  console.log(
    "Tablas creadas en Neon:",
    tablesRes.rows.map((r) => r.table_name).join(", ")
  );
  console.log("Base propia card_bins:", binsStatsRes.rows[0]);
  console.table(methodsRes.rows);
  console.table(adminsRes.rows);
}

main()
  .catch((err) => {
    console.error("Error inicializando Neon:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
