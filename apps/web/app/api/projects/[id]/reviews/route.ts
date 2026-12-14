import { NextRequest } from "next/server";
import { z } from "zod";
import type { ProjectRole } from "@/lib/auth";
import { getSession, logActivity, requireProject } from "@/lib/auth";
import { db } from "@researchlab/database";
import { reviewReport } from "@researchlab/database";
import { eq } from "drizzle-orm";
import {
  json,
  errorResponse,
  handleError,
  HttpError,
} from "@/lib/api";
import {
  reviewReportCreateSchema,
  type ReviewReportCreate,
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
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { project } = await resolveContext((await params).id);
    const reports = await db
      .select()
      .from(reviewReport)
      .where(eq(reviewReport.projectId, project.id))
      .orderBy(reviewReport.createdAt);
    return json({ reports });
  } catch (err) {
    return handleError(err);
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { session, project } = await resolveContext((await params).id, "editor");
    const body = (await req.json()) as ReviewReportCreate;
    const parsed = reviewReportCreateSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        "validation_error",
        parsed.error.issues.map((i) => i.message).join("; ")
      );
    }
    const [report] = await db
      .insert(reviewReport)
      .values({
        id: crypto.randomUUID(),
        projectId: project.id,
        manuscriptId: parsed.data.manuscriptId ?? null,
        sectionId: parsed.data.sectionId ?? null,
        severity: parsed.data.severity,
        explanation: parsed.data.explanation,
        status: parsed.data.status,
        sources: parsed.data.sources,
        createdBy: session.user.id,
      })
      .returning();
    await logActivity({
      projectId: project.id,
      actorId: session.user.id,
      action: "review_report.created",
      detail: { reportId: report.id, severity: report.severity },
    });
    return json({ report }, 201);
  } catch (err) {
    return handleError(err);
  }
}
