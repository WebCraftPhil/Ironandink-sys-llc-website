export interface RateLimitConfig {
  limit: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

export interface RateLimiter {
  check(key: string): Promise<RateLimitResult>;
}

export interface CloudflareRateLimitBinding {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export class SlidingWindowRateLimiter implements RateLimiter {
  private readonly hits = new Map<string, number[]>();
  private readonly limit: number;
  private readonly windowMs: number;

  constructor(config: RateLimitConfig = { limit: 8, windowMs: 10 * 60 * 1000 }) {
    this.limit = config.limit;
    this.windowMs = config.windowMs;
  }

  async check(key: string, now = Date.now()): Promise<RateLimitResult> {
    return this.checkSync(key, now);
  }

  checkSync(key: string, now = Date.now()): RateLimitResult {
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

export class CloudflareRateLimiter implements RateLimiter {
  private readonly binding: CloudflareRateLimitBinding;
  private readonly windowMs: number;

  constructor(binding: CloudflareRateLimitBinding, windowMs = 60_000) {
    this.binding = binding;
    this.windowMs = windowMs;
  }

  async check(key: string): Promise<RateLimitResult> {
    const { success } = await this.binding.limit({ key });
    return {
      allowed: success,
      remaining: success ? 1 : 0,
      resetAt: Date.now() + this.windowMs,
    };
  }
}

// Outage policy: Supabase is the shared production quota. When the RPC is
// unavailable (network error, HTTP error, redirect, or empty response), each
// Worker isolate enforces a local per-isolate sliding-window fallback instead
// of failing open; the lead route also applies an independent ingress guard.
// These local fallback quotas are not shared across isolates.
export class SupabaseRateLimiter implements RateLimiter {
  private readonly url: string;
  private readonly serviceRoleKey: string;
  private readonly limit: number;
  private readonly windowSeconds: number;
  private readonly fetchImpl: typeof fetch;
  private readonly fallback: SlidingWindowRateLimiter;

  constructor(options: {
    url: string;
    serviceRoleKey: string;
    limit?: number;
    windowSeconds?: number;
    fetchImpl?: typeof fetch;
    fallback?: SlidingWindowRateLimiter;
  }) {
    this.url = options.url.replace(/\/+$/, "");
    this.serviceRoleKey = options.serviceRoleKey;
    this.limit = options.limit ?? 8;
    this.windowSeconds = options.windowSeconds ?? 600;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.fallback =
      options.fallback ??
      new SlidingWindowRateLimiter({
        limit: this.limit,
        windowMs: this.windowSeconds * 1000,
      });
  }

  async check(key: string): Promise<RateLimitResult> {
    try {
      const isSecretKeyFormat = this.serviceRoleKey.startsWith("sb_secret_");
      const response = await this.fetchImpl(`${this.url}/rest/v1/rpc/check_rate_limit`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: this.serviceRoleKey,
          ...(isSecretKeyFormat ? {} : { Authorization: `Bearer ${this.serviceRoleKey}` }),
        },
        body: JSON.stringify({
          p_key: key,
          p_limit: this.limit,
          p_window_seconds: this.windowSeconds,
        }),
        redirect: "manual",
        signal: AbortSignal.timeout(5_000),
      });

      if (response.type === "opaqueredirect" || (response.status >= 300 && response.status < 400)) {
        console.error(
          JSON.stringify({
            event: "supabase_rate_limit_redirect_blocked",
            status: response.status,
          }),
        );
        return this.fallback.check(key);
      }
      if (!response.ok) {
        console.error(
          JSON.stringify({
            event: "supabase_rate_limit_http_error",
            status: response.status,
          }),
        );
        return this.fallback.check(key);
      }

      const rows = (await response.json()) as Array<{
        allowed: boolean;
        remaining: number;
        reset_at: string;
      }>;
      const row = rows[0];
      if (!row) {
        return this.fallback.check(key);
      }

      return {
        allowed: Boolean(row.allowed),
        remaining: Number(row.remaining ?? 0),
        resetAt: new Date(row.reset_at).getTime() || Date.now() + this.windowSeconds * 1000,
      };
    } catch (error) {
      console.error(
        JSON.stringify({
          event: "supabase_rate_limit_exception",
          message: error instanceof Error ? error.message : "unknown",
        }),
      );
      return this.fallback.check(key);
    }
  }
}

export const leadRateLimiter = new SlidingWindowRateLimiter({
  limit: 8,
  windowMs: 10 * 60 * 1000,
});

// Independent ingress guard: its hits must not be charged again to the shared
// limiter's in-memory fallback when Supabase is unavailable.
export const leadIngressRateLimiter = new SlidingWindowRateLimiter({
  limit: 8,
  windowMs: 10 * 60 * 1000,
});

function isProbablyIp(value: string): boolean {
  // Basic sanity check (IPv4/IPv6-ish). Avoid using arbitrary header values as keys.
  return /^[a-fA-F0-9:.]{3,64}$/.test(value);
}

export function extractClientIp(headers: Headers): string {
  // Cloudflare sets CF-Connecting-IP on Worker ingress; treat it as the trusted client IP.
  const cfIp = headers.get("cf-connecting-ip")?.trim();
  if (cfIp && isProbablyIp(cfIp)) return cfIp;

  // Do not trust client-controlled X-Forwarded-For when CF-Connecting-IP is absent.
  // Returning "unknown" avoids collapsing unrelated visitors into one rate-limit bucket.
  return "unknown";
}
