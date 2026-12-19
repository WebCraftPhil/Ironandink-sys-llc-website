import { BRAND, CONSENT_TEXT, CONSENT_VERSION, EMAIL_MARKETING_CONSENT_TEXT, SMS_CONSENT_TEXT } from "@/lib/constants";
import { deliverClaimedLead } from "@/lib/lead-delivery";
import { validateLeadPayload } from "@/lib/lead-schema";
import {
  type CloudflareRateLimitBinding,
  CloudflareRateLimiter,
  extractClientIp,
  leadIngressRateLimiter,
  leadRateLimiter,
  type RateLimiter,
  SupabaseRateLimiter,
} from "@/lib/rate-limit";
import {
  claimLeadForDelivery,
  findLeadBySubmissionId,
  insertLeadIdempotent,
  type LeadRecordInsert,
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

const ACTION_BY_SOURCE: Record<string, string> = {
  home: "home_lead",
  demo: "demo_lead",
  "lead-leak-audit": "audit_lead",
};

const MAX_BODY_BYTES = 16 * 1024;

const DUPLICATE_COMPARE_FIELDS = [
  "source_page",
  "first_name",
  "last_name",
  "email",
  "phone",
  "company",
  "trade_or_industry",
  "monthly_missed_calls",
  "message",
  "audit_score",
  "audit_breakdown",
  "marketing_consent",
  "sms_consent",
] as const;

function canonicalizeComparableValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalizeComparableValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, nested]) => [key, canonicalizeComparableValue(nested)]),
    );
  }
  return value;
}

function normalizeComparableValue(value: unknown): string {
  if (value === undefined || value === null) return "";
  if (typeof value === "object") return JSON.stringify(canonicalizeComparableValue(value));
  return String(value);
}

function hasConflictingDuplicatePayload(
  existing: Record<string, unknown>,
  submitted: Record<string, unknown>,
): boolean {
  for (const field of DUPLICATE_COMPARE_FIELDS) {
    if (!(field in existing)) continue;
    if (
      normalizeComparableValue(existing[field]) !==
      normalizeComparableValue(submitted[field])
    ) {
      return true;
    }
  }
  return false;
}

async function readJsonBodyWithLimit(req: Request, maxBytes: number): Promise<unknown> {
  const contentLength = req.headers.get("content-length");
  if (contentLength) {
    const declared = Number(contentLength);
    if (Number.isFinite(declared) && declared > maxBytes) {
      throw new Error("payload_too_large");
    }
  }

  if (!req.body) {
    const text = await req.text();
    if (new TextEncoder().encode(text).length > maxBytes) throw new Error("payload_too_large");
    return text ? JSON.parse(text) : {};
  }

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > maxBytes) {
        try { await reader.cancel(); } catch {}
        throw new Error("payload_too_large");
      }
      chunks.push(value);
    }
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  const text = new TextDecoder().decode(merged);
  return text ? JSON.parse(text) : {};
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

