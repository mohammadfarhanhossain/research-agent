import { type TokenUsage } from "./index";

export interface CostRecord {
  provider: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  timestamp: string;
}

/** Rough per-1k token pricing (USD). Override per model as needed. */
const PRICING: Record<string, { prompt: number; completion: number }> = {
  "gpt-4o-mini": { prompt: 0.15, completion: 0.60 },
  "gpt-4o": { prompt: 2.50, completion: 10.00 },
  "gpt-3.5-turbo": { prompt: 0.50, completion: 1.50 },
};

function priceFor(model: string): { prompt: number; completion: number } {
  return PRICING[model] ?? { prompt: 0.50, completion: 1.50 };
}

export function estimateCost(model: string, usage: TokenUsage): number {
  const p = priceFor(model);
  return (usage.promptTokens / 1000) * p.prompt + (usage.completionTokens / 1000) * p.completion;
}

export class CostTracker {
  private records: CostRecord[] = [];

  record(provider: string, model: string, usage: TokenUsage): CostRecord {
    const record: CostRecord = {
      provider,
      model,
      promptTokens: usage.promptTokens,
      completionTokens: usage.completionTokens,
      totalTokens: usage.totalTokens,
      estimatedCostUsd: estimateCost(model, usage),
      timestamp: new Date().toISOString(),
    };
    this.records.push(record);
    return record;
  }

  totals(): {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    estimatedCostUsd: number;
    callCount: number;
  } {
    return this.records.reduce(
      (acc, r) => ({
        promptTokens: acc.promptTokens + r.promptTokens,
        completionTokens: acc.completionTokens + r.completionTokens,
        totalTokens: acc.totalTokens + r.totalTokens,
        estimatedCostUsd: acc.estimatedCostUsd + r.estimatedCostUsd,
        callCount: acc.callCount + 1,
      }),
      {
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: 0,
        estimatedCostUsd: 0,
        callCount: 0,
      },
    );
  }

  all(): CostRecord[] {
    return [...this.records];
  }
}

export const costTracker = new CostTracker();

export type { TokenUsage } from "./index";
