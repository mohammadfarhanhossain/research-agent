import { z } from "zod";
import {
  Agent,
  AgentContext,
  AgentResult,
  messages,
} from "./types";
import { AIProvider } from "@researchlab/ai";

export const SynthesizerInputSchema = z.object({
  analyses: z.array(
    z.object({
      id: z.string(),
      insight: z.string().max(1000),
      confidence: z.enum(["low", "medium", "high"]),
    }),
  ),
  theme: z.string().min(1).max(500),
});
export type SynthesizerInput = z.infer<typeof SynthesizerInputSchema>;

export const SynthesizerOutputSchema = z.object({
  synthesis: z.string().max(5000),
  themes: z.array(z.string().max(300)),
  keyFindings: z.array(z.string().max(500)),
  confidence: z.enum(["low", "medium", "high"]),
});
export type SynthesizerOutput = z.infer<typeof SynthesizerOutputSchema>;

export const SynthesizerAgent: Agent<SynthesizerInput, SynthesizerOutput> = {
  name: "synthesizer",
  inputSchema: SynthesizerInputSchema,
  outputSchema: SynthesizerOutputSchema,
  systemPrompt:
    "You are a research synthesis agent. Given multiple analyses and a theme, produce an integrated synthesis. " +
    "Output only valid JSON matching the schema. Do not fabricate citations.",
  async run(input, ctx, provider) {
    const userInput = JSON.stringify({ analyses: input.analyses, theme: input.theme });
    const res = await provider.generateStructured(
      messages(this.systemPrompt, userInput),
      SynthesizerOutputSchema,
    );
    return { output: res.data, model: res.model, usage: res.usage };
  },
};
