import { NextRequest } from "next/server";
import { z } from "zod";
import type { ProjectRole } from "@/lib/auth";
import { getSession, logActivity, requireProject } from "@/lib/auth";
import { db } from "@researchlab/database";
import { researchQuestion } from "@researchlab/database";
import { eq, and } from "drizzle-orm";
import {
  json,
  errorResponse,
  handleError,
  HttpError,
} from "@/lib/api";
import { questionUpdateSchema } from "@researchlab/validation";

type QuestionUpdate = z.infer<typeof questionUpdateSchema>;

const paramsSchema = z.object({
  id: z.string().min(1),
  qid: z.string().min(1),
});

async function resolveContext(params: unknown, requiredRole?: ProjectRole) {
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) {
    throw new HttpError(400, "validation_error", "Invalid ids");
  }
  const session = await getSession();
  const project = await requireProject(parsed.data.id, session.user.id, requiredRole);
  return { session, project, questionId: parsed.data.qid };
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; qid: string }> }
) {
  try {
    const { session, project, questionId } = await resolveContext(
      await params
    , "editor");
    const body = (await req.json()) as QuestionUpdate;
    const parsed = questionUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        "validation_error",
        parsed.error.issues.map((i) => i.message).join("; ")
      );
    }

    const existing = await db
      .select()
      .from(researchQuestion)
      .where(
        and(
          eq(researchQuestion.id, questionId),
          eq(researchQuestion.projectId, project.id)
        )
      );
    if (!existing.length) {
      throw new HttpError(404, "not_found", "Question not found");
    }

    const [updated] = await db
      .update(researchQuestion)
      .set({
        ...(parsed.data.text !== undefined && { text: parsed.data.text }),
        ...(parsed.data.status !== undefined && {
          status: parsed.data.status,
        }),
        updatedAt: new Date(),
      })
      .where(eq(researchQuestion.id, questionId))
      .returning();

    await logActivity({
      projectId: project.id,
      actorId: session.user.id,
      action: "question.updated",
      detail: { questionId, changes: Object.keys(parsed.data) },
    });

    return json({ question: updated });
  } catch (err) {
    return handleError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; qid: string }> }
) {
  try {
    const { session, project, questionId } = await resolveContext(
      await params
    , "owner");

    const existing = await db
      .select()
      .from(researchQuestion)
      .where(
        and(
          eq(researchQuestion.id, questionId),
          eq(researchQuestion.projectId, project.id)
        )
      );
    if (!existing.length) {
      throw new HttpError(404, "not_found", "Question not found");
    }

    await db.delete(researchQuestion).where(eq(researchQuestion.id, questionId));

    await logActivity({
      projectId: project.id,
      actorId: session.user.id,
      action: "question.deleted",
      detail: { questionId },
    });

    return json({ ok: true });
  } catch (err) {
    return handleError(err);
  }
}
