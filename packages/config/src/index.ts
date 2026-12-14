import { z } from "zod";

/**
 * Zod-validated environment configuration.
 * Loads from process.env (Next.js inlines .env automatically).
 */
const envSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  BETTER_AUTH_SECRET: z.string().min(16, "BETTER_AUTH_SECRET must be at least 16 chars"),
  BETTER_AUTH_URL: z.string().url().default("http://localhost:3000"),
  BETTER_AUTH_TRUSTED_ORIGINS: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
  UPSTASH_REDIS_URL: z.string().optional(),
  UPSTASH_REDIS_TOKEN: z.string().optional(),
  REDIS_URL: z.string().optional(),
  REDIS_HOST: z.string().optional(),
  REDIS_PORT: z.coerce.number().int().positive().optional(),
  REDIS_PASSWORD: z.string().optional(),
  REDIS_DB: z.coerce.number().int().nonnegative().optional(),
  WORKER_CONCURRENCY: z.coerce.number().int().positive().optional(),
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  STORAGE_PROVIDER: z.enum(["r2", "local"]).default("local"),
  R2_ENDPOINT: z.string().optional(),
  R2_BUCKET: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_PUBLIC_URL: z.string().optional(),
  LOCAL_STORAGE_DIR: z.string().default("./data/storage"),
});

export type Env = z.infer<typeof envSchema>;

let cached: Env | null = null;

export function getEnv(): Env {
  if (cached) return cached;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration — ${issues}`);
  }
  cached = parsed.data;
  return cached;
}

/** Lazy accessors so importing the module never throws at import time. */
export function databaseUrl(): string {
  return getEnv().DATABASE_URL;
}

export function isProduction(): boolean {
  return getEnv().NODE_ENV === "production";
}

export function storageProvider() {
  return getEnv().STORAGE_PROVIDER;
}

export function r2Config() {
  const env = getEnv();
  return {
    endpoint: env.R2_ENDPOINT,
    bucket: env.R2_BUCKET!,
    accessKeyId: env.R2_ACCESS_KEY_ID!,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY!,
    publicUrl: env.R2_PUBLIC_URL,
  };
}

export function localStorageDir() {
  return getEnv().LOCAL_STORAGE_DIR;
}
