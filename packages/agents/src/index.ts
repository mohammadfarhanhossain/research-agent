export { type Agent, type AgentName, type AgentContext, type AgentResult, messages } from "./types";
export {
  PlannerAgent,
  PlannerInputSchema,
  PlannerOutputSchema,
  type PlannerInput,
  type PlannerOutput,
} from "./planner";
export {
  DiscoveryAgent,
  DiscoveryInputSchema,
  DiscoveryOutputSchema,
  type DiscoveryInput,
  type DiscoveryOutput,
} from "./discovery";
export {
  AnalystAgent,
  AnalystInputSchema,
  AnalystOutputSchema,
  type AnalystInput,
  type AnalystOutput,
} from "./analyst";
export {
  SynthesizerAgent,
  SynthesizerInputSchema,
  SynthesizerOutputSchema,
  type SynthesizerInput,
  type SynthesizerOutput,
} from "./synthesizer";
export {
  GapAnalystAgent,
  GapAnalystInputSchema,
  GapAnalystOutputSchema,
  type GapAnalystInput,
  type GapAnalystOutput,
} from "./gap-analyst";
export {
  MethodologyAgent,
  MethodologyInputSchema,
  MethodologyOutputSchema,
  type MethodologyInput,
  type MethodologyOutput,
} from "./methodology";
export {
  WriterAgent,
  WriterInputSchema,
  WriterOutputSchema,
  type WriterInput,
  type WriterOutput,
} from "./writer";
export {
  ReviewerAgent,
  ReviewerInputSchema,
  ReviewerOutputSchema,
  type ReviewerInput,
  type ReviewerOutput,
} from "./reviewer";

export const ALL_AGENTS: Record<string, { name: string }> = {
  planner: { name: "planner" },
  discovery: { name: "discovery" },
  analyst: { name: "analyst" },
  synthesizer: { name: "synthesizer" },
  "gap-analyst": { name: "gap-analyst" },
  methodology: { name: "methodology" },
  writer: { name: "writer" },
  reviewer: { name: "reviewer" },
};
