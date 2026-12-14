import { NextRequest } from "next/server";
import { z } from "zod";
import type { ProjectRole } from "@/lib/auth";
import { getSession, requireProject } from "@/lib/auth";
import { db } from "@researchlab/database";
import {
  manuscript,
  manuscriptSection,
  manuscriptCitation,
  evidenceSource,
} from "@researchlab/database";
import { eq } from "drizzle-orm";
import { handleError, HttpError } from "@/lib/api";

const paramsSchema = z.object({
  id: z.string().min(1),
  mid: z.string().min(1),
  format: z.enum(["docx", "latex"]),
});

async function resolveContext(
  projectId: string,
  manuscriptId: string,
  format: string,
  userId: string,
    requiredRole?: ProjectRole,
  ) {
  const parsed = paramsSchema.safeParse({
    id: projectId,
    mid: manuscriptId,
    format,
  });
  if (!parsed.success) {
    throw new HttpError(400, "validation_error", "Invalid ids");
  }
  const project = await requireProject(projectId, userId, requiredRole);
  const m = await db.query.manuscript.findFirst({
    where: eq(manuscript.id, parsed.data.mid),
  });
  if (!m || m.projectId !== project.id) {
    throw new HttpError(404, "not_found", "Manuscript not found");
  }
  return { project, manuscript: m, format: parsed.data.format };
}

function escapeLatex(text: string): string {
  return text
    .replace(/\\/g, "\\textbackslash{}")
    .replace(/&/g, "\\&")
    .replace(/%/g, "\\%")
    .replace(/\$/g, "\\$")
    .replace(/#/g, "\\#")
    .replace(/_/g, "\\_")
    .replace(/{/g, "\\{")
    .replace(/}/g, "\\}")
    .replace(/~/g, "\\textasciitilde{}")
    .replace(/\^/g, "\\textasciicircum{}")
    .replace(/\n/g, "\\\\\n");
}

function sectionContentToText(content: unknown): string {
  if (!content || typeof content !== "object") return "";
  const doc = content as { type?: string; content?: unknown[] };
  if (doc.type === "doc" && Array.isArray(doc.content)) {
    return doc.content
      .map((node) => {
        if (node && typeof node === "object" && "type" in node) {
          if ((node as { type: string }).type === "paragraph") {
            const c = (node as { content?: unknown[] }).content;
            if (Array.isArray(c)) {
              return c
                .map((t) =>
                  t && typeof t === "object" && "text" in t
                    ? (t as { text: string }).text
                    : "",
                )
                .join("");
            }
          }
        }
        return "";
      })
      .join("\n\n");
  }
  return "";
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; mid: string; format: string }> },
) {
  try {
    const session = await getSession();
    const { manuscript, format } = await resolveContext(
      (await params).id,
      (await params).mid,
      (await params).format,
      session.user.id,
    );

    const sections = await db
      .select()
      .from(manuscriptSection)
      .where(eq(manuscriptSection.manuscriptId, manuscript.id))
      .orderBy(manuscriptSection.order);

    const citations = await db
      .select()
      .from(manuscriptCitation)
      .where(eq(manuscriptCitation.manuscriptId, manuscript.id));

    const sourceMap = new Map<string, { title: string; citationKey: string }>();
    for (const c of citations) {
      const source = await db.query.evidenceSource.findFirst({
        where: eq(evidenceSource.id, c.sourceId),
      });
      if (source) {
        sourceMap.set(c.citationKey, {
          title: source.title,
          citationKey: c.citationKey,
        });
      }
    }

    if (format === "latex") {
      const latex = [
        "\\documentclass{article}",
        "\\usepackage[utf8]{inputenc}",
        "\\usepackage{hyperref}",
        "\\title{" + escapeLatex(manuscript.title) + "}",
        "\\begin{document}",
        "\\maketitle",
        "",
        ...sections.map((s) => {
          const text = sectionContentToText(s.content);
          return [
            "\\section{" + escapeLatex(s.title) + "}",
            text ? escapeLatex(text) : "",
            "",
          ].filter(Boolean).join("\n");
        }),
        "",
        "\\section*{References}",
        ...Array.from(sourceMap.values()).map(
          (s) =>
            "\\bibitem{" +
            s.citationKey +
            "} " +
            escapeLatex(s.title) +
            ".",
        ),
        "",
        "\\end{document}",
      ].join("\n");

      return new Response(latex, {
        status: 200,
        headers: {
          "Content-Type": "application/x-latex",
          "Content-Disposition": `attachment; filename="${manuscript.title}.tex"`,
        },
      });
    }

    // DOCX: minimal valid WordprocessingML document.
    const bodyXml = sections
      .map((s) => {
        const text = sectionContentToText(s.content);
        return [
          "<w:p><w:pPr><w:pStyle w:val='Heading1'/></w:pPr><w:r><w:t xml:space='preserve'>" +
            escapeXml(s.title) +
            "</w:t></w:r></w:p>",
          text
            ? "<w:p><w:r><w:t xml:space='preserve'>" +
                escapeXml(text) +
                "</w:t></w:r></w:p>"
            : "",
        ]
          .filter(Boolean)
          .join("");
      })
      .join("");

    const referencesXml = Array.from(sourceMap.values()).map(
      (s) =>
        "<w:p><w:r><w:t xml:space='preserve'>[" +
        escapeXml(s.citationKey) +
        "] " +
        escapeXml(s.title) +
        "</w:t></w:r></w:p>",
    ).join("");

    const docx = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p><w:pPr><w:pStyle w:val='Title'/></w:pPr><w:r><w:t xml:space='preserve'>${escapeXml(manuscript.title)}</w:t></w:r></w:p>
    ${bodyXml}
    <w:p><w:pPr><w:pStyle w:val='Heading1'/></w:pPr><w:r><w:t xml:space='preserve'>References</w:t></w:r></w:p>
    ${referencesXml}
  </w:body>
</w:document>`;

    return new Response(docx, {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="${manuscript.title}.docx"`,
      },
    });
  } catch (err) {
    return handleError(err);
  }
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
