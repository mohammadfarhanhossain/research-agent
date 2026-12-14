import { NextRequest } from "next/server";
import { z } from "zod";
import type { ProjectRole } from "@/lib/auth";
import { getSession, requireProject } from "@/lib/auth";
import { db } from "@researchlab/database";
import { paper } from "@researchlab/database";
import { eq } from "drizzle-orm";
import { json, handleError, HttpError } from "@/lib/api";

const paramsSchema = z.object({ id: z.string().min(1) });

async function resolveContext(paperId: unknown, requiredRole?: ProjectRole) {
  const parsed = paramsSchema.safeParse(paperId);
  if (!parsed.success) {
    throw new HttpError(400, "validation_error", "Invalid paper id");
  }
  const session = await getSession();
  const p = await db.query.paper.findFirst({
    where: eq(paper.id, parsed.data.id),
  });
  if (!p) {
    throw new HttpError(404, "not_found", "Paper not found");
  }
  const project = await requireProject(p.projectId, session.user.id, requiredRole);
  return { session, project, paper: p };
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { paper } = await resolveContext((await params).id);
    return json({ paper });
  } catch (err) {
    return handleError(err);
  }
}
