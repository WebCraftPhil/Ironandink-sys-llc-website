import { deliverClaimedLead } from "@/lib/lead-delivery";
import { claimAcknowledgedLeadsForReconciliation, claimDueLeads, type SupabaseConfig } from "@/lib/supabase";
import type { LeadRouteEnv } from "../route";

export interface RetryRouteDeps {
  env?: LeadRouteEnv & { CRON_SECRET?: string };
  fetchImpl?: typeof fetch;
  sleepImpl?: (ms: number) => Promise<void>;
}

function constantTimeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function readWorkerEnv(): Promise<Record<string, string | undefined>> {
  try {
    const mod = await import("cloudflare:workers");
    const env = (mod as unknown as { env?: Record<string, string | undefined> }).env;
    return env ?? {};
  } catch {
    return {};
  }
}

export async function handleLeadRetryPost(
  req: Request,
  deps: RetryRouteDeps = {},
): Promise<Response> {
  const fetchImpl = deps.fetchImpl ?? fetch;
  const workerEnv = deps.env ? undefined : await readWorkerEnv();
  const supabaseUrl = deps.env?.SUPABASE_URL ?? workerEnv?.SUPABASE_URL ?? process.env.SUPABASE_URL;
  const supabaseKey =
    deps.env?.SUPABASE_SERVICE_ROLE_KEY ??
    workerEnv?.SUPABASE_SERVICE_ROLE_KEY ??
    process.env.SUPABASE_SERVICE_ROLE_KEY;
  const webhookUrl = deps.env?.N8N_WEBHOOK_URL ?? workerEnv?.N8N_WEBHOOK_URL ?? process.env.N8N_WEBHOOK_URL;
  const authHeader =
    deps.env?.N8N_WEBHOOK_AUTH_HEADER ??
    workerEnv?.N8N_WEBHOOK_AUTH_HEADER ??
    process.env.N8N_WEBHOOK_AUTH_HEADER ??
    "X-IronInk-Webhook-Secret";
  const webhookSecret =
    deps.env?.N8N_WEBHOOK_SECRET ?? workerEnv?.N8N_WEBHOOK_SECRET ?? process.env.N8N_WEBHOOK_SECRET;
  const cronSecret =
    deps.env?.CRON_SECRET ?? workerEnv?.CRON_SECRET ?? process.env.CRON_SECRET;

  if (!cronSecret) {
    return Response.json(
      { ok: false, error: "CRON_SECRET is not configured." },
      { status: 503 },
    );
  }

  const bearer = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const headerSecret = req.headers.get("x-ironink-cron-secret") ?? "";
  const provided = bearer || headerSecret;

  if (!provided || !constantTimeEquals(provided, cronSecret)) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  if (!supabaseUrl || !supabaseKey || !webhookUrl || !webhookSecret) {
    return Response.json(
      { ok: false, error: "Missing Supabase or n8n configuration." },
      { status: 503 },
    );
  }

  const supabaseConfig: SupabaseConfig = {
    url: supabaseUrl,
    serviceRoleKey: supabaseKey,
    fetchImpl,
  };

  const results = [];
  for (let i = 0; i < 10; i += 1) {
    const acknowledged = await claimAcknowledgedLeadsForReconciliation(supabaseConfig, 1, 120);
    if (!acknowledged.ok) {
      return Response.json({ ok: false, error: acknowledged.error }, { status: 503 });
    }
    const lead = acknowledged.leads[0];
    if (!lead) break;
    const res = await deliverClaimedLead({
      supabaseConfig,
      lead,
      webhookUrl,
      authHeader,
      authSecret: webhookSecret,
      fetchImpl,
      sleepImpl: deps.sleepImpl,
    });
    results.push({
      submission_id: lead.submission_id,
      deliveryState: res.deliveryState,
      attempts: res.attempts,
      reconciled: res.deliveryState === "completed",
      statusUpdateFailed: res.statusUpdateFailed ?? false,
    });
  }
  const claimed = await claimDueLeads(supabaseConfig, 1, 120);
  if (!claimed.ok) {
    return Response.json({ ok: false, error: claimed.error }, { status: 503 });
  }
  for (let i = 0; i < 10; i += 1) {
    const lead = claimed.leads[i];
    if (!lead) break;
    const res = await deliverClaimedLead({
      supabaseConfig,
      lead,
      webhookUrl,
      authHeader,
      authSecret: webhookSecret,
      fetchImpl,
      sleepImpl: deps.sleepImpl,
    });
    results.push({
      submission_id: lead.submission_id,
      deliveryState: res.deliveryState,
      attempts: res.attempts,
      statusUpdateFailed: res.statusUpdateFailed ?? false,
    });
    if (i < 9) {
      const next = await claimDueLeads(supabaseConfig, 1, 120);
      if (!next.ok) {
        return Response.json({ ok: false, error: next.error }, { status: 503 });
      }
      claimed.leads.push(...next.leads);
    }
  }

  return Response.json({
    ok: true,
    claimedCount: results.length,
    results,
  });
}

export async function POST(req: Request): Promise<Response> {
  return handleLeadRetryPost(req);
}
