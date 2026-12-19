import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { claimLeadForDelivery, updateLeadStatus } from "@/lib/supabase";

describe("updateLeadStatus claim ownership", () => {
  it("treats a conditional update affecting zero rows as lost ownership", async () => {
    let requestUrl = "";
    const result = await updateLeadStatus(
      {
        url: "https://example.supabase.co",
        serviceRoleKey: "test-key",
        fetchImpl: (async (input, init) => {
          requestUrl = String(input);
          expect(new Headers(init?.headers).get("Prefer")).toBe("return=representation");
          return Response.json([]);
        }) as typeof fetch,
      },
      "11111111-1111-4111-8111-111111111111",
      { status: "processing" },
      { processingStartedAt: "2026-12-18T12:00:00.000Z" },
    );
    expect(requestUrl).toContain("processing_started_at=eq.");
    expect(result).toEqual({
      ok: false,
      error: "Lead claim ownership was lost before status update.",
    });
  });
});

describe("atomic delivery claims", () => {
  it("allows only one concurrent request to own the lead", async () => {
    let claimed = false;
    const fetchImpl: typeof fetch = async () => {
      if (claimed) return Response.json([]);
      claimed = true;
      return Response.json([{
        id: "lead-row",
        submission_id: "11111111-1111-4111-8111-111111111111",
        status: "processing",
        processing_started_at: "2026-12-18T12:00:00.000Z",
      }]);
    };
    const config = {
      url: "https://example.supabase.co",
      serviceRoleKey: "test-key",
      fetchImpl,
    };
    const results = await Promise.all([
      claimLeadForDelivery(config, "11111111-1111-4111-8111-111111111111"),
      claimLeadForDelivery(config, "11111111-1111-4111-8111-111111111111"),
    ]);
    expect(results.filter((result) => result.ok && result.claimed)).toHaveLength(1);
    expect(results.filter((result) => result.ok && !result.claimed)).toHaveLength(1);
  });
});

const databaseTestUrl = process.env.SUPABASE_TEST_URL?.trim();
const databaseTestKey = process.env.SUPABASE_TEST_SERVICE_ROLE_KEY?.trim();
const hasDatabaseTestConfig = Boolean(databaseTestUrl && databaseTestKey);
const describeWithDatabase = hasDatabaseTestConfig ? describe : describe.skip;

function buildDatabaseTestHeaders(
  serviceRoleKey: string,
  extra?: Record<string, string>,
): Record<string, string> {
  const isSecretKeyFormat = serviceRoleKey.startsWith("sb_secret_");
  return {
    "Content-Type": "application/json",
    apikey: serviceRoleKey,
    ...(isSecretKeyFormat ? {} : { Authorization: `Bearer ${serviceRoleKey}` }),
    ...extra,
  };
}

// Opt-in integration coverage: set SUPABASE_TEST_URL and
// SUPABASE_TEST_SERVICE_ROLE_KEY against a dedicated, migrated test project.
// Each run inserts a unique lead row, so reset/truncate the test project periodically.
describeWithDatabase("atomic delivery claims against the database", () => {
  it("allows exactly one concurrent RPC call to claim the same pending lead", async () => {
    const url = databaseTestUrl!;
    const serviceRoleKey = databaseTestKey!;
    const baseUrl = url.replace(/\/+$/, "");
    const submissionId = randomUUID();

    const insertResponse = await fetch(`${baseUrl}/rest/v1/leads?on_conflict=submission_id`, {
      method: "POST",
      headers: buildDatabaseTestHeaders(serviceRoleKey, {
        Prefer: "resolution=ignore-duplicates,return=representation",
      }),
      body: JSON.stringify({
        submission_id: submissionId,
        source_page: "home",
        status: "pending",
        retry_count: 0,
        first_name: "Database",
        email: "database-test@example.com",
        marketing_consent: false,
        sms_consent: false,
        consent_version: "test",
        consent_text: "Database-backed claim test",
      }),
    });

    if (!insertResponse.ok) {
      throw new Error(
        `Failed to seed lead for database claim test (${insertResponse.status}): ${await insertResponse
          .text()
          .catch(() => "")}`,
      );
    }

    const config = { url, serviceRoleKey };
    const results = await Promise.all(
      Array.from({ length: 5 }, () => claimLeadForDelivery(config, submissionId)),
    );

    expect(results.every((result) => result.ok)).toBe(true);
    expect(results.filter((result) => result.ok && result.claimed)).toHaveLength(1);
    expect(results.filter((result) => result.ok && !result.claimed)).toHaveLength(4);
  });
});

