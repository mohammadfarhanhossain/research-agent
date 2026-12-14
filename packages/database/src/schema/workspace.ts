/**
 * Research workspace schema (M2). Every row is reachable only through a
 * project, and every project belongs to exactly one organization.
 */
import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  vector,
} from "drizzle-orm/pg-core";
import { organization, user } from "./index";

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

export const researchProject = pgTable(
  "research_project",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    status: text("status").notNull().default("active"),
    createdBy: text("created_by")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("research_project_org_idx").on(t.organizationId)]
);

export const projectMember = pgTable(
  "project_member",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => researchProject.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("editor"),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("project_member_project_user_unique").on(t.projectId, t.userId),
    index("project_member_user_idx").on(t.userId),
  ]
);

export const researchQuestion = pgTable(
  "research_question",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => researchProject.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
    status: text("status").notNull().default("open"),
    position: text("position"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("research_question_project_idx").on(t.projectId)]
);

export const researchHypothesis = pgTable(
  "research_hypothesis",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => researchProject.id, { onDelete: "cascade" }),
    questionId: text("question_id").references(() => researchQuestion.id, {
      onDelete: "set null",
    }),
    statement: text("statement").notNull(),
    rationale: text("rationale"),
    status: text("status").notNull().default("draft"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("research_hypothesis_project_idx").on(t.projectId)]
);

export const projectNote = pgTable(
  "project_note",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => researchProject.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    body: text("body").notNull(),
    createdBy: text("created_by")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("project_note_project_idx").on(t.projectId)]
);

export const projectActivity = pgTable(
  "project_activity",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => researchProject.id, { onDelete: "cascade" }),
    actorId: text("actor_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    action: text("action").notNull(),
    detail: jsonb("detail"),
    createdAt: createdAt(),
  },
  (t) => [index("project_activity_project_idx").on(t.projectId, t.createdAt)]
);

export type ResearchProject = typeof researchProject.$inferSelect;
export type ProjectMember = typeof projectMember.$inferSelect;
export type ResearchQuestion = typeof researchQuestion.$inferSelect;
export type ResearchHypothesis = typeof researchHypothesis.$inferSelect;
export type ProjectNote = typeof projectNote.$inferSelect;
export type ProjectActivity = typeof projectActivity.$inferSelect;

/**
 * Paper library schema (M4). Papers belong to a project and carry an optional
 * extracted full-text document. Storage keys reference an object store (R2 or
 * local dev fallback).
 */
export const paper = pgTable(
  "paper",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => researchProject.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    authors: text("authors").array().notNull().default([]),
    year: text("year"),
    venue: text("venue"),
    doi: text("doi"),
    arxivId: text("arxiv_id"),
    abstract: text("abstract"),
    pdfUrl: text("pdf_url"),
    status: text("status").notNull().default("ingested"),
    createdBy: text("created_by")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("paper_project_idx").on(t.projectId)],
);

export const paperFile = pgTable(
  "paper_file",
  {
    id: text("id").primaryKey(),
    paperId: text("paper_id")
      .notNull()
      .references(() => paper.id, { onDelete: "cascade" }),
    storageKey: text("storage_key").notNull(),
    size: integer("size").notNull(),
    mime: text("mime").notNull(),
    uploadedAt: createdAt(),
  },
  (t) => [index("paper_file_paper_idx").on(t.paperId)],
);

export const documentExtraction = pgTable(
  "document_extraction",
  {
    id: text("id").primaryKey(),
    paperId: text("paper_id")
      .notNull()
      .unique()
      .references(() => paper.id, { onDelete: "cascade" }),
    status: text("status").notNull().default("pending"),
    text: text("text"),
    pageCount: integer("page_count"),
    extractedAt: timestamp("extracted_at", { withTimezone: true }),
    error: text("error"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("document_extraction_paper_idx").on(t.paperId)],
);

export type Paper = typeof paper.$inferSelect;
export type PaperFile = typeof paperFile.$inferSelect;
export type DocumentExtraction = typeof documentExtraction.$inferSelect;

/**
 * Evidence & knowledge base schema (M8). Evidence ledger: source-linked claims
 * with text chunks and pgvector embeddings for hybrid (semantic + keyword) search.
 * Semantic similarity is a ranking signal, never proof of support.
 */
export const evidenceSource = pgTable(
  "evidence_source",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => researchProject.id, { onDelete: "cascade" }),
    paperId: text("paper_id").references(() => paper.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    url: text("url"),
    type: text("type").notNull().default("paper"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("evidence_source_project_idx").on(t.projectId)],
);

export const evidenceClaim = pgTable(
  "evidence_claim",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => researchProject.id, { onDelete: "cascade" }),
    section: text("section"),
    statement: text("statement").notNull(),
    status: text("status").notNull().default("unverified"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("evidence_claim_project_idx").on(t.projectId)],
);

export const evidenceClaimSource = pgTable(
  "evidence_claim_source",
  {
    claimId: text("claim_id")
      .notNull()
      .references(() => evidenceClaim.id, { onDelete: "cascade" }),
    sourceId: text("source_id")
      .notNull()
      .references(() => evidenceSource.id, { onDelete: "cascade" }),
    quote: text("quote"),
  },
  (t) => [
    index("evidence_claim_source_claim_idx").on(t.claimId),
    index("evidence_claim_source_source_idx").on(t.sourceId),
  ],
);

