import { z } from "zod";
import { HttpClient } from "../client";
import {
  AcademicProvider,
  AcademicWork,
  ProviderName,
  normalizeWork,
} from "../index";

const openalexWorkSchema = z.object({
  id: z.string(),
  title: z.string().optional(),
  authorship: z.array(
    z.object({ author: z.object({ display_name: z.string() }) }),
  ),
  publication_year: z.number().optional(),
  primary_location: z
    .object({
      source: z.object({ display_name: z.string() }).optional(),
      landing_page_url: z.string().optional(),
      pdf_url: z.string().optional(),
    })
    .optional(),
  doi: z.string().optional(),
  abstract_inverted_index: z.record(z.array(z.string())).optional(),
});

export class OpenAlexProvider implements AcademicProvider {
  readonly name: ProviderName = "openalex";
  private readonly client: HttpClient;

  constructor(opts?: { fetch?: typeof fetch }) {
    this.client = new HttpClient({
      fetch: opts?.fetch,
      baseURL: "https://api.openalex.org",
    });
  }

  async search(
    query: string,
    opts?: { limit?: number; cursor?: string },
  ) {
    const params = new URLSearchParams({
      search: query,
      "per-page": String(opts?.limit ?? 10),
    });
    if (opts?.cursor) params.set("cursor", opts.cursor);

    const data = (await this.client.get(`/works?${params}`)) as {
      results: unknown;
      meta?: { count?: number; next_cursor?: string };
    };
    const results = z.array(openalexWorkSchema).safeParse(data.results);
    if (!results.success) {
      throw new Error("OpenAlex: malformed search response");
    }

    const works: AcademicWork[] = results.data.map((w) =>
      this.mapWork(w),
    );

    return {
      works,
      total: data.meta?.count ?? works.length,
      cursor: data.meta?.next_cursor ?? undefined,
    };
  }

  async getWork(id: string): Promise<AcademicWork | null> {
    try {
    const data = (await this.client.get(`/works/${encodeURIComponent(id)}`)) as unknown;
    const w = openalexWorkSchema.safeParse(data);
      if (!w.success) return null;
      return this.mapWork(w.data);
    } catch (err) {
      if (err instanceof Error && err.message.includes("HTTP 404")) return null;
      throw err;
    }
  }

  async getWorkByDOI(doi: string): Promise<AcademicWork | null> {
    try {
    const data = (await this.client.get(
      `/works/https://doi.org/${encodeURIComponent(doi)}`,
    )) as unknown;
    const w = openalexWorkSchema.safeParse(data);
      if (!w.success) return null;
      return this.mapWork(w.data);
    } catch (err) {
      if (err instanceof Error && err.message.includes("HTTP 404")) return null;
      throw err;
    }
  }

  private mapWork(w: z.infer<typeof openalexWorkSchema>): AcademicWork {
    const doi = w.doi?.replace(/^https:\/\/doi\.org\//, "");
    const abstract = this.reconstructAbstract(w.abstract_inverted_index);
    return normalizeWork("openalex", {
      id: w.id,
      title: w.title ?? "",
      authors: w.authorship.map((a) => a.author.display_name),
      year: w.publication_year,
      venue: w.primary_location?.source?.display_name,
      doi,
      abstract,
      url: w.primary_location?.landing_page_url,
      pdfUrl: w.primary_location?.pdf_url,
      providerId: w.id,
    });
  }

  private reconstructAbstract(
    index: Record<string, string[]> | undefined,
  ): string | undefined {
    if (!index) return undefined;
    const words: Record<number, string> = {};
    for (const [word, positions] of Object.entries(index)) {
      for (const pos of positions) words[Number(pos)] = word;
    }
    return Object.keys(words)
      .sort((a, b) => Number(a) - Number(b))
      .map((k) => words[Number(k)])
      .join(" ");
  }
}
