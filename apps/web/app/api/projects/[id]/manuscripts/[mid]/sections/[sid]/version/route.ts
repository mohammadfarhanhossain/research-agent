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
import { json, handleError, HttpError } from "@/lib/api";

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

export async function POST(
  _req: NextRequest,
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
    const nextVersion = (section.version ?? 1) + 1;
    await db.insert(manuscriptVersion).values({
      id: crypto.randomUUID(),
      sectionId: section.id,
      version: nextVersion,
      content: section.content,
      createdBy: session.user.id,
    });
    await db
      .update(manuscriptSection)
      .set({ version: nextVersion })
      .where(eq(manuscriptSection.id, section.id));
    await logActivity({
      projectId: project.id,
      actorId: session.user.id,
      action: "manuscript.section.versioned",
      detail: {
        manuscriptId: manuscript.id,
        sectionId: section.id,
        version: nextVersion,
      },
    });
    return json({ ok: true, version: nextVersion }, 201);
  } catch (err) {
    return handleError(err);
  }
}
