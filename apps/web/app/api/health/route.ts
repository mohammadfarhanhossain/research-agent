import { NextResponse } from "next/server";
import { pool } from "@researchlab/database";
import { checkRedisHealth } from "@/lib/redis";

export async function GET() {
  const startDb = Date.now();
  let database: { status: string; latencyMs: number };
  try {
    await pool.query("SELECT 1");
    database = { status: "up", latencyMs: Date.now() - startDb };
  } catch {
    database = { status: "down", latencyMs: Date.now() - startDb };
  }

  const redisResult = await checkRedisHealth();
  // Redis is optional (in-memory rate-limit fallback): "none" = not configured.
  const redisStatus =
    redisResult.type === "none" ? "not_configured" : redisResult.healthy ? "up" : "down";
  const redis = { status: redisStatus, latencyMs: redisResult.latencyMs };

  const healthy = database.status === "up" && redisStatus !== "down";

  return NextResponse.json(
    {
      status: healthy ? "healthy" : "degraded",
      timestamp: new Date().toISOString(),
      checks: { database, redis },
    },
    { status: healthy ? 200 : 503 },
  );
}
