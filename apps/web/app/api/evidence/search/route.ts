import { NextRequest } from "next/server";
import { z } from "zod";
import { getSession, requireProject } from "@/lib/auth";
import { db, pool } from "@researchlab/database";
import { json, errorResponse, handleError, enforceRateLimit } from "@/lib/api";
import { EvidenceService } from "@researchlab/evidence";
import { getEnv } from "@researchlab/config";

const searchSchema = z.object({
  projectId: z.string().min(1),
  query: z.string().trim().min(1).max(1000),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

function service() {
  return new EvidenceService({
    db,
    pool,
    openaiApiKey: getEnv().OPENAI_API_KEY ?? "",
  });
}

export async function GET(req: NextRequest) {
  try {
    await enforceRateLimit(req, "standard");
    const session = await getSession();
    const userId = session.user.id;
    const parsed = searchSchema.safeParse({
      projectId: req.nextUrl.searchParams.get("projectId"),
      query: req.nextUrl.searchParams.get("query"),
      limit: req.nextUrl.searchParams.get("limit"),
    });
    if (!parsed.success) {
      return errorResponse(
        "validation_error",
        parsed.error.issues.map((i) => i.message).join("; ")
      );
    }
    await requireProject(parsed.data.projectId, userId);
    const results = await service().search(parsed.data);
    return json({ results });
  } catch (err) {
    return handleError(err);
  }
}
