import type { AuditBreakdownItem, LeadSourcePage } from "./lead-schema";

export type LeadStatus = "pending" | "processing" | "completed" | "failed";

export interface LeadRecordInsert {
  submission_id: string;
  source_page: LeadSourcePage;
  status: LeadStatus;
  retry_count: number;
  first_name: string;
  last_name?: string;
  email: string;
  phone?: string;
  company?: string;
  trade_or_industry?: string;
  monthly_missed_calls?: string;
  message?: string;
  audit_score?: number;
  audit_breakdown?: AuditBreakdownItem[];
  marketing_consent: boolean;
  sms_consent: boolean;
  consent_timestamp: string;
  consent_version: string;
  consent_text: string;
  ip_address?: string;
  user_agent?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
}

export interface LeadRecordRow extends LeadRecordInsert {
  id: string;
  last_attempt_at: string | null;
  last_error: string | null;
  next_retry_at: string | null;
  processing_started_at: string | null;
  max_retries: number;
  n8n_execution_id: string | null;
  n8n_response_status: number | null;
  n8n_forwarded_at: string | null;
  terminal_failure: boolean;
  created_at: string;
  updated_at: string;
}

export interface LeadStatusPatch {
  status?: LeadStatus;
  retry_count?: number;
  last_attempt_at?: string;
  last_error?: string | null;
  next_retry_at?: string | null;
  processing_started_at?: string | null;
  n8n_execution_id?: string | null;
  n8n_response_status?: number;
  n8n_forwarded_at?: string;
  terminal_failure?: boolean;
}

export interface N8nProcessedLeadState {
  submission_id: string;
  execution_id: string | null;
  claimed_at: string;
  completed_at: string | null;
}

export interface SupabaseConfig {
  url: string;
  serviceRoleKey: string;
  fetchImpl?: typeof fetch;
}

export type InsertLeadResult =
  | { ok: true; duplicate: false; lead: LeadRecordRow }
  | { ok: true; duplicate: true; lead: LeadRecordRow | null }
  | { ok: false; error: string };

export type ClaimLeadResult =
  | { ok: true; claimed: true; lead: LeadRecordRow }
  | { ok: true; claimed: false }
  | { ok: false; error: string };

export type ClaimDueLeadsResult =
  | { ok: true; leads: LeadRecordRow[] }
  | { ok: false; error: string };

function buildHeaders(serviceRoleKey: string, extra?: Record<string, string>): HeadersInit {
  // Supabase's new `sb_secret_...` keys are NOT JWTs; sending them in
  // `Authorization: Bearer` causes PostgREST to reject with 401 Invalid JWT.
  const isSecretKeyFormat = serviceRoleKey.startsWith("sb_secret_");
  return {
    "Content-Type": "application/json",
    apikey: serviceRoleKey,
    ...(isSecretKeyFormat ? {} : { Authorization: `Bearer ${serviceRoleKey}` }),
    ...extra,
  };
}

export async function insertLeadIdempotent(
  config: SupabaseConfig,
  record: LeadRecordInsert,
): Promise<InsertLeadResult> {
  const fetchImpl = config.fetchImpl ?? fetch;
  const endpoint = `${config.url.replace(/\/+$/, "")}/rest/v1/leads?on_conflict=submission_id`;

  try {
    const response = await fetchImpl(endpoint, {
      method: "POST",
      headers: buildHeaders(config.serviceRoleKey, {
        Prefer: "resolution=ignore-duplicates,return=representation",
      }),
      body: JSON.stringify(record),
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      return {
        ok: false,
        error: `Supabase insert failed (${response.status}): ${text.slice(0, 300)}`,
      };
    }

    const rows = (await response.json()) as LeadRecordRow[];
    if (Array.isArray(rows) && rows.length > 0) {
      return { ok: true, duplicate: false, lead: rows[0] };
    }

    const existing = await findLeadBySubmissionId(config, record.submission_id);
    if (!existing.ok) {
      return { ok: false, error: existing.error };
    }
    return { ok: true, duplicate: true, lead: existing.lead };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Supabase network error during insert",
    };
  }
}

export async function findLeadBySubmissionId(
  config: SupabaseConfig,
  submissionId: string,
): Promise<{ ok: true; lead: LeadRecordRow | null } | { ok: false; error: string }> {
  const fetchImpl = config.fetchImpl ?? fetch;
  const baseUrl = config.url.replace(/\/+$/, "");
  const endpoint = `${baseUrl}/rest/v1/leads?submission_id=eq.${encodeURIComponent(submissionId)}&limit=1`;

  try {
    const response = await fetchImpl(endpoint, {
      method: "GET",
      headers: buildHeaders(config.serviceRoleKey),
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      return {
        ok: false,
        error: `Supabase lookup failed (${response.status}): ${text.slice(0, 300)}`,
      };
    }

    const rows = (await response.json()) as LeadRecordRow[];
    return { ok: true, lead: rows[0] ?? null };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Supabase network error during lookup",
    };
  }
}

