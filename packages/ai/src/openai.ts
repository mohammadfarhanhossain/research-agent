import { OpenAI } from "openai";
import { z } from "zod";
import {
  AIError,
  AIMessage,
  AIProvider,
  Model,
  StructuredResult,
  TextResult,
  TokenUsage,
} from "./index";

const DEFAULT_MODEL = "gpt-4o-mini";
const DEFAULT_TIMEOUT_MS = 60_000;
const DEFAULT_MAX_RETRIES = 2;

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export class OpenAIProvider implements AIProvider {
  readonly provider = "openai";
  readonly defaultModel: Model = DEFAULT_MODEL;

  private readonly client: OpenAI;
  private readonly model: Model;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;

  constructor(opts: {
    apiKey: string;
    model?: Model;
    baseURL?: string;
    timeoutMs?: number;
    maxRetries?: number;
    fetch?: typeof fetch;
  }) {
    this.client = new OpenAI({
      apiKey: opts.apiKey,
      baseURL: opts.baseURL,
      ...(opts.fetch ? { fetch: opts.fetch } : {}),
    });
    this.model = opts.model ?? DEFAULT_MODEL;
    this.timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.maxRetries = opts.maxRetries ?? DEFAULT_MAX_RETRIES;
  }

  async generateText(
    messages: AIMessage[],
    opts?: { model?: Model; temperature?: number; maxTokens?: number },
  ): Promise<TextResult> {
    const model = opts?.model ?? this.model;
    let lastErr: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      try {
        const res = await this.withTimeout(
          this.client.chat.completions.create({
            model,
            messages: messages as any,
            temperature: opts?.temperature,
            max_tokens: opts?.maxTokens,
          }),
          this.timeoutMs,
        );
        const text = res.choices[0]?.message?.content ?? "";
        return {
          text,
          usage: toUsage(res.usage),
          model,
        };
      } catch (err) {
        lastErr = err;
        if (attempt < this.maxRetries && this.isRetryable(err)) {
          await sleep(500 * (attempt + 1));
          continue;
        }
        throw this.toAIError(err);
      }
    }
    throw this.toAIError(lastErr);
  }

  async generateStructured<T extends z.ZodTypeAny>(
    messages: AIMessage[],
    schema: T,
    opts?: { model?: Model; temperature?: number; maxTokens?: number },
  ): Promise<StructuredResult<z.infer<T>>> {
    // Structured output via JSON schema + zod validation. Never fabricates:
    // invalid model output is treated as an error, not coerced.
    const model = opts?.model ?? this.model;
    let lastErr: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      try {
        const res = await this.withTimeout(
          this.client.chat.completions.create({
            model,
            messages: messages as any,
            temperature: opts?.temperature,
            max_tokens: opts?.maxTokens,
            response_format: { type: "json_object" },
          }),
          this.timeoutMs,
        );
        const raw = res.choices[0]?.message?.content ?? "";
        let parsed: unknown;
        try {
          parsed = JSON.parse(raw);
        } catch {
          throw new AIError("invalid_json", "Model returned invalid JSON", true);
        }
        const result = schema.safeParse(parsed);
        if (!result.success) {
          throw new AIError(
            "validation_error",
            `Model output failed schema validation: ${result.error.issues.map((i) => i.message).join("; ")}`,
            true,
          );
        }
        return {
          data: result.data as z.infer<T>,
          usage: toUsage(res.usage),
          model,
        };
      } catch (err) {
        if (err instanceof AIError) throw err;
        lastErr = err;
        if (attempt < this.maxRetries && this.isRetryable(err)) {
          await sleep(500 * (attempt + 1));
          continue;
        }
        throw this.toAIError(err);
      }
    }
    throw this.toAIError(lastErr);
  }

  private async withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
    let timer: ReturnType<typeof setTimeout>;
    const race = Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new AIError("timeout", "Request timed out", true)), ms);
      }),
    ]);
    return (race as Promise<T>).finally(() => clearTimeout(timer));
  }

  private isRetryable(err: unknown): boolean {
    if (err instanceof AIError) return err.retryable;
    const e = err as { status?: number; code?: string; message?: string };
    const status = e.status ?? e.code;
    return (
      status === 408 ||
      status === 429 ||
      (status !== undefined && Number(status) >= 500) ||
      String(e.message ?? "").includes("ETIMEDOUT")
    );
  }

  private toAIError(err: unknown): AIError {
    if (err instanceof AIError) return err;
    const e = err as { status?: number; message?: string; type?: string };
    return new AIError(
      e.type ?? "provider_error",
      e.message ?? String(err),
      this.isRetryable(err),
    );
  }
}

function toUsage(u: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number } | null | undefined): TokenUsage {
  return {
    promptTokens: u?.prompt_tokens ?? 0,
    completionTokens: u?.completion_tokens ?? 0,
    totalTokens: u?.total_tokens ?? 0,
  };
}

export { DEFAULT_MODEL };
