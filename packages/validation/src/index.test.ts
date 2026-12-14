import { describe, it, expect } from "vitest";
import {
  projectCreateSchema,
  projectMemberAddSchema,
  hypothesisCreateSchema,
  noteCreateSchema,
  questionCreateSchema,
  reviewReportCreateSchema,
  reviewReportSeveritySchema,
  reviewReportStatusSchema,
} from "./index";

describe("projectCreateSchema", () => {
  it("accepts a name and trims it", () => {
    expect(projectCreateSchema.parse({ name: "  AI in SE  " }).name).toBe("AI in SE");
  });
  it("rejects blank and over-long names", () => {
    expect(projectCreateSchema.safeParse({ name: "   " }).success).toBe(false);
    expect(projectCreateSchema.safeParse({ name: "x".repeat(201) }).success).toBe(false);
  });
  it("rejects unknown status values at creation", () => {
    const r = projectCreateSchema.safeParse({ name: "p", status: "bogus" });
    expect(r.success && (r.data as { status?: string }).status).toBeUndefined();
  });
});

describe("projectMemberAddSchema", () => {
  it("accepts editor and viewer", () => {
    expect(projectMemberAddSchema.safeParse({ userId: "u", role: "editor" }).success).toBe(true);
    expect(projectMemberAddSchema.safeParse({ userId: "u", role: "viewer" }).success).toBe(true);
  });
  it("rejects owner, which only the creator gets", () => {
    expect(projectMemberAddSchema.safeParse({ userId: "u", role: "owner" }).success).toBe(false);
  });
});

describe("child item schemas", () => {
  it("rejects blank question, hypothesis and note text", () => {
    expect(questionCreateSchema.safeParse({ text: " " }).success).toBe(false);
    expect(hypothesisCreateSchema.safeParse({ statement: "" }).success).toBe(false);
    expect(noteCreateSchema.safeParse({ title: "t", body: " " }).success).toBe(false);
  });
  it("rejects an unknown hypothesis status", () => {
    expect(
      hypothesisCreateSchema.safeParse({ statement: "s", status: "proven" }).success
    ).toBe(false);
  });
});

describe("reviewReportCreateSchema", () => {
  it("accepts a valid review report", () => {
    const r = reviewReportCreateSchema.safeParse({
      projectId: "p1",
      severity: "major",
      explanation: "The claim is not supported by the cited source.",
      status: "open",
      sources: ["src1", "src2"],
    });
    expect(r.success).toBe(true);
  });

  it("rejects empty explanation", () => {
    expect(
      reviewReportCreateSchema.safeParse({
        projectId: "p1",
        severity: "minor",
        explanation: "   ",
        status: "open",
      }).success
    ).toBe(false);
  });

  it("rejects unknown severity", () => {
    expect(
      reviewReportCreateSchema.safeParse({
        projectId: "p1",
        severity: "bogus",
        explanation: "x",
      }).success
    ).toBe(false);
  });

  it("rejects unknown status", () => {
    expect(
      reviewReportCreateSchema.safeParse({
        projectId: "p1",
        severity: "minor",
        explanation: "x",
        status: "unknown",
      }).success
    ).toBe(false);
  });
});

describe("reviewReportSeveritySchema", () => {
  it("accepts minor, major, critical", () => {
    for (const s of ["minor", "major", "critical"]) {
      expect(reviewReportSeveritySchema.safeParse(s).success).toBe(true);
    }
    expect(reviewReportSeveritySchema.safeParse("severe").success).toBe(false);
  });
});

describe("reviewReportStatusSchema", () => {
  it("accepts open, resolved, dismissed", () => {
    for (const s of ["open", "resolved", "dismissed"]) {
      expect(reviewReportStatusSchema.safeParse(s).success).toBe(true);
    }
    expect(reviewReportStatusSchema.safeParse("closed").success).toBe(false);
  });
});
