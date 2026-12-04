-- Add opt-in OnTrack daily summary email toggle to public.profiles
-- and server-only idempotency log public.ontrack_daily_email_log.

alter table public.profiles
  add column if not exists ontrack_daily_email_enabled boolean not null default false;

grant select (ontrack_daily_email_enabled) on table public.profiles to authenticated;
grant update (ontrack_daily_email_enabled) on table public.profiles to authenticated;

create table if not exists public.ontrack_daily_email_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  ref_date date not null,
  status text not null default 'sent' check (status in ('sent', 'failed')),
  error_message text,
  sent_at timestamptz not null default timezone('utc', now()),
  constraint ontrack_daily_email_log_unique unique (user_id, ref_date)
);

alter table public.ontrack_daily_email_log enable row level security;

revoke all on table public.ontrack_daily_email_log from anon, authenticated;
grant all on table public.ontrack_daily_email_log to service_role;
