# Phase 3 Staging Deployment & Verification Runbook

This runbook prepares an isolated staging deployment of the **Iron & Ink Systems LLC** website (`dev` branch) on Cloudflare Workers (`workers.dev`) without touching `main`, production DNS (`ironandinksystems.com`), existing email services, or live marketing campaigns.

---

## 1. Supabase Staging Migrations

Apply both migrations in order to your staging (or dedicated) Supabase project:

1. [`supabase/migrations/0001_create_leads_table.sql`](../supabase/migrations/0001_create_leads_table.sql)
   - Creates `public.leads` with `submission_id` uniqueness, status check (`pending`, `processing`, `completed`, `failed`), consent audit fields, and RLS locked to `service_role`.
2. [`supabase/migrations/0002_phase25_durability_and_rate_limit.sql`](../supabase/migrations/0002_phase25_durability_and_rate_limit.sql)
   - Adds `next_retry_at`, `processing_started_at`, `max_retries`, and `n8n_execution_id`.
   - Creates atomic RPCs `public.claim_lead_for_delivery`, `public.claim_due_leads`, and `public.check_rate_limit` (shared-state rate limiting across Worker isolates).

Verify in Supabase SQL Editor that `public.leads` and `public.rate_limits` have RLS enabled and no `anon`/`authenticated` grants.

---

## 2. Cloudflare Workers Staging Environment & Secrets

Create a staging Turnstile widget in Cloudflare Dashboard covering only your staging `*.workers.dev` hostname (and `localhost` for local dev if desired—never use the public dummy `1x0000...` key in deployed environments).

Configure secrets on the staging Worker (never commit secrets or paste them into chat):

```bash
# Public build-time vars (set in .env.local for local dev or Cloudflare Worker vars)
NEXT_PUBLIC_TURNSTILE_SITEKEY=<staging-turnstile-sitekey>
NEXT_PUBLIC_GA4_ID=G-QLW5MJWZ59

# Server-only Worker secrets
npx cf workers secret put SUPABASE_URL
npx cf workers secret put SUPABASE_SERVICE_ROLE_KEY
npx cf workers secret put N8N_WEBHOOK_URL          # https://n8n-with-ai-assistant-knbp.srv1369701.hstgr.cloud/webhook/iron-ink-lead-capture-staging
npx cf workers secret put N8N_WEBHOOK_SECRET       # Must match n8n staging headerAuth credential
npx cf workers secret put CRON_SECRET              # Used by n8n recovery scheduler -> /api/lead/retry
npx cf workers secret put TURNSTILE_SECRET         # Staging Turnstile secret
npx cf workers secret put TURNSTILE_HOSTNAMES      # e.g. iron-and-ink-website-staging.<subdomain>.workers.dev
```

Optional: bind a Cloudflare Workers Rate Limiting binding (`RATE_LIMITER`) in `cloudflare.config.ts` if you want edge-layer rate limiting ahead of `SupabaseRateLimiter`.

---

## 3. Isolated n8n Staging Workflows (No Live CRM/Email Side Effects)

Two isolated workflows were created in n8n (currently **inactive** so nothing runs until you attach credentials):

1. **`Iron & Ink Systems - Lead Capture (Staging Test)`** (ID: `UE9qAPvs6uNy6dZs`)
   - Webhook path: `POST /webhook/iron-ink-lead-capture-staging`
   - Update its `Webhook - Staging Lead Capture` credential from the auto-assigned placeholder (`Pexels`) to a dedicated `httpHeaderAuth` credential (`Header Name: X-IronInk-Webhook-Secret`, `Value: <N8N_WEBHOOK_SECRET>`).
   - Enforces `submission_id` / `Idempotency-Key` deduplication via workflow static data and returns `{ ok: true, completed: true, status: "completed", staging: true, submissionId, executionId }` with **zero** HubSpot, email, or SMS side effects.
   - Activate **only** this staging workflow when testing. Leave `Iron & Ink Systems - Website Lead Capture & Follow-Up` (`3ZajO8nidrRkRyOm`) inactive until production cutover.

2. **`Iron & Ink Systems - Lead Recovery Scheduler (Staging)`** (ID: `MGq7d97X7yYrDbov`)
   - Runs every 5 minutes and sends `POST` to `https://<your-staging-worker>.workers.dev/api/lead/retry`.
   - Attach an `httpHeaderAuth` credential (`Header Name: Authorization`, `Value: Bearer <CRON_SECRET>`), update the URL to your deployed staging `workers.dev` URL, and set Error Workflow to `Iron & Ink - Central Error Handler` (`Wd4xfEPDpOAlwNC1`) before activating.

---

## 4. End-to-End Staging Verification Checklist

1. **Smoke & Pages:** Load `/`, `/demo/`, `/pricing/`, `/lead-leak-audit/`, `/privacy/`, `/terms/`, `/cookies/` on the staging URL. Confirm zero console errors, zero HighLevel/Termly/Meta scripts, and GA4 `G-QLW5MJWZ59` only loads after clicking **Accept Analytics** (and clears `_ga*` cookies on **Essential Only**).
2. **Turnstile & Validation:** Submit a form with `companyFax` filled (expect `400`), missing boolean consent (expect `400`), and invalid Turnstile token (expect `403`).
3. **Happy Path & Idempotency:** Submit a valid lead on `/` or `/demo/`:
   - Confirm row created in `public.leads` with `status = 'completed'`, `n8n_execution_id` populated, and server-generated `consent_timestamp`.
   - Replay the exact same `submission_id` -> `/api/lead` returns `200 { ok: true, duplicate: true }` without re-calling n8n.
4. **Durable Recovery Test:** Temporarily deactivate `UE9qAPvs6uNy6dZs` (or point `N8N_WEBHOOK_URL` to a 503 endpoint), submit a lead, and verify `public.leads` records `status = 'failed'`, `retry_count = 3`, and a future `next_retry_at`. Re-enable `UE9qAPvs6uNy6dZs`, invoke `POST /api/lead/retry` with `Authorization: Bearer <CRON_SECRET>` (or let `MGq7d97X7yYrDbov` run), and confirm the row transitions to `completed`.
5. **Rate Limit Test:** Send >8 requests in 10 minutes from one IP and verify `429` with `Retry-After`.
