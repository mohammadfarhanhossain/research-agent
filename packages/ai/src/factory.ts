import { OpenAIProvider } from "./openai";
import { type AIProvider, type AIOptions } from "./index";

/** Build an AI provider from environment configuration. */
export function createAIProvider(opts: {
  apiKey: string;
  model?: string;
  baseURL?: string;
  timeoutMs?: number;
  maxRetries?: number;
  fetch?: typeof fetch;
}): AIProvider {
  return new OpenAIProvider(opts);
}
