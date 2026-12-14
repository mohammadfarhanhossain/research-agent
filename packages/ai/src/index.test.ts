import { describe, it, expect } from "vitest";
import { costTracker, estimateCost, type TokenUsage } from "./tracking";
import { AIError } from "./index";

describe("estimateCost", () => {
  it("computes cost for gpt-4o-mini", () => {
    const usage: TokenUsage = { promptTokens: 1000, completionTokens: 1000, totalTokens: 2000 };
    const cost = estimateCost("gpt-4o-mini", usage);
    expect(cost).toBeCloseTo(0.15 / 1000 * 1000 + 0.60 / 1000 * 1000, 6);
  });

  it("falls back to default pricing for unknown models", () => {
    const usage: TokenUsage = { promptTokens: 1000, completionTokens: 0, totalTokens: 1000 };
    expect(estimateCost("unknown-model", usage)).toBeCloseTo(0.50, 6);
  });
});

describe("costTracker", () => {
  it("records and totals usage", () => {
    const before = costTracker.totals();
    costTracker.record("openai", "gpt-4o-mini", { promptTokens: 100, completionTokens: 50, totalTokens: 150 });
    const after = costTracker.totals();
    expect(after.callCount).toBe(before.callCount + 1);
    expect(after.totalTokens).toBe(before.totalTokens + 150);
    expect(after.estimatedCostUsd).toBeGreaterThan(before.estimatedCostUsd);
  });
});

describe("AIError", () => {
  it("carries code and retryable flag", () => {
    const err = new AIError("rate_limit", "too many requests", true);
    expect(err.code).toBe("rate_limit");
    expect(err.message).toBe("too many requests");
    expect(err.retryable).toBe(true);
  });
});
