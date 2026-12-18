-- Migration: 0005_no_repost_acknowledged_leads.sql
-- Prevent stale processing leads that were already forwarded/acknowledged by n8n
-- (n8n_forwarded_at set) from being reclaimed for another POST. These require
-- status reconciliation/completion confirmation, not redelivery.

create or replace function public.claim_lead_for_delivery(
  p_submission_id uuid,
  p_stale_after_seconds integer default 120
)
returns setof public.leads
language sql
security definer
as $$
  with reconciled_exhausted as (
    -- Reconcile stale processing rows that have exhausted retries.
    -- This prevents permanently stuck "processing" status without permitting another delivery.
    update public.leads
    set
      status = 'failed',
      last_error = coalesce(last_error, 'Reconciled stale processing after retry ceiling'),
      next_retry_at = null,
      processing_started_at = null
    where submission_id = p_submission_id
      and status = 'processing'
      and retry_count >= max_retries
      and processing_started_at is not null
      and processing_started_at < now() - make_interval(secs => greatest(60, p_stale_after_seconds))
      and n8n_forwarded_at is null
    returning id
  )
  update public.leads
  set
    status = 'processing',
    processing_started_at = now(),
    last_attempt_at = now()
  where submission_id = p_submission_id
    and retry_count < max_retries
    and (
      status = 'pending'
      or (
        status = 'failed'
        and (next_retry_at is null or next_retry_at <= now())
      )
      or (
        status = 'processing'
        and processing_started_at is not null
        and processing_started_at < now() - make_interval(secs => greatest(60, p_stale_after_seconds))
        and n8n_forwarded_at is null
      )
    )
  returning *;
$$;

create or replace function public.claim_due_leads(
  p_limit integer default 10,
  p_stale_after_seconds integer default 120
)
returns setof public.leads
language sql
security definer
as $$
  with reconciled_exhausted as (
    update public.leads
    set
      status = 'failed',
      last_error = coalesce(last_error, 'Reconciled stale processing after retry ceiling'),
      next_retry_at = null,
      processing_started_at = null
    where id in (
      select id
      from public.leads
      where status = 'processing'
        and retry_count >= max_retries
        and processing_started_at is not null
        and processing_started_at < now() - make_interval(secs => greatest(60, p_stale_after_seconds))
        and n8n_forwarded_at is null
      order by processing_started_at asc
      limit greatest(1, least(p_limit, 50))
      for update skip locked
    )
    returning id
  ),
  candidates as (
    select id
    from public.leads
    where
      retry_count < max_retries
      and (
        status = 'pending'
        or (
          status = 'failed'
          and (next_retry_at is null or next_retry_at <= now())
        )
        or (
          status = 'processing'
          and processing_started_at is not null
          and processing_started_at < now() - make_interval(secs => greatest(60, p_stale_after_seconds))
          and n8n_forwarded_at is null
        )
      )
    order by coalesce(next_retry_at, created_at) asc
    limit greatest(1, least(p_limit, 50))
    for update skip locked
  )
  update public.leads l
  set
    status = 'processing',
    processing_started_at = now(),
    last_attempt_at = now()
  from candidates c
  where l.id = c.id
  returning l.*;
$$;

alter function public.claim_lead_for_delivery(uuid, integer)
  set search_path = public, pg_temp;

alter function public.claim_due_leads(integer, integer)
  set search_path = public, pg_temp;
