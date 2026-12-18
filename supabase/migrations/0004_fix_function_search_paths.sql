-- Migration: 0004_fix_function_search_paths.sql
-- Fixes Supabase Security Advisor "Function Search Path Mutable" warnings
-- by pinning search_path on all public functions before production cutover.

alter function public.set_leads_updated_at()
  set search_path = public, pg_temp;

alter function public.claim_lead_for_delivery(uuid, integer)
  set search_path = public, pg_temp;

alter function public.claim_due_leads(integer, integer)
  set search_path = public, pg_temp;

alter function public.check_rate_limit(text, integer, integer)
  set search_path = public, pg_temp;

alter function public.claim_n8n_execution(uuid, text, integer)
  set search_path = public, pg_temp;
