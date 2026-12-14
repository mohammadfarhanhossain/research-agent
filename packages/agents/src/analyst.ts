import { z } from "zod";
import {
  Agent,
  AgentContext,
  AgentResult,
  messages,
} from "./types";
import { AIProvider } from "@researchlab/ai";

export const AnalystInputSchema = z.object({
  findings: z.array(
    z.object({
      source: z.string().max(300),
      content: z.string().max(5000),
    }),
  ).max(50),
  researchQuestion: z.string().min(1).max(1000),
});
export type AnalystInput = z.infer<typeof AnalystInputSchema>;

export const AnalystOutputSchema = z.object({
  insights: z.array(z.string().max(1000)),
  evidenceMap: z.array(
    z.object({
      insight: z.string().max(300),
      supportingSources: z.array(z.string()).default([]),
    }),
  ),
  confidence: z.enum(["low", "medium", "high"]),
  limitations: z.array(z.string()).default([]),
});
export type AnalystOutput = z.infer<typeof AnalystOutputSchema>;

export const AnalystAgent: Agent<AnalystInput, AnalystOutput> = {
  name: "analyst",
  inputSchema: AnalystInputSchema,
  outputSchema: AnalystOutputSchema,
  systemPrompt:
    "You are a research analysis agent. Given source findings and a research question, extract insights and map them to evidence. " +
    "Output only valid JSON matching the schema. Do not fabricate citations.",
  async run(input, ctx, provider) {
    const userInput = JSON.stringify({
      findings: input.findings,
      researchQuestion: input.researchQuestion,
    });
    const res = await provider.generateStructured(
      messages(this.systemPrompt, userInput),
      AnalystOutputSchema,
    );
    return { output: res.data, model: res.model, usage: res.usage };
  },
};
