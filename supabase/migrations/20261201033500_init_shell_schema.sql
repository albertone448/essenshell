-- Essenshell initial shell schema: profiles, user_modules, telegram_link_codes, triggers, and RLS.

create extension if not exists citext with schema extensions;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- 1. User profiles (1-to-1 with auth.users)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username extensions.citext unique,
  display_name text,
  timezone text not null default 'America/Costa_Rica',
  onboarding_completed_at timestamptz,
  telegram_chat_id bigint unique,
  telegram_linked_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint profiles_username_format check (
    username is null or username::text ~ '^[a-z0-9_]{3,20}$'
  )
);

create trigger set_profiles_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

alter table public.profiles enable row level security;

revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;
-- Clients may only edit safe profile fields; username and Telegram fields are server-managed.
grant update (display_name, timezone, onboarding_completed_at) on table public.profiles to authenticated;

create policy "profiles_select_own"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id);

create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Automatically provision a profile row whenever a user is created in auth.users.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  raw_username text;
  raw_display_name text;
begin
  raw_username := nullif(lower(trim(new.raw_user_meta_data ->> 'username')), '');
  raw_display_name := nullif(trim(new.raw_user_meta_data ->> 'display_name'), '');

  insert into public.profiles (id, username, display_name)
  values (new.id, raw_username::extensions.citext, raw_display_name);

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- 2. Per-user module activation and ordering
create table public.user_modules (
  user_id uuid not null references auth.users(id) on delete cascade,
  module_id text not null check (char_length(trim(module_id)) > 0),
  enabled boolean not null default true,
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (user_id, module_id)
);

create index idx_user_modules_user_position
  on public.user_modules (user_id, position);

create trigger set_user_modules_updated_at
  before update on public.user_modules
  for each row
  execute function public.set_updated_at();

alter table public.user_modules enable row level security;

revoke all on table public.user_modules from anon, authenticated;
grant select, insert, update, delete on table public.user_modules to authenticated;

create policy "user_modules_select_own"
  on public.user_modules
  for select
  to authenticated
  using (auth.uid() = user_id);

create policy "user_modules_insert_own"
  on public.user_modules
  for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "user_modules_update_own"
  on public.user_modules
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "user_modules_delete_own"
  on public.user_modules
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- 3. One-time Telegram link codes (server-only via service_role; never exposed to clients)
create table public.telegram_link_codes (
  code text primary key check (code ~ '^[A-Za-z0-9_-]{16,64}$'),
  user_id uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default timezone('utc', now())
);

create index idx_telegram_link_codes_user_id
  on public.telegram_link_codes (user_id);

alter table public.telegram_link_codes enable row level security;

revoke all on table public.telegram_link_codes from anon, authenticated;
