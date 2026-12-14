import { NextRequest } from "next/server";
import { z } from "zod";
import { getSession, requireProject, logActivity } from "@/lib/auth";
import { db, pool } from "@researchlab/database";
import { json, errorResponse, handleError, enforceRateLimit } from "@/lib/api";
import { EvidenceService } from "@researchlab/evidence";
import { getEnv } from "@researchlab/config";
import { enforceQuota } from "@/lib/quota";

const sourceCreateSchema = z.object({
  projectId: z.string().min(1),
  paperId: z.string().min(1).optional().nullable(),
  title: z.string().trim().min(1).max(500),
  url: z.string().url().optional().nullable(),
  type: z.enum(["paper", "web", "upload"]).default("paper"),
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
    const session = await getSession();
    const userId = session.user.id;
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId");
    if (!projectId) {
      return errorResponse("validation_error", "projectId is required");
    }
    await requireProject(projectId, userId);
    const sources = await service().listSources(projectId);
    return json({ sources });
  } catch (err) {
    return handleError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await enforceRateLimit(req, "standard");
    const session = await getSession();
    const userId = session.user.id;
    const body = await req.json();
    const parsed = sourceCreateSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        "validation_error",
        parsed.error.issues.map((i) => i.message).join("; ")
      );
    }
    await requireProject(parsed.data.projectId, userId, "editor");
    await enforceQuota(parsed.data.projectId, "maxEvidenceSourcesPerProject");
    const source = await service().createSource(parsed.data);
    await logActivity({
      projectId: parsed.data.projectId,
      actorId: userId,
      action: "evidence.source.created",
      detail: { sourceId: source.id, title: source.title },
    });
    return json({ source }, 201);
  } catch (err) {
    return handleError(err);
  }
}
