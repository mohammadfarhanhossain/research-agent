import { NextRequest } from "next/server";
import { z } from "zod";
import type { ProjectRole } from "@/lib/auth";
import { getSession, logActivity, requireProject } from "@/lib/auth";
import { db } from "@researchlab/database";
import {
  manuscript,
  manuscriptCitation,
  evidenceSource,
} from "@researchlab/database";
import { eq } from "drizzle-orm";
import { json, errorResponse, handleError, HttpError } from "@/lib/api";
import {
  manuscriptCitationCreateSchema,
  type ManuscriptCitationCreate,
} from "@researchlab/validation";

const paramsSchema = z.object({
  id: z.string().min(1),
  mid: z.string().min(1),
});

async function resolveContext(
  projectId: string,
  manuscriptId: string,
  userId: string,
    requiredRole?: ProjectRole,
  ) {
  const parsed = paramsSchema.safeParse({ id: projectId, mid: manuscriptId });
  if (!parsed.success) {
    throw new HttpError(400, "validation_error", "Invalid ids");
  }
  const project = await requireProject(projectId, userId, requiredRole);
  const m = await db.query.manuscript.findFirst({
    where: eq(manuscript.id, parsed.data.mid),
  });
  if (!m || m.projectId !== project.id) {
    throw new HttpError(404, "not_found", "Manuscript not found");
  }
  return { project, manuscript: m };
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; mid: string }> },
) {
  try {
    const session = await getSession();
    const { project, manuscript } = await resolveContext(
      (await params).id,
      (await params).mid,
      session.user.id,
     "editor");
    const body = (await req.json()) as ManuscriptCitationCreate;
    const parsed = manuscriptCitationCreateSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        "validation_error",
        parsed.error.issues.map((i) => i.message).join("; ")
      );
    }
    // Verify the source belongs to the same project.
    const source = await db.query.evidenceSource.findFirst({
      where: eq(evidenceSource.id, parsed.data.sourceId),
    });
    if (!source || source.projectId !== project.id) {
      throw new HttpError(404, "not_found", "Source not found");
    }
    const [c] = await db
      .insert(manuscriptCitation)
      .values({
        id: crypto.randomUUID(),
        manuscriptId: manuscript.id,
        sectionId: parsed.data.sectionId ?? null,
        sourceId: parsed.data.sourceId,
        citationKey: parsed.data.citationKey,
      })
      .returning();
    await logActivity({
      projectId: project.id,
      actorId: session.user.id,
      action: "manuscript.citation.added",
      detail: { manuscriptId: manuscript.id, citationId: c.id },
    });
    return json({ citation: c }, 201);
  } catch (err) {
    return handleError(err);
  }
}
