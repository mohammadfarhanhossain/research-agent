import { NextRequest } from "next/server";
import { z } from "zod";
import type { ProjectRole } from "@/lib/auth";
import { getSession, logActivity, requireProject } from "@/lib/auth";
import { db } from "@researchlab/database";
import { manuscript } from "@researchlab/database";
import { eq } from "drizzle-orm";
import { json, errorResponse, handleError } from "@/lib/api";
import { manuscriptCreateSchema } from "@researchlab/validation";
import { enforceQuota } from "@/lib/quota";

const paramsSchema = z.object({ id: z.string().min(1) });

async function resolveContext(projectId: unknown, requiredRole?: ProjectRole) {
  const parsed = paramsSchema.safeParse(projectId);
  if (!parsed.success) {
    throw new Error("Invalid project id");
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
    const manuscripts = await db
      .select()
      .from(manuscript)
      .where(eq(manuscript.projectId, project.id))
      .orderBy(manuscript.updatedAt);
    return json({ manuscripts });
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
    const body = await req.json();
    const parsed = manuscriptCreateSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        "validation_error",
        parsed.error.issues.map((i) => i.message).join("; ")
      );
    }
    await enforceQuota(project.id, "maxManuscriptsPerProject");
    const [m] = await db
      .insert(manuscript)
      .values({
        id: crypto.randomUUID(),
        projectId: project.id,
        title: parsed.data.title,
        status: "draft",
        createdBy: session.user.id,
      })
      .returning();
    await logActivity({
      projectId: project.id,
      actorId: session.user.id,
      action: "manuscript.created",
      detail: { manuscriptId: m.id },
    });
    return json({ manuscript: m }, 201);
  } catch (err) {
    return handleError(err);
  }
}
