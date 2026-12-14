import { NextRequest } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { getProvider } from "@researchlab/academic";
import { json, handleError } from "@/lib/api";

const paramsSchema = z.object({ doi: z.string().min(1) });

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ doi: string }> },
) {
  try {
    await getSession();
    const { doi } = paramsSchema.safeParse((await params).doi).data ?? {
      doi: "",
    };
    const { searchParams } = new URL(req.url);
    const providerName = z
      .enum(["openalex", "semantic-scholar", "crossref", "arxiv"])
      .default("crossref")
      .parse(searchParams.get("provider"));
    const provider = getProvider(providerName);
    const work = await provider.getWorkByDOI(doi);
    if (!work) {
      return new Response(
        JSON.stringify({ error: { code: "not_found", message: "Work not found for DOI" } }),
        { status: 404, headers: { "content-type": "application/json" } },
      );
    }
    return json({ work });
  } catch (err) {
    return handleError(err);
  }
}
