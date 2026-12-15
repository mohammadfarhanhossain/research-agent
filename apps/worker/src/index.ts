import { Worker, Job } from "bullmq";
import { connection, workflowQueue, type WorkflowJob } from "./queue";
import { runWorkflow, type WorkflowState } from "./executor";
import { db } from "@researchlab/database";
import { projectActivity } from "@researchlab/database";

async function processJob(job: Job<WorkflowJob>) {
  const { type, projectId, manuscriptId, input, options } = job.data;
  console.log(`[${job.id}] Starting workflow: ${type} for project ${projectId}`);

  await db.insert(projectActivity).values({
    id: crypto.randomUUID(),
    projectId,
    actorId: "system",
    action: "workflow.started",
    detail: { workflowType: type, jobId: job.id, manuscriptId },
  });

  const initialState: WorkflowState = {
    projectId,
    manuscriptId,
    currentPhase: "plan",
    data: input,
    iterations: 0,
    maxIterations: options?.maxSteps ?? 50,
    results: {},
    errors: [],
  };

  let finalState: WorkflowState;

  try {
    finalState = await runWorkflow(type, initialState, {
      maxSteps: options?.maxSteps,
      onProgress: async (phase, state) => {
        await job.updateProgress({ phase, iterations: state.iterations });
        await db.insert(projectActivity).values({
          id: crypto.randomUUID(),
          projectId,
          actorId: "system",
          action: "workflow.progress",
          detail: { workflowType: type, jobId: job.id, phase, iterations: state.iterations },
        });
      },
    });

    if (finalState.errors.length > 0) {
      throw new Error(finalState.errors.join("; "));
    }

    await db.insert(projectActivity).values({
      id: crypto.randomUUID(),
      projectId,
      actorId: "system",
      action: "workflow.completed",
      detail: { workflowType: type, jobId: job.id, results: Object.keys(finalState.results) },
    });

    console.log(`[${job.id}] Workflow completed successfully`);
    return { success: true, results: finalState.results };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[${job.id}] Workflow failed:`, message);

    await db.insert(projectActivity).values({
      id: crypto.randomUUID(),
      projectId,
      actorId: "system",
      action: "workflow.failed",
      detail: { workflowType: type, jobId: job.id, error: message },
    });

    throw err;
  }
}

const worker = new Worker<WorkflowJob>("workflow", processJob, {
  connection,
  concurrency: parseInt(process.env.WORKER_CONCURRENCY ?? "2", 10),
  lockDuration: 30000,
  maxStalledCount: 2,
});

worker.on("completed", (job) => {
  console.log(`[${job.id}] Job completed`);
});

worker.on("failed", (job, err) => {
  console.error(`[${job?.id}] Job failed:`, err.message);
});

worker.on("error", (err) => {
  console.error("Worker error:", err);
});

async function shutdown() {
  console.log("Shutting down worker...");
  await worker.close();
  await connection.quit();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

console.log("Research Agent worker started");
console.log(`Concurrency: ${worker.opts.concurrency}`);