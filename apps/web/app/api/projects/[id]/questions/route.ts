import { NextRequest } from "next/server";
import { z } from "zod";
import type { ProjectRole } from "@/lib/auth";
import { getSession, logActivity, requireProject } from "@/lib/auth";
import { db } from "@researchlab/database";
import { researchQuestion } from "@researchlab/database";
import { eq } from "drizzle-orm";
import {
  json,
  errorResponse,
  handleError,
  HttpError,
} from "@/lib/api";
import {
  questionCreateSchema,
} from "@researchlab/validation";

type QuestionCreate = z.infer<typeof questionCreateSchema>;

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
    const questions = await db
      .select()
      .from(researchQuestion)
      .where(eq(researchQuestion.projectId, project.id))
      .orderBy(researchQuestion.createdAt);
    return json({ questions });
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
    const body = (await req.json()) as QuestionCreate;
    const parsed = questionCreateSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        "validation_error",
        parsed.error.issues.map((i) => i.message).join("; ")
      );
    }

    const [question] = await db
      .insert(researchQuestion)
      .values({
        id: crypto.randomUUID(),
        projectId: project.id,
        text: parsed.data.text,
        status: "open",
      })
      .returning();

    await logActivity({
      projectId: project.id,
      actorId: session.user.id,
      action: "question.created",
      detail: { questionId: question.id },
    });

    return json({ question }, 201);
  } catch (err) {
    return handleError(err);
  }
}
