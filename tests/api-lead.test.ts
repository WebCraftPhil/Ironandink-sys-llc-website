import { describe, expect, it } from "vitest";
import { handleLeadRetryPost } from "@/app/api/lead/retry/route";
import { handleLeadPost, type LeadRouteEnv } from "@/app/api/lead/route";
import { CONSENT_TEXT, CONSENT_VERSION, SMS_CONSENT_TEXT } from "@/lib/constants";
import { validateLeadPayload } from "@/lib/lead-schema";
import { SlidingWindowRateLimiter } from "@/lib/rate-limit";
import { CLOUDFLARE_TEST_SECRET, verifyTurnstileToken } from "@/lib/turnstile";

const TEST_ENV: LeadRouteEnv = {
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: "service-role-test-key",
  N8N_WEBHOOK_URL: "https://n8n.example.com/webhook/iron-ink-lead-capture",
  N8N_WEBHOOK_AUTH_HEADER: "X-IronInk-Webhook-Secret",
  N8N_WEBHOOK_SECRET: "super-secret-n8n",
  TURNSTILE_SECRET: "turnstile-secret-live",
  TURNSTILE_HOSTNAMES: "ironandinksystems.com,localhost",
  NODE_ENV: "production",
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
  it("drops invalid campaign fields at the API boundary without rejecting the lead", () => {
    const validated = validateLeadPayload(makePayload({
      utm_source: "person@example.com", utm_medium: "https://example.com", utm_campaign: "a".repeat(101),
    }));
    expect(validated.ok).toBe(true);
    if (validated.ok) expect(validated.data).toMatchObject({ utm_source: undefined, utm_medium: undefined, utm_campaign: undefined });
    const valid = validateLeadPayload(makePayload({ utm_source: "meta", utm_medium: "paid_social", utm_campaign: "founding-clients" }));
    expect(valid.ok && valid.data).toMatchObject({ utm_source: "meta", utm_medium: "paid_social", utm_campaign: "founding-clients" });
  });
  it("preserves pending delivery state when webhook configuration is missing", async () => {
    const patches: Array<Record<string, unknown>> = [];
    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url.includes("turnstile")) {
        return Response.json({ success: true, hostname: "localhost", action: "home_lead" });
      }
      if (url.includes("/rest/v1/n8n_processed_leads")) return Response.json([]);
      if (url.includes("/rest/v1/leads") && method === "POST") {
        return Response.json([{ id: "new", status: "pending", ...JSON.parse(String(init?.body)) }]);
      }
      if (url.includes("/rest/v1/leads") && method === "PATCH") {
        const patch = JSON.parse(String(init?.body)) as Record<string, unknown>;
        patches.push(patch);
        return Response.json([{ id: "new" }]);
      }
      throw new Error(`Unexpected request: ${method} ${url}`);
    };
    const res = await handleLeadPost(makeRequest(makePayload()), {
      env: { ...TEST_ENV, N8N_WEBHOOK_URL: undefined, N8N_WEBHOOK_SECRET: undefined },
      rateLimiter: new SlidingWindowRateLimiter(),
      fetchImpl: mockFetch,
    });
    expect(res.status).toBe(201);
    expect(((await res.json()) as { status: string }).status).toBe("pending_delivery");
    expect(patches).toEqual([
      { last_error: "N8N_WEBHOOK_URL or N8N_WEBHOOK_SECRET is not configured." },
    ]);
  });

  it("persists and atomically claims before forwarding to n8n with Idempotency-Key and retries", async () => {
    const calls: Array<{ url: string; method: string; headers: Headers; body?: string }> = [];
    let n8nCalls = 0;
    const campaign = { utm_source: "facebook", utm_medium: "paid_social", utm_campaign: "founding-clients" };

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

      if (url.includes("/rest/v1/n8n_processed_leads")) return Response.json([]);

      if (url.includes("/rest/v1/leads") && method === "POST") {
        const inserted = JSON.parse(body ?? "{}");
        return Response.json([
          {
            id: "lead-row-1",
            created_at: "2026-12-16T21:00:00.000Z",
            updated_at: "2026-12-16T21:00:00.000Z",
            retry_count: 0,
            max_retries: 5,
            ...inserted,
          },
        ]);
      }

      if (url.includes("/rest/v1/rpc/claim_lead_for_delivery")) {
        return Response.json([
          {
            id: "lead-row-1",
            submission_id: "22222222-2222-4222-8222-222222222222",
            source_page: "home",
            ...campaign,
            status: "processing",
            processing_started_at: "2026-12-16T21:00:00.000Z",
            retry_count: 0,
            first_name: "Alex",
            email: "alex@granitehvac.com",
            marketing_consent: true,
            sms_consent: true,
            consent_timestamp: "2026-12-16T21:00:00.000Z",
            consent_version: CONSENT_VERSION,
            consent_text: CONSENT_TEXT,
            created_at: "2026-12-16T21:00:00.000Z",
          },
        ]);
      }

      if (url.includes("/rest/v1/leads") && method === "PATCH") {
        return Response.json([{ submission_id: "22222222-2222-4222-8222-222222222222" }]);
      }

      if (url.includes("n8n.example.com")) {
        n8nCalls += 1;
        if (n8nCalls === 1) {
          return new Response("upstream timeout", { status: 503 });
        }
        return Response.json({ ok: true, completed: true, executionId: "exec-42" }, { status: 200 });
      }

      throw new Error(`Unexpected fetch URL: ${url}`);
    };

    const res = await handleLeadPost(makeRequest(makePayload(campaign)), {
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

    const supabasePostIdx = calls.findIndex(
      (c) => c.url.includes("/rest/v1/leads") && c.method === "POST",
    );
    const claimIdx = calls.findIndex((c) => c.url.includes("claim_lead_for_delivery"));
    const firstN8nIdx = calls.findIndex((c) => c.url.includes("n8n.example.com"));
    expect(supabasePostIdx).toBeGreaterThan(0);
    expect(claimIdx).toBeGreaterThan(supabasePostIdx);
    expect(firstN8nIdx).toBeGreaterThan(claimIdx);

    const inserted = JSON.parse(calls[supabasePostIdx].body ?? "{}");
    expect(inserted).toMatchObject(campaign);
    expect(inserted.consent_version).toBe(CONSENT_VERSION);
    expect(inserted.consent_text).toContain("SMS checkbox (checked):");
    expect(inserted.consent_text).toContain("Email marketing checkbox (checked):");
    expect(inserted.consent_text).toContain(SMS_CONSENT_TEXT);
    expect(inserted.consent_text).toContain(CONSENT_TEXT);
    expect(inserted.consent_text).toContain("missed-call text-back");
    expect(typeof inserted.consent_timestamp).toBe("string");

    expect(calls[firstN8nIdx].headers.get("X-IronInk-Webhook-Secret")).toBe("super-secret-n8n");
    expect(calls[firstN8nIdx].headers.get("Idempotency-Key")).toBe(
      "22222222-2222-4222-8222-222222222222",
    );
    const n8nBody = JSON.parse(calls[firstN8nIdx].body ?? "{}") as Record<string, unknown>;
    expect(n8nBody).toMatchObject(campaign);
    expect(n8nBody.submissionId).toBe("22222222-2222-4222-8222-222222222222");
    expect(n8nBody.firstName).toBe("Alex");
    expect(n8nBody.emailMarketingConsent).toBe(true);
    expect(n8nBody.smsConsent).toBe(true);
    expect(typeof n8nBody.message).toBe("string");
    expect(n8nCalls).toBe(2);
  });

  it("does NOT mark completed merely because n8n returned HTTP 2xx without completion ack", async () => {
    const patches: Array<Record<string, unknown>> = [];

    const mockFetch: typeof fetch = async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      const method = init?.method ?? "GET";

      if (url.includes("turnstile")) {
        return Response.json({ success: true, hostname: "localhost", action: "home_lead" });
      }
      if (url.includes("/rest/v1/n8n_processed_leads")) return Response.json([]);
      if (url.includes("/rest/v1/leads") && method === "POST") {
        return Response.json([{ id: "row-1", ...JSON.parse(String(init?.body ?? "{}")) }]);
      }
      if (url.includes("claim_lead_for_delivery")) {
        return Response.json([{ id: "row-1", submission_id: "22222222-2222-4222-8222-222222222222", retry_count: 0, processing_started_at: "2026-12-16T21:00:00.000Z" }]);
      }
      if (url.includes("/rest/v1/leads") && method === "PATCH") {
        patches.push(JSON.parse(String(init?.body ?? "{}")));
        return Response.json([{ submission_id: "22222222-2222-4222-8222-222222222222" }]);
      }
      if (url.includes("n8n.example.com")) {
        return Response.json({ ok: true, email1Sent: true }, { status: 200 });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    };

    const res = await handleLeadPost(makeRequest(makePayload()), {
      env: TEST_ENV,
      rateLimiter: new SlidingWindowRateLimiter({ limit: 5, windowMs: 60_000 }),
      fetchImpl: mockFetch,
    });

    expect(res.status).toBe(201);
    const json = (await res.json()) as { status: string };
    expect(json.status).toBe("processing");
    expect(patches.at(-1)?.status).toBe("processing");
  });

  it("rejects a duplicate submission_id whose contact details differ from the stored lead", async () => {
    let n8nCalls = 0;

    const mockFetch: typeof fetch = async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      const method = init?.method ?? "GET";

      if (url.includes("turnstile")) {
        return Response.json({ success: true, hostname: "localhost", action: "home_lead" });
      }
      if (url.includes("/rest/v1/leads") && method === "POST") {
        return Response.json([]);
      }
      if (url.includes("/rest/v1/leads") && method === "GET") {
        return Response.json([
          {
            id: "lead-row-1",
            submission_id: "22222222-2222-4222-8222-222222222222",
            status: "completed",
            source_page: "home",
            first_name: "Alex",
            last_name: "Rivera",
            email: "alex@granitehvac.com",
            phone: "(603) 555-0148",
            company: "Granite HVAC",
            trade_or_industry: null,
            monthly_missed_calls: null,
            message: null,
            audit_score: null,
            audit_breakdown: null,
            marketing_consent: true,
            sms_consent: true,
          },
        ]);
      }
      if (url.includes("n8n.example.com")) {
        n8nCalls += 1;
        return Response.json({ ok: true });
      }
      throw new Error(`Unexpected fetch: ${method} ${url}`);
    };

    const res = await handleLeadPost(
      makeRequest(makePayload({ email: "changed@granitehvac.com" })),
      {
        env: TEST_ENV,
        rateLimiter: new SlidingWindowRateLimiter({ limit: 5, windowMs: 60_000 }),
        fetchImpl: mockFetch,
      },
    );

    expect(res.status).toBe(409);
    const json = (await res.json()) as { ok: boolean; error: string };
    expect(json.ok).toBe(false);
    expect(json.error).toContain("submission ID");
    expect(n8nCalls).toBe(0);
  });

  it("allows idempotent duplicate retries when stored JSON fields have different key order", async () => {
    const existing = {
      id: "lead-row-1",
      submission_id: "22222222-2222-4222-8222-222222222222",
      status: "completed",
      source_page: "home",
      first_name: "Alex",
      last_name: "Rivera",
      email: "alex@granitehvac.com",
      phone: "(603) 555-0148",
      company: "Granite HVAC",
      trade_or_industry: null,
      monthly_missed_calls: null,
      message: null,
      audit_score: 72,
      audit_breakdown: [
        { finding: "Missed calls", maxScore: 25, score: 18, areaTitle: "Intake", areaId: "intake" },
      ],
      marketing_consent: true,
      sms_consent: true,
    };
    const mockFetch: typeof fetch = async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      const method = init?.method ?? "GET";
      if (url.includes("turnstile")) {
        return Response.json({ success: true, hostname: "localhost", action: "home_lead" });
      }
      if (url.includes("/rest/v1/leads") && method === "POST") return Response.json([]);
      if (url.includes("/rest/v1/leads") && method === "GET") return Response.json([existing]);
      throw new Error(`Unexpected fetch: ${method} ${url}`);
    };

    const res = await handleLeadPost(
      makeRequest(
        makePayload({
          audit_score: 72,
          audit_breakdown: [
            {
              areaId: "intake",
              areaTitle: "Intake",
              score: 18,
              maxScore: 25,
              finding: "Missed calls",
            },
          ],
        }),
      ),
      {
        env: TEST_ENV,
        rateLimiter: new SlidingWindowRateLimiter({ limit: 5, windowMs: 60_000 }),
        fetchImpl: mockFetch,
      },
    );

    expect(res.status).toBe(200);
    const json = (await res.json()) as { duplicate?: boolean };
    expect(json.duplicate).toBe(true);
  });

  it("treats an empty NODE_ENV as production for Turnstile secret validation", async () => {
    let fetchCalls = 0;

    const res = await handleLeadPost(makeRequest(makePayload()), {
      env: { ...TEST_ENV, NODE_ENV: "", TURNSTILE_SECRET: CLOUDFLARE_TEST_SECRET },
      rateLimiter: new SlidingWindowRateLimiter({ limit: 5, windowMs: 60_000 }),
      fetchImpl: async () => {
        fetchCalls += 1;
        return Response.json({ success: true, hostname: "example.com" });
      },
    });

    expect(res.status).toBe(403);
    expect(fetchCalls).toBe(0);
  });

  it("handles Supabase network exceptions explicitly without throwing", async () => {
    const mockFetch: typeof fetch = async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("turnstile")) {
        return Response.json({ success: true, hostname: "localhost", action: "home_lead" });
      }
      if (url.includes("/rest/v1/n8n_processed_leads")) return Response.json([]);
      throw new Error("Supabase connection refused");
    };

    const res = await handleLeadPost(makeRequest(makePayload()), {
      env: TEST_ENV,
      rateLimiter: new SlidingWindowRateLimiter({ limit: 5, windowMs: 60_000 }),
      fetchImpl: mockFetch,
    });

    expect(res.status).toBe(503);
  });

  it("handles duplicate submission_id idempotently without re-forwarding to n8n when completed", async () => {
    let n8nCalls = 0;

    const mockFetch: typeof fetch = async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      const method = init?.method ?? "GET";

      if (url.includes("turnstile")) {
        return Response.json({ success: true, hostname: "localhost", action: "home_lead" });
      }
      if (url.includes("/rest/v1/n8n_processed_leads")) return Response.json([]);
      if (url.includes("/rest/v1/leads") && method === "POST") {
        return Response.json([]);
      }
      if (url.includes("/rest/v1/leads") && method === "GET") {
        return Response.json([
          { id: "lead-row-1", submission_id: "22222222-2222-4222-8222-222222222222", status: "completed" },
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
    expect(json.duplicate).toBe(true);
    expect(n8nCalls).toBe(0);
  });

  it("does not call n8n when the pre-delivery processing PATCH fails", async () => {
    let n8nCalls = 0;

    const mockFetch: typeof fetch = async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      const method = init?.method ?? "GET";

      if (url.includes("turnstile")) {
        return Response.json({ success: true, hostname: "localhost", action: "home_lead" });
      }
      if (url.includes("/rest/v1/n8n_processed_leads")) return Response.json([]);
      if (url.includes("/rest/v1/leads") && method === "POST") {
        return Response.json([{ id: "row-2", ...JSON.parse(String(init?.body ?? "{}")) }]);
      }
      if (url.includes("claim_lead_for_delivery")) {
        return Response.json([{ id: "row-2", submission_id: "22222222-2222-4222-8222-222222222222", retry_count: 0, processing_started_at: "2026-12-16T21:00:00.000Z" }]);
      }
      if (url.includes("/rest/v1/leads") && method === "PATCH") {
        // Simulate PATCH-before-delivery failure (processing status cannot be persisted).
        return new Response("db busy", { status: 503 });
      }
      if (url.includes("n8n.example.com")) {
        n8nCalls += 1;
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
    const json = (await res.json()) as { ok: boolean; status: string; submission_id: string };
    expect(json).toEqual({
      ok: true,
      submission_id: "22222222-2222-4222-8222-222222222222",
      status: "queued_retry",
    });
    expect(n8nCalls).toBe(0);
  });

  it("schedules next_retry_at when n8n exhausts retries and the failed-status PATCH fails", async () => {
    const patches: Array<Record<string, unknown>> = [];
    let n8nCalls = 0;

    const mockFetch: typeof fetch = async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      const method = init?.method ?? "GET";

      if (url.includes("turnstile")) {
        return Response.json({ success: true, hostname: "localhost", action: "home_lead" });
      }
      if (url.includes("/rest/v1/n8n_processed_leads")) return Response.json([]);
      if (url.includes("/rest/v1/leads") && method === "POST") {
        return Response.json([{ id: "row-2", ...JSON.parse(String(init?.body ?? "{}")) }]);
      }
      if (url.includes("claim_lead_for_delivery")) {
        return Response.json([{ id: "row-2", submission_id: "22222222-2222-4222-8222-222222222222", retry_count: 0, processing_started_at: "2026-12-16T21:00:00.000Z" }]);
      }
      if (url.includes("/rest/v1/leads") && method === "PATCH") {
        const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
        patches.push(body);
        // Allow processing-attempt patches; fail the final failed-status persistence.
        if (body.status === "failed") {
          return new Response("db busy", { status: 503 });
        }
        return Response.json([{ submission_id: "22222222-2222-4222-8222-222222222222" }]);
      }
      if (url.includes("n8n.example.com")) {
        n8nCalls += 1;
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
    const json = (await res.json()) as { ok: boolean; status: string; submission_id: string };
    expect(json).toEqual({
      ok: true,
      submission_id: "22222222-2222-4222-8222-222222222222",
      status: "queued_retry",
    });
    expect(n8nCalls).toBe(3);
    const failedPatch = patches.find((p) => p.status === "failed");
    expect(failedPatch).toBeDefined();
    expect(typeof failedPatch?.next_retry_at).toBe("string");
  });

  it("rejects Turnstile test secret in production while allowing dummy response without action in local dev", async () => {
    const mockFetchNoAction: typeof fetch = async () =>
      Response.json({ success: true, hostname: "example.com" });

    const prodResult = await verifyTurnstileToken({
      token: "tok",
      secret: CLOUDFLARE_TEST_SECRET,
      expectedHostnames: new Set(["ironandinksystems.com"]),
      expectedAction: "home_lead",
      isProduction: true,
      fetchImpl: mockFetchNoAction,
    });
    expect(prodResult.ok).toBe(false);
    expect(prodResult.reason).toBe("test_secret_disallowed_in_production");

    const devResult = await verifyTurnstileToken({
      token: "tok",
      secret: CLOUDFLARE_TEST_SECRET,
      expectedHostnames: new Set(["localhost"]),
      expectedAction: "home_lead",
      isProduction: false,
      fetchImpl: mockFetchNoAction,
    });
    expect(devResult.ok).toBe(true);
  });

  it("enforces per-IP rate limiting with 429", async () => {
    const limiter = new SlidingWindowRateLimiter({ limit: 1, windowMs: 60_000 });
    const mockFetch: typeof fetch = async () => Response.json({ success: false });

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
  });

  it("omits Authorization Bearer header when using Supabase sb_secret_ key format", async () => {
    const supabaseHeaders: Headers[] = [];
    const mockFetch: typeof fetch = async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      const method = init?.method ?? "GET";

      if (url.includes("turnstile")) {
        return Response.json({ success: true, hostname: "localhost", action: "home_lead" });
      }
      if (url.includes("/rest/v1/")) {
        supabaseHeaders.push(new Headers(init?.headers));
        if (url.includes("check_rate_limit")) {
          return Response.json([{ allowed: true, remaining: 7, reset_at: "2026-12-18T05:00:00Z" }]);
        }
        if (url.includes("/rest/v1/leads") && method === "POST") {
          return Response.json([{ id: "row-sb", ...JSON.parse(String(init?.body ?? "{}")) }]);
        }
        if (url.includes("claim_lead_for_delivery")) {
          return Response.json([{ id: "row-sb", submission_id: "22222222-2222-4222-8222-222222222222", retry_count: 0, processing_started_at: "2026-12-16T21:00:00.000Z" }]);
        }
        if (method === "PATCH") return Response.json([{ submission_id: "22222222-2222-4222-8222-222222222222" }]);
        return Response.json([]);
      }
      if (url.includes("n8n.example.com")) {
        return Response.json({ ok: true, completed: true });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    };

    const res = await handleLeadPost(makeRequest(makePayload()), {
      env: { ...TEST_ENV, SUPABASE_SERVICE_ROLE_KEY: "sb_secret_test_key_123" },
      fetchImpl: mockFetch,
    });
    expect(res.status).toBe(201);
    expect(supabaseHeaders.length).toBeGreaterThan(0);
    for (const h of supabaseHeaders) {
      expect(h.get("apikey")).toBe("sb_secret_test_key_123");
      expect(h.get("Authorization")).toBeNull();
    }
  });
});

describe("POST /api/lead/retry", () => {
  it("requires dedicated CRON_SECRET without falling back to N8N_WEBHOOK_SECRET", async () => {
    const missingCron = await handleLeadRetryPost(
      new Request("https://ironandinksystems.com/api/lead/retry", {
        method: "POST",
        headers: { Authorization: "Bearer super-secret-n8n" },
      }),
      { env: { ...TEST_ENV, CRON_SECRET: undefined } },
    );
    expect(missingCron.status).toBe(503);

    const wrongSecret = await handleLeadRetryPost(
      new Request("https://ironandinksystems.com/api/lead/retry", {
        method: "POST",
        headers: { Authorization: "Bearer super-secret-n8n" },
      }),
      { env: { ...TEST_ENV, CRON_SECRET: "dedicated-cron-secret" } },
    );
    expect(wrongSecret.status).toBe(401);
  });

  it("enforces max_retries ceiling and durably recovers due/stale leads", async () => {
    const unauth = await handleLeadRetryPost(
      new Request("https://ironandinksystems.com/api/lead/retry", { method: "POST" }),
      { env: { ...TEST_ENV, CRON_SECRET: "dedicated-cron-secret" } },
    );
    expect(unauth.status).toBe(401);

    let claimCalls = 0;
    const patches: Array<Record<string, unknown>> = [];
    const mockFetch: typeof fetch = async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      const method = init?.method ?? "GET";

      if (url.includes("/rest/v1/n8n_processed_leads")) {
        return Response.json([]);
      }
      if (url.includes("claim_acknowledged_leads_for_reconciliation")) {
        return Response.json([]);
      }
      if (url.includes("claim_due_leads")) {
        const rows = [
          {
            id: "row-due-1",
            submission_id: "33333333-3333-4333-8333-333333333333",
            source_page: "demo",
            retry_count: 1,
            processing_started_at: "2026-12-16T21:00:00.000Z",
            max_retries: 5,
            first_name: "Sam",
            email: "sam@example.com",
            marketing_consent: false,
            sms_consent: false,
            consent_timestamp: "2026-12-16T21:00:00.000Z",
            consent_version: CONSENT_VERSION,
            consent_text: CONSENT_TEXT,
            created_at: "2026-12-16T21:00:00.000Z",
          },
          {
            id: "row-exhausted",
            submission_id: "44444444-4444-4444-8444-444444444444",
            source_page: "home",
            retry_count: 5,
            processing_started_at: "2026-12-16T21:00:00.000Z",
            max_retries: 5,
            first_name: "Max",
            email: "max@example.com",
            marketing_consent: false,
            sms_consent: false,
            consent_timestamp: "2026-12-16T21:00:00.000Z",
            consent_version: CONSENT_VERSION,
            consent_text: CONSENT_TEXT,
            created_at: "2026-12-16T21:00:00.000Z",
          },
        ];
        const next = rows[claimCalls++];
        return Response.json(next ? [next] : []);
      }
      if (url.includes("/rest/v1/leads") && method === "PATCH") {
        patches.push(JSON.parse(String(init?.body ?? "{}")));
        return Response.json([{ submission_id: "33333333-3333-4333-8333-333333333333" }]);
      }
      if (url.includes("n8n.example.com")) {
        return Response.json({ ok: true, completed: true });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    };

    const res = await handleLeadRetryPost(
      new Request("https://ironandinksystems.com/api/lead/retry", {
        method: "POST",
        headers: { Authorization: "Bearer dedicated-cron-secret" },
      }),
      {
        env: { ...TEST_ENV, CRON_SECRET: "dedicated-cron-secret" },
        fetchImpl: mockFetch,
        sleepImpl: async () => {},
      },
    );

    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      ok: boolean;
      claimedCount: number;
      results: Array<{ deliveryState: string; attempts: number }>;
    };
    expect(json.ok).toBe(true);
    expect(json.claimedCount).toBe(2);
    expect(json.results[0]?.deliveryState).toBe("completed");
    expect(json.results[1]?.deliveryState).toBe("failed");
    expect(json.results[1]?.attempts).toBe(0);
  });
});
