import { z } from "zod";

export type ProviderName =
  | "openalex"
  | "semantic-scholar"
  | "crossref"
  | "arxiv";

export interface AcademicWork {
  /** Stable, provider-agnostic canonical id (prefer DOI when available). */
  id: string;
  title: string;
  authors: string[];
  year?: number;
  venue?: string;
  doi?: string;
  abstract?: string;
  url?: string;
  pdfUrl?: string;
  provider: ProviderName;
  providerId: string;
}

export interface SearchResult {
  works: AcademicWork[];
  total: number;
  cursor?: string;
}

export interface AcademicProvider {
  readonly name: ProviderName;
  search(query: string, opts?: { limit?: number; cursor?: string }): Promise<SearchResult>;
  getWork(id: string): Promise<AcademicWork | null>;
  getWorkByDOI(doi: string): Promise<AcademicWork | null>;
}

export interface ProviderError extends Error {
  readonly provider: ProviderName;
  readonly statusCode?: number;
  readonly retryable: boolean;
}

export const providerErrorSchema = z.object({
  provider: z.string(),
  message: z.string(),
  statusCode: z.number().optional(),
  retryable: z.boolean().default(false),
});

export type ProviderErrorInput = z.infer<typeof providerErrorSchema>;

export class AcademicProviderError extends Error implements ProviderError {
  readonly provider: ProviderName;
  readonly statusCode?: number;
  readonly retryable: boolean;

  constructor(input: ProviderErrorInput) {
    super(input.message);
    this.name = "AcademicProviderError";
    this.provider = input.provider as ProviderName;
    this.statusCode = input.statusCode;
    this.retryable = input.retryable ?? false;
  }
}

export function normalizeWork(
  provider: ProviderName,
  raw: unknown,
): AcademicWork {
  const w = raw as Record<string, unknown>;
  return {
    id: String(w.id ?? ""),
    title: String(w.title ?? ""),
    authors: Array.isArray(w.authors) ? w.authors.map(String) : [],
    year: w.year ? Number(w.year) : undefined,
    venue: w.venue ? String(w.venue) : undefined,
    doi: w.doi ? String(w.doi) : undefined,
    abstract: w.abstract ? String(w.abstract) : undefined,
    url: w.url ? String(w.url) : undefined,
    pdfUrl: w.pdfUrl ? String(w.pdfUrl) : undefined,
    provider,
    providerId: String(w.providerId ?? w.id ?? ""),
  };
}

export * from "./client";
export * from "./registry";
export { OpenAlexProvider } from "./providers/openalex";
export { SemanticScholarProvider } from "./providers/semantic-scholar";
export { CrossrefProvider } from "./providers/crossref";
export { ArxivProvider } from "./providers/arxiv";
