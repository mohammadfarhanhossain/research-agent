import { NextRequest } from "next/server";
import { z } from "zod";
import type { ProjectRole } from "@/lib/auth";
import { getSession, logActivity, requireProject } from "@/lib/auth";
import { db } from "@researchlab/database";
import {
  manuscript,
  manuscriptSection,
  manuscriptVersion,
} from "@researchlab/database";
import { eq } from "drizzle-orm";
import {
  json,
  errorResponse,
  handleError,
  HttpError,
} from "@/lib/api";
import {
  manuscriptSectionUpdateSchema,
  type ManuscriptSectionUpdate,
} from "@researchlab/validation";

const paramsSchema = z.object({
  id: z.string().min(1),
  mid: z.string().min(1),
  sid: z.string().min(1),
});

async function resolveContext(
  projectId: string,
  manuscriptId: string,
  sectionId: string,
  userId: string,
    requiredRole?: ProjectRole,
  ) {
  const parsed = paramsSchema.safeParse({
    id: projectId,
    mid: manuscriptId,
    sid: sectionId,
  });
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
  const s = await db.query.manuscriptSection.findFirst({
    where: eq(manuscriptSection.id, parsed.data.sid),
  });
  if (!s || s.manuscriptId !== m.id) {
    throw new HttpError(404, "not_found", "Section not found");
  }
  return { project, manuscript: m, section: s };
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; mid: string; sid: string }> },
) {
  try {
    const session = await getSession();
    const { section } = await resolveContext(
      (await params).id,
      (await params).mid,
      (await params).sid,
      session.user.id,
    );
    return json({ section });
  } catch (err) {
    return handleError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; mid: string; sid: string }> },
) {
  try {
    const session = await getSession();
    const { project, manuscript, section } = await resolveContext(
      (await params).id,
      (await params).mid,
      (await params).sid,
      session.user.id,
     "editor");
    const body = (await req.json()) as ManuscriptSectionUpdate;
    const parsed = manuscriptSectionUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        "validation_error",
        parsed.error.issues.map((i) => i.message).join("; ")
      );
    }

    // Snapshot current content as a version before mutating (never silently
    // rewrite an approved section).
    if (section.status === "approved" && parsed.data.content !== undefined) {
      await db.insert(manuscriptVersion).values({
        id: crypto.randomUUID(),
        sectionId: section.id,
        version: section.version,
        content: section.content,
        createdBy: session.user.id,
      });
    }

    const updates: Record<string, unknown> = {};
    if (parsed.data.title !== undefined) updates.title = parsed.data.title;
    if (parsed.data.content !== undefined) updates.content = parsed.data.content;
    if (parsed.data.status !== undefined) updates.status = parsed.data.status;
    if (parsed.data.content !== undefined) {
      updates.version = (section.version ?? 1) + 1;
    }

    const [s] = await db
      .update(manuscriptSection)
      .set(updates)
      .where(eq(manuscriptSection.id, section.id))
      .returning();

    await logActivity({
      projectId: project.id,
      actorId: session.user.id,
      action: "manuscript.section.updated",
      detail: { manuscriptId: manuscript.id, sectionId: s.id },
    });
    return json({ section: s });
  } catch (err) {
    return handleError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; mid: string; sid: string }> },
) {
  try {
    const session = await getSession();
    const { project, manuscript } = await resolveContext(
      (await params).id,
      (await params).mid,
      (await params).sid,
      session.user.id,
     "owner");
    await db.delete(manuscriptSection).where(
      eq(manuscriptSection.id, (await params).sid),
    );
    await logActivity({
      projectId: project.id,
      actorId: session.user.id,
      action: "manuscript.section.deleted",
      detail: { manuscriptId: manuscript.id },
    });
    return json({ ok: true });
  } catch (err) {
    return handleError(err);
  }
}
