import { forwardLeadToN8n } from "./n8n";
import { type LeadRecordRow, type SupabaseConfig, updateLeadStatus } from "./supabase";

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

  // Defense-in-depth: if n8n already acknowledged receipt, do not repost.
  // Stale processing claims should be reconciled by status update/recovery, not replayed.
  if (lead.n8n_forwarded_at) {
    return {
      ok: true,
      deliveryState: "processing" as const,
      attempts: 0,
      httpStatus: lead.n8n_response_status ?? undefined,
      executionId: lead.n8n_execution_id ?? undefined,
    };
  }

  const claimOwnerStartedAt = lead.processing_started_at ?? undefined;

  return forwardLeadToN8n({
    webhookUrl,
    authHeader,
    authSecret,
    lead,
    fetchImpl,
    sleepImpl,
    onAttempt: async (attempt) => {
      if (attempt.status === "processing" && attempt.httpStatus === undefined) {
        return updateLeadStatus(
          supabaseConfig,
          lead.submission_id,
          {
            status: "processing",
            retry_count: (lead.retry_count ?? 0) + attempt.attemptNumber - 1,
            last_attempt_at: attempt.timestamp,
            processing_started_at: attempt.timestamp,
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
            retry_count: (lead.retry_count ?? 0) + attempt.attemptNumber - 1,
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
            retry_count: (lead.retry_count ?? 0) + attempt.attemptNumber - 1,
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
          retry_count: (lead.retry_count ?? 0) + attempt.attemptNumber,
          last_attempt_at: attempt.timestamp,
          last_error: attempt.error ?? "Unknown n8n forwarding error",
          next_retry_at: attempt.nextRetryAt ?? null,
          processing_started_at: null,
          n8n_response_status: attempt.httpStatus,
        },
        { processingStartedAt: claimOwnerStartedAt },
      );
    },
  });
}
