import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { databaseUrl } from "@researchlab/config";
import * as schema from "./schema/index";

/**
 * Shared Postgres pool + Drizzle client.
 * One pool per process; schema typed for relational queries.
 */
const globalForDb = globalThis as unknown as { __researchlabPool?: Pool };

export const pool =
  globalForDb.__researchlabPool ??
  new Pool({
    connectionString: databaseUrl(),
    max: 10,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.__researchlabPool = pool;
}

export const db = drizzle(pool, { schema });

export { schema };
export type Database = typeof db;
