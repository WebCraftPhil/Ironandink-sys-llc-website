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
  n8n_response_status: number | null;
  n8n_forwarded_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface LeadStatusPatch {
  status?: LeadStatus;
  retry_count?: number;
  last_attempt_at?: string;
  last_error?: string | null;
  n8n_response_status?: number;
  n8n_forwarded_at?: string;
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

function buildHeaders(serviceRoleKey: string, extra?: Record<string, string>): HeadersInit {
  return {
    "Content-Type": "application/json",
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
    ...extra,
  };
}

export async function insertLeadIdempotent(
  config: SupabaseConfig,
  record: LeadRecordInsert,
): Promise<InsertLeadResult> {
  const fetchImpl = config.fetchImpl ?? fetch;
  const endpoint = `${config.url.replace(/\/+$/, "")}/rest/v1/leads?on_conflict=submission_id`;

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

  // Empty array with resolution=ignore-duplicates means submission_id already existed.
  const existing = await findLeadBySubmissionId(config, record.submission_id);
  return { ok: true, duplicate: true, lead: existing };
}

export async function findLeadBySubmissionId(
  config: SupabaseConfig,
  submissionId: string,
): Promise<LeadRecordRow | null> {
  const fetchImpl = config.fetchImpl ?? fetch;
  const baseUrl = config.url.replace(/\/+$/, "");
  const endpoint = `${baseUrl}/rest/v1/leads?submission_id=eq.${encodeURIComponent(submissionId)}&limit=1`;

  const response = await fetchImpl(endpoint, {
    method: "GET",
    headers: buildHeaders(config.serviceRoleKey),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) return null;
  const rows = (await response.json()) as LeadRecordRow[];
  return rows[0] ?? null;
}

export async function updateLeadStatus(
  config: SupabaseConfig,
  submissionId: string,
  patch: LeadStatusPatch,
): Promise<{ ok: boolean; error?: string }> {
  const fetchImpl = config.fetchImpl ?? fetch;
  const baseUrl = config.url.replace(/\/+$/, "");
  const endpoint = `${baseUrl}/rest/v1/leads?submission_id=eq.${encodeURIComponent(submissionId)}`;

  const response = await fetchImpl(endpoint, {
    method: "PATCH",
    headers: buildHeaders(config.serviceRoleKey, { Prefer: "return=minimal" }),
    body: JSON.stringify(patch),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    return {
      ok: false,
      error: `Supabase status update failed (${response.status}): ${text.slice(0, 300)}`,
    };
  }

  return { ok: true };
}
