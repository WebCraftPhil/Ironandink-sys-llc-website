import { CONSENT_TEXT, CONSENT_VERSION } from "@/lib/constants";
import { deliverClaimedLead } from "@/lib/lead-delivery";
import { validateLeadPayload } from "@/lib/lead-schema";
import {
  type CloudflareRateLimitBinding,
  CloudflareRateLimiter,
  extractClientIp,
  leadRateLimiter,
  type RateLimiter,
  SupabaseRateLimiter,
} from "@/lib/rate-limit";
import {
  claimLeadForDelivery,
  insertLeadIdempotent,
  type SupabaseConfig,
  updateLeadStatus,
} from "@/lib/supabase";
import { parseAllowedHostnames, verifyTurnstileToken } from "@/lib/turnstile";

export interface LeadRouteEnv {
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  N8N_WEBHOOK_URL?: string;
  N8N_WEBHOOK_AUTH_HEADER?: string;
  N8N_WEBHOOK_SECRET?: string;
  TURNSTILE_SECRET?: string;
  TURNSTILE_HOSTNAMES?: string;
  NODE_ENV?: string;
}

export interface LeadRouteDeps {
  env?: LeadRouteEnv;
  rateLimiter?: RateLimiter;
  rateLimitBinding?: CloudflareRateLimitBinding;
  fetchImpl?: typeof fetch;
  sleepImpl?: (ms: number) => Promise<void>;
}

const ALLOWED_ACTIONS = new Set([
  "lead_capture",
  "home_lead",
  "demo_lead",
  "audit_lead",
]);

function readEnv(override?: LeadRouteEnv): LeadRouteEnv {
  return {
    SUPABASE_URL: override?.SUPABASE_URL ?? process.env.SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY:
      override?.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY,
    N8N_WEBHOOK_URL: override?.N8N_WEBHOOK_URL ?? process.env.N8N_WEBHOOK_URL,
    N8N_WEBHOOK_AUTH_HEADER:
      override?.N8N_WEBHOOK_AUTH_HEADER ??
      process.env.N8N_WEBHOOK_AUTH_HEADER ??
      "X-IronInk-Webhook-Secret",
    N8N_WEBHOOK_SECRET: override?.N8N_WEBHOOK_SECRET ?? process.env.N8N_WEBHOOK_SECRET,
    TURNSTILE_SECRET: override?.TURNSTILE_SECRET ?? process.env.TURNSTILE_SECRET,
    TURNSTILE_HOSTNAMES: override?.TURNSTILE_HOSTNAMES ?? process.env.TURNSTILE_HOSTNAMES,
    NODE_ENV: override?.NODE_ENV ?? process.env.NODE_ENV,
  };
}

function resolveRateLimiter(
  env: LeadRouteEnv,
  deps: LeadRouteDeps,
  fetchImpl: typeof fetch,
): RateLimiter {
  if (deps.rateLimiter) return deps.rateLimiter;
  if (deps.rateLimitBinding) return new CloudflareRateLimiter(deps.rateLimitBinding);
  if (env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY) {
    return new SupabaseRateLimiter({
      url: env.SUPABASE_URL,
      serviceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY,
      limit: 8,
      windowSeconds: 600,
      fetchImpl,
      fallback: leadRateLimiter,
    });
  }
  return leadRateLimiter;
}

