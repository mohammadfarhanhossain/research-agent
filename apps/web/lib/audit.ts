import { db } from "@researchlab/database";
import { auditLog } from "@researchlab/database";

/**
 * Structured audit log for compliance and monitoring.
 * Records: who, what, when, where, outcome, metadata.
 */
export interface AuditEvent {
  actorId: string;
  actorType: "user" | "system" | "api";
  action: string;
  resourceType: string;
  resourceId: string;
  projectId?: string;
  organizationId?: string;
  outcome: "success" | "failure" | "error";
  metadata?: Record<string, unknown>;
  ip?: string;
  userAgent?: string;
}

const SEVERITY = {
  low: "low",
  medium: "medium",
  high: "high",
  critical: "critical",
} as const;

export async function writeAuditLog(event: AuditEvent): Promise<void> {
  try {
    await db.insert(auditLog).values({
      id: crypto.randomUUID(),
      actorId: event.actorId,
      actorType: event.actorType,
      action: event.action,
      resourceType: event.resourceType,
      resourceId: event.resourceId,
      projectId: event.projectId ?? null,
      organizationId: event.organizationId ?? null,
      outcome: event.outcome,
      metadata: event.metadata ?? null,
      ip: event.ip ?? null,
      userAgent: event.userAgent ?? null,
      severity: SEVERITY.medium,
      createdAt: new Date(),
    });
  } catch (err) {
    // Never throw from audit logging - it's best-effort
    console.error("[AUDIT] Failed to write audit log:", err);
  }
}

export function auditFromRequest(
  req: Request,
  base: Omit<AuditEvent, "ip" | "userAgent">,
): AuditEvent {
  return {
    ...base,
    ip: req.headers.get("x-forwarded-for") ?? undefined,
    userAgent: req.headers.get("user-agent") ?? undefined,
  };
}

/**
 * Predefined audit actions for consistency.
 */
export const AuditActions = {
  // Auth
  SIGN_IN: "auth.sign_in",
  SIGN_OUT: "auth.sign_out",
  SIGN_UP: "auth.sign_up",

  // Projects
  PROJECT_CREATE: "project.create",
  PROJECT_READ: "project.read",
  PROJECT_UPDATE: "project.update",
  PROJECT_DELETE: "project.delete",

  // Members
  MEMBER_ADD: "member.add",
  MEMBER_REMOVE: "member.remove",
  MEMBER_ROLE_CHANGE: "member.role_change",

  // Research items
  QUESTION_CREATE: "question.create",
  QUESTION_UPDATE: "question.update",
  QUESTION_DELETE: "question.delete",
  HYPOTHESIS_CREATE: "hypothesis.create",
  HYPOTHESIS_UPDATE: "hypothesis.update",
  HYPOTHESIS_DELETE: "hypothesis.delete",
  NOTE_CREATE: "note.create",
  NOTE_UPDATE: "note.update",
  NOTE_DELETE: "note.delete",

  // Papers
  PAPER_CREATE: "paper.create",
  PAPER_UPDATE: "paper.update",
  PAPER_DELETE: "paper.delete",
  PDF_UPLOAD: "paper.pdf_upload",
  EXTRACTION_START: "paper.extraction_start",

  // Evidence
  SOURCE_CREATE: "evidence.source_create",
  SOURCE_DELETE: "evidence.source_delete",
  CLAIM_CREATE: "evidence.claim_create",
  CLAIM_UPDATE: "evidence.claim_update",
  CLAIM_LINK_SOURCE: "evidence.claim_link_source",
  EVIDENCE_SEARCH: "evidence.search",

  // Manuscripts
  MANUSCRIPT_CREATE: "manuscript.create",
  MANUSCRIPT_UPDATE: "manuscript.update",
  MANUSCRIPT_DELETE: "manuscript.delete",
  SECTION_CREATE: "manuscript.section_create",
  SECTION_UPDATE: "manuscript.section_update",
  SECTION_VERSION: "manuscript.section_version",
  CITATION_ADD: "manuscript.citation_add",
  MANUSCRIPT_EXPORT: "manuscript.export",

  // Reviews
  REVIEW_CREATE: "review.create",
  REVIEW_UPDATE: "review.update",
  REVIEW_DELETE: "review.delete",
} as const;