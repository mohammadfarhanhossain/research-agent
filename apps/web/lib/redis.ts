import { Redis } from "@upstash/redis";
import type { Redis as IORedisType } from "ioredis";

/**
 * Unified Redis client supporting:
 * - Upstash Redis (serverless, HTTP-based) via @upstash/redis
 * - Standard Redis (ioredis) for BullMQ worker
 * - In-memory fallback for development
 */

export interface RedisConfig {
  url?: string;
  token?: string;
  host?: string;
  port?: number;
  password?: string;
  db?: number;
}

function parseRedisUrl(url: string): Partial<RedisConfig> {
  try {
    const u = new URL(url);
    return {
      host: u.hostname,
      port: parseInt(u.port, 10) || 6379,
      password: u.password || undefined,
      db: u.pathname.slice(1) ? parseInt(u.pathname.slice(1), 10) : 0,
    };
  } catch {
    return {};
  }
}

export function getRedisConfig(): RedisConfig {
  // Priority: explicit env vars > UPSTASH_* > REDIS_URL
  if (process.env.REDIS_HOST) {
    return {
      host: process.env.REDIS_HOST,
      port: parseInt(process.env.REDIS_PORT ?? "6379", 10),
      password: process.env.REDIS_PASSWORD,
      db: parseInt(process.env.REDIS_DB ?? "0", 10),
    };
  }
  if (process.env.UPSTASH_REDIS_URL && process.env.UPSTASH_REDIS_TOKEN) {
    return {
      url: process.env.UPSTASH_REDIS_URL,
      token: process.env.UPSTASH_REDIS_TOKEN,
    };
  }
  if (process.env.REDIS_URL) {
    return parseRedisUrl(process.env.REDIS_URL);
  }
  return {};
}

let upstashClient: Redis | null = null;
let ioredisClient: IORedisType | null = null;

export function getUpstashClient(): Redis | null {
  if (upstashClient) return upstashClient;
  const config = getRedisConfig();
  if (config.url && config.token) {
    try {
      upstashClient = new Redis({ url: config.url, token: config.token });
      return upstashClient;
    } catch {
      return null;
    }
  }
  return null;
}

export async function getIORedisClient(): Promise<import("ioredis").Redis | null> {
  if (ioredisClient) return ioredisClient;
  const config = getRedisConfig();
  if (config.host) {
    try {
      const Redis = (await import("ioredis")).default;
      ioredisClient = new Redis({
        host: config.host,
        port: config.port,
        password: config.password,
        db: config.db,
        maxRetriesPerRequest: null,
        retryStrategy: (times: number) => Math.min(times * 50, 2000),
        lazyConnect: true,
      });
      await ioredisClient.connect();
      return ioredisClient;
    } catch {
      return null;
    }
  }
  return null;
}

export async function checkRedisHealth(): Promise<{ healthy: boolean; latencyMs: number; type: string }> {
  const start = Date.now();
  try {
    const upstash = getUpstashClient();
    if (upstash) {
      await upstash.ping();
      return { healthy: true, latencyMs: Date.now() - start, type: "upstash" };
    }
    const ioredis = await getIORedisClient();
    if (ioredis) {
      await ioredis.ping();
      return { healthy: true, latencyMs: Date.now() - start, type: "ioredis" };
    }
    return { healthy: false, latencyMs: Date.now() - start, type: "none" };
  } catch {
    return { healthy: false, latencyMs: Date.now() - start, type: "error" };
  }
}

export async function closeRedisConnections(): Promise<void> {
  if (upstashClient) {
    upstashClient = null;
  }
  if (ioredisClient) {
    await ioredisClient.quit();
    ioredisClient = null;
  }
}

export { Redis } from "@upstash/redis";