import { NextRequest } from "next/server";
import { z } from "zod";
import type { ProjectRole } from "@/lib/auth";
import { getSession, logActivity, requireProject } from "@/lib/auth";
import { db } from "@researchlab/database";
import { reviewReport } from "@researchlab/database";
import { eq, and } from "drizzle-orm";
import {
  json,
  errorResponse,
  handleError,
  HttpError,
} from "@/lib/api";
import {
  reviewReportUpdateSchema,
  type ReviewReportUpdate,
} from "@researchlab/validation";

const paramsSchema = z.object({
  id: z.string().min(1),
  rid: z.string().min(1),
});

async function resolveContext(
  projectId: unknown,
  reportId: unknown,
    requiredRole?: ProjectRole,
  ) {
  const parsed = paramsSchema.safeParse({ id: projectId, rid: reportId });
  if (!parsed.success) {
    throw new HttpError(400, "validation_error", "Invalid ids");
  }
  const session = await getSession();
  const project = await requireProject(parsed.data.id, session.user.id, requiredRole);
  return { session, project, reportId: parsed.data.rid };
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; rid: string }> },
) {
  try {
    const { project, reportId } = await resolveContext(
      (await params).id,
      (await params).rid,
    );
    const existing = await db
      .select()
      .from(reviewReport)
      .where(
        and(
          eq(reviewReport.id, reportId),
          eq(reviewReport.projectId, project.id),
        ),
      );
    if (!existing.length) {
      throw new HttpError(404, "not_found", "Review report not found");
    }
    return json({ report: existing[0] });
  } catch (err) {
    return handleError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; rid: string }> },
) {
  try {
    const { session, project, reportId } = await resolveContext(
      (await params).id,
      (await params).rid,
     "editor");
    const body = (await req.json()) as ReviewReportUpdate;
    const parsed = reviewReportUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        "validation_error",
        parsed.error.issues.map((i) => i.message).join("; ")
      );
    }

    const existing = await db
      .select()
      .from(reviewReport)
      .where(
        and(
          eq(reviewReport.id, reportId),
          eq(reviewReport.projectId, project.id),
        ),
      );
    if (!existing.length) {
      throw new HttpError(404, "not_found", "Review report not found");
    }

    const [updated] = await db
      .update(reviewReport)
      .set({
        ...(parsed.data.manuscriptId !== undefined
          ? { manuscriptId: parsed.data.manuscriptId }
          : {}),
        ...(parsed.data.sectionId !== undefined
          ? { sectionId: parsed.data.sectionId }
          : {}),
        ...(parsed.data.severity !== undefined ? { severity: parsed.data.severity } : {}),
        ...(parsed.data.explanation !== undefined
          ? { explanation: parsed.data.explanation }
          : {}),
        ...(parsed.data.status !== undefined ? { status: parsed.data.status } : {}),
        ...(parsed.data.sources !== undefined ? { sources: parsed.data.sources } : {}),
        updatedAt: new Date(),
      })
      .where(eq(reviewReport.id, reportId))
      .returning();

    await logActivity({
      projectId: project.id,
      actorId: session.user.id,
      action: "review_report.updated",
      detail: { reportId, changes: Object.keys(parsed.data) },
    });

    return json({ report: updated });
  } catch (err) {
    return handleError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; rid: string }> },
) {
  try {
    const { session, project, reportId } = await resolveContext(
      (await params).id,
      (await params).rid,
     "owner");

    const existing = await db
      .select()
      .from(reviewReport)
      .where(
        and(
          eq(reviewReport.id, reportId),
          eq(reviewReport.projectId, project.id),
        ),
      );
    if (!existing.length) {
      throw new HttpError(404, "not_found", "Review report not found");
    }

    await db.delete(reviewReport).where(eq(reviewReport.id, reportId));

    await logActivity({
      projectId: project.id,
      actorId: session.user.id,
      action: "review_report.deleted",
      detail: { reportId },
    });

    return json({ ok: true });
  } catch (err) {
    return handleError(err);
  }
}
