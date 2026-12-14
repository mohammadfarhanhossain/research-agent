import { z } from "zod";
import {
  Agent,
  AgentContext,
  AgentResult,
  messages,
} from "./types";
import { AIProvider } from "@researchlab/ai";

export const MethodologyInputSchema = z.object({
  researchQuestion: z.string().min(1).max(1000),
  domain: z.string().min(1).max(300),
  constraints: z.array(z.string()).default([]),
});
export type MethodologyInput = z.infer<typeof MethodologyInputSchema>;

export const MethodologyOutputSchema = z.object({
  methods: z.array(
    z.object({
      name: z.string().max(300),
      description: z.string().max(1000),
      suitability: z.enum(["low", "medium", "high"]),
    }),
  ),
  rationale: z.string().max(2000),
  limitations: z.array(z.string()).default([]),
  dataNeeds: z.array(z.string().max(500)).default([]),
});
export type MethodologyOutput = z.infer<typeof MethodologyOutputSchema>;

export const MethodologyAgent: Agent<MethodologyInput, MethodologyOutput> = {
  name: "methodology",
  inputSchema: MethodologyInputSchema,
  outputSchema: MethodologyOutputSchema,
  systemPrompt:
    "You are a research methodology agent. Given a research question and domain, suggest appropriate methods. " +
    "Output only valid JSON matching the schema. Do not fabricate citations.",
  async run(input, ctx, provider) {
    const userInput = JSON.stringify({
      researchQuestion: input.researchQuestion,
      domain: input.domain,
      constraints: input.constraints,
    });
    const res = await provider.generateStructured(
      messages(this.systemPrompt, userInput),
      MethodologyOutputSchema,
    );
    return { output: res.data, model: res.model, usage: res.usage };
  },
};
