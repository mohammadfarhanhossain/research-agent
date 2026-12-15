import { NextRequest } from "next/server";
import { z } from "zod";
import { getSession, requireProject } from "@/lib/auth";
import { json, errorResponse, handleError } from "@/lib/api";
import { getWorkflowJobStatus } from "@/lib/workflow-queue";

const paramsSchema = z.object({ id: z.string().min(1), jobId: z.string().min(1) });

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; jobId: string }> },
) {
  try {
    const parsed = paramsSchema.safeParse(await params);
    if (!parsed.success) {
      return errorResponse("validation_error", "Invalid project or job id");
    }
    const session = await getSession();
    const project = await requireProject(parsed.data.id, session.user.id);

    const job = await getWorkflowJobStatus(parsed.data.jobId);
    // Cross-project jobs look identical to missing jobs (no existence leak).
    if (!job || (job.data as { projectId?: string })?.projectId !== project.id) {
      return errorResponse("not_found", "Workflow job not found", 404);
    }
    return json({ job });
  } catch (err) {
    return handleError(err);
  }
}
