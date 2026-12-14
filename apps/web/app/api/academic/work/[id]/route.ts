import { NextRequest } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { getProvider } from "@researchlab/academic";
import { json, handleError } from "@/lib/api";

const paramsSchema = z.object({ id: z.string().min(1) });

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await getSession();
    const { id } = paramsSchema.safeParse((await params).id).data ?? {
      id: "",
    };
    const { searchParams } = new URL(req.url);
    const providerName = z
      .enum(["openalex", "semantic-scholar", "crossref", "arxiv"])
      .default("openalex")
      .parse(searchParams.get("provider"));
    const provider = getProvider(providerName);
    const work = await provider.getWork(id);
    if (!work) {
      return new Response(
        JSON.stringify({ error: { code: "not_found", message: "Work not found" } }),
        { status: 404, headers: { "content-type": "application/json" } },
      );
    }
    return json({ work });
  } catch (err) {
    return handleError(err);
  }
}
