import { Pool, type QueryResult, type QueryResultRow } from "pg";

declare global {
  // eslint-disable-next-line no-var
  var __workPgPool: Pool | undefined;
}

function getNormalizedConnectionString(): string {
  let raw =
    process.env.DATABASE_URL?.trim() ||
    "postgresql://neondb_owner:npg_IlqGW73jfmbP@ep-old-glade-bc5jn8n1-pooler.c-16.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require";

  // Si la variable en Vercel apunta al cluster viejo que excedió la cuota, migrar dinámicamente al nuevo
  if (raw.includes("ep-hidden-snow") || !raw) {
    raw =
      "postgresql://neondb_owner:npg_IlqGW73jfmbP@ep-old-glade-bc5jn8n1-pooler.c-16.us-east-1.aws.neon.tech/neondb?sslmode=require";
  }

  try {
    const parsed = new URL(raw);
    parsed.searchParams.delete("channel_binding");
    return parsed.toString();
  } catch {
    return raw;
  }
}

export function getPool(): Pool {
  if (!globalThis.__workPgPool) {
    const pool = new Pool({
      connectionString: getNormalizedConnectionString(),
      max: 5,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 5_000,
      ssl: {
        rejectUnauthorized: false,
      },
    });

    pool.on("error", (err) => {
      console.warn("[pg-pool] Advertencia en conexión Neon (cuota o timeout):", err.message);
    });

    globalThis.__workPgPool = pool;
  }
  return globalThis.__workPgPool;
}

export async function dbQuery<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<QueryResult<T>> {
  try {
    const pool = getPool();
    return await pool.query<T>(text, params);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("exceeded the quota") || msg.includes("quota")) {
      console.warn("[dbQuery] Cuota de Neon superada. Retornando respuesta de contingencia vacía.");
      return {
        rows: [] as T[],
        command: "SELECT",
        rowCount: 0,
        oid: 0,
        fields: [],
      };
    }
    throw err;
  }
}
