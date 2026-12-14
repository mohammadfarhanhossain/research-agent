import { z } from "zod";
import { type AIProvider, type AIMessage, type TextResult } from "@researchlab/ai";

export type AgentName =
  | "planner"
  | "discovery"
  | "analyst"
  | "synthesizer"
  | "gap-analyst"
  | "methodology"
  | "writer"
  | "reviewer";

export interface AgentContext {
  userId: string;
  projectId?: string;
  organizationId?: string;
  requestId: string;
}

export interface AgentRunInput {
  context: AgentContext;
  input: unknown;
}

export interface AgentResult<T> {
  output: T;
  model: string;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

/**
 * Base agent contract. Each agent declares strict input/output Zod schemas
 * and a system prompt. Outputs are validated against the output schema so
 * agents never return malformed or fabricated structures.
 */
export interface Agent<I, O> {
  readonly name: AgentName;
  readonly inputSchema: z.ZodTypeAny;
  readonly outputSchema: z.ZodTypeAny;
  readonly systemPrompt: string;
  run(input: I, ctx: AgentContext, provider: AIProvider): Promise<AgentResult<O>>;
}

export function messages(systemPrompt: string, userInput: string): AIMessage[] {
  return [
    { role: "system", content: systemPrompt },
    { role: "user", content: userInput },
  ];
}
