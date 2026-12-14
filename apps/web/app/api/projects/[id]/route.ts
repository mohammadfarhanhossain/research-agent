import { NextRequest } from "next/server";
import { z } from "zod";
import type { ProjectRole } from "@/lib/auth";
import { getSession, logActivity, requireProject } from "@/lib/auth";
import { db } from "@researchlab/database";
import { projectMember, researchProject } from "@researchlab/database";
import { eq } from "drizzle-orm";
import {
  json,
  errorResponse,
  handleError,
  HttpError,
} from "@/lib/api";
import {
  projectUpdateSchema,
  type ProjectUpdate,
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
    return json({ project });
  } catch (err) {
    return handleError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { session, project } = await resolveContext((await params).id, "editor");
    const body = (await req.json()) as ProjectUpdate;
    const parsed = projectUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        "validation_error",
        parsed.error.issues.map((i) => i.message).join("; ")
      );
    }

    const [updated] = await db
      .update(researchProject)
      .set({
        ...(parsed.data.name !== undefined && { name: parsed.data.name }),
        ...(parsed.data.description !== undefined && {
          description: parsed.data.description,
        }),
        ...(parsed.data.status !== undefined && { status: parsed.data.status }),
        updatedAt: new Date(),
      })
      .where(eq(researchProject.id, project.id))
      .returning();

    await logActivity({
      projectId: project.id,
      actorId: session.user.id,
      action: "project.updated",
      detail: { changes: Object.keys(parsed.data) },
    });

    return json({ project: updated });
  } catch (err) {
    return handleError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { session, project } = await resolveContext((await params).id, "owner");

    await db.delete(projectMember).where(eq(projectMember.projectId, project.id));
    await db.delete(researchProject).where(eq(researchProject.id, project.id));

    await logActivity({
      projectId: project.id,
      actorId: session.user.id,
      action: "project.deleted",
      detail: { name: project.name },
    });

    return json({ ok: true });
  } catch (err) {
    return handleError(err);
  }
}
