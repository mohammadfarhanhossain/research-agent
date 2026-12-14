import { NextRequest } from "next/server";
import { getUpstashClient } from "./redis";

/**
 * Simple in-memory rate limiter (for dev) + optional Upstash Redis-backed (for prod).
 * Falls back to in-memory if Redis is unavailable.
 */

interface RateLimitOptions {
  windowMs: number;
  maxRequests: number;
  keyPrefix?: string;
}

class MemoryStore {
  private hits = new Map<string, { count: number; resetAt: number }>();

  async increment(key: string, windowMs: number) {
    const now = Date.now();
    const existing = this.hits.get(key);
    if (existing && existing.resetAt > now) {
      existing.count++;
      return { count: existing.count, resetAt: existing.resetAt };
    }
    const resetAt = now + windowMs;
    this.hits.set(key, { count: 1, resetAt });
    return { count: 1, resetAt };
  }

  async decrement(key: string) {
    const existing = this.hits.get(key);
    if (existing && existing.count > 0) {
      existing.count--;
    }
  }
}

const memoryStore = new MemoryStore();

export async function rateLimit(
  req: NextRequest,
  options: RateLimitOptions,
): Promise<{ allowed: boolean; headers: Record<string, string> }> {
  const ip = req.headers.get("x-forwarded-for") ?? "unknown";
  const key = `${options.keyPrefix ?? "rl"}:${ip}:${new URL(req.url).pathname}`;
  const windowMs = options.windowMs;
  const maxRequests = options.maxRequests;

  const redis = getUpstashClient();
  let count: number;
  let resetAt: number;

  if (redis) {
    const windowSec = Math.ceil(windowMs / 1000);
    await redis.incr(key);
    await redis.expire(key, windowSec);
    const countStr = (await redis.get(key)) as string | null;
    const ttlSec = await redis.ttl(key);
    count = countStr ? parseInt(countStr, 10) : 1;
    resetAt = Date.now() + (ttlSec > 0 ? ttlSec : windowSec) * 1000;
  } else {
    const result = await memoryStore.increment(key, windowMs);
    count = result.count;
    resetAt = result.resetAt;
  }

  const remaining = Math.max(0, maxRequests - count);
  const allowed = count <= maxRequests;

  const headers: Record<string, string> = {
    "X-RateLimit-Limit": String(maxRequests),
    "X-RateLimit-Remaining": String(remaining),
    "X-RateLimit-Reset": String(Math.ceil(resetAt / 1000)),
  };

  return { allowed, headers };
}

export function rateLimitHeaders(headers: Record<string, string>) {
  const h = new Headers();
  for (const [k, v] of Object.entries(headers)) {
    h.set(k, v);
  }
  return h;
}

export const rateLimiters = {
  strict: { windowMs: 60_000, maxRequests: 10, keyPrefix: "strict" },
  standard: { windowMs: 60_000, maxRequests: 60, keyPrefix: "std" },
  relaxed: { windowMs: 60_000, maxRequests: 300, keyPrefix: "relaxed" },
};