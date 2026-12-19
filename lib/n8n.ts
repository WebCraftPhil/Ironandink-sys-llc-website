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
  onBeforePost?: (attemptNumber: number) => Promise<ForwardResult | null>;
  onAttempt?: (attempt: {
    attemptNumber: number;
    timestamp: string;
    status: "processing" | "completed" | "failed";
    httpStatus?: number;
    executionId?: string;
    nextRetryAt?: string;
    error?: string;
    retryable?: boolean;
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
  retryable?: boolean;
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
  onBeforePost,
  onAttempt,
}: ForwardToN8nOptions): Promise<ForwardResult> {
  let lastError: string | undefined;
  let lastHttpStatus: number | undefined;
  let statusUpdateFailed = false;

  const maxRetries = Math.max(1, lead.max_retries ?? 5);
  const currentRetries = Math.max(0, lead.retry_count ?? 0);
  const remainingBudget = Math.max(0, maxRetries - currentRetries);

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

  if (remainingBudget === 0) {
    const reconciled = await onBeforePost?.(0);
    if (reconciled) return reconciled;
    const ceilingError = `Retry ceiling reached (${currentRetries}/${maxRetries})`;
    await reportAttempt({
      attemptNumber: 0,
      timestamp: new Date().toISOString(),
      status: "failed",
      nextRetryAt: undefined,
      error: ceilingError,
    });
    return {
      ok: false,
      deliveryState: "failed",
      attempts: 0,
      statusUpdateFailed,
      error: ceilingError,
      retryable: false,
    };
  }

  const effectiveMaxAttempts = Math.min(maxAttempts, remainingBudget);
  let priorDeliveryAcknowledged = false;

  for (let attempt = 1; attempt <= effectiveMaxAttempts; attempt += 1) {
    const beforePost = await onBeforePost?.(attempt);
    if (beforePost) return beforePost;

    const timestamp = new Date().toISOString();

    const pre = await (onAttempt
      ? onAttempt({
          attemptNumber: attempt,
          timestamp,
          status: "processing",
        })
      : Promise.resolve(undefined));
    if (pre && pre.ok === false) {
      statusUpdateFailed = true;
      console.error(
        JSON.stringify({
          event: "n8n_attempt_status_update_failed",
          submission_id: lead.submission_id,
          attempt,
          target_status: "processing",
          error: pre.error,
        }),
      );
      // If we already got an acknowledged delivery, never POST again.
      // Return processing so the durable row can be reconciled by retry/recovery.
      if (priorDeliveryAcknowledged) {
        return {
          ok: true,
          deliveryState: "processing",
          attempts: attempt,
          httpStatus: lastHttpStatus,
          statusUpdateFailed,
          error: pre.error,
        };
      }
      // Before any delivery: treat processing-status write as prerequisite.
      // Leave lead eligible for a later delivery attempt instead of sending now.
      return {
        ok: false,
        deliveryState: "failed",
        attempts: attempt,
        httpStatus: lastHttpStatus,
        statusUpdateFailed,
        error: pre.error ?? "Failed to persist processing status before delivery",
      };
    }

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
          submissionId: lead.submission_id,
          source_page: lead.source_page,
          sourceUrl: lead.source_page,
          first_name: lead.first_name,
          firstName: lead.first_name,
          last_name: lead.last_name,
          lastName: lead.last_name,
          fullName: [lead.first_name, lead.last_name].filter(Boolean).join(" "),
          email: lead.email,
          phone: lead.phone,
          company: lead.company,
          businessName: lead.company,
          trade_or_industry: lead.trade_or_industry,
          monthly_missed_calls: lead.monthly_missed_calls,
          message: lead.message || `Website lead inquiry (source: ${lead.source_page})`,
          audit_score: lead.audit_score,
          audit_breakdown: lead.audit_breakdown,
          marketing_consent: lead.marketing_consent,
          emailMarketingConsent: lead.marketing_consent,
          sms_consent: lead.sms_consent,
          smsConsent: lead.sms_consent,
          consent_timestamp: lead.consent_timestamp,
          consentTimestamp: lead.consent_timestamp,
          consent_version: lead.consent_version,
          consentVersion: lead.consent_version,
          consent_text: lead.consent_text,
          consentWording: lead.consent_text,
          utm_source: lead.utm_source,
          utm_medium: lead.utm_medium,
          utm_campaign: lead.utm_campaign,
          created_at: lead.created_at,
          submittedAt: lead.created_at,
        }),
        redirect: "manual",
        signal: AbortSignal.timeout(8_000),
      });

      lastHttpStatus = response.status;
      if (response.type === "opaqueredirect" || (response.status >= 300 && response.status < 400)) {
        lastError = `n8n redirect blocked (${response.status || "opaque"})`;
        const totalRetries = (lead.retry_count ?? 0) + attempt;
        await reportAttempt({
          attemptNumber: attempt,
          timestamp: new Date().toISOString(),
          status: "failed",
          httpStatus: lastHttpStatus || undefined,
          nextRetryAt: computeNextRetryAt(totalRetries),
          error: lastError,
        });
        return {
          ok: false,
          deliveryState: "failed",
          attempts: attempt,
          httpStatus: lastHttpStatus || undefined,
          statusUpdateFailed,
          error: lastError,
          retryable: true,
        };
      }
      const rawBody = await response.text().catch(() => "");

      if (response.ok) {
        priorDeliveryAcknowledged = true;
        const ack = parseN8nAck(rawBody);
        const deliveryState = ack.explicitCompleted ? "completed" : "processing";
        const ackTimestamp = new Date().toISOString();
        const post = onAttempt
          ? await onAttempt({
              attemptNumber: attempt,
              timestamp: ackTimestamp,
              status: deliveryState,
              httpStatus: response.status,
              executionId: ack.executionId,
            })
          : undefined;
        if (post && post.ok === false) {
          statusUpdateFailed = true;
          console.error(
            JSON.stringify({
              event: "n8n_attempt_status_update_failed",
              submission_id: lead.submission_id,
              attempt,
              target_status: deliveryState,
              error: post.error,
            }),
          );
          // Delivery was acknowledged; do not retry webhook. Leave for status reconciliation.
          return {
            ok: true,
            deliveryState: "processing",
            attempts: attempt,
            httpStatus: response.status,
            executionId: ack.executionId,
            statusUpdateFailed,
            error: post.error,
          };
        }
        return {
          ok: true,
          deliveryState,
          attempts: attempt,
          httpStatus: response.status,
          executionId: ack.executionId,
          statusUpdateFailed,
          retryable: false,
        };
      }

      lastError = `n8n returned HTTP ${response.status}${rawBody ? `: ${rawBody.slice(0, 200)}` : ""}`;

      const retryable = response.status >= 500 || response.status === 408 || response.status === 429;
      if (!retryable) {
        await reportAttempt({
          attemptNumber: attempt,
          timestamp: new Date().toISOString(),
          status: "failed",
          httpStatus: lastHttpStatus,
          nextRetryAt: undefined,
          error: lastError,
          retryable: false,
        });
        return {
          ok: false,
          deliveryState: "failed",
          attempts: attempt,
          httpStatus: lastHttpStatus,
          statusUpdateFailed,
          error: lastError,
          retryable: false,
        };
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : "Network error forwarding to n8n";
    }

    if (attempt < effectiveMaxAttempts) {
      await sleepImpl(baseDelayMs * Math.pow(2, attempt - 1));
    }
  }

  const totalRetries = currentRetries + effectiveMaxAttempts;
  await reportAttempt({
    attemptNumber: effectiveMaxAttempts,
    timestamp: new Date().toISOString(),
    status: "failed",
    httpStatus: lastHttpStatus,
    nextRetryAt: totalRetries < maxRetries ? computeNextRetryAt(totalRetries) : undefined,
    error: lastError,
  });

  return {
    ok: false,
    deliveryState: "failed",
    attempts: effectiveMaxAttempts,
    httpStatus: lastHttpStatus,
    statusUpdateFailed,
    error: lastError,
    retryable: true,
  };
}
