import type { LeadRecordRow } from "./supabase";

export interface ForwardToN8nOptions {
  webhookUrl: string;
  authHeader: string;
  authSecret: string;
  lead: LeadRecordRow;
  maxAttempts?: number;
  baseDelayMs?: number;
  fetchImpl?: typeof fetch;
  sleepImpl?: (ms: number) => Promise<void>;
  onAttempt?: (attempt: {
    attemptNumber: number;
    timestamp: string;
    status: "processing" | "completed" | "failed";
    httpStatus?: number;
    error?: string;
  }) => Promise<void>;
}

export interface ForwardResult {
  ok: boolean;
  attempts: number;
  httpStatus?: number;
  error?: string;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function forwardLeadToN8n({
  webhookUrl,
  authHeader,
  authSecret,
  lead,
  maxAttempts = 3,
  baseDelayMs = 400,
  fetchImpl = fetch,
  sleepImpl = defaultSleep,
  onAttempt,
}: ForwardToN8nOptions): Promise<ForwardResult> {
  let lastError: string | undefined;
  let lastHttpStatus: number | undefined;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const timestamp = new Date().toISOString();

    if (onAttempt) {
      await onAttempt({
        attemptNumber: attempt,
        timestamp,
        status: "processing",
      });
    }

    try {
      const response = await fetchImpl(webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          [authHeader]: authSecret,
        },
        body: JSON.stringify({
          id: lead.id,
          submission_id: lead.submission_id,
          source_page: lead.source_page,
          first_name: lead.first_name,
          last_name: lead.last_name,
          email: lead.email,
          phone: lead.phone,
          company: lead.company,
          trade_or_industry: lead.trade_or_industry,
          monthly_missed_calls: lead.monthly_missed_calls,
          message: lead.message,
          audit_score: lead.audit_score,
          audit_breakdown: lead.audit_breakdown,
          marketing_consent: lead.marketing_consent,
          sms_consent: lead.sms_consent,
          consent_timestamp: lead.consent_timestamp,
          consent_version: lead.consent_version,
          consent_text: lead.consent_text,
          utm_source: lead.utm_source,
          utm_medium: lead.utm_medium,
          utm_campaign: lead.utm_campaign,
          created_at: lead.created_at,
        }),
        signal: AbortSignal.timeout(8_000),
      });

      lastHttpStatus = response.status;

      if (response.ok) {
        if (onAttempt) {
          await onAttempt({
            attemptNumber: attempt,
            timestamp: new Date().toISOString(),
            status: "completed",
            httpStatus: response.status,
          });
        }
        return { ok: true, attempts: attempt, httpStatus: response.status };
      }

      const bodySnippet = await response.text().catch(() => "");
      lastError = `n8n returned HTTP ${response.status}${bodySnippet ? `: ${bodySnippet.slice(0, 200)}` : ""}`;

      // Do not retry 4xx client errors (except 408/429)
      const retryable = response.status >= 500 || response.status === 408 || response.status === 429;
      if (!retryable) {
        break;
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : "Network error forwarding to n8n";
    }

    if (attempt < maxAttempts) {
      await sleepImpl(baseDelayMs * Math.pow(2, attempt - 1));
    }
  }

  if (onAttempt) {
    await onAttempt({
      attemptNumber: maxAttempts,
      timestamp: new Date().toISOString(),
      status: "failed",
      httpStatus: lastHttpStatus,
      error: lastError,
    });
  }

  return {
    ok: false,
    attempts: maxAttempts,
    httpStatus: lastHttpStatus,
    error: lastError,
  };
}
