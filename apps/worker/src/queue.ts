import { Queue, Worker, Job } from "bullmq";
import Redis from "ioredis";
import { z } from "zod";

const REDIS_URL = process.env.REDIS_URL ?? "redis://localhost:6379";

export const connection = new Redis(REDIS_URL, {
  maxRetriesPerRequest: null,
  retryStrategy: (times: number) => Math.min(times * 50, 2000),
});

export const workflowQueue = new Queue("workflow", { connection });

export const WorkflowJobSchema = z.object({
  type: z.enum(["literature_review", "gap_analysis", "methodology", "manuscript", "discovery"]),
  projectId: z.string().min(1),
  manuscriptId: z.string().min(1).optional(),
  input: z.record(z.unknown()),
  options: z.object({
    maxSteps: z.number().int().positive().optional(),
    checkpointInterval: z.number().int().positive().optional(),
  }).optional(),
});

export type WorkflowJob = z.infer<typeof WorkflowJobSchema>;

export async function enqueueWorkflow(job: WorkflowJob) {
  const parsed = WorkflowJobSchema.parse(job);
  await workflowQueue.add("run", parsed, {
    attempts: 3,
    backoff: { type: "exponential", delay: 5000 },
    removeOnComplete: 100,
    removeOnFail: 50,
  });
}

export async function getWorkflowStatus(jobId: string) {
  const job = await workflowQueue.getJob(jobId);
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