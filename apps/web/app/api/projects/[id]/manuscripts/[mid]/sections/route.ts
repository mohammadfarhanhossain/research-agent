import { NextRequest } from "next/server";
import { z } from "zod";
import type { ProjectRole } from "@/lib/auth";
import { getSession, logActivity, requireProject } from "@/lib/auth";
import { db } from "@researchlab/database";
import { manuscript, manuscriptSection } from "@researchlab/database";
import { eq } from "drizzle-orm";
import {
  json,
  errorResponse,
  handleError,
  HttpError,
} from "@/lib/api";
import {
  manuscriptSectionCreateSchema,
  type ManuscriptSectionCreate,
} from "@researchlab/validation";

const paramsSchema = z.object({
  id: z.string().min(1),
  mid: z.string().min(1),
});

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
    where: eq(manuscript.id, parsed.data.mid),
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
    const sections = await db
      .select()
      .from(manuscriptSection)
      .where(eq(manuscriptSection.manuscriptId, manuscript.id))
      .orderBy(manuscriptSection.order);
    return json({ sections });
  } catch (err) {
    return handleError(err);
  }
}

export async function POST(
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
    const body = (await req.json()) as ManuscriptSectionCreate;
    const parsed = manuscriptSectionCreateSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        "validation_error",
        parsed.error.issues.map((i) => i.message).join("; ")
      );
    }
    const [s] = await db
      .insert(manuscriptSection)
      .values({
        id: crypto.randomUUID(),
        manuscriptId: manuscript.id,
        title: parsed.data.title,
        content: parsed.data.content ?? {},
        order: parsed.data.order,
        status: "draft",
        createdBy: session.user.id,
      })
      .returning();
    await logActivity({
      projectId: project.id,
      actorId: session.user.id,
      action: "manuscript.section.created",
      detail: { manuscriptId: manuscript.id, sectionId: s.id },
    });
    return json({ section: s }, 201);
  } catch (err) {
    return handleError(err);
  }
}
