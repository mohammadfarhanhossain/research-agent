import { Queue } from "bullmq";
import { getIORedisClient } from "./redis";
import { HttpError } from "./api";

/**
 * Web-side producer for the worker's BullMQ "workflow" queue.
 * Mirrors the job shape in apps/worker/src/queue.ts (WorkflowJobSchema).
 */
export type WorkflowJobData = {
  type: "literature_review" | "gap_analysis" | "methodology" | "manuscript" | "discovery";
  projectId: string;
  manuscriptId?: string;
  input: Record<string, unknown>;
  options?: {
    maxSteps?: number;
    checkpointInterval?: number;
  };
};

let queue: Queue | null = null;

async function getWorkflowQueue(): Promise<Queue> {
  const connection = await getIORedisClient();
  if (!connection) {
    throw new HttpError(503, "queue_unavailable", "Job queue unavailable (Redis not configured)");
  }
  queue ??= new Queue("workflow", { connection });
  return queue;
}

export async function enqueueWorkflow(job: WorkflowJobData): Promise<string> {
  const q = await getWorkflowQueue();
  const record = await q.add("run", job, {
    attempts: 3,
    backoff: { type: "exponential", delay: 5000 },
    removeOnComplete: 100,
    removeOnFail: 50,
  });
  return String(record.id);
}

export async function getWorkflowJobStatus(jobId: string) {
  const q = await getWorkflowQueue();
  const job = await q.getJob(jobId);
  if (!job) return null;
  return {
    id: job.id,
    name: job.name,
    data: job.data,
    progress: job.progress,
    attemptsMade: job.attemptsMade,
    failedReason: job.failedReason,
    finishedOn: job.finishedOn,
    processedOn: job.processedOn,
  };
}
