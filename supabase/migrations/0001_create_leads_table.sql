-- Migration: 0001_create_leads_table.sql
-- Iron & Ink Systems LLC - Lead capture persistence & delivery tracking

create extension if not exists pgcrypto;

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null unique,
  source_page text not null,
  status text not null default 'pending' check (status in ('pending', 'processing', 'completed', 'failed')),
  retry_count integer not null default 0 check (retry_count >= 0),
  last_attempt_at timestamptz,
  last_error text,

  -- Contact & business fields
  first_name text not null,
  last_name text,
  email text not null,
  phone text,
  company text,
  trade_or_industry text,
  monthly_missed_calls text,
  message text,

  -- Optional Lead Leak Audit diagnostic payload
  audit_score integer check (audit_score is null or (audit_score >= 0 and audit_score <= 100)),
  audit_breakdown jsonb,

  -- Server-generated consent audit trail
  marketing_consent boolean not null default false,
  sms_consent boolean not null default false,
  consent_timestamp timestamptz not null default now(),
  consent_version text not null,
  consent_text text not null,

  -- Request & attribution metadata
  ip_address text,
  user_agent text,
  utm_source text,
  utm_medium text,
  utm_campaign text,

  -- Webhook forwarding telemetry
  n8n_response_status integer,
  n8n_forwarded_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists leads_status_idx on public.leads (status);
create index if not exists leads_created_at_idx on public.leads (created_at desc);
create index if not exists leads_email_idx on public.leads (lower(email));

create or replace function public.set_leads_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_leads_updated_at on public.leads;
create trigger trg_leads_updated_at
  before update on public.leads
  for each row
  execute function public.set_leads_updated_at();

-- Lock down table: only service_role (server-side API routes) may read/write.
alter table public.leads enable row level security;

revoke all on table public.leads from anon, authenticated;
grant select, insert, update on table public.leads to service_role;
