import { NextRequest } from "next/server";
import { z } from "zod";
import { getSession, requireProject, logActivity } from "@/lib/auth";
import { db, pool } from "@researchlab/database";
import { json, errorResponse, handleError } from "@/lib/api";
import { EvidenceService } from "@researchlab/evidence";

const claimCreateSchema = z.object({
  projectId: z.string().min(1),
  section: z.string().trim().max(200).optional().nullable(),
  statement: z.string().trim().min(1).max(10000),
  status: z.enum(["unverified", "supported", "refuted", "inconclusive"]).default("unverified"),
});

function service() {
  return new EvidenceService({
    db,
    pool,
    openaiApiKey: process.env.OPENAI_API_KEY ?? "",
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
    const claims = await service().listClaims(projectId);
    return json({ claims });
  } catch (err) {
    return handleError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    const userId = session.user.id;
    const body = await req.json();
    const parsed = claimCreateSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        "validation_error",
        parsed.error.issues.map((i) => i.message).join("; ")
      );
    }
    await requireProject(parsed.data.projectId, userId, "editor");
    const claim = await service().createClaim(parsed.data);
    await logActivity({
      projectId: parsed.data.projectId,
      actorId: userId,
      action: "evidence.claim.created",
      detail: { claimId: claim.id },
    });
    return json({ claim }, 201);
  } catch (err) {
    return handleError(err);
  }
}
