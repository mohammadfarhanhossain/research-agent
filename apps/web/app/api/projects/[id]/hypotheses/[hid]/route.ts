import { NextRequest } from "next/server";
import { z } from "zod";
import type { ProjectRole } from "@/lib/auth";
import { getSession, logActivity, requireProject } from "@/lib/auth";
import { db } from "@researchlab/database";
import { researchHypothesis } from "@researchlab/database";
import { eq, and } from "drizzle-orm";
import {
  json,
  errorResponse,
  handleError,
  HttpError,
} from "@/lib/api";
import { hypothesisUpdateSchema } from "@researchlab/validation";

type HypothesisUpdate = z.infer<typeof hypothesisUpdateSchema>;

const paramsSchema = z.object({
  id: z.string().min(1),
  hid: z.string().min(1),
});

async function resolveContext(params: unknown, requiredRole?: ProjectRole) {
  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) {
    throw new HttpError(400, "validation_error", "Invalid ids");
  }
  const session = await getSession();
  const project = await requireProject(parsed.data.id, session.user.id, requiredRole);
  return { session, project, hypothesisId: parsed.data.hid };
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; hid: string }> }
) {
  try {
    const { session, project, hypothesisId } = await resolveContext(
      await params
    , "editor");
    const body = (await req.json()) as HypothesisUpdate;
    const parsed = hypothesisUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        "validation_error",
        parsed.error.issues.map((i) => i.message).join("; ")
      );
    }

    const existing = await db
      .select()
      .from(researchHypothesis)
      .where(
        and(
          eq(researchHypothesis.id, hypothesisId),
          eq(researchHypothesis.projectId, project.id)
        )
      );
    if (!existing.length) {
      throw new HttpError(404, "not_found", "Hypothesis not found");
    }

    const [updated] = await db
      .update(researchHypothesis)
      .set({
        ...(parsed.data.statement !== undefined && {
          statement: parsed.data.statement,
        }),
        ...(parsed.data.rationale !== undefined && {
          rationale: parsed.data.rationale,
        }),
        ...(parsed.data.status !== undefined && {
          status: parsed.data.status,
        }),
        ...(parsed.data.questionId !== undefined && {
          questionId: parsed.data.questionId,
        }),
        updatedAt: new Date(),
      })
      .where(eq(researchHypothesis.id, hypothesisId))
      .returning();

    await logActivity({
      projectId: project.id,
      actorId: session.user.id,
      action: "hypothesis.updated",
      detail: { hypothesisId, changes: Object.keys(parsed.data) },
    });

    return json({ hypothesis: updated });
  } catch (err) {
    return handleError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; hid: string }> }
) {
  try {
    const { session, project, hypothesisId } = await resolveContext(
      await params
    , "owner");

    const existing = await db
      .select()
      .from(researchHypothesis)
      .where(
        and(
          eq(researchHypothesis.id, hypothesisId),
          eq(researchHypothesis.projectId, project.id)
        )
      );
    if (!existing.length) {
      throw new HttpError(404, "not_found", "Hypothesis not found");
    }

    await db.delete(researchHypothesis).where(eq(researchHypothesis.id, hypothesisId));

    await logActivity({
      projectId: project.id,
      actorId: session.user.id,
      action: "hypothesis.deleted",
      detail: { hypothesisId },
    });

    return json({ ok: true });
  } catch (err) {
    return handleError(err);
  }
}
