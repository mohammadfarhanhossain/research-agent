import { z } from "zod";

/** Client-safe Zod schemas shared by API handlers and forms. */

export const projectNameSchema = z.string().trim().min(1, "Name is required").max(200);
const description = z.string().trim().max(5000).optional();

export const projectCreateSchema = z.object({
  name: projectNameSchema,
  description,
});
export type ProjectCreate = z.infer<typeof projectCreateSchema>;

export const projectUpdateSchema = z.object({
  name: projectNameSchema.optional(),
  description,
  status: z.enum(["active", "archived"]).optional(),
});
export type ProjectUpdate = z.infer<typeof projectUpdateSchema>;

export const projectStatusSchema = z.enum(["active", "archived"]);

export const projectMemberRoleSchema = z.enum(["owner", "editor", "viewer"]);
export const projectMemberAddSchema = z.object({
  userId: z.string().min(1),
  role: projectMemberRoleSchema.exclude(["owner"]),
});
export type ProjectMemberAdd = z.infer<typeof projectMemberAddSchema>;

export const questionStatusSchema = z.enum(["open", "answered", "revised"]);
export const questionCreateSchema = z.object({ text: z.string().trim().min(1).max(1000) });
export const questionUpdateSchema = z.object({
  text: z.string().trim().min(1).max(1000).optional(),
  status: questionStatusSchema.optional(),
});

export const hypothesisStatusSchema = z.enum(["draft", "testing", "supported", "refuted"]);
export const hypothesisCreateSchema = z.object({
  statement: z.string().trim().min(1).max(2000),
  rationale: z.string().trim().max(5000).optional(),
  questionId: z.string().min(1).nullable().optional(),
  status: hypothesisStatusSchema.optional(),
});
export const hypothesisUpdateSchema = z.object({
  statement: z.string().trim().min(1).max(2000).optional(),
  rationale: z.string().trim().max(5000).optional(),
  status: hypothesisStatusSchema.optional(),
  questionId: z.string().min(1).nullable().optional(),
});

export const noteCreateSchema = z.object({
  title: z.string().trim().min(1).max(300),
  body: z.string().trim().min(1).max(50000),
});
export const noteUpdateSchema = z.object({
  title: z.string().trim().min(1).max(300).optional(),
  body: z.string().trim().min(1).max(50000).optional(),
});

export const paperStatusSchema = z.enum(["ingested", "processing", "extracted", "error"]);
export const paperCreateSchema = z.object({
  title: z.string().trim().min(1).max(500),
  authors: z.array(z.string().trim().min(1)).default([]),
  year: z.string().trim().max(10).optional().nullable(),
  venue: z.string().trim().max(200).optional(),
  doi: z.string().trim().max(200).optional().nullable(),
  arxivId: z.string().trim().max(100).optional().nullable(),
  abstract: z.string().trim().max(50000).optional().nullable(),
  pdfUrl: z.string().trim().max(1000).optional().nullable(),
});
export type PaperCreate = z.infer<typeof paperCreateSchema>;

export const manuscriptStatusSchema = z.enum(["draft", "submitted", "published"]);
export const manuscriptCreateSchema = z.object({
  projectId: z.string().min(1),
  title: z.string().trim().min(1).max(500),
});
export type ManuscriptCreate = z.infer<typeof manuscriptCreateSchema>;

export const manuscriptSectionCreateSchema = z.object({
  manuscriptId: z.string().min(1),
  title: z.string().trim().min(1).max(300),
  content: z.any().default({}),
  order: z.number().int().nonnegative().default(0),
});
export type ManuscriptSectionCreate = z.infer<typeof manuscriptSectionCreateSchema>;

export const manuscriptSectionUpdateSchema = z.object({
  title: z.string().trim().min(1).max(300).optional(),
  content: z.any().optional(),
  status: z.enum(["draft", "approved"]).optional(),
});
export type ManuscriptSectionUpdate = z.infer<typeof manuscriptSectionUpdateSchema>;

export const manuscriptCitationCreateSchema = z.object({
  manuscriptId: z.string().min(1),
  sectionId: z.string().min(1).optional().nullable(),
  sourceId: z.string().min(1),
  citationKey: z.string().trim().min(1).max(100),
});
export type ManuscriptCitationCreate = z.infer<typeof manuscriptCitationCreateSchema>;

export const manuscriptExportFormatSchema = z.enum(["docx", "latex"]);

export const reviewReportSeveritySchema = z.enum([
  "minor",
  "major",
  "critical",
]);
export type ReviewReportSeverity = z.infer<typeof reviewReportSeveritySchema>;

export const reviewReportStatusSchema = z.enum(["open", "resolved", "dismissed"]);
export type ReviewReportStatus = z.infer<typeof reviewReportStatusSchema>;

export const reviewReportCreateSchema = z.object({
  projectId: z.string().min(1),
  manuscriptId: z.string().min(1).optional().nullable(),
  sectionId: z.string().min(1).optional().nullable(),
  severity: reviewReportSeveritySchema.default("minor"),
  explanation: z.string().trim().min(1).max(10000),
  status: reviewReportStatusSchema.default("open"),
  sources: z.array(z.string()).default([]),
});
export type ReviewReportCreate = z.infer<typeof reviewReportCreateSchema>;

export const reviewReportUpdateSchema = z.object({
  manuscriptId: z.string().min(1).optional().nullable(),
  sectionId: z.string().min(1).optional().nullable(),
  severity: reviewReportSeveritySchema.optional(),
  explanation: z.string().trim().min(1).max(10000).optional(),
  status: reviewReportStatusSchema.optional(),
  sources: z.array(z.string()).optional(),
});
export type ReviewReportUpdate = z.infer<typeof reviewReportUpdateSchema>;
