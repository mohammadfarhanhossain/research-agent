import { NextRequest } from "next/server";
import { z } from "zod";
import { getSession, requireProject, logActivity, type ProjectRole } from "@/lib/auth";
import { db, pool } from "@researchlab/database";
import { evidenceClaim } from "@researchlab/database";
import { eq } from "drizzle-orm";
import { json, errorResponse, handleError, HttpError, enforceRateLimit } from "@/lib/api";
import { EvidenceService } from "@researchlab/evidence";
import { getEnv } from "@researchlab/config";

const linkSchema = z.object({
  sourceId: z.string().min(1),
  quote: z.string().trim().max(2000).optional().nullable(),
});

const paramsSchema = z.object({ id: z.string().min(1) });

function service() {
  return new EvidenceService({
    db,
    pool,
    openaiApiKey: getEnv().OPENAI_API_KEY ?? "",
  });
}

async function resolveClaim(claimId: unknown, userId: string, requiredRole?: ProjectRole) {
  const parsed = paramsSchema.safeParse(claimId);
  if (!parsed.success) {
    throw new HttpError(400, "validation_error", "Invalid claim id");
  }
  const claim = await db.query.evidenceClaim.findFirst({
    where: eq(evidenceClaim.id, parsed.data.id),
  });
  if (!claim) {
    throw new HttpError(404, "not_found", "Claim not found");
  }
  await requireProject(claim.projectId, userId, requiredRole);
  return claim;
}

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await enforceRateLimit(_req, "standard");
    const session = await getSession();
    const userId = session.user.id;
    const claim = await resolveClaim((await params).id, userId, "editor");
    const body = await _req.json();
    const parsed = linkSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        "validation_error",
        parsed.error.issues.map((i) => i.message).join("; ")
      );
    }
    await service().linkClaimSource({
      claimId: claim.id,
      sourceId: parsed.data.sourceId,
      quote: parsed.data.quote ?? null,
    });
    await logActivity({
      projectId: claim.projectId,
      actorId: userId,
      action: "evidence.claim.source.linked",
      detail: { claimId: claim.id, sourceId: parsed.data.sourceId },
    });
    return json({ ok: true }, 201);
  } catch (err) {
    return handleError(err);
  }
}
