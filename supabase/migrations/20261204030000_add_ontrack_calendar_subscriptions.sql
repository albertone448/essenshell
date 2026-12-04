-- OnTrack external public calendar subscriptions (.ics / webcal://)
-- Multi-user isolated with composite FKs, RLS InitPlan, and partial unique index on (subscription_id, external_uid).

create table if not exists public.ontrack_calendar_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  feed_url text not null check (char_length(trim(feed_url)) between 8 and 2000),
  type_id uuid null,
  default_alerts jsonb not null default '[]'::jsonb check (jsonb_typeof(default_alerts) = 'array'),
  enabled boolean not null default true,
  last_synced_at timestamptz null,
  last_sync_status text null check (last_sync_status is null or last_sync_status in ('ok', 'error')),
  last_sync_error text null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint ontrack_calendar_subscriptions_id_user_unique unique (id, user_id),
  constraint ontrack_calendar_subscriptions_type_fk
    foreign key (type_id, user_id)
    references public.ontrack_types (id, user_id)
    on delete set null (type_id)
);

create index if not exists idx_ontrack_calendar_subscriptions_user_created
  on public.ontrack_calendar_subscriptions (user_id, created_at);

create index if not exists idx_ontrack_calendar_subscriptions_type_user
  on public.ontrack_calendar_subscriptions (type_id, user_id)
  where type_id is not null;

create trigger set_ontrack_calendar_subscriptions_updated_at
  before update on public.ontrack_calendar_subscriptions
  for each row
  execute function public.set_updated_at();

alter table public.ontrack_calendar_subscriptions enable row level security;

revoke all on table public.ontrack_calendar_subscriptions from anon, authenticated;
grant select, insert, update, delete on table public.ontrack_calendar_subscriptions to authenticated;
grant all on table public.ontrack_calendar_subscriptions to service_role;

create policy "ontrack_calendar_subscriptions_select_own"
  on public.ontrack_calendar_subscriptions
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "ontrack_calendar_subscriptions_insert_own"
  on public.ontrack_calendar_subscriptions
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "ontrack_calendar_subscriptions_update_own"
  on public.ontrack_calendar_subscriptions
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "ontrack_calendar_subscriptions_delete_own"
  on public.ontrack_calendar_subscriptions
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Extend public.ontrack_items with external subscription traceability
alter table public.ontrack_items
  add column if not exists subscription_id uuid null,
  add column if not exists external_uid text null;

alter table public.ontrack_items
  drop constraint if exists ontrack_items_subscription_fk;

alter table public.ontrack_items
  add constraint ontrack_items_subscription_fk
    foreign key (subscription_id, user_id)
    references public.ontrack_calendar_subscriptions (id, user_id)
    on delete set null (subscription_id);

create unique index if not exists ontrack_items_subscription_uid_unique
  on public.ontrack_items (subscription_id, external_uid)
  where subscription_id is not null and external_uid is not null;

create index if not exists ontrack_items_subscription_user_idx
  on public.ontrack_items (subscription_id, user_id)
  where subscription_id is not null;
