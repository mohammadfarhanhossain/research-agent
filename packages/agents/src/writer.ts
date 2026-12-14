import { z } from "zod";
import {
  Agent,
  AgentContext,
  AgentResult,
  messages,
} from "./types";
import { AIProvider } from "@researchlab/ai";

export const WriterInputSchema = z.object({
  synthesis: z.string().min(1).max(5000),
  outline: z.array(z.string().max(300)).default([]),
  audience: z.enum(["specialist", "general", "executive"]).default("specialist"),
});
export type WriterInput = z.infer<typeof WriterInputSchema>;

export const WriterOutputSchema = z.object({
  draft: z.string().max(20000),
  sections: z.array(
    z.object({
      heading: z.string().max(300),
      content: z.string().max(5000),
    }),
  ),
  citationsNeeded: z.array(z.string().max(500)).default([]),
});
export type WriterOutput = z.infer<typeof WriterOutputSchema>;

export const WriterAgent: Agent<WriterInput, WriterOutput> = {
  name: "writer",
  inputSchema: WriterInputSchema,
  outputSchema: WriterOutputSchema,
  systemPrompt:
    "You are a research writing agent. Given a synthesis and outline, draft a manuscript section. " +
    "Output only valid JSON matching the schema. Do not fabricate citations; mark [citation needed] placeholders instead.",
  async run(input, ctx, provider) {
    const userInput = JSON.stringify({
      synthesis: input.synthesis,
      outline: input.outline,
      audience: input.audience,
    });
    const res = await provider.generateStructured(
      messages(this.systemPrompt, userInput),
      WriterOutputSchema,
    );
    return { output: res.data, model: res.model, usage: res.usage };
  },
};
