-- Migration 0008: forward-only recovery and execution claim corrections.
-- Preserves already-applied 0003, 0006, and 0007; requires 0001-0007.
-- Protect existing downstream claims from retry-ceiling cleanup and disallow anonymous stale takeovers.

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
      (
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

CREATE OR REPLACE FUNCTION public.claim_n8n_execution(p_submission_id uuid, p_execution_id text DEFAULT NULL::text, p_stale_after_seconds integer DEFAULT 120)
 RETURNS TABLE(claimed boolean, existing_execution_id text, claimed_at timestamp with time zone, completed_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
$function$;

revoke all on function public.claim_n8n_execution(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.claim_n8n_execution(uuid, text, integer) to service_role;
