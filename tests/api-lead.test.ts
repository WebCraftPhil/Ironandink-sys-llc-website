import { describe, expect, it } from "vitest";
import { handleLeadPost, type LeadRouteEnv } from "@/app/api/lead/route";
import { CONSENT_TEXT, CONSENT_VERSION } from "@/lib/constants";
import { SlidingWindowRateLimiter } from "@/lib/rate-limit";

const TEST_ENV: LeadRouteEnv = {
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: "service-role-test-key",
  N8N_WEBHOOK_URL: "https://n8n.example.com/webhook/iron-ink-lead-capture",
  N8N_WEBHOOK_AUTH_HEADER: "X-IronInk-Webhook-Secret",
  N8N_WEBHOOK_SECRET: "super-secret-n8n",
  TURNSTILE_SECRET: "turnstile-secret-test",
  TURNSTILE_HOSTNAMES: "ironandinksystems.com,localhost",
};

function makePayload(overrides: Record<string, unknown> = {}) {
  return {
    submission_id: "22222222-2222-4222-8222-222222222222",
    source_page: "home",
    first_name: "Alex",
    last_name: "Rivera",
    email: "alex@granitehvac.com",
    phone: "(603) 555-0148",
    company: "Granite HVAC",
    marketing_consent: true,
    sms_consent: true,
    turnstile_token: "valid-turnstile-token",
    turnstile_action: "home_lead",
    companyFax: "",
    ...overrides,
  };
}

function makeRequest(body: unknown, ip = "203.0.113.50"): Request {
  return new Request("https://ironandinksystems.com/api/lead", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "cf-connecting-ip": ip,
      "user-agent": "Vitest/1.0",
    },
    body: JSON.stringify(body),
  });
}

