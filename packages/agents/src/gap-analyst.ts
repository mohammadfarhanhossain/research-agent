import { z } from "zod";
import {
  Agent,
  AgentContext,
  AgentResult,
  messages,
} from "./types";
import { AIProvider } from "@researchlab/ai";

export const GapAnalystInputSchema = z.object({
  synthesis: z.string().min(1).max(5000),
  researchQuestions: z.array(z.string().min(1)).max(10),
  existingEvidence: z.array(z.string()).default([]),
});
export type GapAnalystInput = z.infer<typeof GapAnalystInputSchema>;

export const GapAnalystOutputSchema = z.object({
  gaps: z.array(
    z.object({
      description: z.string().max(1000),
      relatedQuestion: z.string().max(500).optional(),
      severity: z.enum(["minor", "major", "critical"]),
    }),
  ),
  missingEvidence: z.array(z.string().max(500)),
  suggestedNextSteps: z.array(z.string().max(500)),
});
export type GapAnalystOutput = z.infer<typeof GapAnalystOutputSchema>;

export const GapAnalystAgent: Agent<GapAnalystInput, GapAnalystOutput> = {
  name: "gap-analyst",
  inputSchema: GapAnalystInputSchema,
  outputSchema: GapAnalystOutputSchema,
  systemPrompt:
    "You are a research gap analysis agent. Given a synthesis and research questions, identify evidence gaps. " +
    "Output only valid JSON matching the schema. Do not fabricate citations.",
  async run(input, ctx, provider) {
    const userInput = JSON.stringify({
      synthesis: input.synthesis,
      researchQuestions: input.researchQuestions,
      existingEvidence: input.existingEvidence,
    });
    const res = await provider.generateStructured(
      messages(this.systemPrompt, userInput),
      GapAnalystOutputSchema,
    );
    return { output: res.data, model: res.model, usage: res.usage };
  },
};
