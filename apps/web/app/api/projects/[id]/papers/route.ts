import { NextRequest } from "next/server";
import { z } from "zod";
import type { ProjectRole } from "@/lib/auth";
import { getSession, logActivity, requireProject } from "@/lib/auth";
import { db } from "@researchlab/database";
import { paper } from "@researchlab/database";
import { eq } from "drizzle-orm";
import {
  json,
  errorResponse,
  handleError,
  HttpError,
} from "@/lib/api";
import { enforceQuota } from "@/lib/quota";
import { paperCreateSchema, type PaperCreate } from "@researchlab/validation";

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
    const papers = await db
      .select()
      .from(paper)
      .where(eq(paper.projectId, project.id))
      .orderBy(paper.createdAt);
    return json({ papers });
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
    const body = (await req.json()) as PaperCreate;
    const parsed = paperCreateSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        "validation_error",
        parsed.error.issues.map((i) => i.message).join("; "),
      );
    }

    await enforceQuota(project.id, "maxPapersPerProject");
    const [p] = await db
      .insert(paper)
      .values({
        id: crypto.randomUUID(),
        projectId: project.id,
        title: parsed.data.title,
        authors: parsed.data.authors,
        year: parsed.data.year ?? null,
        venue: parsed.data.venue ?? null,
        doi: parsed.data.doi ?? null,
        arxivId: parsed.data.arxivId ?? null,
        abstract: parsed.data.abstract ?? null,
        pdfUrl: parsed.data.pdfUrl ?? null,
        status: "ingested",
        createdBy: session.user.id,
      })
      .returning();

    await logActivity({
      projectId: project.id,
      actorId: session.user.id,
      action: "paper.created",
      detail: { paperId: p.id, title: p.title },
    });

    return json({ paper: p }, 201);
  } catch (err) {
    return handleError(err);
  }
}
