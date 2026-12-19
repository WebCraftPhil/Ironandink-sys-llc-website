import { describe, expect, it } from "vitest";
import {
  CloudflareRateLimiter,
  extractClientIp,
  leadIngressRateLimiter,
  leadRateLimiter,
  SlidingWindowRateLimiter,
  SupabaseRateLimiter,
} from "@/lib/rate-limit";

describe("Rate limiters", () => {
  it("keeps ingress and shared-limiter fallback accounting in separate buckets", () => {
    leadIngressRateLimiter.reset();
    leadRateLimiter.reset();
    expect(leadIngressRateLimiter.checkSync("192.0.2.10").allowed).toBe(true);
    for (let i = 0; i < 8; i += 1) {
      expect(leadRateLimiter.checkSync("192.0.2.10").allowed).toBe(true);
    }
    expect(leadRateLimiter.checkSync("192.0.2.10").allowed).toBe(false);
    expect(leadIngressRateLimiter.checkSync("192.0.2.10").allowed).toBe(true);
    leadIngressRateLimiter.reset();
    leadRateLimiter.reset();
  });
  it("allows requests up to limit and blocks subsequent ones until window expires", () => {
    const limiter = new SlidingWindowRateLimiter({ limit: 2, windowMs: 1000 });

    expect(limiter.checkSync("1.2.3.4", 100).allowed).toBe(true);
    expect(limiter.checkSync("1.2.3.4", 200).allowed).toBe(true);
    const blocked = limiter.checkSync("1.2.3.4", 300);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);

    expect(limiter.checkSync("5.6.7.8", 300).allowed).toBe(true);
    expect(limiter.checkSync("1.2.3.4", 1200).allowed).toBe(true);
  });

  it("uses cf-connecting-ip and ignores client-controlled x-forwarded-for when CF IP is absent", () => {
    const h1 = new Headers({
      "cf-connecting-ip": "198.51.100.10",
      "x-forwarded-for": "203.0.113.1, 10.0.0.1",
    });
    expect(extractClientIp(h1)).toBe("198.51.100.10");

    const h2 = new Headers({
      "x-forwarded-for": "203.0.113.1, 10.0.0.1",
    });
    expect(extractClientIp(h2)).toBe("unknown");
  });

  it("supports CloudflareRateLimiter binding", async () => {
    const limiter = new CloudflareRateLimiter({
      limit: async ({ key }) => ({ success: key !== "blocked-ip" }),
    });
    expect((await limiter.check("1.1.1.1")).allowed).toBe(true);
    expect((await limiter.check("blocked-ip")).allowed).toBe(false);
  });

  it("uses SupabaseRateLimiter RPC and falls back cleanly on network errors", async () => {
    const okLimiter = new SupabaseRateLimiter({
      url: "https://example.supabase.co",
      serviceRoleKey: "key",
      fetchImpl: async () =>
        Response.json([
          { allowed: false, remaining: 0, reset_at: "2026-12-16T22:00:00.000Z" },
        ]),
    });
    const denied = await okLimiter.check("1.2.3.4");
    expect(denied.allowed).toBe(false);
    expect(denied.remaining).toBe(0);

    const fallbackLimiter = new SupabaseRateLimiter({
      url: "https://example.supabase.co",
      serviceRoleKey: "key",
      limit: 1,
      fetchImpl: async () => {
        throw new Error("ECONNRESET");
      },
    });
    expect((await fallbackLimiter.check("9.9.9.9")).allowed).toBe(true);
    expect((await fallbackLimiter.check("9.9.9.9")).allowed).toBe(false);
  });
});
