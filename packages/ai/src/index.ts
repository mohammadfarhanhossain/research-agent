import { z } from "zod";

export type Model = string;

export interface AIMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface TextResult {
  text: string;
  usage: TokenUsage;
  model: Model;
}

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface StructuredResult<T> {
  data: T;
  usage: TokenUsage;
  model: Model;
}

export interface AIProvider {
  readonly provider: string;
  readonly defaultModel: Model;
  generateText(
    messages: AIMessage[],
    opts?: { model?: Model; temperature?: number; maxTokens?: number },
  ): Promise<TextResult>;
  generateStructured<T extends z.ZodTypeAny>(
    messages: AIMessage[],
    schema: T,
    opts?: { model?: Model; temperature?: number; maxTokens?: number },
  ): Promise<StructuredResult<z.infer<T>>>;
}

export interface AIOptions {
  provider: "openai";
  apiKey: string;
  model?: Model;
  baseURL?: string;
  timeoutMs?: number;
  maxRetries?: number;
}

export class AIError extends Error {
  constructor(public code: string, message: string, public retryable: boolean = false) {
    super(message);
    this.name = "AIError";
  }
}

export const usageSchema = z.object({
  promptTokens: z.number().int().nonnegative(),
  completionTokens: z.number().int().nonnegative(),
  totalTokens: z.number().int().nonnegative(),
});
export type UsageInput = z.infer<typeof usageSchema>;

export * from "./openai";
export * from "./factory";
export * from "./tracking";