export const evidenceChunk = pgTable(
  "evidence_chunk",
  {
    id: text("id").primaryKey(),
    sourceId: text("source_id")
      .notNull()
      .references(() => evidenceSource.id, { onDelete: "cascade" }),
    content: text("content").notNull(),
    chunkIndex: integer("chunk_index").notNull(),
    pageNumber: integer("page_number"),
    embedding: vector("embedding", { dimensions: 1536 }),
    createdAt: createdAt(),
  },
  (t) => [index("evidence_chunk_source_idx").on(t.sourceId)],
);

export type EvidenceSource = typeof evidenceSource.$inferSelect;
export type EvidenceClaim = typeof evidenceClaim.$inferSelect;
export type EvidenceClaimSource = typeof evidenceClaimSource.$inferSelect;
export type EvidenceChunk = typeof evidenceChunk.$inferSelect;

/**
 * Manuscript studio schema (M9). A manuscript belongs to a project and holds
 * versioned sections. Each section has a content JSON document (ProseMirror/
 * Tiptap schema) and a status (draft / approved). Approved sections are never
 * silently rewritten — edits create a new version instead.
 */
export const manuscript = pgTable(
  "manuscript",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => researchProject.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    status: text("status").notNull().default("draft"),
    createdBy: text("created_by")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("manuscript_project_idx").on(t.projectId)],
);

export const manuscriptSection = pgTable(
  "manuscript_section",
  {
    id: text("id").primaryKey(),
    manuscriptId: text("manuscript_id")
      .notNull()
      .references(() => manuscript.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    content: jsonb("content").notNull().default({}),
    order: integer("order").notNull().default(0),
    version: integer("version").notNull().default(1),
    status: text("status").notNull().default("draft"),
    createdBy: text("created_by")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("manuscript_section_manuscript_idx").on(t.manuscriptId),
    index("manuscript_section_order_idx").on(t.manuscriptId, t.order),
  ],
);

export const manuscriptVersion = pgTable(
  "manuscript_version",
  {
    id: text("id").primaryKey(),
    sectionId: text("section_id")
      .notNull()
      .references(() => manuscriptSection.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    content: jsonb("content").notNull().default({}),
    createdBy: text("created_by")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    createdAt: createdAt(),
  },
  (t) => [index("manuscript_version_section_idx").on(t.sectionId)],
);

export const manuscriptCitation = pgTable(
  "manuscript_citation",
  {
    id: text("id").primaryKey(),
    manuscriptId: text("manuscript_id")
      .notNull()
      .references(() => manuscript.id, { onDelete: "cascade" }),
    sectionId: text("section_id").references(() => manuscriptSection.id, {
      onDelete: "set null",
    }),
    sourceId: text("source_id")
      .notNull()
      .references(() => evidenceSource.id, { onDelete: "restrict" }),
    citationKey: text("citation_key").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index("manuscript_citation_manuscript_idx").on(t.manuscriptId),
    index("manuscript_citation_section_idx").on(t.sectionId),
  ],
);

export type Manuscript = typeof manuscript.$inferSelect;
export type ManuscriptSection = typeof manuscriptSection.$inferSelect;
export type ManuscriptVersion = typeof manuscriptVersion.$inferSelect;
export type ManuscriptCitation = typeof manuscriptCitation.$inferSelect;

/**
 * Critical review & evaluation schema (M10). Structured review reports link a
 * severity level, an explanation, and evidence sources to a manuscript /
 * section. Severity is an independent assessment — a high severity report does
 * not by itself prove the underlying claim is false.
 */
export type ReviewReportSeverity = "minor" | "major" | "critical";

export const reviewReport = pgTable(
  "review_report",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => researchProject.id, { onDelete: "cascade" }),
    manuscriptId: text("manuscript_id").references(() => manuscript.id, {
      onDelete: "set null",
    }),
    sectionId: text("section_id").references(() => manuscriptSection.id, {
      onDelete: "set null",
    }),
    severity: text("severity").notNull().default("minor"),
    explanation: text("explanation").notNull(),
    status: text("status").notNull().default("open"),
    sources: jsonb("sources").notNull().default([]),
    createdBy: text("created_by")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("review_report_project_idx").on(t.projectId),
    index("review_report_manuscript_idx").on(t.manuscriptId),
    index("review_report_section_idx").on(t.sectionId),
  ],
);

export type ReviewReport = typeof reviewReport.$inferSelect;

/**
 * Audit log for compliance and monitoring (M11).
 * Immutable append-only record of security-relevant events.
 */
export const auditLog = pgTable(
  "audit_log",
  {
    id: text("id").primaryKey(),
    actorId: text("actor_id").notNull(),
    actorType: text("actor_type").notNull(),
    action: text("action").notNull(),
    resourceType: text("resource_type").notNull(),
    resourceId: text("resource_id").notNull(),
    projectId: text("project_id").references(() => researchProject.id, {
      onDelete: "set null",
    }),
    organizationId: text("organization_id").references(() => organization.id, {
      onDelete: "set null",
    }),
    outcome: text("outcome").notNull(),
    metadata: jsonb("metadata"),
    ip: text("ip"),
    userAgent: text("user_agent"),
    severity: text("severity").notNull().default("medium"),
    createdAt: createdAt(),
  },
  (t) => [
    index("audit_log_actor_idx").on(t.actorId),
    index("audit_log_project_idx").on(t.projectId),
    index("audit_log_org_idx").on(t.organizationId),
    index("audit_log_created_idx").on(t.createdAt),
    index("audit_log_action_idx").on(t.action),
  ],
);

export type AuditLog = typeof auditLog.$inferSelect;
