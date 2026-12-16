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
    executionId?: string;
    nextRetryAt?: string;
    error?: string;
  }) => Promise<{ ok: boolean; error?: string } | void>;
}

export interface ForwardResult {
  ok: boolean;
  deliveryState: "completed" | "processing" | "failed";
  attempts: number;
  httpStatus?: number;
  executionId?: string;
  statusUpdateFailed?: boolean;
  error?: string;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function computeNextRetryAt(retryCount: number, nowMs = Date.now()): string {
  const backoffSeconds = Math.min(3600, 30 * Math.pow(2, Math.max(0, retryCount - 1)));
  return new Date(nowMs + backoffSeconds * 1000).toISOString();
}

function parseN8nAck(rawText: string): {
  explicitCompleted: boolean;
  executionId?: string;
} {
  if (!rawText) return { explicitCompleted: false };
  try {
    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object") {
      return { explicitCompleted: false };
    }
    const executionId =
      typeof parsed.executionId === "string"
        ? parsed.executionId
        : typeof parsed.execution_id === "string"
          ? parsed.execution_id
          : undefined;
    const explicitCompleted =
      parsed.completed === true ||
      parsed.status === "completed" ||
      parsed.workflowStatus === "completed";
    return { explicitCompleted, executionId };
  } catch {
    return { explicitCompleted: false };
  }
}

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
  let statusUpdateFailed = false;

  async function reportAttempt(payload: Parameters<NonNullable<ForwardToN8nOptions["onAttempt"]>>[0]) {
    if (!onAttempt) return;
    const res = await onAttempt(payload);
    if (res && res.ok === false) {
      statusUpdateFailed = true;
      console.error(
        JSON.stringify({
          event: "n8n_attempt_status_update_failed",
          submission_id: lead.submission_id,
          attempt: payload.attemptNumber,
          target_status: payload.status,
          error: res.error,
        }),
      );
    }
  }

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const timestamp = new Date().toISOString();

    await reportAttempt({
      attemptNumber: attempt,
      timestamp,
      status: "processing",
    });

    try {
      const response = await fetchImpl(webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": lead.submission_id,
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
      const rawBody = await response.text().catch(() => "");

      if (response.ok) {
        const ack = parseN8nAck(rawBody);
        const deliveryState = ack.explicitCompleted ? "completed" : "processing";
        await reportAttempt({
          attemptNumber: attempt,
          timestamp: new Date().toISOString(),
          status: deliveryState,
          httpStatus: response.status,
          executionId: ack.executionId,
        });
        return {
          ok: true,
          deliveryState,
          attempts: attempt,
          httpStatus: response.status,
          executionId: ack.executionId,
          statusUpdateFailed,
        };
      }

      lastError = `n8n returned HTTP ${response.status}${rawBody ? `: ${rawBody.slice(0, 200)}` : ""}`;

      const retryable = response.status >= 500 || response.status === 408 || response.status === 429;
      if (!retryable) {
        const totalRetries = (lead.retry_count ?? 0) + attempt;
        await reportAttempt({
          attemptNumber: attempt,
          timestamp: new Date().toISOString(),
          status: "failed",
          httpStatus: lastHttpStatus,
          nextRetryAt: computeNextRetryAt(totalRetries),
          error: lastError,
        });
        return {
          ok: false,
          deliveryState: "failed",
          attempts: attempt,
          httpStatus: lastHttpStatus,
          statusUpdateFailed,
          error: lastError,
        };
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : "Network error forwarding to n8n";
    }

    if (attempt < maxAttempts) {
      await sleepImpl(baseDelayMs * Math.pow(2, attempt - 1));
    }
  }

  const totalRetries = (lead.retry_count ?? 0) + maxAttempts;
  await reportAttempt({
    attemptNumber: maxAttempts,
    timestamp: new Date().toISOString(),
    status: "failed",
    httpStatus: lastHttpStatus,
    nextRetryAt: computeNextRetryAt(totalRetries),
    error: lastError,
  });

  return {
    ok: false,
    deliveryState: "failed",
    attempts: maxAttempts,
    httpStatus: lastHttpStatus,
    statusUpdateFailed,
    error: lastError,
  };
}
