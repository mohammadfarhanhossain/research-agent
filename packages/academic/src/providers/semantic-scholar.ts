import { z } from "zod";
import { HttpClient } from "../client";
import {
  AcademicProvider,
  AcademicWork,
  ProviderName,
  normalizeWork,
} from "../index";

const s2PaperSchema = z.object({
  paperId: z.string(),
  title: z.string(),
  authors: z.array(z.object({ name: z.string() })),
  year: z.number().optional(),
  venue: z.string().optional(),
  externalIds: z
    .object({ DOI: z.string().optional() })
    .optional(),
  abstract: z.string().optional(),
  url: z.string().optional(),
  openAccessPdf: z
    .object({ url: z.string().optional() })
    .optional(),
});

export class SemanticScholarProvider implements AcademicProvider {
  readonly name: ProviderName = "semantic-scholar";
  private readonly client: HttpClient;

  constructor(opts?: { fetch?: typeof fetch }) {
    this.client = new HttpClient({
      fetch: opts?.fetch,
      baseURL: "https://api.semanticscholar.org/graph/v1",
    });
  }

  async search(
    query: string,
    opts?: { limit?: number; cursor?: string },
  ) {
    const params = new URLSearchParams({
      query,
      limit: String(opts?.limit ?? 10),
      fields:
        "paperId,title,authors,year,venue,externalIds,abstract,url,openAccessPdf",
    });
    if (opts?.cursor) params.set("token", opts.cursor);

    const data = await this.client.get(`/paper/search?${params}`);
    const results = z
      .object({ data: z.array(s2PaperSchema), total: z.number().optional(), token: z.string().optional() })
      .safeParse(data);
    if (!results.success) {
      throw new Error("Semantic Scholar: malformed search response");
    }

    const works: AcademicWork[] = results.data.data.map((p) => this.mapPaper(p));

    return {
      works,
      total: results.data.total ?? works.length,
      cursor: results.data.token ?? undefined,
    };
  }

  async getWork(id: string): Promise<AcademicWork | null> {
    try {
      const data = await this.client.get(
        `/paper/${encodeURIComponent(id)}?fields=paperId,title,authors,year,venue,externalIds,abstract,url,openAccessPdf`,
      );
      const p = s2PaperSchema.safeParse(data);
      if (!p.success) return null;
      return this.mapPaper(p.data);
    } catch (err) {
      if (err instanceof Error && err.message.includes("HTTP 404")) return null;
      throw err;
    }
  }

  async getWorkByDOI(doi: string): Promise<AcademicWork | null> {
    try {
      const data = await this.client.get(
        `/paper/DOI:${encodeURIComponent(doi)}?fields=paperId,title,authors,year,venue,externalIds,abstract,url,openAccessPdf`,
      );
      const p = s2PaperSchema.safeParse(data);
      if (!p.success) return null;
      return this.mapPaper(p.data);
    } catch (err) {
      if (err instanceof Error && err.message.includes("HTTP 404")) return null;
      throw err;
    }
  }

  private mapPaper(p: z.infer<typeof s2PaperSchema>): AcademicWork {
    return normalizeWork("semantic-scholar", {
      id: p.paperId,
      title: p.title,
      authors: p.authors.map((a) => a.name),
      year: p.year,
      venue: p.venue,
      doi: p.externalIds?.DOI,
      abstract: p.abstract,
      url: p.url,
      pdfUrl: p.openAccessPdf?.url,
      providerId: p.paperId,
    });
  }
}
