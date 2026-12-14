import { NextRequest } from "next/server";
import { getSession, logActivity, requireOrganization } from "@/lib/auth";
import { db } from "@researchlab/database";
import { projectMember, researchProject } from "@researchlab/database";
import { eq, and, inArray, count } from "drizzle-orm";
import { json, errorResponse, handleError, HttpError } from "@/lib/api";
import { DEFAULT_QUOTAS } from "@/lib/quota";
import {
  projectCreateSchema,
  type ProjectCreate,
} from "@researchlab/validation";

export async function GET() {
  try {
    const session = await getSession();
    const userId = session.user.id;

    const orgIds = await requireOrganization(userId);
    const orgIdArray = Array.isArray(orgIds) ? orgIds : [orgIds];

    const projects = await db
      .select({
        id: researchProject.id,
        name: researchProject.name,
        description: researchProject.description,
        status: researchProject.status,
        createdAt: researchProject.createdAt,
        updatedAt: researchProject.updatedAt,
      })
      .from(researchProject)
      .innerJoin(
        projectMember,
        and(
          eq(projectMember.projectId, researchProject.id),
          eq(projectMember.userId, userId)
        )
      )
      .where(inArray(researchProject.organizationId, orgIdArray))
      .orderBy(researchProject.updatedAt);

    return json({ projects });
  } catch (err) {
    return handleError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    const userId = session.user.id;

    const orgId = await requireOrganization(userId);

    const body = (await req.json()) as ProjectCreate;
    const parsed = projectCreateSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        "validation_error",
        parsed.error.issues.map((i) => i.message).join("; ")
      );
    }

    const existing = await db
      .select({ count: count() })
      .from(researchProject)
      .where(eq(researchProject.organizationId, orgId));
    if ((existing[0]?.count ?? 0) >= DEFAULT_QUOTAS.maxProjectsPerOrg) {
      throw new HttpError(
        429,
        "quota_exceeded",
        `Quota exceeded: maxProjectsPerOrg (${existing[0]?.count ?? 0}/${DEFAULT_QUOTAS.maxProjectsPerOrg})`,
      );
    }

    const [project] = await db
      .insert(researchProject)
      .values({
        id: crypto.randomUUID(),
        organizationId: orgId,
        name: parsed.data.name,
        description: parsed.data.description ?? null,
        status: "active",
        createdBy: userId,
      })
      .returning();

    await db.insert(projectMember).values({
      id: crypto.randomUUID(),
      projectId: project.id,
      userId,
      role: "owner",
    });

    await logActivity({
      projectId: project.id,
      actorId: userId,
      action: "project.created",
      detail: { name: project.name },
    });

    return json({ project }, 201);
  } catch (err) {
    return handleError(err);
  }
}
