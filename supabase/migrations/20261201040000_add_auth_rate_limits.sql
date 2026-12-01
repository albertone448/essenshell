-- Internal rate-limiting table and atomic counter for public auth Edge Functions.

create table public.auth_rate_limits (
  key text primary key,
  attempts integer not null default 1 check (attempts >= 1),
  window_started_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.auth_rate_limits enable row level security;

revoke all on table public.auth_rate_limits from anon, authenticated;

create or replace function public.check_and_increment_auth_rate_limit(
  p_key text,
  p_max_attempts integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := timezone('utc', now());
  v_attempts integer;
begin
  insert into public.auth_rate_limits (key, attempts, window_started_at, updated_at)
  values (p_key, 1, v_now, v_now)
  on conflict (key) do update
    set attempts = case
          when public.auth_rate_limits.window_started_at + make_interval(secs => p_window_seconds) <= v_now
            then 1
          else public.auth_rate_limits.attempts + 1
        end,
        window_started_at = case
          when public.auth_rate_limits.window_started_at + make_interval(secs => p_window_seconds) <= v_now
            then v_now
          else public.auth_rate_limits.window_started_at
        end,
        updated_at = v_now
  returning attempts into v_attempts;

  return v_attempts <= p_max_attempts;
end;
$$;

revoke all on function public.check_and_increment_auth_rate_limit(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.check_and_increment_auth_rate_limit(text, integer, integer)
  to service_role;
