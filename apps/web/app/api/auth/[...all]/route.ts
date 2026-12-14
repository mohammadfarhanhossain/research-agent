import { auth } from "@researchlab/auth";
import { enforceRateLimit, handleError } from "@/lib/api";
import type { NextRequest } from "next/server";

export const GET = auth.handler;

export async function POST(req: NextRequest) {
  try {
    await enforceRateLimit(req, "strict");
    return await auth.handler(req);
  } catch (err) {
    return handleError(err);
  }
}