function readEnv(
  override?: LeadRouteEnv,
  workerEnv?: Record<string, string | undefined>,
): LeadRouteEnv {
  return {
    SUPABASE_URL:
      override?.SUPABASE_URL ?? workerEnv?.SUPABASE_URL ?? process.env.SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY:
      override?.SUPABASE_SERVICE_ROLE_KEY ??
      workerEnv?.SUPABASE_SERVICE_ROLE_KEY ??
      process.env.SUPABASE_SERVICE_ROLE_KEY,
    N8N_WEBHOOK_URL:
      override?.N8N_WEBHOOK_URL ?? workerEnv?.N8N_WEBHOOK_URL ?? process.env.N8N_WEBHOOK_URL,
    N8N_WEBHOOK_AUTH_HEADER:
      override?.N8N_WEBHOOK_AUTH_HEADER ??
      workerEnv?.N8N_WEBHOOK_AUTH_HEADER ??
      process.env.N8N_WEBHOOK_AUTH_HEADER ??
      "X-IronInk-Webhook-Secret",
    N8N_WEBHOOK_SECRET:
      override?.N8N_WEBHOOK_SECRET ??
      workerEnv?.N8N_WEBHOOK_SECRET ??
      process.env.N8N_WEBHOOK_SECRET,
    TURNSTILE_SECRET:
      override?.TURNSTILE_SECRET ?? workerEnv?.TURNSTILE_SECRET ?? process.env.TURNSTILE_SECRET,
    TURNSTILE_HOSTNAMES:
      override?.TURNSTILE_HOSTNAMES ??
      workerEnv?.TURNSTILE_HOSTNAMES ??
      process.env.TURNSTILE_HOSTNAMES,
    NODE_ENV: override?.NODE_ENV ?? workerEnv?.NODE_ENV ?? process.env.NODE_ENV,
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
  const workerEnv = deps.env ? undefined : await readWorkerEnv();
  const env = readEnv(deps.env, workerEnv);
  const fetchImpl = deps.fetchImpl ?? fetch;
  const limiter = resolveRateLimiter(env, deps, fetchImpl);

  let rawBody: unknown;
  try {
    rawBody = await readJsonBodyWithLimit(req, MAX_BODY_BYTES);
  } catch (err) {
    if (err instanceof Error && err.message === "payload_too_large") {
      return Response.json(
        { ok: false, error: "Request body is too large." },
        { status: 413 },
      );
    }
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
  // If we cannot determine a trustworthy client IP (no CF-Connecting-IP), skip the
  // per-IP key to avoid collapsing unrelated visitors into one bucket. Turnstile and
  // edge ingress limits must protect direct/untrusted paths.
  if (clientIp !== "unknown") {
    // App-layer ingress quota before any DB-backed rate-limit transaction.
    // This bounds unauthenticated traffic even when the shared limiter uses Supabase.
    if (limiter instanceof SupabaseRateLimiter) {
      const ingress = leadIngressRateLimiter.checkSync(clientIp);
      if (!ingress.allowed) {
        const retryAfterSec = Math.max(1, Math.ceil((ingress.resetAt - Date.now()) / 1000));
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
    }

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
  }

  const leadInput = validation.data;
  const expectedAction = ACTION_BY_SOURCE[leadInput.source_page] ?? "lead_capture";
  if (
    leadInput.turnstile_action &&
    leadInput.turnstile_action !== expectedAction
  ) {
    return Response.json(
      { ok: false, error: "Invalid verification action." },
      { status: 400 },
    );
  }

  const resolvedNodeEnv = env.NODE_ENV ?? "";
  const isProduction = resolvedNodeEnv !== "development" && resolvedNodeEnv !== "test";
  const expectedHostnames = parseAllowedHostnames(env.TURNSTILE_HOSTNAMES);
  const turnstile = await verifyTurnstileToken({
    token: leadInput.turnstile_token,
    secret: env.TURNSTILE_SECRET ?? "",
    expectedHostnames,
    expectedAction,
    remoteIp: clientIp,
    isProduction,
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
        error: `Lead storage is not configured. Please call ${BRAND.phoneDisplay}.`,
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
  // Store the exact consent wording the visitor saw/accepted.
  const consentText = [
    `Email marketing checkbox (${leadInput.marketing_consent ? "checked" : "not checked"}): ${EMAIL_MARKETING_CONSENT_TEXT}`,
    `SMS checkbox (${leadInput.sms_consent ? "checked" : "not checked"}): ${SMS_CONSENT_TEXT}`,
    `Form notice: ${CONSENT_TEXT}`,
  ].join(" | ");

  const leadRecord: LeadRecordInsert = {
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
    consent_text: consentText,
    ip_address: clientIp !== "unknown" ? clientIp : undefined,
    user_agent: req.headers.get("user-agent")?.slice(0, 300) ?? undefined,
    utm_source: leadInput.utm_source,
    utm_medium: leadInput.utm_medium,
    utm_campaign: leadInput.utm_campaign,
  };

  const insertResult = await insertLeadIdempotent(supabaseConfig, leadRecord);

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
        error: `We could not save your request right now. Please call ${BRAND.phoneDisplay}.`,
      },
      { status: 503 },
    );
  }

  if (
    insertResult.duplicate &&
    insertResult.lead &&
    hasConflictingDuplicatePayload(
      insertResult.lead as unknown as Record<string, unknown>,
      leadRecord as unknown as Record<string, unknown>,
    )
  ) {
    console.error(
      JSON.stringify({
        event: "supabase_duplicate_payload_conflict",
        submission_id: leadInput.submission_id,
      }),
    );
    return Response.json(
      {
        ok: false,
        error:
          "A request with this submission ID was already received with different details. Please submit again.",
      },
      { status: 409 },
    );
  }

  const existingSavedStatus =
    insertResult.duplicate ? insertResult.lead?.status : undefined;

  async function deliverOrQueue(submissionId: string, isDuplicate: boolean): Promise<Response> {
    if (!env.N8N_WEBHOOK_URL || !env.N8N_WEBHOOK_SECRET) {
      // Missing forwarding configuration is a prerequisite failure. Preserve the
      // existing delivery state so operators can configure the webhook and recover.
      if (isDuplicate) {
        return Response.json({
          ok: true,
          duplicate: true,
          submission_id: submissionId,
          status: existingSavedStatus ?? "pending",
        }, { status: 200 });
      }
      const patchRes = await updateLeadStatus(supabaseConfig, submissionId, {
        last_error: "N8N_WEBHOOK_URL or N8N_WEBHOOK_SECRET is not configured.",
      });
      if (!patchRes.ok) {
        console.error(
          JSON.stringify({
            event: "supabase_status_update_failed",
            submission_id: submissionId,
            error: patchRes.error,
          }),
        );
      }

      return Response.json(
        {
          ok: true,
          ...(isDuplicate ? { duplicate: true } : {}),
          submission_id: submissionId,
        status: "pending_delivery",
        },
        { status: isDuplicate ? 200 : 201 },
      );
    }

    const claimResult = await claimLeadForDelivery(supabaseConfig, submissionId);
    if (!claimResult.ok) {
      console.error(
        JSON.stringify({
          event: "supabase_claim_failed",
          submission_id: submissionId,
          error: claimResult.error,
        }),
      );
      return Response.json(
        {
          ok: true,
          ...(isDuplicate ? { duplicate: true } : {}),
          submission_id: submissionId,
          status: "queued_retry",
        },
        { status: isDuplicate ? 200 : 201 },
      );
    }

    if (!claimResult.claimed) {
      // Another worker is processing it, or it is already completed.
      const existing = await insertResultExists(submissionId);
      return Response.json(
        {
          ok: true,
          duplicate: true,
          submission_id: submissionId,
          status: existing?.status ?? "processing",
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
        ...(isDuplicate ? { duplicate: true } : {}),
        submission_id: submissionId,
        status:
          forwardResult.deliveryState === "failed"
            ? forwardResult.retryable === false ||
              (claimResult.lead.retry_count ?? 0) + forwardResult.attempts >= (claimResult.lead.max_retries ?? 5)
              ? "failed"
              : "queued_retry"
            : forwardResult.deliveryState,
      },
      { status: isDuplicate ? 200 : 201 },
    );
  }

  async function insertResultExists(submissionId: string): Promise<{ status?: string } | null> {
    const found = await findLeadBySubmissionId(supabaseConfig, submissionId);
    return found.ok ? found.lead : null;
  }

  if (insertResult.duplicate) {
    const existingStatus = insertResult.lead?.status;
    // Resume delivery for saved-but-not-completed leads (recovery path).
    if (existingStatus !== "completed") {
      return deliverOrQueue(leadInput.submission_id, true);
    }
    return Response.json(
      {
        ok: true,
        duplicate: true,
        submission_id: leadInput.submission_id,
        status: existingStatus ?? "completed",
      },
      { status: 200 },
    );
  }

  return deliverOrQueue(leadInput.submission_id, false);
}

export async function POST(req: Request): Promise<Response> {
  return handleLeadPost(req);
}
