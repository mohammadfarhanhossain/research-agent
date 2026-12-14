import { z } from "zod";
import {
  Agent,
  AgentContext,
  AgentResult,
  messages,
} from "./types";
import { AIProvider } from "@researchlab/ai";

export const PlannerInputSchema = z.object({
  goal: z.string().min(1).max(2000),
  context: z.string().max(5000).optional(),
  constraints: z.array(z.string()).default([]),
});
export type PlannerInput = z.infer<typeof PlannerInputSchema>;

export const PlannerOutputSchema = z.object({
  summary: z.string().max(1000),
  phases: z.array(
    z.object({
      name: z.string().max(200),
      description: z.string().max(1000),
      tasks: z.array(z.string().max(500)),
    }),
  ),
  keyQuestions: z.array(z.string().max(300)),
  estimatedEffort: z.string().max(200),
});
export type PlannerOutput = z.infer<typeof PlannerOutputSchema>;

export const PlannerAgent: Agent<PlannerInput, PlannerOutput> = {
  name: "planner",
  inputSchema: PlannerInputSchema,
  outputSchema: PlannerOutputSchema,
  systemPrompt:
    "You are a research planning agent. Given a research goal, produce a phased plan with concrete tasks and key questions. " +
    "Output only valid JSON matching the requested schema. Do not fabricate citations or data.",
  async run(input, ctx, provider) {
    const userInput = JSON.stringify({
      goal: input.goal,
      context: input.context,
      constraints: input.constraints,
      projectId: ctx.projectId,
    });
    const res = await provider.generateStructured(
      messages(this.systemPrompt, userInput),
      PlannerOutputSchema,
    );
    return { output: res.data, model: res.model, usage: res.usage };
  },
};
