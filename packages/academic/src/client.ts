import { AcademicProviderError } from "./index";

type Fetch = typeof fetch;

const DEFAULT_TIMEOUT = 30_000;
const MAX_RETRIES = 3;
const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);

export class HttpClient {
  private readonly fetch: Fetch;
  private readonly baseURL: string;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly defaultHeaders: Record<string, string>;

  constructor(opts: {
    fetch?: Fetch;
    baseURL: string;
    timeoutMs?: number;
    maxRetries?: number;
    headers?: Record<string, string>;
  }) {
    this.fetch = opts.fetch ?? fetch;
    this.baseURL = opts.baseURL;
    this.timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT;
    this.maxRetries = opts.maxRetries ?? MAX_RETRIES;
    this.defaultHeaders = opts.headers ?? {};
  }

  async get(
    path: string,
    opts: { headers?: Record<string, string>; signal?: AbortSignal } = {},
  ): Promise<unknown> {
    const url = this.baseURL + path;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);
      const signal = opts.signal ?? controller.signal;
      const headers: Record<string, string> = {
        ...this.defaultHeaders,
        ...opts.headers,
      };

      try {
        const res = await this.fetch(url, { headers, signal });
        clearTimeout(timeoutId);

        if (!res.ok && RETRYABLE_STATUS.has(res.status) && attempt < this.maxRetries) {
          const retryAfter = res.headers.get("retry-after");
          const delay = retryAfter ? Number(retryAfter) * 1000 : 500 * (attempt + 1);
          await new Promise((r) => setTimeout(r, delay));
          continue;
        }

        if (!res.ok) {
          throw new AcademicProviderError({
            provider: "unknown",
            message: `HTTP ${res.status} ${res.statusText}`,
            statusCode: res.status,
            retryable: false,
          });
        }

        const ct = res.headers.get("content-type") ?? "";
        if (ct.includes("application/json")) {
          return await res.json();
        }
        return await res.text();
      } catch (err) {
        clearTimeout(timeoutId);
        lastError = err;
        if (attempt < this.maxRetries && this.isRetryable(err)) {
          await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
          continue;
        }
        break;
      }
    }

    if (lastError instanceof AcademicProviderError) throw lastError;
    throw new AcademicProviderError({
      provider: "unknown",
      message: lastError instanceof Error ? lastError.message : String(lastError),
      retryable: false,
    });
  }

  private isRetryable(err: unknown): boolean {
    if (err instanceof AcademicProviderError) return err.retryable;
    if (err instanceof Error) {
      return err.name === "AbortError" || err.message.includes("fetch");
    }
    return false;
  }
}
