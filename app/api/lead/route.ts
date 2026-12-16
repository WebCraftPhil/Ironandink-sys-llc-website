import { BRAND, CONSENT_TEXT, CONSENT_VERSION } from "@/lib/constants";
import { validateLeadPayload } from "@/lib/lead-schema";
import { forwardLeadToN8n } from "@/lib/n8n";
import { extractClientIp, leadRateLimiter, SlidingWindowRateLimiter } from "@/lib/rate-limit";
import {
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
}

export interface LeadRouteDeps {
  env?: LeadRouteEnv;
  rateLimiter?: SlidingWindowRateLimiter;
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
    N8N_WEBHOOK_URL: override?.N8N_WEBHOOK_URL ?? process.env.N8N_WEBHOOK_URL ?? BRAND.n8nWebhookUrl,
    N8N_WEBHOOK_AUTH_HEADER:
      override?.N8N_WEBHOOK_AUTH_HEADER ??
      process.env.N8N_WEBHOOK_AUTH_HEADER ??
      "X-IronInk-Webhook-Secret",
    N8N_WEBHOOK_SECRET: override?.N8N_WEBHOOK_SECRET ?? process.env.N8N_WEBHOOK_SECRET,
    TURNSTILE_SECRET: override?.TURNSTILE_SECRET ?? process.env.TURNSTILE_SECRET,
    TURNSTILE_HOSTNAMES: override?.TURNSTILE_HOSTNAMES ?? process.env.TURNSTILE_HOSTNAMES,
  };
}

export async function handleLeadPost(
  req: Request,
  deps: LeadRouteDeps = {},
): Promise<Response> {
  const env = readEnv(deps.env);
  const limiter = deps.rateLimiter ?? leadRateLimiter;
  const fetchImpl = deps.fetchImpl ?? fetch;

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
  const rate = limiter.check(clientIp);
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
        status: insertResult.lead?.status ?? "completed",
      },
      { status: 200 },
    );
  }

  // Forward to n8n webhook with retries, persisting status transitions in Supabase.
  if (!env.N8N_WEBHOOK_URL || !env.N8N_WEBHOOK_SECRET) {
    await updateLeadStatus(supabaseConfig, leadInput.submission_id, {
      status: "failed",
      last_attempt_at: new Date().toISOString(),
      last_error: "N8N_WEBHOOK_SECRET is not configured.",
    });

    return Response.json(
      {
        ok: true,
        submission_id: leadInput.submission_id,
        status: "pending_delivery",
      },
      { status: 201 },
    );
  }

  const forwardResult = await forwardLeadToN8n({
    webhookUrl: env.N8N_WEBHOOK_URL,
    authHeader: env.N8N_WEBHOOK_AUTH_HEADER ?? "X-IronInk-Webhook-Secret",
    authSecret: env.N8N_WEBHOOK_SECRET,
    lead: insertResult.lead,
    fetchImpl,
    sleepImpl: deps.sleepImpl,
    onAttempt: async (attempt) => {
      if (attempt.status === "processing") {
        await updateLeadStatus(supabaseConfig, leadInput.submission_id, {
          status: "processing",
          retry_count: attempt.attemptNumber - 1,
          last_attempt_at: attempt.timestamp,
        });
      } else if (attempt.status === "completed") {
        await updateLeadStatus(supabaseConfig, leadInput.submission_id, {
          status: "completed",
          retry_count: attempt.attemptNumber - 1,
          last_attempt_at: attempt.timestamp,
          last_error: null,
          n8n_response_status: attempt.httpStatus,
          n8n_forwarded_at: attempt.timestamp,
        });
      } else {
        await updateLeadStatus(supabaseConfig, leadInput.submission_id, {
          status: "failed",
          retry_count: attempt.attemptNumber,
          last_attempt_at: attempt.timestamp,
          last_error: attempt.error ?? "Unknown n8n forwarding error",
          n8n_response_status: attempt.httpStatus,
        });
      }
    },
  });

  return Response.json(
    {
      ok: true,
      submission_id: leadInput.submission_id,
      status: forwardResult.ok ? "completed" : "queued_retry",
    },
    { status: 201 },
  );
}

export async function POST(req: Request): Promise<Response> {
  return handleLeadPost(req);
}
