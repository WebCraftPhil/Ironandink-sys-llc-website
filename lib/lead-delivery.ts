import { forwardLeadToN8n } from "./n8n";
import { findN8nProcessedLead, type LeadRecordRow, type SupabaseConfig, updateLeadStatus } from "./supabase";

export async function deliverClaimedLead(options: {
  supabaseConfig: SupabaseConfig;
  lead: LeadRecordRow;
  webhookUrl: string;
  authHeader: string;
  authSecret: string;
  fetchImpl: typeof fetch;
  sleepImpl?: (ms: number) => Promise<void>;
}) {
  const { supabaseConfig, lead, webhookUrl, authHeader, authSecret, fetchImpl, sleepImpl } =
    options;

  const claimOwnerStartedAt = lead.processing_started_at ?? undefined;
  if (!claimOwnerStartedAt) {
    return { ok: false, deliveryState: "failed" as const, attempts: 0, statusUpdateFailed: true, error: "Claim owner token is missing; delivery stopped." };
  }

  return forwardLeadToN8n({
    webhookUrl,
    authHeader,
    authSecret,
    lead,
    fetchImpl,
    sleepImpl,
    onBeforePost: async () => {
      const lookup = await findN8nProcessedLead(supabaseConfig, lead.submission_id);
      const record = lookup.ok ? lookup.record : null;
      const now = new Date().toISOString();
      const completedAt = record?.completed_at;
      const claimedAtMs = record?.claimed_at ? Date.parse(record.claimed_at) : Number.NaN;
      const ledgerClaimStale = Number.isFinite(claimedAtMs) && claimedAtMs < Date.now() - 120_000;
      const retriesExhausted = (lead.retry_count ?? 0) >= (lead.max_retries ?? 5);

      if (!lookup.ok) {
        await updateLeadStatus(
          supabaseConfig,
          lead.submission_id,
          { status: "processing", processing_started_at: now, last_error: lookup.error },
          { processingStartedAt: claimOwnerStartedAt },
        );
        return {
          ok: true,
          deliveryState: "processing" as const,
          attempts: 0,
          statusUpdateFailed: true,
          error: lookup.error,
        };
      }

      if (completedAt) {
        const update = await updateLeadStatus(
          supabaseConfig,
          lead.submission_id,
          {
            status: "completed",
            terminal_failure: false,
            last_error: null,
            next_retry_at: null,
            processing_started_at: null,
            n8n_forwarded_at: completedAt,
            n8n_execution_id: record?.execution_id ?? null,
          },
          { processingStartedAt: claimOwnerStartedAt },
        );
        return {
          ok: update.ok,
          deliveryState: update.ok ? "completed" as const : "processing" as const,
          attempts: 0,
          executionId: record?.execution_id ?? undefined,
          statusUpdateFailed: !update.ok,
          error: update.error,
        };
      }

      if (lead.n8n_forwarded_at || (record && !ledgerClaimStale)) {
        const update = await updateLeadStatus(
          supabaseConfig,
          lead.submission_id,
          {
            status: "processing",
            processing_started_at: now,
            last_error: lead.n8n_forwarded_at
              ? "Delivery was acknowledged but downstream completion is not yet confirmed."
              : "Downstream execution is still within its claim lease.",
          },
          { processingStartedAt: claimOwnerStartedAt },
        );
        return {
          ok: true,
          deliveryState: "processing" as const,
          attempts: 0,
          statusUpdateFailed: !update.ok,
          error: update.error,
        };
      }

      if (record && ledgerClaimStale && (retriesExhausted || lead.terminal_failure)) {
        const update = await updateLeadStatus(
          supabaseConfig,
          lead.submission_id,
          {
            status: "failed",
            terminal_failure: true,
            processing_started_at: null,
            next_retry_at: null,
            last_error: "Downstream execution claim expired without verified completion.",
          },
          { processingStartedAt: claimOwnerStartedAt },
        );
        return {
          ok: false,
          deliveryState: "failed" as const,
          attempts: 0,
          statusUpdateFailed: !update.ok,
          error: update.error,
          retryable: false,
        };
      }

      // A stale downstream claim can be safely taken over by the production
      // workflow's atomic claim RPC, which fences completion by execution ID.
      return null;
    },
    onAttempt: async (attempt) => {
      if (attempt.status === "processing" && attempt.httpStatus === undefined) {
        return updateLeadStatus(
          supabaseConfig,
          lead.submission_id,
          {
            status: "processing",
            // Reserve the attempt durably before the POST. The claim timestamp is
            // an ownership token and must stay unchanged during delivery.
            retry_count: (lead.retry_count ?? 0) + attempt.attemptNumber,
            last_attempt_at: attempt.timestamp,
          },
          { processingStartedAt: claimOwnerStartedAt },
        );
      }

      if (attempt.status === "completed") {
        return updateLeadStatus(
          supabaseConfig,
          lead.submission_id,
          {
            status: "completed",
            terminal_failure: false,
            retry_count: (lead.retry_count ?? 0) + attempt.attemptNumber,
            last_attempt_at: attempt.timestamp,
            last_error: null,
            next_retry_at: null,
            processing_started_at: null,
            n8n_response_status: attempt.httpStatus,
            n8n_forwarded_at: attempt.timestamp,
            n8n_execution_id: attempt.executionId ?? null,
          },
          { processingStartedAt: claimOwnerStartedAt },
        );
      }

      if (attempt.status === "processing" && attempt.httpStatus !== undefined) {
        return updateLeadStatus(
          supabaseConfig,
          lead.submission_id,
          {
            status: "processing",
            terminal_failure: false,
            retry_count: (lead.retry_count ?? 0) + attempt.attemptNumber,
            last_attempt_at: attempt.timestamp,
            last_error: null,
            next_retry_at: null,
            n8n_response_status: attempt.httpStatus,
            n8n_forwarded_at: attempt.timestamp,
            n8n_execution_id: attempt.executionId ?? null,
          },
          { processingStartedAt: claimOwnerStartedAt },
        );
      }

      return updateLeadStatus(
        supabaseConfig,
        lead.submission_id,
        {
          status: "failed",
          terminal_failure:
            attempt.retryable === false ||
            (lead.retry_count ?? 0) + attempt.attemptNumber >= (lead.max_retries ?? 5),
          retry_count: (lead.retry_count ?? 0) + attempt.attemptNumber,
          last_attempt_at: attempt.timestamp,
          last_error: attempt.error ?? "Unknown n8n forwarding error",
          next_retry_at: attempt.retryable === false ? null : attempt.nextRetryAt ?? null,
          processing_started_at: null,
          n8n_response_status: attempt.httpStatus,
        },
        { processingStartedAt: claimOwnerStartedAt },
      );
    },
  });
}
