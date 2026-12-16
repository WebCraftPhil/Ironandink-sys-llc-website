export interface RateLimitConfig {
  limit: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

export class SlidingWindowRateLimiter {
  private readonly hits = new Map<string, number[]>();
  private readonly limit: number;
  private readonly windowMs: number;

  constructor(config: RateLimitConfig = { limit: 10, windowMs: 10 * 60 * 1000 }) {
    this.limit = config.limit;
    this.windowMs = config.windowMs;
  }

  check(key: string, now = Date.now()): RateLimitResult {
    const windowStart = now - this.windowMs;
    const existing = this.hits.get(key) ?? [];
    const recent = existing.filter((ts) => ts > windowStart);

    if (recent.length >= this.limit) {
      this.hits.set(key, recent);
      const oldest = recent[0] ?? now;
      return {
        allowed: false,
        remaining: 0,
        resetAt: oldest + this.windowMs,
      };
    }

    recent.push(now);
    this.hits.set(key, recent);

    // Opportunistic cleanup to keep isolate memory bounded
    if (this.hits.size > 2000) {
      for (const [entryKey, timestamps] of this.hits.entries()) {
        if (timestamps.every((ts) => ts <= windowStart)) {
          this.hits.delete(entryKey);
        }
      }
    }

    return {
      allowed: true,
      remaining: Math.max(0, this.limit - recent.length),
      resetAt: now + this.windowMs,
    };
  }

  reset(): void {
    this.hits.clear();
  }
}

export const leadRateLimiter = new SlidingWindowRateLimiter({
  limit: 8,
  windowMs: 10 * 60 * 1000,
});

export function extractClientIp(headers: Headers): string {
  const cfIp = headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;

  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }

  return "unknown";
}