export async function findN8nProcessedLead(
  config: SupabaseConfig,
  submissionId: string,
): Promise<{ ok: true; record: N8nProcessedLeadState | null } | { ok: false; error: string }> {
  const fetchImpl = config.fetchImpl ?? fetch;
  const endpoint = `${config.url.replace(/\/+$/, "")}/rest/v1/n8n_processed_leads?submission_id=eq.${encodeURIComponent(submissionId)}&select=submission_id,execution_id,claimed_at,completed_at&limit=1`;
  try {
    const response = await fetchImpl(endpoint, {
      method: "GET",
      headers: buildHeaders(config.serviceRoleKey),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return { ok: false, error: `Supabase n8n reconciliation failed (${response.status}).` };
    const rows = (await response.json()) as N8nProcessedLeadState[];
    return { ok: true, record: rows[0] ?? null };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Supabase n8n reconciliation failed." };
  }
}

export async function claimLeadForDelivery(
  config: SupabaseConfig,
  submissionId: string,
  staleAfterSeconds = 120,
): Promise<ClaimLeadResult> {
  const fetchImpl = config.fetchImpl ?? fetch;
  const baseUrl = config.url.replace(/\/+$/, "");
  const endpoint = `${baseUrl}/rest/v1/rpc/claim_lead_for_delivery`;

  try {
    const response = await fetchImpl(endpoint, {
      method: "POST",
      headers: buildHeaders(config.serviceRoleKey),
      body: JSON.stringify({
        p_submission_id: submissionId,
        p_stale_after_seconds: staleAfterSeconds,
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      return {
        ok: false,
        error: `Supabase claim failed (${response.status}): ${text.slice(0, 300)}`,
      };
    }

    const rows = (await response.json()) as LeadRecordRow[];
    if (!Array.isArray(rows) || rows.length === 0) {
      return { ok: true, claimed: false };
    }
    return { ok: true, claimed: true, lead: rows[0] };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Supabase network error during claim",
    };
  }
}

export async function claimDueLeads(
  config: SupabaseConfig,
  limit = 10,
  staleAfterSeconds = 120,
): Promise<ClaimDueLeadsResult> {
  const fetchImpl = config.fetchImpl ?? fetch;
  const baseUrl = config.url.replace(/\/+$/, "");
  const endpoint = `${baseUrl}/rest/v1/rpc/claim_due_leads`;

  try {
    const response = await fetchImpl(endpoint, {
      method: "POST",
      headers: buildHeaders(config.serviceRoleKey),
      body: JSON.stringify({
        p_limit: limit,
        p_stale_after_seconds: staleAfterSeconds,
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      return {
        ok: false,
        error: `Supabase claim_due_leads failed (${response.status}): ${text.slice(0, 300)}`,
      };
    }

    const rows = (await response.json()) as LeadRecordRow[];
    return { ok: true, leads: Array.isArray(rows) ? rows : [] };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Supabase network error during batch claim",
    };
  }
}

export async function claimAcknowledgedLeadsForReconciliation(
  config: SupabaseConfig,
  limit = 1,
  staleAfterSeconds = 120,
): Promise<ClaimDueLeadsResult> {
  const fetchImpl = config.fetchImpl ?? fetch;
  try {
    const response = await fetchImpl(
      `${config.url.replace(/\/+$/, "")}/rest/v1/rpc/claim_acknowledged_leads_for_reconciliation`,
      {
        method: "POST",
        headers: buildHeaders(config.serviceRoleKey),
        body: JSON.stringify({
          p_limit: limit,
          p_stale_after_seconds: staleAfterSeconds,
        }),
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!response.ok) {
      const text = await response.text().catch(() => "");
      return { ok: false, error: `Supabase acknowledgment claim failed (${response.status}): ${text.slice(0, 300)}` };
    }
    const rows = (await response.json()) as LeadRecordRow[];
    return { ok: true, leads: Array.isArray(rows) ? rows : [] };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Supabase acknowledgment claim failed." };
  }
}

async function sleepMs(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

export async function updateLeadStatus(
  config: SupabaseConfig,
  submissionId: string,
  patch: LeadStatusPatch,
  options?: { attempts?: number; processingStartedAt?: string | null },
): Promise<{ ok: boolean; error?: string }> {
  const fetchImpl = config.fetchImpl ?? fetch;
  const baseUrl = config.url.replace(/\/+$/, "");
  const guard =
    options?.processingStartedAt === undefined
      ? ""
      : options.processingStartedAt === null
        ? "&processing_started_at=is.null"
        : `&processing_started_at=eq.${encodeURIComponent(options.processingStartedAt)}`;
  const endpoint = `${baseUrl}/rest/v1/leads?submission_id=eq.${encodeURIComponent(submissionId)}${guard}`;
  const attempts = Math.max(1, options?.attempts ?? 2);
  let lastError = "Unknown status update error";

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetchImpl(endpoint, {
        method: "PATCH",
        headers: buildHeaders(config.serviceRoleKey, { Prefer: "return=representation" }),
        body: JSON.stringify(patch),
        redirect: "manual",
        signal: AbortSignal.timeout(10_000),
      });

      if (response.ok) {
        const rows = (await response.json().catch(() => [])) as unknown[];
        if (rows.length === 0) {
          return { ok: false, error: "Lead claim ownership was lost before status update." };
        }
        return { ok: true };
      }

      const text = await response.text().catch(() => "");
      lastError = `Supabase status update failed (${response.status}): ${text.slice(0, 300)}`;
      // Retry transient server errors; 4xx (except 409/429) are unlikely to self-heal.
      const retryable = response.status >= 500 || response.status === 409 || response.status === 429;
      if (!retryable || attempt === attempts) {
        return { ok: false, error: lastError };
      }
    } catch (error) {
      lastError = error instanceof Error ? error.message : "Supabase network error during status update";
      if (attempt === attempts) {
        return { ok: false, error: lastError };
      }
    }

    await sleepMs(150 * attempt);
  }

  return { ok: false, error: lastError };
}
