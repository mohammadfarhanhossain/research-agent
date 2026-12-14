import {
  AcademicProvider,
  AcademicWork,
  ProviderName,
  normalizeWork,
} from "./index";
import { OpenAlexProvider } from "./providers/openalex";
import { SemanticScholarProvider } from "./providers/semantic-scholar";
import { CrossrefProvider } from "./providers/crossref";
import { ArxivProvider } from "./providers/arxiv";

const providers: Record<ProviderName, AcademicProvider> = {
  openalex: new OpenAlexProvider(),
  "semantic-scholar": new SemanticScholarProvider(),
  crossref: new CrossrefProvider(),
  arxiv: new ArxivProvider(),
};

export function getProvider(name: ProviderName): AcademicProvider {
  return providers[name];
}

export function getAllProviders(): AcademicProvider[] {
  return Object.values(providers);
}

/**
 * Search across all providers and dedup by DOI (fallback: title+year).
 * Never fabricates metadata — only returns what providers actually reported.
 */
export async function searchAll(
  query: string,
  opts?: { limit?: number; cursor?: string },
): Promise<SearchResult & { byProvider: Record<ProviderName, AcademicWork[]> }> {
  const perProvider = Math.max(1, Math.floor((opts?.limit ?? 10) / 4));
  const results = await Promise.all(
    getAllProviders().map((p) =>
      p.search(query, { limit: perProvider, cursor: opts?.cursor }).then((r) => ({
        provider: p.name,
        result: r,
      })),
    ),
  );

  const byProvider: Record<ProviderName, AcademicWork[]> = {} as Record<
    ProviderName,
    AcademicWork[]
  >;
  const seen = new Set<string>();
  const works: AcademicWork[] = [];

  for (const { provider, result } of results) {
    byProvider[provider] = result.works;
    for (const w of result.works) {
      const key = w.doi ? `doi:${w.doi.toLowerCase()}` : `title:${(w.title ?? "").toLowerCase()}:${w.year ?? ""}`;
      if (seen.has(key)) continue;
      seen.add(key);
      works.push({ ...w, provider });
    }
  }

  return {
    works: works.slice(0, opts?.limit ?? 10),
    total: works.length,
    byProvider,
  };
}

export async function getWork(
  provider: ProviderName,
  id: string,
): Promise<AcademicWork | null> {
  return getProvider(provider).getWork(id);
}

export async function getWorkByDOI(
  provider: ProviderName,
  doi: string,
): Promise<AcademicWork | null> {
  return getProvider(provider).getWorkByDOI(doi);
}

interface SearchResult {
  works: AcademicWork[];
  total: number;
  byProvider: Record<ProviderName, AcademicWork[]>;
}
