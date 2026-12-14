import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

const REQUIRED = {
  DATABASE_URL: "postgresql://u:p@localhost:5432/test",
  BETTER_AUTH_SECRET: "0123456789abcdef0123456789abcdef",
};

describe("config env validation", () => {
  const saved = { ...process.env };

  beforeEach(() => {
    vi.resetModules(); // getEnv caches; reset module state per test
    process.env = { ...REQUIRED };
  });

  afterEach(() => {
    process.env = saved;
  });

  async function load() {
    return import("./index.js");
  }

  it("passes with required vars", async () => {
    const { getEnv, databaseUrl } = await load();
    expect(getEnv().DATABASE_URL).toBe(REQUIRED.DATABASE_URL);
    expect(databaseUrl()).toBe(REQUIRED.DATABASE_URL);
  });

  it("defaults BETTER_AUTH_URL and NODE_ENV", async () => {
    const { getEnv } = await load();
    const env = getEnv();
    expect(env.BETTER_AUTH_URL).toBe("http://localhost:3000");
    expect(env.NODE_ENV).toBe("development");
  });

  it("throws on missing DATABASE_URL", async () => {
    delete process.env.DATABASE_URL;
    const { getEnv } = await load();
    expect(() => getEnv()).toThrow(/DATABASE_URL/);
  });

  it("throws on short BETTER_AUTH_SECRET", async () => {
    process.env.BETTER_AUTH_SECRET = "short";
    const { getEnv } = await load();
    expect(() => getEnv()).toThrow(/BETTER_AUTH_SECRET/);
  });
});
