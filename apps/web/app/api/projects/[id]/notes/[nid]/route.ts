import { NextRequest } from "next/server";
import { z } from "zod";
import type { ProjectRole } from "@/lib/auth";
import { getSession, logActivity, requireProject } from "@/lib/auth";
import { db } from "@researchlab/database";
import { projectNote } from "@researchlab/database";
import { eq, and } from "drizzle-orm";
import {
  json,
  errorResponse,
  handleError,
  HttpError,
} from "@/lib/api";
import { noteUpdateSchema } from "@researchlab/validation";

type NoteUpdate = z.infer<typeof noteUpdateSchema>;

const paramsSchema = z.object({
  id: z.string().min(1),
  nid: z.string().min(1),
});

async function resolveContext(params: unknown, requiredRole?: ProjectRole) {
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) {
    throw new HttpError(400, "validation_error", "Invalid ids");
  }
  const session = await getSession();
  const project = await requireProject(parsed.data.id, session.user.id, requiredRole);
  return { session, project, noteId: parsed.data.nid };
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; nid: string }> }
) {
  try {
    const { session, project, noteId } = await resolveContext(await params, "editor");
    const body = (await req.json()) as NoteUpdate;
    const parsed = noteUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        "validation_error",
        parsed.error.issues.map((i) => i.message).join("; ")
      );
    }

    const existing = await db
      .select()
      .from(projectNote)
      .where(
        and(eq(projectNote.id, noteId), eq(projectNote.projectId, project.id))
      );
    if (!existing.length) {
      throw new HttpError(404, "not_found", "Note not found");
    }

    const [updated] = await db
      .update(projectNote)
      .set({
        ...(parsed.data.title !== undefined && { title: parsed.data.title }),
        ...(parsed.data.body !== undefined && { body: parsed.data.body }),
        updatedAt: new Date(),
      })
      .where(eq(projectNote.id, noteId))
      .returning();

    await logActivity({
      projectId: project.id,
      actorId: session.user.id,
      action: "note.updated",
      detail: { noteId, changes: Object.keys(parsed.data) },
    });

    return json({ note: updated });
  } catch (err) {
    return handleError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; nid: string }> }
) {
  try {
    const { session, project, noteId } = await resolveContext(await params, "owner");

    const existing = await db
      .select()
      .from(projectNote)
      .where(
        and(eq(projectNote.id, noteId), eq(projectNote.projectId, project.id))
      );
    if (!existing.length) {
      throw new HttpError(404, "not_found", "Note not found");
    }

    await db.delete(projectNote).where(eq(projectNote.id, noteId));

    await logActivity({
      projectId: project.id,
      actorId: session.user.id,
      action: "note.deleted",
      detail: { noteId },
    });

    return json({ ok: true });
  } catch (err) {
    return handleError(err);
  }
}
