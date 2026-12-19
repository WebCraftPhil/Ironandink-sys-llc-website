-- Migration: 0003_phase3_durability_hardening.sql
-- Phase 3 prerequisites: Safe claim expiration floor (>= 60s), retry ceiling enforcement,
-- and durable atomic n8n deduplication table/RPC.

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

-- Durable atomic deduplication table for downstream n8n workflows
create table if not exists public.n8n_processed_leads (
  submission_id uuid primary key,
  execution_id text,
  claimed_at timestamptz not null default now(),
  completed_at timestamptz
);

alter table public.n8n_processed_leads enable row level security;
revoke all on table public.n8n_processed_leads from anon, authenticated;

drop function if exists public.claim_n8n_execution(uuid, text);

create or replace function public.claim_n8n_execution(
  p_submission_id uuid,
  p_execution_id text default null,
  p_stale_after_seconds integer default 120
)
returns table (
  claimed boolean,
  existing_execution_id text,
  claimed_at timestamptz,
  completed_at timestamptz
)
language plpgsql
security definer
as $$
declare
  v_now timestamptz := now();
  v_inserted record;
  v_existing record;
  v_resumed record;
begin
  insert into public.n8n_processed_leads as n (submission_id, execution_id, claimed_at, completed_at)
  values (p_submission_id, p_execution_id, v_now, null)
  on conflict (submission_id) do nothing
  returning n.execution_id, n.claimed_at, n.completed_at into v_inserted;

  if found then
    claimed := true;
    existing_execution_id := v_inserted.execution_id;
    claimed_at := v_inserted.claimed_at;
    completed_at := v_inserted.completed_at;
    return next;
    return;
  end if;

  select n.execution_id, n.claimed_at, n.completed_at
  into v_existing
  from public.n8n_processed_leads n
  where n.submission_id = p_submission_id
  for update;

  -- Completed executions are permanently suppressed.
  if v_existing.completed_at is not null then
    claimed := false;
    existing_execution_id := v_existing.execution_id;
    claimed_at := v_existing.claimed_at;
    completed_at := v_existing.completed_at;
    return next;
    return;
  end if;

  -- Unfinished claim: allow same-execution resume, or stale takeover after floor.
  -- WARNING: stale takeover can overlap a still-running prior execution.
  -- Only enable takeover when workflow timeout/cancellation guarantees no prior run
  -- can still mutate downstream systems after p_stale_after_seconds, or when every
  -- downstream mutation is idempotent/checkpointed by submission_id.
  if (
    (p_execution_id is not null and v_existing.execution_id = p_execution_id)
    or (
      v_existing.claimed_at < v_now - make_interval(secs => greatest(60, p_stale_after_seconds))
      and (p_execution_id is not null or v_existing.execution_id is null)
    )
  ) then
    update public.n8n_processed_leads n
    set
      execution_id = coalesce(p_execution_id, n.execution_id),
      claimed_at = v_now
    where n.submission_id = p_submission_id
      and n.completed_at is null
    returning n.execution_id, n.claimed_at, n.completed_at into v_resumed;

    claimed := true;
    existing_execution_id := v_resumed.execution_id;
    claimed_at := v_resumed.claimed_at;
    completed_at := v_resumed.completed_at;
    return next;
    return;
  end if;

  -- Another active unfinished execution owns the claim.
  claimed := false;
  existing_execution_id := v_existing.execution_id;
  claimed_at := v_existing.claimed_at;
  completed_at := v_existing.completed_at;
  return next;
end;
$$;

revoke all on function public.claim_n8n_execution(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.claim_n8n_execution(uuid, text, integer) to service_role;
grant select, insert, update on table public.n8n_processed_leads to service_role;
