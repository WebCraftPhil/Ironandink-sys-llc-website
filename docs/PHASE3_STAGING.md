# Phase 3 Staging Deployment & Verification Runbook

This runbook prepares an isolated staging deployment of the **Iron & Ink Systems LLC** website (`dev` branch) on Cloudflare Workers (`workers.dev`) without touching `main`, production DNS (`ironandinksystems.com`), existing email services, or live marketing campaigns.

---

## 1. Dedicated Staging Supabase Project & Migrations

Use a **dedicated staging Supabase project** (separate `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`) to guarantee complete database isolation from production.

Apply canonical migrations 0001–0008 in order. The first three establish the schema:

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

Read-only Cloudflare state checked 2026-12-18: the staging Worker has a deployed
version and its `workers.dev` endpoint is enabled. The production Worker has a
deployed version at 100% but its `workers.dev` endpoint is disabled. This PR did
not deploy either Worker, and this control-plane check does not identify which
source commit is deployed.

Configure **staging** build-time vars and Worker secrets:
- **GA4:** Leave `NEXT_PUBLIC_GA4_ID` **unset** in staging (or set to a dedicated GA4 test property). Production GA4 (`G-QLW5MJWZ59`) is never loaded unless explicitly configured.
- **Turnstile:** Create a dedicated staging Turnstile widget covering only your `*.workers.dev` staging hostname. Never use the public dummy `1x0000...` key in deployed environments.
- **Dedicated `CRON_SECRET`:** Generate a distinct `CRON_SECRET` separate from `N8N_WEBHOOK_SECRET` (`/api/lead/retry` requires `CRON_SECRET` and does not fall back to `N8N_WEBHOOK_SECRET`).

For a **new Worker's first deployment**, bootstrap all required secrets with the
initial Worker version instead of deploying an unprovisioned Worker and attaching
secrets afterward. Put the staging values in the gitignored `.dev.vars.staging`
(dotenv format) with `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`,
`N8N_WEBHOOK_URL`, `N8N_WEBHOOK_AUTH_HEADER`, `N8N_WEBHOOK_SECRET`,
`CRON_SECRET`, `TURNSTILE_SECRET`, and `TURNSTILE_HOSTNAMES`, then run the
bootstrap flow (it builds the Worker selected by `CLOUDFLARE_ENV=staging` and
uploads the secrets atomically with that version):

```bash
# First deployment of a new staging Worker: build + provision all secrets together
pnpm run bootstrap:staging
```

For regular redeployments after the Worker already has its secrets bound (or to
rotate individual secrets), use the normal deploy flow and update bindings as
needed:

```bash
# Deploy staging Worker (uses iron-and-ink-website-staging)
pnpm run deploy:staging

# Bind or rotate server-only secrets on iron-and-ink-website-staging
npx cf workers secrets update SUPABASE_URL --worker iron-and-ink-website-staging
npx cf workers secrets update SUPABASE_SERVICE_ROLE_KEY --worker iron-and-ink-website-staging
npx cf workers secrets update N8N_WEBHOOK_URL --worker iron-and-ink-website-staging
npx cf workers secrets update N8N_WEBHOOK_AUTH_HEADER --worker iron-and-ink-website-staging
npx cf workers secrets update N8N_WEBHOOK_SECRET --worker iron-and-ink-website-staging
npx cf workers secrets update CRON_SECRET --worker iron-and-ink-website-staging
npx cf workers secrets update TURNSTILE_SECRET --worker iron-and-ink-website-staging
npx cf workers secrets update TURNSTILE_HOSTNAMES --worker iron-and-ink-website-staging
```

**Production first deployment:** use the same bootstrap pattern with the
production Worker selected by `CLOUDFLARE_ENV=production` and a gitignored
`.dev.vars.production` containing the production values for all required secrets
listed above:

```bash
# First deployment of the production Worker: build + provision all secrets together
pnpm run bootstrap:prod

# Regular production redeployments after secrets are bound
pnpm run deploy:prod
```

---

## 3. Isolated n8n Staging Workflows & Durable Deduplication

**Current state verified 2026-12-19:** staging migration history is 0001–0008;
production remains 0001–0005. Production capture workflow `dxJ056XtK2eqmPSJ`
is active and uses durable database claims and verified completion. The legacy
workflow `3ZajO8nidrRkRyOm` remains inactive. Staging capture workflow
`UE9qAPvs6uNy6dZs` is active on version
`df3ba806-9347-4a3d-afb4-4eea38fc6ba3` and now uses the same capture-only
durable claim and completion protocol, against the separate staging database.
The staging recovery scheduler remains inactive. Manual execution 3792 authenticated and found zero due leads;
3793 reconciled an intentionally stale synthetic lead with zero webhook POSTs,
retaining original execution 3788 and consent evidence. All four staging leads
were verified completed afterward.

Migration review: the redundant `0004_prevent_acknowledged_lead_reclaim.sql`
was never applied in either database and was removed locally on 2026-12-19
with approval because `0005_no_repost_acknowledged_leads.sql` supersedes it.
The canonical applied `0004_fix_function_search_paths.sql` is retained.

