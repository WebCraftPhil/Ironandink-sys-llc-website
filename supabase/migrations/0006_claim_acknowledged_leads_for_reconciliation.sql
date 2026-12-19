-- Migration 0006: lease acknowledged leads for reconciliation without reposting.
-- Run only after review; do not apply remotely as part of this PR.

alter table public.leads
  add column if not exists terminal_failure boolean not null default false;

create or replace function public.claim_lead_for_delivery(
  p_submission_id uuid,
  p_stale_after_seconds integer default 120
)
returns setof public.leads
language sql
security definer
set search_path = public, pg_temp
as $$
  with reconciled_exhausted as (
    update public.leads
    set status = 'failed',
        terminal_failure = true,
        last_error = coalesce(last_error, 'Reconciled stale processing after retry ceiling'),
        next_retry_at = null,
        processing_started_at = null
    where submission_id = p_submission_id
      and status = 'processing'
      and retry_count >= max_retries
      and processing_started_at is not null
      and processing_started_at < now() - make_interval(secs => greatest(60, p_stale_after_seconds))
      and n8n_forwarded_at is null
      and not exists (
        select 1 from public.n8n_processed_leads n
        where n.submission_id = public.leads.submission_id
      )
    returning id
  )
  update public.leads
  set status = 'processing',
      processing_started_at = now(),
      last_attempt_at = now()
  where submission_id = p_submission_id
    and retry_count < max_retries
    and terminal_failure = false
    and n8n_forwarded_at is null
    and (
      (status = 'pending' and terminal_failure = false)
      or (status = 'failed' and terminal_failure = false
          and (next_retry_at is null or next_retry_at <= now()))
      or (status = 'processing'
          and processing_started_at < now() - make_interval(secs => greatest(60, p_stale_after_seconds))
          and n8n_forwarded_at is null)
    )
    and not exists (
      select 1 from public.n8n_processed_leads n
      where n.submission_id = public.leads.submission_id
        and n.completed_at is not null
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
set search_path = public, pg_temp
as $$
  with reconciled_exhausted as (
    update public.leads
    set status = 'failed',
        terminal_failure = true,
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
        and not exists (
          select 1 from public.n8n_processed_leads n
          where n.submission_id = public.leads.submission_id
        )
      order by processing_started_at asc
      limit greatest(1, least(p_limit, 50))
      for update skip locked
    )
    returning id
  ),
  candidates as (
    select id
    from public.leads
    where retry_count < max_retries
      and terminal_failure = false
      and n8n_forwarded_at is null
      and (
        (status = 'pending' and terminal_failure = false)
        or (status = 'failed' and terminal_failure = false
            and (next_retry_at is null or next_retry_at <= now()))
        or (status = 'processing'
            and processing_started_at is not null
            and processing_started_at < now() - make_interval(secs => greatest(60, p_stale_after_seconds))
            and n8n_forwarded_at is null)
      )
      and not exists (
        select 1 from public.n8n_processed_leads n
        where n.submission_id = public.leads.submission_id
          and n.completed_at is not null
      )
    order by coalesce(next_retry_at, created_at) asc
    limit greatest(1, least(p_limit, 50))
    for update skip locked
  )
  update public.leads l
  set status = 'processing',
      processing_started_at = now(),
      last_attempt_at = now()
  from candidates c
  where l.id = c.id
  returning l.*;
$$;

revoke all on function public.claim_lead_for_delivery(uuid, integer) from public, anon, authenticated;
revoke all on function public.claim_due_leads(integer, integer) from public, anon, authenticated;
grant execute on function public.claim_lead_for_delivery(uuid, integer) to service_role;
grant execute on function public.claim_due_leads(integer, integer) to service_role;

create or replace function public.claim_acknowledged_leads_for_reconciliation(
  p_limit integer default 1,
  p_stale_after_seconds integer default 120
)
returns setof public.leads
language sql
security definer
set search_path = public, pg_temp
as $$
  with candidates as (
    select id
    from public.leads
    where (
        exists (
          select 1 from public.n8n_processed_leads n
          where n.submission_id = public.leads.submission_id
            and n.completed_at is not null
        )
        and (
          status in ('pending', 'failed')
          or (status = 'processing'
              and processing_started_at is not null
              and processing_started_at < now() - make_interval(secs => greatest(60, p_stale_after_seconds)))
        )
      )
      or (status in ('pending', 'failed') and n8n_forwarded_at is not null)
      or (
        status = 'processing'
        and n8n_forwarded_at is not null
        and processing_started_at is not null
        and processing_started_at < now() - make_interval(secs => greatest(60, p_stale_after_seconds))
      )
      or (
        status in ('processing', 'failed')
        and processing_started_at is not null
        and processing_started_at < now() - make_interval(secs => greatest(60, p_stale_after_seconds))
        and exists (
          select 1 from public.n8n_processed_leads n
          where n.submission_id = public.leads.submission_id
            and n.completed_at is null
            and n.claimed_at < now() - make_interval(secs => greatest(60, p_stale_after_seconds))
        )
      )
    and (
      status <> 'failed'
      or next_retry_at is null
      or next_retry_at <= now()
    )
    order by coalesce(n8n_forwarded_at, created_at) asc
    limit greatest(1, least(p_limit, 10))
    for update skip locked
  )
  update public.leads l
  set status = 'processing',
      processing_started_at = now()
  from candidates c
  where l.id = c.id
  returning l.*;
$$;

revoke all on function public.claim_acknowledged_leads_for_reconciliation(integer, integer)
  from public, anon, authenticated;
grant execute on function public.claim_acknowledged_leads_for_reconciliation(integer, integer)
  to service_role;
