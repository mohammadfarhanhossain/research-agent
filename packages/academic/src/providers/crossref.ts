import { z } from "zod";
import { HttpClient } from "../client";
import {
  AcademicProvider,
  AcademicWork,
  ProviderName,
  normalizeWork,
} from "../index";

const crossrefItemSchema = z.object({
  ID: z.array(z.string()).optional(),
  title: z.array(z.string()).optional(),
  author: z
    .array(z.object({ given: z.string().optional(), family: z.string().optional() }))
    .optional(),
  published: z
    .object({ "date-parts": z.array(z.array(z.number())).optional() })
    .optional(),
  container_title: z.array(z.string()).optional(),
  DOI: z.string().optional(),
  abstract: z.string().optional(),
  URL: z.string().optional(),
  link: z
    .array(z.object({ URL: z.string().optional(), "content-type": z.string().optional() }))
    .optional(),
});

export class CrossrefProvider implements AcademicProvider {
  readonly name: ProviderName = "crossref";
  private readonly client: HttpClient;

  constructor(opts?: { fetch?: typeof fetch }) {
    this.client = new HttpClient({
      fetch: opts?.fetch,
      baseURL: "https://api.crossref.org",
      headers: { "User-Agent": "researchlab/0.1 (mailto:dev@researchlab.local)" },
    });
  }

  async search(
    query: string,
    opts?: { limit?: number; cursor?: string },
  ) {
    const params = new URLSearchParams({
      query,
      rows: String(opts?.limit ?? 10),
      select: "ID,title,author,published,container_title,DOI,abstract,URL,link",
    });
    if (opts?.cursor) params.set("cursor", opts.cursor);

    const data = (await this.client.get(`/works?${params}`)) as {
      message: { items: unknown; "total-results"?: number };
    };
    const results = z
      .object({
        message: z.object({
          items: z.array(crossrefItemSchema),
          "total-results": z.number().optional(),
        }),
      })
      .safeParse(data.message);
    if (!results.success) {
      throw new Error("Crossref: malformed search response");
    }

    const works: AcademicWork[] = results.data.message.items.map((i) =>
      this.mapItem(i),
    );

    return {
      works,
      total: results.data.message["total-results"] ?? works.length,
    };
  }

  async getWork(id: string): Promise<AcademicWork | null> {
    try {
    const data = (await this.client.get(`/works/${encodeURIComponent(id)}`)) as {
      message: unknown;
    };
    const item = crossrefItemSchema.safeParse(data.message);
      if (!item.success) return null;
      return this.mapItem(item.data);
    } catch (err) {
      if (err instanceof Error && err.message.includes("HTTP 404")) return null;
      throw err;
    }
  }

  async getWorkByDOI(doi: string): Promise<AcademicWork | null> {
    try {
    const data = (await this.client.get(`/works/${encodeURIComponent(doi)}`)) as {
      message: unknown;
    };
    const item = crossrefItemSchema.safeParse(data.message);
      if (!item.success) return null;
      return this.mapItem(item.data);
    } catch (err) {
      if (err instanceof Error && err.message.includes("HTTP 404")) return null;
      throw err;
    }
  }

  private mapItem(i: z.infer<typeof crossrefItemSchema>): AcademicWork {
    const doi = i.DOI?.replace(/^https:\/\/doi\.org\//, "");
    const authors: string[] = [];
    for (const a of i.author ?? []) {
      authors.push([a.given, a.family].filter(Boolean).join(" ").trim());
    }
    const year = i.published?.["date-parts"]?.[0]?.[0];
    const pdfLink = i.link?.find((l) => l["content-type"]?.includes("pdf"))?.URL;
    return normalizeWork("crossref", {
      id: doi ?? i.ID?.[0] ?? i.URL ?? "",
      title: i.title?.[0] ?? "",
      authors,
      year: year ? Number(year) : undefined,
      venue: i.container_title?.[0],
      doi,
      abstract: i.abstract ? this.stripTags(i.abstract) : undefined,
      url: i.URL,
      pdfUrl: pdfLink,
      providerId: i.ID?.[0] ?? i.URL ?? "",
    });
  }

  private stripTags(html: string): string {
    return html.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
  }
}
