/**
 * A small fixed-window rate limiter, kept in memory.
 *
 * Used on the customer status lookup so nobody can try thousands of
 * reference + email guesses. Good enough for one server process; with
 * several servers the counts would need to live somewhere shared (e.g. Redis).
 */
export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  /** Seconds until the window resets (for the Retry-After header). */
  retryAfterSeconds: number;
}

export class RateLimiter {
  private hits = new Map<string, { count: number; windowStart: number }>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  check(key: string): RateLimitResult {
    const t = this.now();
    let entry = this.hits.get(key);
    if (!entry || t - entry.windowStart >= this.windowMs) {
      entry = { count: 0, windowStart: t };
      this.hits.set(key, entry);
    }
    entry.count++;
    if (this.hits.size > 10_000) this.prune(t);

    const retryAfterSeconds = Math.max(1, Math.ceil((entry.windowStart + this.windowMs - t) / 1000));
    return {
      allowed: entry.count <= this.limit,
      remaining: Math.max(0, this.limit - entry.count),
      retryAfterSeconds,
    };
  }

  reset() {
    this.hits.clear();
  }

  private prune(t: number) {
    for (const [key, e] of this.hits) if (t - e.windowStart >= this.windowMs) this.hits.delete(key);
  }
}

/** Customer lookups: 10 tries per minute per IP address. */
export const STATUS_LOOKUP_LIMIT = 10;
export const STATUS_LOOKUP_WINDOW_MS = 60_000;
export const statusLookupLimiter = new RateLimiter(STATUS_LOOKUP_LIMIT, STATUS_LOOKUP_WINDOW_MS);

/** Best guess at the caller's IP (first hop of x-forwarded-for when behind a proxy). */
export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headers.get("x-real-ip")?.trim() || "unknown";
}
