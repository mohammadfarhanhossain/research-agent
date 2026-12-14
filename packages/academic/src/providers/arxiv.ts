import { HttpClient } from "../client";
import {
  AcademicProvider,
  AcademicWork,
  ProviderName,
  normalizeWork,
} from "../index";

function extract(tag: string, xml: string): string | null {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\/${tag}>`, "i");
  const m = xml.match(re);
  return m ? m[1].trim() : null;
}

function extractAll(tag: string, xml: string): string[] {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\/${tag}>`, "gi");
  const out: string[] = [];
  let m;
  while ((m = re.exec(xml))) out.push(m[1].trim());
  return out;
}

function clean(text: string): string {
  return text.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

export class ArxivProvider implements AcademicProvider {
  readonly name: ProviderName = "arxiv";
  private readonly client: HttpClient;

  constructor(opts?: { fetch?: typeof fetch }) {
    this.client = new HttpClient({
      fetch: opts?.fetch,
      baseURL: "http://export.arxiv.org",
    });
  }

  async search(
    query: string,
    opts?: { limit?: number; cursor?: string },
  ) {
    const start = opts?.cursor ? Number(opts.cursor) : 0;
    const max = opts?.limit ?? 10;
    const q = encodeURIComponent(`all:${query}`);
    const data = (await this.client.get(
      `/api/query?search_query=${q}&start=${start}&max_results=${max}`,
    )) as string;

    const entries = this.splitEntries(data);
    const works: AcademicWork[] = entries.map((e) => this.parseEntry(e));

    return {
      works,
      total: works.length,
      cursor: String(start + max),
    };
  }

  async getWork(id: string): Promise<AcademicWork | null> {
    const data = (await this.client.get(
      `/api/query?id_list=${encodeURIComponent(id)}`,
    )) as string;
    const entries = this.splitEntries(data);
    if (!entries.length) return null;
    return this.parseEntry(entries[0]);
  }

  async getWorkByDOI(doi: string): Promise<AcademicWork | null> {
    // arXiv API doesn't support DOI lookup directly; skip.
    return null;
  }

  private splitEntries(xml: string): string[] {
    const out: string[] = [];
    let idx = 0;
    const marker = "<entry>";
    while ((idx = xml.indexOf(marker, idx)) !== -1) {
      const end = xml.indexOf("</entry>", idx);
      if (end === -1) break;
      out.push(xml.slice(idx, end + "</entry>".length));
      idx = end + "</entry>".length;
    }
    return out;
  }

  private parseEntry(xml: string): AcademicWork {
    const idRaw = extract("id", xml) ?? "";
    const arxivId = idRaw.split("/abs/").pop() ?? idRaw;
    const title = clean(extract("title", xml) ?? "");
    const authors = extractAll("author", xml).map((a) => {
      const name = extract("name", a) ?? "";
      return clean(name);
    });
    const published = extract("published", xml) ?? "";
    const year = published ? Number(published.slice(0, 4)) : undefined;
    const summary = clean(extract("summary", xml) ?? "");
    const doiMatch = xml.match(/<arxiv:doi[^>]*>([^<]+)<\/arxiv:doi>/i);
    const doi = doiMatch ? doiMatch[1].trim() : undefined;
    const pdfUrl = `https://arxiv.org/pdf/${arxivId}`;
    const url = `https://arxiv.org/abs/${arxivId}`;

    return normalizeWork("arxiv", {
      id: arxivId,
      title,
      authors,
      year,
      venue: "arXiv",
      doi,
      abstract: summary || undefined,
      url,
      pdfUrl,
      providerId: arxivId,
    });
  }
}
