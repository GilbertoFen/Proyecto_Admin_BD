import { Pool } from "pg";

declare global {
  // eslint-disable-next-line no-var
  var __meliodasPgPool: Pool | undefined;
}

function getConnectionString(): string {
  const url = process.env.DATABASE_URL || process.env.DIRECT_URL;
  if (!url) {
    throw new Error(
      "Falta DATABASE_URL o DIRECT_URL en las variables de entorno para conectar con Supabase."
    );
  }
  return url;
}

function createPool(): Pool {
  const connectionString = getConnectionString();
  const isLocal =
    connectionString.includes("localhost") ||
    connectionString.includes("127.0.0.1") ||
    connectionString.includes("@postgres:");

  return new Pool({
    connectionString,
    ssl: isLocal ? undefined : { rejectUnauthorized: false },
    max: 5,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 10_000,
  });
}

export function getPool(): Pool {
  if (!globalThis.__meliodasPgPool) {
    globalThis.__meliodasPgPool = createPool();
  }
  return globalThis.__meliodasPgPool;
}
