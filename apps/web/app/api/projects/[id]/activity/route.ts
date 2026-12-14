import { NextRequest } from "next/server";
import { z } from "zod";
import type { ProjectRole } from "@/lib/auth";
import { getSession, requireProject } from "@/lib/auth";
import { db } from "@researchlab/database";
import { projectActivity } from "@researchlab/database";
import { eq } from "drizzle-orm";
import {
  json,
  handleError,
  HttpError,
} from "@/lib/api";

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
    const activity = await db
      .select()
      .from(projectActivity)
      .where(eq(projectActivity.projectId, project.id))
      .orderBy(projectActivity.createdAt);
    return json({ activity });
  } catch (err) {
    return handleError(err);
  }
}
