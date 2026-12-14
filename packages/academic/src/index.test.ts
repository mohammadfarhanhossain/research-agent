import { describe, it, expect } from "vitest";
import {
  normalizeWork,
  AcademicProviderError,
  providerErrorSchema,
} from "./index";

describe("normalizeWork", () => {
  it("maps OpenAlex-shaped record to AcademicWork", () => {
    const w = normalizeWork("openalex", {
      id: "https://openalex.org/W123",
      title: "Sample Paper",
      authors: ["Ada Lovelace"],
      year: 2024,
      venue: "Nature",
      doi: "https://doi.org/10.1000/xyz",
      abstract: "sample paper",
      url: "https://openalex.org/W123",
      pdfUrl: "https://example.com/a.pdf",
      providerId: "https://openalex.org/W123",
    });
    expect(w.provider).toBe("openalex");
    expect(w.providerId).toBe("https://openalex.org/W123");
    expect(w.title).toBe("Sample Paper");
    expect(w.authors).toEqual(["Ada Lovelace"]);
    expect(w.year).toBe(2024);
    expect(w.doi).toBe("https://doi.org/10.1000/xyz");
    expect(w.abstract).toBe("sample paper");
    expect(w.pdfUrl).toBe("https://example.com/a.pdf");
  });

  it("maps Crossref-shaped record to AcademicWork", () => {
    const w = normalizeWork("crossref", {
      id: "10.1000/abc",
      title: "Crossref Paper",
      authors: ["Grace Hopper"],
      year: 2023,
      venue: "Science",
      doi: "10.1000/abc",
      abstract: "An abstract",
      url: "https://doi.org/10.1000/abc",
      providerId: "10.1000/abc",
    });
    expect(w.provider).toBe("crossref");
    expect(w.title).toBe("Crossref Paper");
    expect(w.authors).toEqual(["Grace Hopper"]);
    expect(w.year).toBe(2023);
    expect(w.venue).toBe("Science");
    expect(w.abstract).toBe("An abstract");
  });

  it("maps arXiv-shaped record to AcademicWork", () => {
    const w = normalizeWork("arxiv", {
      id: "arXiv:2401.12345",
      title: "arXiv Paper",
      authors: ["Alan Turing"],
      year: 2024,
      venue: "arXiv",
      doi: undefined,
      abstract: "A summary.",
      url: "https://arxiv.org/abs/2401.12345",
      pdfUrl: "https://arxiv.org/pdf/2401.12345",
      providerId: "2401.12345",
    });
    expect(w.provider).toBe("arxiv");
    expect(w.providerId).toBe("2401.12345");
    expect(w.pdfUrl).toBe("https://arxiv.org/pdf/2401.12345");
  });
});

describe("providerErrorSchema", () => {
  it("validates a provider error input", () => {
    const parsed = providerErrorSchema.safeParse({
      provider: "openalex",
      message: "not found",
      statusCode: 404,
      retryable: false,
    });
    expect(parsed.success).toBe(true);
  });

  it("defaults retryable to false", () => {
    const parsed = providerErrorSchema.safeParse({
      provider: "crossref",
      message: "boom",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.retryable).toBe(false);
  });
});

describe("AcademicProviderError", () => {
  it("carries provider, statusCode, retryable", () => {
    const err = new AcademicProviderError({
      provider: "arxiv",
      message: "rate limited",
      statusCode: 429,
      retryable: true,
    });
    expect(err.provider).toBe("arxiv");
    expect(err.statusCode).toBe(429);
    expect(err.retryable).toBe(true);
    expect(err.message).toBe("rate limited");
  });
});
