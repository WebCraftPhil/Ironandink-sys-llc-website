import { describe, expect, it } from "vitest";
import { deliverClaimedLead } from "@/lib/lead-delivery";
import type { LeadRecordRow } from "@/lib/supabase";

const lead = (overrides: Partial<LeadRecordRow> = {}): LeadRecordRow => ({
  id: "lead-row",
  submission_id: "11111111-1111-4111-8111-111111111111",
  source_page: "home",
  status: "processing",
  retry_count: 0,
  first_name: "Alex",
  email: "alex@example.com",
  marketing_consent: false,
  sms_consent: false,
  consent_timestamp: "2026-12-18T12:00:00.000Z",
  consent_version: "v1",
  consent_text: "Consent",
  last_attempt_at: null,
  last_error: null,
  next_retry_at: null,
  processing_started_at: "2026-12-18T12:00:00.000Z",
  max_retries: 5,
  n8n_execution_id: null,
  n8n_response_status: null,
  n8n_forwarded_at: null,
  terminal_failure: false,
  created_at: "2026-12-18T12:00:00.000Z",
  updated_at: "2026-12-18T12:00:00.000Z",
  ...overrides,
});

const config = { url: "https://example.supabase.co", serviceRoleKey: "test-key" };

describe("deliverClaimedLead", () => {
  it("reserves an attempt before POST and stops if the claim owner update affects zero rows", async () => {
    let n8nCalls = 0;
    let reservedCount: unknown;
    const result = await deliverClaimedLead({
      supabaseConfig: {
        ...config,
        fetchImpl: (async (input, init) => {
          if (String(input).includes("n8n_processed_leads")) return Response.json([]);
          if (String(input).includes("/rest/v1/leads?")) {
            reservedCount = JSON.parse(String(init?.body)).retry_count;
            return Response.json([]);
          }
          throw new Error("Unexpected request");
        }) as typeof fetch,
      },
      lead: lead(),
      webhookUrl: "https://n8n.example.com/hook",
      authHeader: "X-Test",
      authSecret: "secret",
      fetchImpl: (async () => {
        n8nCalls += 1;
        return Response.json({ completed: true });
      }) as typeof fetch,
    });
    expect(reservedCount).toBe(1);
    expect(n8nCalls).toBe(0);
    expect(result.statusUpdateFailed).toBe(true);
  });

  it("persists a non-retryable webhook response as terminal", async () => {
    const patches: Array<Record<string, unknown>> = [];
    await deliverClaimedLead({
      supabaseConfig: {
        ...config,
        fetchImpl: (async (input, init) => {
          if (String(input).includes("n8n_processed_leads")) return Response.json([]);
          patches.push(JSON.parse(String(init?.body)));
          return Response.json([{ submission_id: lead().submission_id }]);
        }) as typeof fetch,
      },
      lead: lead(),
      webhookUrl: "https://n8n.example.com/hook",
      authHeader: "X-Test",
      authSecret: "secret",
      fetchImpl: (async () => new Response("invalid payload", { status: 400 })) as typeof fetch,
    });
    expect(patches[0]?.retry_count).toBe(1);
    expect(patches.at(-1)?.terminal_failure).toBe(true);
    expect(patches.at(-1)?.next_retry_at).toBeNull();
  });

  it("reconciles downstream completion after a lost acknowledgment write without reposting", async () => {
    let postCount = 0;
    let patchCount = 0;
    const first = await deliverClaimedLead({
      supabaseConfig: {
        ...config,
        fetchImpl: (async (input, init) => {
          if (String(input).includes("n8n_processed_leads")) return Response.json([]);
          if (init?.method === "PATCH") {
            patchCount += 1;
            if (patchCount >= 2) return new Response("write failed", { status: 503 });
            return Response.json([{ submission_id: lead().submission_id }]);
          }
          throw new Error("Unexpected request");
        }) as typeof fetch,
      },
      lead: lead(),
      webhookUrl: "https://n8n.example.com/hook",
      authHeader: "X-Test",
      authSecret: "secret",
      fetchImpl: (async () => {
        postCount += 1;
        return Response.json({ ok: true });
      }) as typeof fetch,
    });
    expect(first.deliveryState).toBe("processing");
    expect(first.statusUpdateFailed).toBe(true);

    const recovered = await deliverClaimedLead({
      supabaseConfig: {
        ...config,
        fetchImpl: (async (input, init) => {
          if (String(input).includes("/rest/v1/n8n_processed_leads")) {
            return Response.json([{
              submission_id: lead().submission_id,
              execution_id: "exec-1",
              claimed_at: "2026-12-18T12:01:00.000Z",
              completed_at: "2026-12-18T12:02:00.000Z",
            }]);
          }
          if (init?.method === "PATCH") return Response.json([{ submission_id: lead().submission_id }]);
          throw new Error("Unexpected request");
        }) as typeof fetch,
      },
      lead: lead({ retry_count: 1 }),
      webhookUrl: "https://n8n.example.com/hook",
      authHeader: "X-Test",
      authSecret: "secret",
      fetchImpl: (async () => {
        postCount += 1;
        return Response.json({ completed: true });
      }) as typeof fetch,
    });
    expect(recovered.deliveryState).toBe("completed");
    expect(postCount).toBe(1);
  });

  it("checks the durable ledger again before a retry in the same invocation", async () => {
    let postCount = 0;
    let ledgerLookups = 0;
    let ledgerClaimed = false;
    const result = await deliverClaimedLead({
      supabaseConfig: {
        ...config,
        fetchImpl: (async (input, init) => {
          if (String(input).includes("n8n_processed_leads")) {
            ledgerLookups += 1;
            return Response.json(ledgerClaimed ? [{
              submission_id: lead().submission_id,
              execution_id: "active-exec",
              claimed_at: new Date().toISOString(),
              completed_at: null,
            }] : []);
          }
          if (init?.method === "PATCH") return Response.json([{ submission_id: lead().submission_id }]);
          throw new Error("Unexpected request");
        }) as typeof fetch,
      },
      lead: lead({ max_retries: 3 }),
      webhookUrl: "https://n8n.example.com/hook",
      authHeader: "X-Test",
      authSecret: "secret",
      sleepImpl: async () => {},
      fetchImpl: (async () => {
        postCount += 1;
        ledgerClaimed = true;
        return new Response("temporary failure", { status: 503 });
      }) as typeof fetch,
    });
    expect(result.deliveryState).toBe("processing");
    expect(result.attempts).toBe(0);
    expect(postCount).toBe(1);
    expect(ledgerLookups).toBe(2);
  });

  it("suppresses POST for a stale unfinished downstream claim and preserves reconciliation", async () => {
    let postCount = 0;
    let patchCount = 0;
    let finalPatch: Record<string, unknown> | undefined;
    const result = await deliverClaimedLead({
      supabaseConfig: {
        ...config,
        fetchImpl: (async (input, init) => {
          if (String(input).includes("n8n_processed_leads")) {
            return Response.json([{
              submission_id: lead().submission_id,
              execution_id: "old-exec",
              claimed_at: "2020-01-01T00:00:00.000Z",
              completed_at: null,
            }]);
          }
          if (init?.method === "PATCH") {
            patchCount += 1;
            finalPatch = JSON.parse(String(init.body)) as Record<string, unknown>;
            return Response.json([{ submission_id: lead().submission_id }]);
          }
          throw new Error("Unexpected request");
        }) as typeof fetch,
      },
      lead: lead(),
      webhookUrl: "https://n8n.example.com/hook",
      authHeader: "X-Test",
      authSecret: "secret",
      fetchImpl: (async () => {
        postCount += 1;
        return Response.json({ completed: true, executionId: "new-exec" });
      }) as typeof fetch,
    });
    expect(result.deliveryState).toBe("processing");
    expect(result.ok).toBe(true);
    expect(postCount).toBe(0);
    expect(patchCount).toBe(1);
    expect(finalPatch?.status).toBe("processing");
    expect(finalPatch?.terminal_failure).toBeUndefined();
    expect(typeof finalPatch?.processing_started_at).toBe("string");
  });

  it("reconciles a terminal website attempt from completed ledger without a POST", async () => {
    let postCount = 0;
    let finalPatch: Record<string, unknown> | undefined;
    const result = await deliverClaimedLead({
      supabaseConfig: {
        ...config,
        fetchImpl: (async (input, init) => {
          if (String(input).includes("n8n_processed_leads")) {
            return Response.json([{
              submission_id: lead().submission_id,
              execution_id: "exec-done",
              claimed_at: "2026-12-18T12:00:00.000Z",
              completed_at: "2026-12-18T12:05:00.000Z",
            }]);
          }
          if (init?.method === "PATCH") {
            finalPatch = JSON.parse(String(init.body));
            return Response.json([{ submission_id: lead().submission_id }]);
          }
          throw new Error("Unexpected request");
        }) as typeof fetch,
      },
      lead: lead({ retry_count: 5, max_retries: 5, terminal_failure: true }),
      webhookUrl: "https://n8n.example.com/hook",
      authHeader: "X-Test",
      authSecret: "secret",
      fetchImpl: (async () => {
        postCount += 1;
        return Response.json({ completed: true });
      }) as typeof fetch,
    });
    expect(result.deliveryState).toBe("completed");
    expect(postCount).toBe(0);
    expect(finalPatch?.status).toBe("completed");
    expect(finalPatch?.terminal_failure).toBe(false);
  });
});
