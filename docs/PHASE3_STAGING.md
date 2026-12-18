# Phase 3 Staging Deployment & Verification Runbook

This runbook prepares an isolated staging deployment of the **Iron & Ink Systems LLC** website (`dev` branch) on Cloudflare Workers (`workers.dev`) without touching `main`, production DNS (`ironandinksystems.com`), existing email services, or live marketing campaigns.

---

## 1. Dedicated Staging Supabase Project & Migrations

Use a **dedicated staging Supabase project** (separate `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`) to guarantee complete database isolation from production.

Apply all three migrations in order:

1. [`supabase/migrations/0001_create_leads_table.sql`](../supabase/migrations/0001_create_leads_table.sql)
   - Creates `public.leads` with `submission_id` uniqueness, status check (`pending`, `processing`, `completed`, `failed`), consent audit fields, and RLS locked to `service_role`.
2. [`supabase/migrations/0002_phase25_durability_and_rate_limit.sql`](../supabase/migrations/0002_phase25_durability_and_rate_limit.sql)
   - Adds `next_retry_at`, `processing_started_at`, `max_retries`, `n8n_execution_id`, `claim_lead_for_delivery`, `claim_due_leads`, and `check_rate_limit`.
3. [`supabase/migrations/0003_phase3_durability_hardening.sql`](../supabase/migrations/0003_phase3_durability_hardening.sql)
   - Enforces a safe `>= 60s` floor on stale job claim expiration and `retry_count < max_retries` ceiling in SQL.
   - Adds `public.n8n_processed_leads` and atomic `public.claim_n8n_execution(p_submission_id, p_execution_id)` RPC for durable downstream n8n deduplication.

Verify in Supabase SQL Editor that `public.leads`, `public.rate_limits`, and `public.n8n_processed_leads` have RLS enabled and no `anon`/`authenticated` grants.

---

## 2. Separate Cloudflare Staging Worker & Secrets

[`cloudflare.config.ts`](../cloudflare.config.ts) explicitly separates Worker names by `CLOUDFLARE_ENV`:
- **Staging (default / `CLOUDFLARE_ENV=staging`):** `iron-and-ink-website-staging` (`pnpm run deploy:staging`)
- **Production (`CLOUDFLARE_ENV=production`):** `iron-and-ink-website` (`pnpm run deploy:prod`)

Local `.dev.vars` and `.dev.vars.*` files are gitignored. Never commit secrets or paste them into chat.

Configure **staging** build-time vars and Worker secrets:
- **GA4:** Leave `NEXT_PUBLIC_GA4_ID` **unset** in staging (or set to a dedicated GA4 test property). Production GA4 (`G-QLW5MJWZ59`) is never loaded unless explicitly configured.
- **Turnstile:** Create a dedicated staging Turnstile widget covering only your `*.workers.dev` staging hostname. Never use the public dummy `1x0000...` key in deployed environments.
- **Dedicated `CRON_SECRET`:** Generate a distinct `CRON_SECRET` separate from `N8N_WEBHOOK_SECRET` (`/api/lead/retry` requires `CRON_SECRET` and does not fall back to `N8N_WEBHOOK_SECRET`).

```bash
# Deploy staging Worker (uses iron-and-ink-website-staging)
pnpm run deploy:staging

# Bind server-only secrets to iron-and-ink-website-staging
npx cf workers secrets update SUPABASE_URL --worker iron-and-ink-website-staging
npx cf workers secrets update SUPABASE_SERVICE_ROLE_KEY --worker iron-and-ink-website-staging
npx cf workers secrets update N8N_WEBHOOK_URL --worker iron-and-ink-website-staging
npx cf workers secrets update N8N_WEBHOOK_SECRET --worker iron-and-ink-website-staging
npx cf workers secrets update CRON_SECRET --worker iron-and-ink-website-staging
npx cf workers secrets update TURNSTILE_SECRET --worker iron-and-ink-website-staging
npx cf workers secrets update TURNSTILE_HOSTNAMES --worker iron-and-ink-website-staging
```

---

## 3. Isolated n8n Staging Workflows & Durable Deduplication

Two isolated workflows exist in n8n (currently **inactive**):

1. **`Iron & Ink Systems - Lead Capture (Staging Test)`** (`UE9qAPvs6uNy6dZs`)
   - Path: `POST /webhook/iron-ink-lead-capture-staging`
   - **Credential Replacement Required:** Replace the auto-assigned `Pexels` placeholder credential on `Webhook - Staging Lead Capture` with a dedicated `httpHeaderAuth` credential (`Header Name: X-IronInk-Webhook-Secret`, `Value: <N8N_WEBHOOK_SECRET>`).
   - Returns `{ ok: true, completed: true, status: "completed", staging: true, submissionId, executionId }` with zero HubSpot, email, or SMS side effects.

