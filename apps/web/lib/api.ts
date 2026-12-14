import { NextResponse, type NextRequest } from "next/server";
import { rateLimit, rateLimiters } from "./rate-limit";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

export function errorResponse(code: string, message: string, status = 400) {
  return NextResponse.json({ error: { code, message } }, { status });
}

export class HttpError extends Error {
  constructor(public statusCode: number, public code: string, message: string) {
    super(message);
    this.name = "HttpError";
  }
}

/**
 * Enforce a named rate limiter for this request. Throws HttpError(429)
 * when exceeded so the route's existing handleError converts it.
 */
export async function enforceRateLimit(
  req: NextRequest,
  limiterName: keyof typeof rateLimiters,
): Promise<void> {
  const { allowed } = await rateLimit(req, rateLimiters[limiterName]);
  if (!allowed) {
    throw new HttpError(429, "rate_limited", "Too many requests. Please retry shortly.");
  }
}

export function handleError(err: unknown) {
  if (err instanceof HttpError) {
    return errorResponse(err.code, err.message, err.statusCode);
  }
  console.error(err);
  return errorResponse("internal", "Internal server error", 500);
}
