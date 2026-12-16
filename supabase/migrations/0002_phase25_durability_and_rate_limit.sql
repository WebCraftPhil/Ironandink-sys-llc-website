-- Migration: 0002_phase25_durability_and_rate_limit.sql
-- Phase 2.5: Durable n8n job claiming, stale-job recovery, backoff, and shared-state rate limiting

alter table public.leads
  add column if not exists next_retry_at timestamptz,
  add column if not exists processing_started_at timestamptz,
  add column if not exists max_retries integer not null default 5 check (max_retries >= 1),
  add column if not exists n8n_execution_id text;

create index if not exists leads_due_retry_idx
  on public.leads (status, next_retry_at)
  where status in ('pending', 'failed', 'processing');

-- Atomically claim a single lead for n8n delivery (prevents concurrent double-delivery
-- and recovers stale 'processing' rows older than p_stale_after_seconds).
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
    and (
      status = 'pending'
      or (
        status = 'failed'
        and retry_count < max_retries
        and (next_retry_at is null or next_retry_at <= now())
      )
      or (
        status = 'processing'
        and processing_started_at is not null
        and processing_started_at < now() - make_interval(secs => p_stale_after_seconds)
      )
    )
  returning *;
$$;

-- Atomically claim a batch of due/stale leads for background recovery.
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
      status = 'pending'
      or (
        status = 'failed'
        and retry_count < max_retries
        and (next_retry_at is null or next_retry_at <= now())
      )
      or (
        status = 'processing'
        and processing_started_at is not null
        and processing_started_at < now() - make_interval(secs => p_stale_after_seconds)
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

-- Shared-state sliding-window/fixed-window rate limit table & atomic RPC
create table if not exists public.rate_limits (
  key text primary key,
  count integer not null default 1,
  window_start timestamptz not null default now()
);

alter table public.rate_limits enable row level security;
revoke all on table public.rate_limits from anon, authenticated;

create or replace function public.check_rate_limit(
  p_key text,
  p_limit integer default 8,
  p_window_seconds integer default 600
)
returns table (
  allowed boolean,
  remaining integer,
  reset_at timestamptz
)
language plpgsql
security definer
as $$
declare
  v_now timestamptz := now();
  v_count integer;
  v_window_start timestamptz;
begin
  insert into public.rate_limits as rl (key, count, window_start)
  values (p_key, 1, v_now)
  on conflict (key) do update
  set
    count = case
      when rl.window_start + make_interval(secs => p_window_seconds) <= v_now then 1
      else rl.count + 1
    end,
    window_start = case
      when rl.window_start + make_interval(secs => p_window_seconds) <= v_now then v_now
      else rl.window_start
    end
  returning rl.count, rl.window_start into v_count, v_window_start;

  allowed := v_count <= p_limit;
  remaining := greatest(0, p_limit - v_count);
  reset_at := v_window_start + make_interval(secs => p_window_seconds);
  return next;
end;
$$;

revoke all on function public.claim_lead_for_delivery(uuid, integer) from public, anon, authenticated;
revoke all on function public.claim_due_leads(integer, integer) from public, anon, authenticated;
revoke all on function public.check_rate_limit(text, integer, integer) from public, anon, authenticated;

grant execute on function public.claim_lead_for_delivery(uuid, integer) to service_role;
grant execute on function public.claim_due_leads(integer, integer) to service_role;
grant execute on function public.check_rate_limit(text, integer, integer) to service_role;

-- Ensure service_role has explicit table privileges (RLS remains enabled; anon/authenticated remain revoked).
grant select, insert, update on table public.leads to service_role;
