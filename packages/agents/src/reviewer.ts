import { z } from "zod";
import {
  Agent,
  AgentContext,
  AgentResult,
  messages,
} from "./types";
import { AIProvider } from "@researchlab/ai";

export const ReviewerInputSchema = z.object({
  draft: z.string().min(1).max(20000),
  criteria: z.array(z.string().max(300)).default([]),
});
export type ReviewerInput = z.infer<typeof ReviewerInputSchema>;

export const ReviewerOutputSchema = z.object({
  score: z.number().int().min(0).max(100),
  issues: z.array(z.string().max(1000)),
  strengths: z.array(z.string().max(1000)),
  suggestions: z.array(z.string().max(1000)),
  recommendation: z.enum(["accept", "revise", "reject"]),
});
export type ReviewerOutput = z.infer<typeof ReviewerOutputSchema>;

export const ReviewerAgent: Agent<ReviewerInput, ReviewerOutput> = {
  name: "reviewer",
  inputSchema: ReviewerInputSchema,
  outputSchema: ReviewerOutputSchema,
  systemPrompt:
    "You are a research review agent. Given a draft and review criteria, produce a structured review. " +
    "Output only valid JSON matching the schema. Do not fabricate citations.",
  async run(input, ctx, provider) {
    const userInput = JSON.stringify({ draft: input.draft, criteria: input.criteria });
    const res = await provider.generateStructured(
      messages(this.systemPrompt, userInput),
      ReviewerOutputSchema,
    );
    return { output: res.data, model: res.model, usage: res.usage };
  },
};
