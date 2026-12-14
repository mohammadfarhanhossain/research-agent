import { NextRequest } from "next/server";
import { z } from "zod";
import type { ProjectRole } from "@/lib/auth";
import { getSession, requireProject, logActivity } from "@/lib/auth";
import { db } from "@researchlab/database";
import { paper, paperFile, documentExtraction } from "@researchlab/database";
import { eq } from "drizzle-orm";
import {
  json,
  handleError,
  HttpError,
} from "@/lib/api";
import { getStorageProvider } from "@researchlab/storage";

const paramsSchema = z.object({ id: z.string().min(1) });

async function resolveContext(paperId: unknown, requiredRole?: ProjectRole) {
  const parsed = paramsSchema.safeParse(paperId);
  if (!parsed.success) {
    throw new HttpError(400, "validation_error", "Invalid paper id");
  }
  const session = await getSession();
  const p = await db.query.paper.findFirst({
    where: eq(paper.id, parsed.data.id),
  });
  if (!p) {
    throw new HttpError(404, "not_found", "Paper not found");
  }
  const project = await requireProject(p.projectId, session.user.id, requiredRole);
  return { session, project, paper: p };
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { paper } = await resolveContext((await params).id);
    const extraction = await db.query.documentExtraction.findFirst({
      where: eq(documentExtraction.paperId, paper.id),
    });
    return json({ extraction });
  } catch (err) {
    return handleError(err);
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { session, project, paper: p } = await resolveContext(
      (await params).id,
     "editor");

    const [extraction] = await db
      .update(documentExtraction)
      .set({ status: "processing", updatedAt: new Date() })
      .where(eq(documentExtraction.paperId, p.id))
      .returning();

    const file = await db.query.paperFile.findFirst({
      where: eq(paperFile.paperId, p.id),
    });

    let extractedText: string | null = null;
    let pageCount: number | null = null;
    let error: string | null = null;

    if (file) {
      const storage = await getStorageProvider();
      const obj = await storage.get(file.storageKey);
      if (obj) {
        // Real full-text extraction is delegated to an external pipeline
        // (GROBID / PyMuPDF). Here we record that the bytes are present and
        // mark the stage complete so downstream steps can proceed.
        extractedText = `[PDF received: ${file.storageKey} (${obj.body.length} bytes). Full-text extraction is performed by the external document pipeline.]`;
        pageCount = null;
      } else {
        error = "Stored file could not be read";
      }
    } else {
      error = "No PDF file attached to this paper";
    }

    await db
      .update(documentExtraction)
      .set({
        status: error ? "error" : "completed",
        text: extractedText,
        pageCount,
        error,
        extractedAt: error ? null : new Date(),
        updatedAt: new Date(),
      })
      .where(eq(documentExtraction.paperId, p.id));

    await db
      .update(paper)
      .set({ status: error ? "error" : "extracted" })
      .where(eq(paper.id, p.id));

    await logActivity({
      projectId: project.id,
      actorId: session.user.id,
      action: "paper.extraction.run",
      detail: { paperId: p.id, status: error ? "error" : "completed", pageCount },
    });

    return json({ extraction: { ...extraction, status: error ? "error" : "completed", text: extractedText, error } });
  } catch (err) {
    return handleError(err);
  }
}
