-- Migration 0007: align the staging execution claim RPC with the verified
-- three-argument production definition. Preserve the retired two-argument
-- implementation under a non-callable legacy name if it exists.
-- Capture-only workflows fence completion by execution ID.

do $$
begin
  if to_regprocedure('public.claim_n8n_execution(uuid,text)') is not null then
    alter function public.claim_n8n_execution(uuid, text) rename to claim_n8n_execution_legacy;
    revoke all on function public.claim_n8n_execution_legacy(uuid, text) from public, anon, authenticated, service_role;
  end if;
end;
$$;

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
