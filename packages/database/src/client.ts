import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { databaseUrl } from "@researchlab/config";
import * as identitySchema from "./schema/index";
import * as workspaceSchema from "./schema/workspace";

/**
 * Shared Postgres pool + Drizzle client.
 * One pool per process; schema typed for relational queries.
 * Combines M1 identity tables with M2 workspace tables.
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

export const schema = { ...identitySchema, ...workspaceSchema };
export const db = drizzle(pool, { schema });

export type Database = typeof db;

export * from "./schema/index";
export * from "./schema/workspace";
