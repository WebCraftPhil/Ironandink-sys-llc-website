import { describe, expect, it } from "vitest";
import { extractClientIp, SlidingWindowRateLimiter } from "@/lib/rate-limit";

describe("SlidingWindowRateLimiter", () => {
  it("allows requests up to limit and blocks subsequent ones until window expires", () => {
    const limiter = new SlidingWindowRateLimiter({ limit: 2, windowMs: 1000 });

    expect(limiter.check("1.2.3.4", 100).allowed).toBe(true);
    expect(limiter.check("1.2.3.4", 200).allowed).toBe(true);
    const blocked = limiter.check("1.2.3.4", 300);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);

    // Different IP is unaffected
    expect(limiter.check("5.6.7.8", 300).allowed).toBe(true);

    // After window passes, IP is allowed again
    expect(limiter.check("1.2.3.4", 1200).allowed).toBe(true);
  });

  it("extracts cf-connecting-ip before x-forwarded-for", () => {
    const h1 = new Headers({
      "cf-connecting-ip": "198.51.100.10",
      "x-forwarded-for": "203.0.113.1, 10.0.0.1",
    });
    expect(extractClientIp(h1)).toBe("198.51.100.10");

    const h2 = new Headers({
      "x-forwarded-for": "203.0.113.1, 10.0.0.1",
    });
    expect(extractClientIp(h2)).toBe("203.0.113.1");
  });
});
