import { NextRequest } from "next/server";
import { z } from "zod";
import type { ProjectRole } from "@/lib/auth";
import { getSession, requireProject, logActivity } from "@/lib/auth";
import { db } from "@researchlab/database";
import { paper, paperFile, documentExtraction } from "@researchlab/database";
import { eq } from "drizzle-orm";
import {
  json,
  errorResponse,
  handleError,
  HttpError,
  enforceRateLimit,
} from "@/lib/api";
import { getStorageProvider, keyForPaper } from "@researchlab/storage";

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

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await enforceRateLimit(req, "standard");
    const { session, project, paper: p } = await resolveContext(
      (await params).id,
     "editor");

    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return errorResponse("validation_error", "No file provided");
    }
    if (file.type !== "application/pdf") {
      return errorResponse("validation_error", "Only PDF files are accepted");
    }
    const maxBytes = 100 * 1024 * 1024; // 100 MB
    if (file.size > maxBytes) {
      return errorResponse("validation_error", "File too large (max 100 MB)");
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    // Magic-byte check: never trust the client-sent MIME type alone.
    const isPdf =
      bytes.length >= 5 &&
      bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d;
    if (!isPdf) {
      return errorResponse("validation_error", "File content is not a PDF");
    }
    const storage = await getStorageProvider();
    const key = keyForPaper(p.id, file.name);
    const stored = await storage.put(key, bytes, file.type);

    await db.delete(paperFile).where(eq(paperFile.paperId, p.id));
    const [pf] = await db
      .insert(paperFile)
      .values({
        id: crypto.randomUUID(),
        paperId: p.id,
        storageKey: stored.key,
        size: stored.size,
        mime: stored.mime,
      })
      .returning();

    await db
      .update(paper)
      .set({ pdfUrl: stored.url, status: "processing" })
      .where(eq(paper.id, p.id));

    await db.insert(documentExtraction).values({
      id: crypto.randomUUID(),
      paperId: p.id,
      status: "pending",
    });

    await logActivity({
      projectId: project.id,
      actorId: session.user.id,
      action: "paper.pdf.uploaded",
      detail: { paperId: p.id, fileName: file.name, size: stored.size },
    });

    return json({ paperFile: pf, storage: stored }, 201);
  } catch (err) {
    return handleError(err);
  }
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { paper } = await resolveContext((await params).id);
    const file = await db.query.paperFile.findFirst({
      where: eq(paperFile.paperId, paper.id),
    });
    if (!file) {
      return errorResponse("not_found", "No PDF file for this paper", 404);
    }
    const storage = await getStorageProvider();
    const obj = await storage.get(file.storageKey);
    if (!obj) {
      return errorResponse("not_found", "File not found in storage", 404);
    }
    return new Response(obj.body as unknown as BodyInit, {
      status: 200,
      headers: {
        "content-type": obj.mime,
        "content-disposition": `inline; filename="${file.storageKey.split("/").pop()}"`,
      },
    });
  } catch (err) {
    return handleError(err);
  }
}
