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
  with candidates as (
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

create or replace function public.claim_n8n_execution(
  p_submission_id uuid,
  p_execution_id text default null
)
returns table (
  claimed boolean,
  existing_execution_id text,
  claimed_at timestamptz
)
language plpgsql
security definer
as $$
declare
  v_inserted_id uuid;
  v_existing record;
begin
  insert into public.n8n_processed_leads (submission_id, execution_id)
  values (p_submission_id, p_execution_id)
  on conflict (submission_id) do nothing
  returning n8n_processed_leads.submission_id into v_inserted_id;

  if v_inserted_id is not null then
    claimed := true;
    existing_execution_id := p_execution_id;
    claimed_at := now();
    return next;
    return;
  end if;

  select n.execution_id, n.claimed_at
  into v_existing
  from public.n8n_processed_leads n
  where n.submission_id = p_submission_id;

  claimed := false;
  existing_execution_id := v_existing.execution_id;
  claimed_at := v_existing.claimed_at;
  return next;
end;
$$;

revoke all on function public.claim_n8n_execution(uuid, text) from public, anon, authenticated;
grant execute on function public.claim_n8n_execution(uuid, text) to service_role;
