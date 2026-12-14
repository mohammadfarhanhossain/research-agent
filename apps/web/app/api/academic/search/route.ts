import { NextRequest } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { searchAll, getProvider } from "@researchlab/academic";
import { json, handleError, enforceRateLimit } from "@/lib/api";

const searchSchema = z.object({
  q: z.string().min(1, "Query is required"),
  provider: z
    .enum(["openalex", "semantic-scholar", "crossref", "arxiv", "all"])
    .default("all"),
  limit: z.coerce.number().min(1).max(50).default(10),
});

export async function GET(req: NextRequest) {
  try {
    await enforceRateLimit(req, "standard");
    await getSession();
    const { searchParams } = new URL(req.url);
    const parsed = searchSchema.safeParse({
      q: searchParams.get("q"),
      provider: searchParams.get("provider") ?? "all",
      limit: searchParams.get("limit") ?? "10",
    });
    if (!parsed.success) {
      return new Response(
        JSON.stringify({
          error: {
            code: "validation_error",
            message: parsed.error.issues.map((i) => i.message).join("; "),
          },
        }),
        { status: 400, headers: { "content-type": "application/json" } },
      );
    }

    if (parsed.data.provider === "all") {
      const result = await searchAll(parsed.data.q, {
        limit: parsed.data.limit,
      });
      return json(result);
    }

    const provider = getProvider(parsed.data.provider);
    const result = await provider.search(parsed.data.q, {
      limit: parsed.data.limit,
    });
    return json({
      works: result.works,
      total: result.total,
      byProvider: { [parsed.data.provider]: result.works },
    });
  } catch (err) {
    return handleError(err);
  }
}