export async function handleLeadPost(
  req: Request,
  deps: LeadRouteDeps = {},
): Promise<Response> {
  const env = readEnv(deps.env);
  const fetchImpl = deps.fetchImpl ?? fetch;
  const limiter = resolveRateLimiter(env, deps, fetchImpl);

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return Response.json(
      { ok: false, error: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  const validation = validateLeadPayload(rawBody);
  if (!validation.ok) {
    return Response.json(
      {
        ok: false,
        error: validation.message,
        ...(validation.fieldErrors ? { fieldErrors: validation.fieldErrors } : {}),
      },
      { status: 400 },
    );
  }

  const clientIp = extractClientIp(req.headers);
  const rate = await limiter.check(clientIp);
  if (!rate.allowed) {
    const retryAfterSec = Math.max(1, Math.ceil((rate.resetAt - Date.now()) / 1000));
    return Response.json(
      {
        ok: false,
        error: "Too many submissions from this IP. Please wait a few minutes and try again.",
      },
      {
        status: 429,
        headers: { "Retry-After": String(retryAfterSec) },
      },
    );
  }

  const leadInput = validation.data;
  const expectedAction =
    leadInput.turnstile_action && ALLOWED_ACTIONS.has(leadInput.turnstile_action)
      ? leadInput.turnstile_action
      : "lead_capture";

  const expectedHostnames = parseAllowedHostnames(env.TURNSTILE_HOSTNAMES);
  const turnstile = await verifyTurnstileToken({
    token: leadInput.turnstile_token,
    secret: env.TURNSTILE_SECRET ?? "",
    expectedHostnames,
    expectedAction,
    remoteIp: clientIp,
    isProduction: env.NODE_ENV === "production",
    fetchImpl,
  });

  if (!turnstile.ok) {
    return Response.json(
      {
        ok: false,
        error: "Human verification failed. Please complete the Turnstile check and try again.",
      },
      { status: 403 },
    );
  }

  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    return Response.json(
      {
        ok: false,
        error: "Lead storage is not configured. Please call (603) 691-1742.",
      },
      { status: 503 },
    );
  }

  const supabaseConfig: SupabaseConfig = {
    url: env.SUPABASE_URL,
    serviceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY,
    fetchImpl,
  };

  const consentTimestamp = new Date().toISOString();
  const insertResult = await insertLeadIdempotent(supabaseConfig, {
    submission_id: leadInput.submission_id,
    source_page: leadInput.source_page,
    status: "pending",
    retry_count: 0,
    first_name: leadInput.first_name,
    last_name: leadInput.last_name,
    email: leadInput.email,
    phone: leadInput.phone,
    company: leadInput.company,
    trade_or_industry: leadInput.trade_or_industry,
    monthly_missed_calls: leadInput.monthly_missed_calls,
    message: leadInput.message,
    audit_score: leadInput.audit_score,
    audit_breakdown: leadInput.audit_breakdown,
    marketing_consent: leadInput.marketing_consent,
    sms_consent: leadInput.sms_consent,
    consent_timestamp: consentTimestamp,
    consent_version: CONSENT_VERSION,
    consent_text: CONSENT_TEXT,
    ip_address: clientIp !== "unknown" ? clientIp : undefined,
    user_agent: req.headers.get("user-agent")?.slice(0, 300) ?? undefined,
    utm_source: leadInput.utm_source,
    utm_medium: leadInput.utm_medium,
    utm_campaign: leadInput.utm_campaign,
  });

  if (!insertResult.ok) {
    console.error(
      JSON.stringify({
        event: "supabase_insert_failed",
        submission_id: leadInput.submission_id,
        error: insertResult.error,
      }),
    );
    return Response.json(
      {
        ok: false,
        error: "We could not save your request right now. Please call (603) 691-1742.",
      },
      { status: 503 },
    );
  }

  if (insertResult.duplicate) {
    return Response.json(
      {
        ok: true,
        duplicate: true,
        submission_id: leadInput.submission_id,
        status: insertResult.lead?.status ?? "processing",
      },
      { status: 200 },
    );
  }

  if (!env.N8N_WEBHOOK_URL || !env.N8N_WEBHOOK_SECRET) {
    const patchRes = await updateLeadStatus(supabaseConfig, leadInput.submission_id, {
      status: "failed",
      last_attempt_at: new Date().toISOString(),
      last_error: "N8N_WEBHOOK_URL or N8N_WEBHOOK_SECRET is not configured.",
      next_retry_at: new Date(Date.now() + 60_000).toISOString(),
    });
    if (!patchRes.ok) {
      console.error(
        JSON.stringify({
          event: "supabase_status_update_failed",
          submission_id: leadInput.submission_id,
          error: patchRes.error,
        }),
      );
    }

    return Response.json(
      {
        ok: true,
        submission_id: leadInput.submission_id,
        status: "pending_delivery",
      },
      { status: 201 },
    );
  }

  const claimResult = await claimLeadForDelivery(supabaseConfig, leadInput.submission_id);
  if (!claimResult.ok) {
    console.error(
      JSON.stringify({
        event: "supabase_claim_failed",
        submission_id: leadInput.submission_id,
        error: claimResult.error,
      }),
    );
    return Response.json(
      {
        ok: true,
        submission_id: leadInput.submission_id,
        status: "queued_retry",
      },
      { status: 201 },
    );
  }

  if (!claimResult.claimed) {
    return Response.json(
      {
        ok: true,
        duplicate: true,
        submission_id: leadInput.submission_id,
        status: "processing",
      },
      { status: 200 },
    );
  }

  const forwardResult = await deliverClaimedLead({
    supabaseConfig,
    lead: claimResult.lead,
    webhookUrl: env.N8N_WEBHOOK_URL,
    authHeader: env.N8N_WEBHOOK_AUTH_HEADER ?? "X-IronInk-Webhook-Secret",
    authSecret: env.N8N_WEBHOOK_SECRET,
    fetchImpl,
    sleepImpl: deps.sleepImpl,
  });

  return Response.json(
    {
      ok: true,
      submission_id: leadInput.submission_id,
      status: forwardResult.deliveryState === "failed" ? "queued_retry" : forwardResult.deliveryState,
    },
    { status: 201 },
  );
}

export async function POST(req: Request): Promise<Response> {
  return handleLeadPost(req);
}
