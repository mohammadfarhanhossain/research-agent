import { z } from "zod";

export const evidenceSourceTypeSchema = z.enum(["paper", "web", "upload"]);
export type EvidenceSourceType = z.infer<typeof evidenceSourceTypeSchema>;

export const evidenceSourceCreateSchema = z.object({
  projectId: z.string().min(1),
  paperId: z.string().min(1).optional().nullable(),
  title: z.string().trim().min(1).max(500),
  url: z.string().url().optional().nullable(),
  type: evidenceSourceTypeSchema.default("paper"),
});
export type EvidenceSourceCreate = z.infer<typeof evidenceSourceCreateSchema>;

export const evidenceClaimStatusSchema = z.enum([
  "unverified",
  "supported",
  "refuted",
  "inconclusive",
]);
export type EvidenceClaimStatus = z.infer<typeof evidenceClaimStatusSchema>;

export const evidenceClaimCreateSchema = z.object({
  projectId: z.string().min(1),
  section: z.string().trim().max(200).optional().nullable(),
  statement: z.string().trim().min(1).max(10000),
  status: evidenceClaimStatusSchema.default("unverified"),
});
export type EvidenceClaimCreate = z.infer<typeof evidenceClaimCreateSchema>;

export const evidenceClaimUpdateSchema = z.object({
  section: z.string().trim().max(200).optional().nullable(),
  statement: z.string().trim().min(1).max(10000).optional(),
  status: evidenceClaimStatusSchema.optional(),
});
export type EvidenceClaimUpdate = z.infer<typeof evidenceClaimUpdateSchema>;

export const evidenceClaimSourceLinkSchema = z.object({
  claimId: z.string().min(1),
  sourceId: z.string().min(1),
  quote: z.string().trim().max(2000).optional().nullable(),
});
export type EvidenceClaimSourceLink = z.infer<typeof evidenceClaimSourceLinkSchema>;

export const evidenceChunkSchema = z.object({
  sourceId: z.string().min(1),
  content: z.string().trim().min(1),
  chunkIndex: z.number().int().nonnegative(),
  pageNumber: z.number().int().nonnegative().optional().nullable(),
});
export type EvidenceChunk = z.infer<typeof evidenceChunkSchema>;

export const evidenceSearchQuerySchema = z.object({
  projectId: z.string().min(1),
  query: z.string().trim().min(1).max(1000),
  limit: z.number().int().min(1).max(50).default(10),
});
export type EvidenceSearchQuery = z.infer<typeof evidenceSearchQuerySchema>;

export interface EvidenceSearchResult {
  chunkId: string;
  sourceId: string;
  sourceTitle: string;
  content: string;
  similarity: number;
}
