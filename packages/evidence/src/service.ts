import { Pool } from "pg";
import { OpenAI } from "openai";
import { eq, inArray } from "drizzle-orm";
import {
  evidenceClaim,
  evidenceClaimSource,
  evidenceChunk,
  evidenceSource,
  type Database,
  type EvidenceClaim,
  type EvidenceSource,
} from "@researchlab/database";
import {
  evidenceClaimCreateSchema,
  evidenceClaimStatusSchema,
  evidenceClaimUpdateSchema,
  evidenceClaimSourceLinkSchema,
  evidenceChunkSchema,
  evidenceSourceCreateSchema,
  evidenceSearchQuerySchema,
  type EvidenceClaimCreate,
  type EvidenceClaimStatus,
  type EvidenceClaimUpdate,
  type EvidenceClaimSourceLink,
  type EvidenceChunk,
  type EvidenceSearchQuery,
  type EvidenceSearchResult,
  type EvidenceSourceCreate,
} from "./types";

const EMBEDDING_MODEL = "text-embedding-3-small";
const EMBEDDING_DIMENSIONS = 1536;
const CHUNK_MAX_CHARS = 1200;
const CHUNK_OVERLAP_CHARS = 200;

export class EvidenceService {
  private readonly db: Database;
  private readonly pool: Pool;
  private readonly openai: OpenAI;

  constructor(opts: { db: Database; pool: Pool; openaiApiKey: string }) {
    this.db = opts.db;
    this.pool = opts.pool;
    this.openai = new OpenAI({ apiKey: opts.openaiApiKey });
  }

  async createSource(input: EvidenceSourceCreate): Promise<EvidenceSource> {
    const parsed = evidenceSourceCreateSchema.parse(input);
    const [row] = await this.db
      .insert(evidenceSource)
      .values({
        id: crypto.randomUUID(),
        projectId: parsed.projectId,
        paperId: parsed.paperId ?? null,
        title: parsed.title,
        url: parsed.url ?? null,
        type: parsed.type,
      })
      .returning();
    return row;
  }

  async listSources(projectId: string): Promise<EvidenceSource[]> {
    return this.db
      .select()
      .from(evidenceSource)
      .where(eq(evidenceSource.projectId, projectId))
      .orderBy(evidenceSource.createdAt);
  }

  async createClaim(input: EvidenceClaimCreate): Promise<EvidenceClaim> {
    const parsed = evidenceClaimCreateSchema.parse(input);
    const [row] = await this.db
      .insert(evidenceClaim)
      .values({
        id: crypto.randomUUID(),
        projectId: parsed.projectId,
        section: parsed.section ?? null,
        statement: parsed.statement,
        status: parsed.status,
      })
      .returning();
    return row;
  }

  async getClaim(claimId: string): Promise<EvidenceClaim | null> {
    const [row] = await this.db
      .select()
      .from(evidenceClaim)
      .where(eq(evidenceClaim.id, claimId));
    return row ?? null;
  }

  async listClaims(projectId: string): Promise<EvidenceClaim[]> {
    return this.db
      .select()
      .from(evidenceClaim)
      .where(eq(evidenceClaim.projectId, projectId))
      .orderBy(evidenceClaim.createdAt);
  }

  async updateClaim(
    claimId: string,
    input: EvidenceClaimUpdate,
  ): Promise<EvidenceClaim | null> {
    const parsed = evidenceClaimUpdateSchema.parse(input);
    const [row] = await this.db
      .update(evidenceClaim)
      .set({
        ...(parsed.section !== undefined ? { section: parsed.section } : {}),
        ...(parsed.statement !== undefined ? { statement: parsed.statement } : {}),
        ...(parsed.status !== undefined ? { status: parsed.status } : {}),
      })
      .where(eq(evidenceClaim.id, claimId))
      .returning();
    return row ?? null;
  }

  async linkClaimSource(input: EvidenceClaimSourceLink): Promise<void> {
    const parsed = evidenceClaimSourceLinkSchema.parse(input);
    await this.db.insert(evidenceClaimSource).values({
      claimId: parsed.claimId,
      sourceId: parsed.sourceId,
      quote: parsed.quote ?? null,
    });
  }

  async listClaimSources(claimId: string): Promise<EvidenceSource[]> {
    const links = await this.db
      .select({ sourceId: evidenceClaimSource.sourceId })
      .from(evidenceClaimSource)
      .where(eq(evidenceClaimSource.claimId, claimId));
    if (links.length === 0) return [];
    return this.db
      .select()
      .from(evidenceSource)
      .where(inArray(evidenceSource.id, links.map((l) => l.sourceId)))
      .orderBy(evidenceSource.createdAt);
  }

  async ingestChunks(sourceId: string, text: string): Promise<number> {
    const chunks = this.chunkText(text);
    let count = 0;
    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      const embedding = await this.embed(chunk);
      await this.db.insert(evidenceChunk).values({
        id: crypto.randomUUID(),
        sourceId,
        content: chunk,
        chunkIndex: i,
        pageNumber: null,
        embedding,
      });
      count++;
    }
    return count;
  }

  async search(
    input: EvidenceSearchQuery,
  ): Promise<EvidenceSearchResult[]> {
    const parsed = evidenceSearchQuerySchema.parse(input);
    const queryEmbedding = await this.embed(parsed.query);

    const { rows } = await this.pool.query(
      `
      SELECT
        c.id AS chunk_id,
        c.source_id AS source_id,
        s.title AS source_title,
        c.content AS content,
        (1 - (c.embedding::vector <=> $1::vector)) AS similarity
      FROM evidence_chunk c
      JOIN evidence_source s ON s.id = c.source_id
      WHERE s.project_id = $2
      ORDER BY c.embedding::vector <=> $1::vector
      LIMIT $3
      `,
      [JSON.stringify(queryEmbedding), parsed.projectId, parsed.limit],
    );

    return (rows as Array<{
      chunk_id: string;
      source_id: string;
      source_title: string;
      content: string;
      similarity: string | number;
    }>).map((r) => ({
      chunkId: r.chunk_id,
      sourceId: r.source_id,
      sourceTitle: r.source_title,
      content: r.content,
      similarity: Number(r.similarity),
    }));
  }

  private chunkText(text: string): string[] {
    const chunks: string[] = [];
    let start = 0;
    while (start < text.length) {
      let end = Math.min(start + CHUNK_MAX_CHARS, text.length);
      if (end < text.length) {
        const lastSpace = text.lastIndexOf(" ", end);
        if (lastSpace > start) {
          end = lastSpace;
        }
      }
      chunks.push(text.slice(start, end).trim());
      start = end - CHUNK_OVERLAP_CHARS;
      if (start < 0) start = 0;
      if (start >= text.length) break;
    }
    return chunks.filter((c) => c.length > 0);
  }

  private async embed(text: string): Promise<number[]> {
    const res = await this.openai.embeddings.create({
      model: EMBEDDING_MODEL,
      input: text,
      dimensions: EMBEDDING_DIMENSIONS,
    });
    return res.data[0].embedding;
  }
}

/**
 * Validates that a claim status is one of the allowed ledger values.
 * Semantic similarity is a ranking signal only, never proof of support.
 */
export const validateClaimStatus = (status: string): EvidenceClaimStatus => {
  return evidenceClaimStatusSchema.parse(status);
};

export { EMBEDDING_MODEL, EMBEDDING_DIMENSIONS };
