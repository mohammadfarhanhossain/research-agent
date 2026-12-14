import { z } from "zod";
import {
  Agent,
  AgentContext,
  AgentResult,
  messages,
} from "./types";
import { AIProvider } from "@researchlab/ai";

export const DiscoveryInputSchema = z.object({
  questions: z.array(z.string().min(1)).max(10),
  constraints: z.array(z.string()).default([]),
  maxQueries: z.number().int().min(1).max(20).default(5),
});
export type DiscoveryInput = z.infer<typeof DiscoveryInputSchema>;

export const DiscoveryOutputSchema = z.object({
  queries: z.array(
    z.object({
      query: z.string().max(300),
      rationale: z.string().max(500),
      suggestedSources: z.array(z.string()).default([]),
    }),
  ),
  sourceHints: z.array(z.string()).default([]),
});
export type DiscoveryOutput = z.infer<typeof DiscoveryOutputSchema>;

export const DiscoveryAgent: Agent<DiscoveryInput, DiscoveryOutput> = {
  name: "discovery",
  inputSchema: DiscoveryInputSchema,
  outputSchema: DiscoveryOutputSchema,
  systemPrompt:
    "You are a research discovery agent. Given research questions, generate targeted search queries and suggest sources. " +
    "Output only valid JSON matching the schema. Do not fabricate papers or URLs.",
  async run(input, ctx, provider) {
    const userInput = JSON.stringify({
      questions: input.questions,
      constraints: input.constraints,
      maxQueries: input.maxQueries,
    });
    const res = await provider.generateStructured(
      messages(this.systemPrompt, userInput),
      DiscoveryOutputSchema,
    );
    return { output: res.data, model: res.model, usage: res.usage };
  },
};
