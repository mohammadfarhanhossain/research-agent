import { NextRequest } from "next/server";
import { z } from "zod";
import type { ProjectRole } from "@/lib/auth";
import { getSession, logActivity, requireProject } from "@/lib/auth";
import { db } from "@researchlab/database";
import { researchHypothesis } from "@researchlab/database";
import { eq } from "drizzle-orm";
import {
  json,
  errorResponse,
  handleError,
  HttpError,
} from "@/lib/api";
import {
  hypothesisCreateSchema,
} from "@researchlab/validation";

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
    const hypotheses = await db
      .select()
      .from(researchHypothesis)
      .where(eq(researchHypothesis.projectId, project.id))
      .orderBy(researchHypothesis.createdAt);
    return json({ hypotheses });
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
    const body = await req.json();
    const parsed = hypothesisCreateSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        "validation_error",
        parsed.error.issues.map((i) => i.message).join("; ")
      );
    }

    const [hypothesis] = await db
      .insert(researchHypothesis)
      .values({
        id: crypto.randomUUID(),
        projectId: project.id,
        statement: parsed.data.statement,
        rationale: parsed.data.rationale ?? null,
        questionId: parsed.data.questionId ?? null,
        status: "draft",
      })
      .returning();

    await logActivity({
      projectId: project.id,
      actorId: session.user.id,
      action: "hypothesis.created",
      detail: { hypothesisId: hypothesis.id },
    });

    return json({ hypothesis }, 201);
  } catch (err) {
    return handleError(err);
  }
}
