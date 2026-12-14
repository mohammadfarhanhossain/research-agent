import { NextRequest } from "next/server";
import { z } from "zod";
import type { ProjectRole } from "@/lib/auth";
import { getSession, requireProject } from "@/lib/auth";
import { db } from "@researchlab/database";
import {
  evidenceClaim,
  reviewReport,
  manuscriptSection,
} from "@researchlab/database";
import { eq } from "drizzle-orm";
import { json, handleError, HttpError } from "@/lib/api";

const paramsSchema = z.object({ id: z.string().min(1) });

async function resolveContext(projectId: unknown, requiredRole?: ProjectRole) {
  const parsed = paramsSchema.safeParse(projectId);
  if (!parsed.success) {
    throw new HttpError(400, "validation_error", "Invalid project id");
  }
  const session = await getSession();
  const project = await requireProject(parsed.data.id, session.user.id, requiredRole);
  return { project };
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { project } = await resolveContext((await params).id);

    const claims = await db
      .select({
        id: evidenceClaim.id,
        status: evidenceClaim.status,
      })
      .from(evidenceClaim)
      .where(eq(evidenceClaim.projectId, project.id));

    const reports = await db
      .select({
        id: reviewReport.id,
        severity: reviewReport.severity,
        status: reviewReport.status,
      })
      .from(reviewReport)
      .where(eq(reviewReport.projectId, project.id));

    const totalClaims = claims.length;
    const verifiedClaims = claims.filter(
      (c) => c.status === "supported",
    ).length;
    const refutedClaims = claims.filter(
      (c) => c.status === "refuted",
    ).length;
    const inconclusiveClaims = claims.filter(
      (c) => c.status === "inconclusive",
    ).length;
    const unverifiedClaims = claims.filter(
      (c) => c.status === "unverified",
    ).length;

    const totalReports = reports.length;
    const criticalReports = reports.filter(
      (r) => r.severity === "critical",
    ).length;
    const majorReports = reports.filter((r) => r.severity === "major").length;
    const openReports = reports.filter((r) => r.status === "open").length;

    const sections = await db
      .select({ id: manuscriptSection.id })
      .from(manuscriptSection)
      .innerJoin(
        reviewReport,
        eq(reviewReport.sectionId, manuscriptSection.id),
      )
      .where(eq(reviewReport.projectId, project.id));

    const citedSections = new Set(sections.map((s) => s.id)).size;

    const factualityScore =
      totalClaims > 0
        ? Math.round(((verifiedClaims + inconclusiveClaims) / totalClaims) * 100)
        : 100;
    const citationCoverage =
      totalClaims > 0
        ? Math.round((verifiedClaims / totalClaims) * 100)
        : 100;

    return json({
      projectId: project.id,
      totals: {
        claims: totalClaims,
        reports: totalReports,
        sectionsReviewed: citedSections,
      },
      claimStatus: {
        verified: verifiedClaims,
        refuted: refutedClaims,
        inconclusive: inconclusiveClaims,
        unverified: unverifiedClaims,
      },
      reviewSeverity: {
        critical: criticalReports,
        major: majorReports,
        open: openReports,
      },
      metrics: {
        factualityScore,
        citationCoverage,
      },
      note:
        "Factuality score = (verified + inconclusive claims) / total claims. Citation coverage = verified claims / total claims. Severity is an independent assessment, not proof of falsity.",
    });
  } catch (err) {
    return handleError(err);
  }
}
