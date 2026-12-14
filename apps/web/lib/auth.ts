import { auth } from "@researchlab/auth";
import { db } from "@researchlab/database";
import { headers } from "next/headers";
import { and, eq } from "drizzle-orm";
import { HttpError } from "./api";
import {
  member,
  projectActivity,
  projectMember,
  researchProject,
} from "@researchlab/database";
import { writeAuditLog, AuditActions } from "./audit";
import { enforceQuota } from "./quota";

export type ProjectRole = "owner" | "editor" | "viewer";

export async function getSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    throw new HttpError(401, "unauthorized", "Sign in required");
  }
  return session;
}

export async function getUserOrganizationIds(userId: string): Promise<string[]> {
  const rows = await db
    .select({ organizationId: member.organizationId })
    .from(member)
    .where(eq(member.userId, userId));
  return rows.map((r) => r.organizationId);
}

/**
 * Resolve the caller's accessible project, enforcing membership and org scope.
 * Cross-organization access returns 404 (not 403) to avoid existence leaks.
 */
export async function requireProject(
  projectId: string,
  userId: string,
  requiredRole?: ProjectRole,
) {
  const project = await db.query.researchProject.findFirst({
    where: eq(researchProject.id, projectId),
  });
  if (!project) {
    throw new HttpError(404, "not_found", "Project not found");
  }

  const membership = await db.query.projectMember.findFirst({
    where: and(
      eq(projectMember.projectId, projectId),
      eq(projectMember.userId, userId),
    ),
  });
  if (!membership) {
    throw new HttpError(404, "not_found", "Project not found");
  }

  if (requiredRole && !hasRole(membership.role, requiredRole)) {
    throw new HttpError(403, "forbidden", "Insufficient permissions");
  }

  const orgIds = await getUserOrganizationIds(userId);
  if (!orgIds.includes(project.organizationId)) {
    throw new HttpError(404, "not_found", "Project not found");
  }

  return project;
}

/**
 * Role hierarchy: owner > editor > viewer
 */
export function hasRole(userRole: string, requiredRole: ProjectRole): boolean {
  const hierarchy: Record<ProjectRole, number> = {
    viewer: 1,
    editor: 2,
    owner: 3,
  };
  return (hierarchy[userRole as ProjectRole] ?? 0) >=
    (hierarchy[requiredRole] ?? 0);
}

export async function requireOrganization(userId: string) {
  const orgIds = await getUserOrganizationIds(userId);
  if (orgIds.length === 0) {
    throw new HttpError(404, "not_found", "No organization found");
  }
  return orgIds[0];
}

export async function logActivity({
  projectId,
  actorId,
  action,
  detail,
}: {
  projectId: string;
  actorId: string;
  action: string;
  detail?: Record<string, unknown>;
}) {
  await db.insert(projectActivity).values({
    id: crypto.randomUUID(),
    projectId,
    actorId,
    action,
    detail: detail ? JSON.parse(JSON.stringify(detail)) : null,
  });
}

/**
 * Add a member to a project with audit logging.
 */
export async function addProjectMember(
  projectId: string,
  actorId: string,
  userId: string,
  role: ProjectRole = "editor",
): Promise<void> {
  await enforceQuota(projectId, "maxMembersPerProject");
  await db.insert(projectMember).values({
    id: crypto.randomUUID(),
    projectId,
    userId,
    role,
  });
  await writeAuditLog({
    actorId,
    actorType: "user",
    action: AuditActions.MEMBER_ADD,
    resourceType: "project_member",
    resourceId: userId,
    projectId,
    outcome: "success",
    metadata: { role },
  });
}

/**
 * Remove a member from a project with audit logging.
 */
export async function removeProjectMember(
  projectId: string,
  actorId: string,
  userId: string,
): Promise<void> {
  await db
    .delete(projectMember)
    .where(
      and(
        eq(projectMember.projectId, projectId),
        eq(projectMember.userId, userId),
      ),
    );
  await writeAuditLog({
    actorId,
    actorType: "user",
    action: AuditActions.MEMBER_REMOVE,
    resourceType: "project_member",
    resourceId: userId,
    projectId,
    outcome: "success",
  });
}

/**
 * Change a member's role with audit logging.
 */
export async function changeProjectMemberRole(
  projectId: string,
  actorId: string,
  userId: string,
  newRole: ProjectRole,
): Promise<void> {
  await db
    .update(projectMember)
    .set({ role: newRole })
    .where(
      and(
        eq(projectMember.projectId, projectId),
        eq(projectMember.userId, userId),
      ),
    );
  await writeAuditLog({
    actorId,
    actorType: "user",
    action: AuditActions.MEMBER_ROLE_CHANGE,
    resourceType: "project_member",
    resourceId: userId,
    projectId,
    outcome: "success",
    metadata: { newRole },
  });
}

export type AuthSession = Awaited<ReturnType<typeof getSession>>;
