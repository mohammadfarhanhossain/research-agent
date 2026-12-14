import { describe, it, expect } from "vitest";
import {
  evidenceSourceCreateSchema,
  evidenceClaimCreateSchema,
  evidenceClaimUpdateSchema,
  evidenceClaimStatusSchema,
  evidenceSearchQuerySchema,
} from "./types";
import { validateClaimStatus } from "./index";

describe("evidence schemas", () => {
  it("source create accepts valid input", () => {
    const r = evidenceSourceCreateSchema.safeParse({
      projectId: "p1",
      title: "A paper",
      type: "paper",
    });
    expect(r.success).toBe(true);
  });

  it("source create rejects missing title", () => {
    expect(
      evidenceSourceCreateSchema.safeParse({ projectId: "p1", title: "" }).success,
    ).toBe(false);
  });

  it("claim create accepts valid input", () => {
    const r = evidenceClaimCreateSchema.safeParse({
      projectId: "p1",
      statement: "The treatment reduced symptoms.",
    });
    expect(r.success).toBe(true);
  });

  it("claim create rejects empty statement", () => {
    expect(
      evidenceClaimCreateSchema.safeParse({
        projectId: "p1",
        statement: "",
      }).success,
    ).toBe(false);
  });

  it("claim status accepts allowed values", () => {
    for (const s of ["unverified", "supported", "refuted", "inconclusive"]) {
      expect(evidenceClaimStatusSchema.safeParse(s).success).toBe(true);
    }
    expect(evidenceClaimStatusSchema.safeParse("unknown").success).toBe(false);
  });

  it("validateClaimStatus normalizes allowed statuses", () => {
    expect(validateClaimStatus("supported")).toBe("supported");
    expect(() => validateClaimStatus("bogus")).toThrow();
  });

  it("search query defaults limit", () => {
    const r = evidenceSearchQuerySchema.safeParse({
      projectId: "p1",
      query: "evidence",
    });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.limit).toBe(10);
  });
});
