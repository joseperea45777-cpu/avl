import { Pool, type QueryResult, type QueryResultRow } from "pg";

declare global {
  // eslint-disable-next-line no-var
  var __workPgPool: Pool | undefined;
}

function getNormalizedConnectionString(): string {
  const raw =
    process.env.DATABASE_URL?.trim() ||
    "postgresql://neondb_owner:npg_ViC4obzsqF7p@ep-hidden-snow-beox41qp-pooler.c-9.us-east-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require";
  try {
    const parsed = new URL(raw);
    if (parsed.searchParams.get("sslmode") === "require") {
      parsed.searchParams.set("sslmode", "verify-full");
    }
    return parsed.toString();
  } catch {
    return raw;
  }
}

export function getPool(): Pool {
  if (!globalThis.__workPgPool) {
    globalThis.__workPgPool = new Pool({
      connectionString: getNormalizedConnectionString(),
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
      ssl: {
        rejectUnauthorized: true,
      },
    });
  }
  return globalThis.__workPgPool;
}

export async function dbQuery<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<QueryResult<T>> {
  const pool = getPool();
  return pool.query<T>(text, params);
}
