import { db } from "@researchlab/database";
import { researchProject, projectMember } from "@researchlab/database";
import { eq, count } from "drizzle-orm";
import { HttpError } from "./api";

/**
 * Quota enforcement for multi-tenant resource limits.
 */
export interface QuotaLimits {
  maxProjectsPerOrg: number;
  maxMembersPerProject: number;
  maxPapersPerProject: number;
  maxManuscriptsPerProject: number;
  maxEvidenceSourcesPerProject: number;
}

export const DEFAULT_QUOTAS: QuotaLimits = {
  maxProjectsPerOrg: 50,
  maxMembersPerProject: 20,
  maxPapersPerProject: 500,
  maxManuscriptsPerProject: 10,
  maxEvidenceSourcesPerProject: 200,
};

export async function checkQuota(
  projectId: string,
  resource: keyof QuotaLimits,
): Promise<{ allowed: boolean; current: number; limit: number }> {
  const project = await db.query.researchProject.findFirst({
    where: eq(researchProject.id, projectId),
  });
  if (!project) {
    return { allowed: false, current: 0, limit: 0 };
  }

  let current = 0;
  const limit = DEFAULT_QUOTAS[resource];

  switch (resource) {
    case "maxProjectsPerOrg": {
      const result = await db
        .select({ count: count() })
        .from(researchProject)
        .where(eq(researchProject.organizationId, project.organizationId));
      current = result[0]?.count ?? 0;
      break;
    }
    case "maxMembersPerProject": {
      const result = await db
        .select({ count: count() })
        .from(projectMember)
        .where(eq(projectMember.projectId, projectId));
      current = result[0]?.count ?? 0;
      break;
    }
    case "maxPapersPerProject": {
      // Import paper dynamically to avoid circular deps
      const { paper } = await import("@researchlab/database");
      const result = await db
        .select({ count: count() })
        .from(paper)
        .where(eq(paper.projectId, projectId));
      current = result[0]?.count ?? 0;
      break;
    }
    case "maxManuscriptsPerProject": {
      const { manuscript } = await import("@researchlab/database");
      const result = await db
        .select({ count: count() })
        .from(manuscript)
        .where(eq(manuscript.projectId, projectId));
      current = result[0]?.count ?? 0;
      break;
    }
    case "maxEvidenceSourcesPerProject": {
      const { evidenceSource } = await import("@researchlab/database");
      const result = await db
        .select({ count: count() })
        .from(evidenceSource)
        .where(eq(evidenceSource.projectId, projectId));
      current = result[0]?.count ?? 0;
      break;
    }
  }

  return { allowed: current < limit, current, limit };
}

export async function enforceQuota(
  projectId: string,
  resource: keyof QuotaLimits,
): Promise<void> {
  const { allowed, current, limit } = await checkQuota(projectId, resource);
  if (!allowed) {
    throw new HttpError(429, "quota_exceeded", `Quota exceeded: ${resource} (${current}/${limit})`);
  }
}