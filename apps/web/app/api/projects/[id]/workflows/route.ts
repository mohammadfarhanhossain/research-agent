import { NextRequest } from "next/server";
import { z } from "zod";
import { getSession, requireProject, logActivity } from "@/lib/auth";
import { json, errorResponse, handleError, enforceRateLimit } from "@/lib/api";
import { enqueueWorkflow } from "@/lib/workflow-queue";

const paramsSchema = z.object({ id: z.string().min(1) });

const bodySchema = z.object({
  type: z.enum(["literature_review", "gap_analysis", "methodology", "manuscript", "discovery"]),
  manuscriptId: z.string().min(1).optional(),
  input: z.record(z.unknown()).default({}),
  options: z
    .object({
      maxSteps: z.number().int().positive().optional(),
      checkpointInterval: z.number().int().positive().optional(),
    })
    .optional(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await enforceRateLimit(req, "standard");
    const parsedParams = paramsSchema.safeParse((await params).id);
    if (!parsedParams.success) {
      return errorResponse("validation_error", "Invalid project id");
    }
    const session = await getSession();
    const project = await requireProject(parsedParams.data.id, session.user.id, "editor");

    const parsed = bodySchema.safeParse(await req.json());
    if (!parsed.success) {
      return errorResponse(
        "validation_error",
        parsed.error.issues.map((i) => i.message).join("; "),
      );
    }

    const jobId = await enqueueWorkflow({
      type: parsed.data.type,
      projectId: project.id,
      manuscriptId: parsed.data.manuscriptId,
      input: parsed.data.input,
      options: parsed.data.options,
    });

    await logActivity({
      projectId: project.id,
      actorId: session.user.id,
      action: "workflow.enqueued",
      detail: { jobId, workflowType: parsed.data.type },
    });

    return json({ jobId, status: "queued" }, 202);
  } catch (err) {
    return handleError(err);
  }
}