Staging has received 0005, 0006 (reconciliation lease and terminal failures),
and 0007 (aligns the three-argument claim RPC with production and disables
the legacy two-argument overload). Migration 0008 preserves previous applied
migration files and introduces the corrected recovery and execution claim guards.
Staging applied 0008 on 2026-12-19; production needs 0006–0008 before deploying the updated Worker.
Do not reapply existing migrations or change production without approval.

Manual staging workflow tests replayed the two previously submitted synthetic
leads: execution 3777 (SMS opted in), 3778 (SMS not opted in), and 3779
(duplicate of 3777). Both consent records verified and both ledger rows
completed. The duplicate returned the original completion without a second
write. A rollback-only SQL test verified active-claim exclusion, stale
takeover and completed-claim exclusion. The new staging workflow was then
published. The manual replay validates n8n and Supabase, not the newly built
Worker or public webhook authentication; retest those after staging deploy.

Two staging workflows exist in n8n:

1. **`Iron & Ink Systems - Lead Capture (Staging Test)`** (`UE9qAPvs6uNy6dZs`)
   - Path: `POST /webhook/iron-ink-lead-capture-staging`
   - Verify a dedicated `httpHeaderAuth` credential is attached to `Webhook - Staging Lead Capture` (`Header Name: X-IronInk-Webhook-Secret`, `Value: <N8N_WEBHOOK_SECRET>`). The read-only workflow view confirms header authentication is required but does not expose a credential value.
   - Active; verifies persisted consent, atomically claims and writes completion to `n8n_processed_leads`, and returns completion only after verification. It has zero HubSpot, email, or SMS side effects.

2. **`Iron & Ink Systems - Lead Recovery Scheduler (Staging)`** (`MGq7d97X7yYrDbov`)
   - Runs every 5 minutes and sends `POST` to your deployed `https://iron-and-ink-website-staging.<subdomain>.workers.dev/api/lead/retry`.
   - Attach a dedicated `httpHeaderAuth` credential (`Header Name: Authorization`, `Value: Bearer <CRON_SECRET>`) and set Error Workflow to `Iron & Ink - Central Error Handler` (`Wd4xfEPDpOAlwNC1`).

**Activation state:** the staging capture workflow (`UE9qAPvs6uNy6dZs`) is active. The staging recovery scheduler (`MGq7d97X7yYrDbov`) is inactive. The legacy production workflow (`3ZajO8nidrRkRyOm`) is intentionally inactive; do not activate it.

### Legacy Workflow Note
The active production capture workflow is `dxJ056XtK2eqmPSJ`; it already uses durable atomic claims and verified completion. The following historical checklist describes the inactive legacy workflow `3ZajO8nidrRkRyOm` only and is not a prerequisite for production capture:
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
4. **Durable Recovery & Ceiling:** Temporarily make the isolated staging webhook return a retryable failure and submit a lead. Verify each POST attempt has a durable reservation in `retry_count` before it begins, `next_retry_at` is populated only while budget remains, and exhaustion is terminal (`failed`, no `next_retry_at`). Restore the staging webhook and call `/api/lead/retry` with `Authorization: Bearer <CRON_SECRET>`; verify each lead is claimed immediately before its own delivery.
5. **Rate Limit Test:** Send >8 requests in 10 minutes from one IP and verify `429` with `Retry-After`.

### Durable delivery and consent compatibility contract

- The Worker keeps `processing_started_at` unchanged while a delivery claim is owned. Every status write during delivery filters on that timestamp and requires a returned row; a zero-row update means ownership was lost and the webhook must not be sent.
- The Worker reserves each POST by incrementing `retry_count` with the claim-owner guard before sending. A restart consumes that reservation, so it cannot reset the retry budget.
- Migration 0006 adds `terminal_failure`; automatic claim functions skip terminal HTTP/configuration failures while recoverable queued failures remain eligible until their retry time or budget ceiling.
- Before every webhook POST, recovery checks `n8n_processed_leads`. Completed rows reconcile the website lead to `completed`; fresh unfinished claims remain `processing`; stale unfinished claims remain awaiting reconciliation without another automatic POST; investigate and resolve them explicitly. Lookup failure stops delivery. A missing row allows a POST.
- The recovery handler also leases stale acknowledged leads and rows whose durable ledger is already complete, including terminal website failures, so completion can be reconciled without another POST. Migration 0006 supplies these claims and guards every claimable state against completed-ledger reposts.
- Production workflow `dxJ056XtK2eqmPSJ` already uses `claim_n8n_execution`, verifies and stores completion, and responds only after persistence succeeds. Staging workflow `UE9qAPvs6uNy6dZs` now follows the same durable capture-only protocol; both consent paths and the duplicate response were verified in manual replays.
- Consent payload keys are unchanged (`marketing_consent`/`emailMarketingConsent`, `sms_consent`/`smsConsent`, `consent_version`/`consentVersion`, `consent_text`/`consentWording`, timestamp aliases). The new consent version records both email and SMS checkbox wording and checked state in `consent_text`; update any n8n consent audit parser to retain that full text. SMS remains optional and unchecked by default.
- A webhook 2xx without explicit completion remains `processing`; do not infer downstream completion from transport acknowledgment alone.
