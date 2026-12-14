import { NextRequest } from "next/server";
import { z } from "zod";
import type { ProjectRole } from "@/lib/auth";
import { getSession, logActivity, requireProject } from "@/lib/auth";
import { db } from "@researchlab/database";
import { manuscript as manuscriptTable } from "@researchlab/database";
import { eq } from "drizzle-orm";
import { json, handleError, HttpError } from "@/lib/api";

const paramsSchema = z.object({ id: z.string().min(1), mid: z.string().min(1) });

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
    where: eq(manuscriptTable.id, parsed.data.mid),
  });
  if (!m || m.projectId !== project.id) {
    throw new HttpError(404, "not_found", "Manuscript not found");
  }
  return { project, manuscript: m };
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; mid: string }> },
) {
  try {
    const session = await getSession();
    const { manuscript } = await resolveContext(
      (await params).id,
      (await params).mid,
      session.user.id,
    );
    return json({ manuscript });
  } catch (err) {
    return handleError(err);
  }
}

export async function PATCH(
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
    const body = await req.json();
    const updates: Record<string, unknown> = {};
    if (body.title !== undefined) updates.title = body.title;
    if (body.status !== undefined) updates.status = body.status;
    const [m] = await db
      .update(manuscriptTable)
      .set(updates)
      .where(eq(manuscriptTable.id, manuscript.id))
      .returning();
    await logActivity({
      projectId: project.id,
      actorId: session.user.id,
      action: "manuscript.updated",
      detail: { manuscriptId: m.id },
    });
    return json({ manuscript: m });
  } catch (err) {
    return handleError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; mid: string }> },
) {
  try {
    const session = await getSession();
    const { project, manuscript } = await resolveContext(
      (await params).id,
      (await params).mid,
      session.user.id,
     "owner");
    await db
      .delete(manuscriptTable)
      .where(eq(manuscriptTable.id, manuscript.id));
    await logActivity({
      projectId: project.id,
      actorId: session.user.id,
      action: "manuscript.deleted",
      detail: { manuscriptId: manuscript.id },
    });
    return json({ ok: true });
  } catch (err) {
    return handleError(err);
  }
}