describe("migration 0008 claim guards", () => {
  it("excludes completed downstream ledger rows from every normal claim path", () => {
    const sql = readFileSync("supabase/migrations/0008_preserve_downstream_claims_and_reconciliation.sql", "utf8");
    const deliveryFunction = sql
      .split("create or replace function public.claim_lead_for_delivery")[1]
      .split("create or replace function public.claim_due_leads")[0];
    const deliveryClaim = deliveryFunction.slice(
      deliveryFunction.lastIndexOf("returning id"),
    );
    const dueFunction = sql
      .split("create or replace function public.claim_due_leads")[1]
      .split("revoke all on function public.claim_lead_for_delivery")[0];
    const dueClaim = dueFunction.slice(dueFunction.indexOf("candidates as ("));
    expect(deliveryClaim).toMatch(/not exists\s*\([\s\S]*n\.completed_at is not null/i);
    expect(deliveryClaim).toMatch(/and n8n_forwarded_at is null\s+and \(/i);
    expect(dueClaim).toMatch(/not exists\s*\([\s\S]*n\.completed_at is not null/i);
    expect(dueClaim).toMatch(/and n8n_forwarded_at is null\s+and \(/i);
    // Terminal reconciliation leases must not be eligible for normal redelivery.
    expect(deliveryClaim).toMatch(/retry_count < max_retries\s+and terminal_failure = false\s+and n8n_forwarded_at is null/i);
    expect(dueClaim).toMatch(/retry_count < max_retries\s+and terminal_failure = false\s+and n8n_forwarded_at is null/i);
    // Exhausted stale rows with any downstream ledger row (even unfinished) remain
    // eligible for reconciliation instead of being terminalized.
    const deliveryExhaustion = deliveryFunction.slice(
      0,
      deliveryFunction.lastIndexOf("returning id"),
    );
    const dueExhaustion = dueFunction.slice(0, dueFunction.indexOf("candidates as ("));
    expect(deliveryExhaustion).not.toMatch(/n\.completed_at/i);
    expect(dueExhaustion).not.toMatch(/n\.completed_at/i);
    expect(deliveryExhaustion).toMatch(/not exists\s*\([\s\S]*n\.submission_id = public\.leads\.submission_id\s*\)/i);
    expect(dueExhaustion).toMatch(/not exists\s*\([\s\S]*n\.submission_id = public\.leads\.submission_id\s*\)/i);
  });

  it("leases completed ledger rows regardless of website status for reconciliation", () => {
    const sql = readFileSync("supabase/migrations/0008_preserve_downstream_claims_and_reconciliation.sql", "utf8");
    const ackClaim = sql.split("create or replace function public.claim_acknowledged_leads_for_reconciliation")[1].split("CREATE OR REPLACE FUNCTION public.claim_n8n_execution")[0];
    expect(ackClaim).toMatch(/status in \('pending', 'failed'\)/);
    expect(ackClaim).toMatch(/n\.completed_at is not null/i);
    expect(ackClaim).toMatch(/n\.claimed_at < now\(\) - make_interval/i);
    // Failed rows wait until their scheduled retry time so an older row cannot
    // starve newer eligible work in a limit-1 reconciliation claim loop.
    expect(ackClaim).toMatch(/status <> 'failed'\s+or next_retry_at is null\s+or next_retry_at <= now\(\)/i);
    // A leased pending/failed row must become processing atomically so
    // a second reconciliation request cannot immediately reclaim it.
    expect(ackClaim).toMatch(/update public\.leads l\s+set status = 'processing',\s+processing_started_at = now\(\)/i);
    expect(ackClaim).toMatch(/status = 'processing'[\s\S]*processing_started_at < now\(\) - make_interval/i);
  });
});
