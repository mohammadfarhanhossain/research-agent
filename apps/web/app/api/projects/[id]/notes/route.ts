import { NextRequest } from "next/server";
import { z } from "zod";
import type { ProjectRole } from "@/lib/auth";
import { getSession, logActivity, requireProject } from "@/lib/auth";
import { db } from "@researchlab/database";
import { projectNote } from "@researchlab/database";
import { eq } from "drizzle-orm";
import {
  json,
  errorResponse,
  handleError,
  HttpError,
} from "@/lib/api";
import { noteCreateSchema } from "@researchlab/validation";

type NoteCreate = z.infer<typeof noteCreateSchema>;

const paramsSchema = z.object({ id: z.string().min(1) });

async function resolveContext(projectId: unknown, requiredRole?: ProjectRole) {
  const parsed = paramsSchema.safeParse(projectId);
  if (!parsed.success) {
    throw new HttpError(400, "validation_error", "Invalid project id");
  }
  const session = await getSession();
  const project = await requireProject(parsed.data.id, session.user.id, requiredRole);
  return { session, project };
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { project } = await resolveContext((await params).id);
    const notes = await db
      .select()
      .from(projectNote)
      .where(eq(projectNote.projectId, project.id))
      .orderBy(projectNote.createdAt);
    return json({ notes });
  } catch (err) {
    return handleError(err);
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { session, project } = await resolveContext((await params).id, "editor");
    const body = (await req.json()) as NoteCreate;
    const parsed = noteCreateSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        "validation_error",
        parsed.error.issues.map((i) => i.message).join("; ")
      );
    }

    const [note] = await db
      .insert(projectNote)
      .values({
        id: crypto.randomUUID(),
        projectId: project.id,
        title: parsed.data.title,
        body: parsed.data.body,
        createdBy: session.user.id,
      })
      .returning();

    await logActivity({
      projectId: project.id,
      actorId: session.user.id,
      action: "note.created",
      detail: { noteId: note.id },
    });

    return json({ note }, 201);
  } catch (err) {
    return handleError(err);
  }
}