2. **`Iron & Ink Systems - Lead Recovery Scheduler (Staging)`** (`MGq7d97X7yYrDbov`)
   - Runs every 5 minutes and sends `POST` to your deployed `https://iron-and-ink-website-staging.<subdomain>.workers.dev/api/lead/retry`.
   - Attach a dedicated `httpHeaderAuth` credential (`Header Name: Authorization`, `Value: Bearer <CRON_SECRET>`) and set Error Workflow to `Iron & Ink - Central Error Handler` (`Wd4xfEPDpOAlwNC1`).

**Activation order (before Section 4 happy-path checks):** after credentials are configured, activate **only** these two isolated staging workflows (`UE9qAPvs6uNy6dZs`, `MGq7d97X7yYrDbov`) so the staging capture webhook and recovery scheduler are available. Do **not** activate the production workflow `3ZajO8nidrRkRyOm` in staging.

### Pre-Production Requirement: Durable Atomic n8n Deduplication
Before enabling `Iron & Ink Systems - Website Lead Capture & Follow-Up` (`3ZajO8nidrRkRyOm`) for production communications:
1. Replace `$getWorkflowStaticData('global')` in `Check Duplicate Submission` with an HTTP Request node calling Supabase `POST /rest/v1/rpc/claim_n8n_execution` (`{ "p_submission_id": "<submission_id>", "p_execution_id": "{{ $execution.id }}", "p_stale_after_seconds": 120 }`) using a `service_role` credential.
2. Only proceed with HubSpot/email mutations when `claimed === true`. If `claimed === false` and `completed_at` is null, treat it as an active/unfinished duplicate execution (do not re-run side effects); only suppress as a duplicate when `completed_at` is present (or after verifying the original completed).
3. Verify workflow timeout/cancellation and downstream concurrency controls before relying on stale takeover. `claim_n8n_execution` can allow a stale takeover after `p_stale_after_seconds` for an unfinished claim; if a prior execution can still be running or retrying after that floor, takeover can overlap CRM/email mutations. In that case, prevent takeover (use a stale window longer than the maximum execution/cancellation window, or disable takeover) until the prior execution is terminated, and/or ensure downstream controls make duplicate mutations impossible.
4. Make every downstream mutation idempotent and keyed by `submission_id` (or persist durable per-operation checkpoints before/after each side effect). This is required because a stale takeover can overlap a slow prior execution, and a completion PATCH can fail after CRM/email side effects already happened.
5. If the completion PATCH fails after side effects, do not assume reclaim is safe. Recovery must preserve completed effects: resume only missing checkpointed steps and never resend email / repeat non-idempotent CRM mutations. If a provider cannot be made idempotent or checkpointed, disable stale takeover for that workflow and reconcile manually.
6. On full success (all required CRM/email steps completed and idempotency/checkpoint records confirmed), mark the claim complete via `PATCH /rest/v1/n8n_processed_leads?submission_id=eq.<submission_id>` with `{ "completed_at": "<now ISO>", "execution_id": "{{ $execution.id }}" }` (service_role). Do **not** mark `completed_at` on partial/failure paths.
7. Update `Respond 200 - Lead Captured` to include `completed: true, status: "completed", executionId: $execution.id` only after step 6 succeeds. Stale reclaim is only acceptable when steps 3-5 guarantee duplicate side effects cannot occur.

---

## 4. End-to-End Staging Verification Checklist

1. **Smoke & GA4 Isolation:** Load `/`, `/demo/`, `/pricing/`, `/lead-leak-audit/`, `/privacy/`, `/terms/`, `/cookies/` on staging. Confirm zero console errors and verify no GA4 requests fire unless a dedicated test property is configured and accepted.
2. **Validation & Security:** Submit `companyFax` filled (`400`), non-boolean consent (`400`), invalid Turnstile token (`403`), and unauthorized `POST /api/lead/retry` (`401`).
3. **Happy Path & Idempotency:** Submit a valid lead -> confirm `public.leads` row transitions to `completed` with `n8n_execution_id`; replay same `submission_id` -> `200 { ok: true, duplicate: true }` without re-calling n8n.
4. **Durable Recovery & Ceiling:** Temporarily deactivate `UE9qAPvs6uNy6dZs`, submit a lead -> verify `status = 'failed'`, `retry_count = 3`, and future `next_retry_at`. Re-enable `UE9qAPvs6uNy6dZs`, invoke `POST /api/lead/retry` with `Authorization: Bearer <CRON_SECRET>`, and confirm transition to `completed`.
5. **Rate Limit Test:** Send >8 requests in 10 minutes from one IP and verify `429` with `Retry-After`.