describe("POST /api/lead", () => {
  it("persists to Supabase before forwarding to n8n with auth header and retries", async () => {
    const calls: Array<{ url: string; method: string; headers: Headers; body?: string }> = [];
    let n8nCalls = 0;

    const mockFetch: typeof fetch = async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      const method = init?.method ?? "GET";
      const headers = new Headers(init?.headers);
      const body = typeof init?.body === "string" ? init.body : undefined;
      calls.push({ url, method, headers, body });

      if (url.includes("challenges.cloudflare.com/turnstile")) {
        return Response.json({
          success: true,
          hostname: "ironandinksystems.com",
          action: "home_lead",
        });
      }

      if (url.includes("/rest/v1/leads") && method === "POST") {
        const inserted = JSON.parse(body ?? "{}");
        return Response.json([
          {
            id: "lead-row-1",
            created_at: "2026-12-16T21:00:00.000Z",
            updated_at: "2026-12-16T21:00:00.000Z",
            last_attempt_at: null,
            last_error: null,
            n8n_response_status: null,
            n8n_forwarded_at: null,
            ...inserted,
          },
        ]);
      }

      if (url.includes("/rest/v1/leads") && method === "PATCH") {
        return new Response(null, { status: 204 });
      }

      if (url.includes("n8n.example.com")) {
        n8nCalls += 1;
        if (n8nCalls === 1) {
          return new Response("upstream timeout", { status: 503 });
        }
        return Response.json({ received: true }, { status: 200 });
      }

      throw new Error(`Unexpected fetch URL: ${url}`);
    };

    const res = await handleLeadPost(makeRequest(makePayload()), {
      env: TEST_ENV,
      rateLimiter: new SlidingWindowRateLimiter({ limit: 5, windowMs: 60_000 }),
      fetchImpl: mockFetch,
      sleepImpl: async () => {},
    });

    expect(res.status).toBe(201);
    const json = (await res.json()) as { ok: boolean; status: string };
    expect(json).toEqual({
      ok: true,
      submission_id: "22222222-2222-4222-8222-222222222222",
      status: "completed",
    });

    // Verify order: Turnstile -> Supabase POST -> n8n attempts (2) -> final PATCH
    const supabasePostIdx = calls.findIndex(
      (c) => c.url.includes("/rest/v1/leads") && c.method === "POST",
    );
    const firstN8nIdx = calls.findIndex((c) => c.url.includes("n8n.example.com"));
    expect(supabasePostIdx).toBeGreaterThan(0);
    expect(firstN8nIdx).toBeGreaterThan(supabasePostIdx);

    // Verify consent audit fields were server-generated
    const inserted = JSON.parse(calls[supabasePostIdx].body ?? "{}");
    expect(inserted.consent_version).toBe(CONSENT_VERSION);
    expect(inserted.consent_text).toBe(CONSENT_TEXT);
    expect(typeof inserted.consent_timestamp).toBe("string");

    // Verify n8n auth header
    expect(calls[firstN8nIdx].headers.get("X-IronInk-Webhook-Secret")).toBe("super-secret-n8n");
    expect(n8nCalls).toBe(2);
  });

  it("handles duplicate submission_id idempotently without re-forwarding to n8n", async () => {
    let n8nCalls = 0;

    const mockFetch: typeof fetch = async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      const method = init?.method ?? "GET";

      if (url.includes("challenges.cloudflare.com/turnstile")) {
        return Response.json({
          success: true,
          hostname: "localhost",
          action: "home_lead",
        });
      }

      if (url.includes("/rest/v1/leads") && method === "POST") {
        // PostgREST returns [] when resolution=ignore-duplicates hits existing row
        return Response.json([]);
      }

      if (url.includes("/rest/v1/leads") && method === "GET") {
        return Response.json([
          {
            id: "lead-row-1",
            submission_id: "22222222-2222-4222-8222-222222222222",
            status: "completed",
          },
        ]);
      }

      if (url.includes("n8n.example.com")) {
        n8nCalls += 1;
        return Response.json({ ok: true });
      }

      throw new Error(`Unexpected fetch: ${method} ${url}`);
    };

    const res = await handleLeadPost(makeRequest(makePayload()), {
      env: TEST_ENV,
      rateLimiter: new SlidingWindowRateLimiter({ limit: 5, windowMs: 60_000 }),
      fetchImpl: mockFetch,
    });

    expect(res.status).toBe(200);
    const json = (await res.json()) as { ok: boolean; duplicate?: boolean };
    expect(json.ok).toBe(true);
    expect(json.duplicate).toBe(true);
    expect(n8nCalls).toBe(0);
  });

  it("rejects Turnstile hostname mismatch with 403", async () => {
    const mockFetch: typeof fetch = async () =>
      Response.json({
        success: true,
        hostname: "evil-phishing-site.com",
        action: "home_lead",
      });

    const res = await handleLeadPost(makeRequest(makePayload()), {
      env: TEST_ENV,
      rateLimiter: new SlidingWindowRateLimiter({ limit: 5, windowMs: 60_000 }),
      fetchImpl: mockFetch,
    });

    expect(res.status).toBe(403);
  });

  it("enforces per-IP rate limiting with 429", async () => {
    const limiter = new SlidingWindowRateLimiter({ limit: 1, windowMs: 60_000 });
    const mockFetch: typeof fetch = async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("turnstile")) {
        return Response.json({ success: false });
      }
      return Response.json({});
    };

    const first = await handleLeadPost(makeRequest(makePayload(), "198.51.100.77"), {
      env: TEST_ENV,
      rateLimiter: limiter,
      fetchImpl: mockFetch,
    });
    expect(first.status).toBe(403);

    const second = await handleLeadPost(makeRequest(makePayload(), "198.51.100.77"), {
      env: TEST_ENV,
      rateLimiter: limiter,
      fetchImpl: mockFetch,
    });
    expect(second.status).toBe(429);
    expect(second.headers.get("Retry-After")).toBeTruthy();
  });

  it("marks lead failed in Supabase when n8n exhausts retries instead of losing the lead", async () => {
    const patches: Array<Record<string, unknown>> = [];

    const mockFetch: typeof fetch = async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      const method = init?.method ?? "GET";

      if (url.includes("turnstile")) {
        return Response.json({
          success: true,
          hostname: "localhost",
          action: "home_lead",
        });
      }

      if (url.includes("/rest/v1/leads") && method === "POST") {
        const inserted = JSON.parse(String(init?.body ?? "{}"));
        return Response.json([{ id: "lead-row-2", created_at: "2026-12-16T21:00:00Z", ...inserted }]);
      }

      if (url.includes("/rest/v1/leads") && method === "PATCH") {
        patches.push(JSON.parse(String(init?.body ?? "{}")));
        return new Response(null, { status: 204 });
      }

      if (url.includes("n8n.example.com")) {
        return new Response("gateway down", { status: 502 });
      }

      throw new Error(`Unexpected fetch: ${url}`);
    };

    const res = await handleLeadPost(makeRequest(makePayload()), {
      env: TEST_ENV,
      rateLimiter: new SlidingWindowRateLimiter({ limit: 5, windowMs: 60_000 }),
      fetchImpl: mockFetch,
      sleepImpl: async () => {},
    });

    expect(res.status).toBe(201);
    const json = (await res.json()) as { ok: boolean; status: string };
    expect(json.status).toBe("queued_retry");
    const lastPatch = patches.at(-1);
    expect(lastPatch?.status).toBe("failed");
    expect(lastPatch?.retry_count).toBe(3);
    expect(String(lastPatch?.last_error)).toContain("502");
  });
});
