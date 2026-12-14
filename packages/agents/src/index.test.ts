import { describe, it, expect } from "vitest";
import {
  PlannerInputSchema,
  PlannerOutputSchema,
  DiscoveryInputSchema,
  ReviewerInputSchema,
  ReviewerOutputSchema,
  WriterInputSchema,
} from "./index";

describe("agent schemas", () => {
  it("planner accepts valid input", () => {
    const r = PlannerInputSchema.safeParse({
      goal: "Study X",
      constraints: ["a"],
    });
    expect(r.success).toBe(true);
  });

  it("planner rejects empty goal", () => {
    expect(PlannerInputSchema.safeParse({ goal: "" }).success).toBe(false);
  });

  it("discovery accepts valid input", () => {
    const r = DiscoveryInputSchema.safeParse({
      questions: ["Q1"],
      maxQueries: 3,
    });
    expect(r.success).toBe(true);
  });

  it("discovery rejects too many queries", () => {
    expect(DiscoveryInputSchema.safeParse({ questions: ["Q1"], maxQueries: 99 }).success).toBe(false);
  });

  it("reviewer output schema validates", () => {
    const r = ReviewerOutputSchema.safeParse({
      score: 85,
      issues: ["x"],
      strengths: ["y"],
      suggestions: ["z"],
      recommendation: "revise",
    });
    expect(r.success).toBe(true);
  });

  it("writer input schema accepts audience enum", () => {
    const r = WriterInputSchema.safeParse({
      synthesis: "s",
      audience: "general",
    });
    expect(r.success).toBe(true);
  });
});
