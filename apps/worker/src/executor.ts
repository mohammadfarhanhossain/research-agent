import { StateGraph, END, type Command, type NodeFunction, type RunResult } from "@researchlab/workflow";
import { createAIProvider } from "@researchlab/ai";
import {
  PlannerAgent,
  DiscoveryAgent,
  AnalystAgent,
  SynthesizerAgent,
  GapAnalystAgent,
  MethodologyAgent,
  WriterAgent,
  ReviewerAgent,
} from "@researchlab/agents";
import { z } from "zod";
import { getEnv } from "@researchlab/config";

const ai = createAIProvider({ apiKey: getEnv().OPENAI_API_KEY ?? "" });

const agents = {
  planner: PlannerAgent,
  discovery: DiscoveryAgent,
  analyst: AnalystAgent,
  synthesizer: SynthesizerAgent,
  "gap-analyst": GapAnalystAgent,
  methodology: MethodologyAgent,
  writer: WriterAgent,
  reviewer: ReviewerAgent,
} as const;

export interface WorkflowState {
  projectId: string;
  manuscriptId?: string;
  currentPhase: string;
  data: Record<string, unknown>;
  iterations: number;
  maxIterations: number;
  results: Record<string, unknown>;
  errors: string[];
}

type PhaseHandler = (state: WorkflowState) => Promise<Partial<WorkflowState>>;

async function runAgent<TInput, TOutput>(
  agent: { run: (input: TInput, ctx: { userId: string; projectId: string; organizationId?: string; requestId: string }, provider: ReturnType<typeof createAIProvider>) => Promise<{ output: TOutput }> },
  input: TInput,
  projectId: string,
): Promise<TOutput> {
  const result = await agent.run(input, { userId: "system", projectId, requestId: `worker-${Date.now()}` }, ai);
  return result.output;
}

const phaseHandlers: Record<string, PhaseHandler> = {
  async plan(state) {
    const result = await runAgent(agents.planner, {
      goal: state.data.goal as string,
      context: state.data.context as string | undefined,
      constraints: (state.data.constraints as string[]) ?? [],
    }, state.projectId);
    return { currentPhase: "discovery", data: { ...state.data, plan: result }, results: { ...state.results, plan: result } };
  },
  async discovery(state) {
    const result = await runAgent(agents.discovery, {
      questions: (state.data.questions as string[]) ?? [],
      constraints: (state.data.constraints as string[]) ?? [],
      maxQueries: state.data.maxQueries as number ?? 5,
    }, state.projectId);
    return { currentPhase: "analysis", data: { ...state.data, papers: result }, results: { ...state.results, discovery: result } };
  },
  async analysis(state) {
    const findings = ((state.data.papers as unknown[]) ?? []).map((p: unknown, i: number) => ({
      source: `paper-${i}`,
      content: JSON.stringify(p),
    }));
    const result = await runAgent(agents.analyst, {
      findings,
      researchQuestion: (state.data.researchQuestion as string) ?? (state.data.goal as string) ?? "",
    }, state.projectId);
    return { currentPhase: "synthesis", data: { ...state.data, analysis: result }, results: { ...state.results, analysis: result } };
  },
  async synthesis(state) {
    const analyses = (state.data.analysis as unknown[] ?? []).map((a: unknown, i: number) => ({
      id: `analysis-${i}`,
      insight: typeof a === "object" && a !== null && "insight" in a ? String((a as Record<string, unknown>).insight) : JSON.stringify(a),
      confidence: "medium" as const,
    }));
    const result = await runAgent(agents.synthesizer, {
      analyses,
      theme: (state.data.theme as string) ?? (state.data.goal as string) ?? "research",
    }, state.projectId);
    return { currentPhase: "gap_analysis", data: { ...state.data, synthesis: result }, results: { ...state.results, synthesis: result } };
  },
  async gap_analysis(state) {
    const result = await runAgent(agents["gap-analyst"], {
      synthesis: state.data.synthesis as string,
      researchQuestions: (state.data.questions as string[]) ?? [],
      existingEvidence: (state.data.evidence as string[]) ?? [],
    }, state.projectId);
    return { currentPhase: "methodology", data: { ...state.data, gaps: result }, results: { ...state.results, gap_analysis: result } };
  },
  async methodology(state) {
    const result = await runAgent(agents.methodology, {
      researchQuestion: (state.data.researchQuestion as string) ?? (state.data.goal as string) ?? "",
      domain: (state.data.domain as string) ?? "general",
      constraints: (state.data.constraints as string[]) ?? [],
    }, state.projectId);
    return { currentPhase: "writing", data: { ...state.data, methodology: result }, results: { ...state.results, methodology: result } };
  },
  async writing(state) {
    const result = await runAgent(agents.writer, {
      synthesis: state.data.synthesis as string,
      outline: (state.data.outline as string[]) ?? [],
      audience: (state.data.audience as "specialist" | "general" | "executive") ?? "specialist",
    }, state.projectId);
    return { currentPhase: "review", data: { ...state.data, draft: result }, results: { ...state.results, writing: result } };
  },
  async review(state) {
    const result = await runAgent(agents.reviewer, {
      draft: state.data.draft as string,
      criteria: (state.data.criteria as string[]) ?? [],
    }, state.projectId);
    return { currentPhase: "complete", data: { ...state.data, review: result }, results: { ...state.results, review: result } };
  },
};

function buildGraph(workflowType: string): StateGraph<WorkflowState> {
  const phases = ["plan", "discovery", "analysis", "synthesis", "gap_analysis", "methodology", "writing", "review"];
  const activePhases = phases.slice(0, phases.indexOf(workflowType) + 1);

  const nodes: Record<string, NodeFunction<WorkflowState>> = {};
  for (const phase of activePhases) {
    nodes[phase] = phaseHandlers[phase];
  }

  const edges = [];
  for (let i = 0; i < activePhases.length - 1; i++) {
    edges.push({ from: activePhases[i], to: activePhases[i + 1] });
  }
  edges.push({ from: activePhases[activePhases.length - 1], to: END });

  return StateGraph.fromConfig<WorkflowState>({
    nodes,
    edges,
    conditionalEdges: [],
    entryPoint: "plan",
    checkpointer: {
      async get() { return null; },
      async put() { },
    },
  });
}

export async function runWorkflow(
  workflowType: string,
  initialState: WorkflowState,
  options?: { maxSteps?: number; onProgress?: (step: string, state: WorkflowState) => void },
): Promise<WorkflowState> {
  const graph = buildGraph(workflowType);
  const maxSteps = options?.maxSteps ?? 50;

  const result = await graph.run(initialState, `workflow-${Date.now()}`, { maxSteps });

  let state = result.state;

  if (options?.onProgress) {
    await options.onProgress(state.currentPhase, state);
  }

  if (state.errors.length > 0) {
    throw new Error(state.errors.join("; "));
  }

  return state;
}

export const WORKFLOW_TYPES = ["literature_review", "gap_analysis", "methodology", "manuscript", "discovery"] as const;
export type WorkflowType = (typeof WORKFLOW_TYPES)[number];