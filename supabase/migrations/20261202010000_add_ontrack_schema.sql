-- Essenshell OnTrack module schema:
-- - Shell notification/schedule preferences on profiles and user_modules
-- - ontrack_types (soft-archive, 10 brand category colors)
-- - ontrack_series (RRULE templates)
-- - ontrack_items (materialized occurrences + standalone tasks/events)
-- - ontrack_alerts (precomputed reminder queue)
-- - Public RPCs: ontrack_seed_default_types, ontrack_get_home_summary, ontrack_recalculate_pending_alerts

-- 1. Shell preferences for reminders and per-module muting
alter table public.profiles
  add column if not exists default_alert_time time not null default '07:00:00',
  add column if not exists notifications_enabled boolean not null default true;

grant update (default_alert_time, notifications_enabled) on table public.profiles to authenticated;

alter table public.user_modules
  add column if not exists notifications_muted boolean not null default false;

-- 2. User-defined OnTrack types (soft-archive only; no physical DELETE for clients)
create table public.ontrack_types (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 50),
  color text not null check (
    color in (
      'verde',
      'turquesa',
      'azul',
      'indigo',
      'violeta',
      'rosa',
      'rojo',
      'naranja',
      'ocre',
      'pizarra'
    )
  ),
  default_rrule text,
  default_time time,
  default_alerts jsonb not null default '[]'::jsonb check (jsonb_typeof(default_alerts) = 'array'),
  archived_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint ontrack_types_id_user_unique unique (id, user_id)
);

create unique index idx_ontrack_types_active_name
  on public.ontrack_types (user_id, lower(trim(name)))
  where archived_at is null;

create index idx_ontrack_types_user_archived
  on public.ontrack_types (user_id, archived_at);

create trigger set_ontrack_types_updated_at
  before update on public.ontrack_types
  for each row
  execute function public.set_updated_at();

alter table public.ontrack_types enable row level security;

revoke all on table public.ontrack_types from anon, authenticated;
grant select, insert, update on table public.ontrack_types to authenticated;
grant all on table public.ontrack_types to service_role;

create policy "ontrack_types_select_own"
  on public.ontrack_types
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "ontrack_types_insert_own"
  on public.ontrack_types
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "ontrack_types_update_own"
  on public.ontrack_types
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 3. Recurring series templates (RFC 5545 RRULE)
create table public.ontrack_series (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('task', 'event')),
  title text not null check (char_length(trim(title)) between 1 and 200),
  notes text,
  type_id uuid,
  rrule text not null check (char_length(trim(rrule)) > 0),
  dtstart date not null,
  due_time time,
  alerts_config jsonb not null default '[]'::jsonb check (jsonb_typeof(alerts_config) = 'array'),
  cadence text not null check (cadence in ('routine', 'punctual')),
  is_daily boolean not null default false,
  materialized_until date,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint ontrack_series_id_user_unique unique (id, user_id),
  constraint ontrack_series_type_fk
    foreign key (type_id, user_id)
    references public.ontrack_types (id, user_id)
    on delete set null (type_id)
);

create index idx_ontrack_series_user_materialized
  on public.ontrack_series (user_id, materialized_until);

create index idx_ontrack_series_type_user
  on public.ontrack_series (type_id, user_id)
  where type_id is not null;

create trigger set_ontrack_series_updated_at
  before update on public.ontrack_series
  for each row
  execute function public.set_updated_at();

alter table public.ontrack_series enable row level security;

revoke all on table public.ontrack_series from anon, authenticated;
grant select, insert, update, delete on table public.ontrack_series to authenticated;
grant all on table public.ontrack_series to service_role;

create policy "ontrack_series_select_own"
  on public.ontrack_series
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "ontrack_series_insert_own"
  on public.ontrack_series
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "ontrack_series_update_own"
  on public.ontrack_series
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "ontrack_series_delete_own"
  on public.ontrack_series
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 4. Concrete tasks and events (standalone or materialized from a series)
create table public.ontrack_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  series_id uuid,
  occurrence_date date,
  kind text not null check (kind in ('task', 'event')),
  title text not null check (char_length(trim(title)) between 1 and 200),
  notes text,
  type_id uuid,
  due_date date,
  due_time time,
  alerts_config jsonb not null default '[]'::jsonb check (jsonb_typeof(alerts_config) = 'array'),
  cadence text not null default 'punctual' check (cadence in ('routine', 'punctual')),
  is_daily boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'completed', 'omitted', 'expired')),
  completed_at timestamptz,
  omitted_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint ontrack_items_event_requires_date check (kind = 'task' or due_date is not null),
  constraint ontrack_items_time_requires_date check (due_date is not null or due_time is null),
  constraint ontrack_items_event_only_pending check (kind = 'task' or status = 'pending'),
  constraint ontrack_items_series_fk
    foreign key (series_id, user_id)
    references public.ontrack_series (id, user_id)
    on delete set null (series_id),
  constraint ontrack_items_type_fk
    foreign key (type_id, user_id)
    references public.ontrack_types (id, user_id)
    on delete set null (type_id)
);

create unique index idx_ontrack_items_series_occurrence
  on public.ontrack_items (series_id, occurrence_date)
  where series_id is not null and occurrence_date is not null;

create index idx_ontrack_items_user_status_date
  on public.ontrack_items (user_id, status, due_date);

create index idx_ontrack_items_user_finished
  on public.ontrack_items (user_id, updated_at desc)
  where status in ('completed', 'omitted');

create index idx_ontrack_items_series_user
  on public.ontrack_items (series_id, user_id)
  where series_id is not null;

create index idx_ontrack_items_type_user
  on public.ontrack_items (type_id, user_id)
  where type_id is not null;

create trigger set_ontrack_items_updated_at
  before update on public.ontrack_items
  for each row
  execute function public.set_updated_at();

alter table public.ontrack_items enable row level security;

revoke all on table public.ontrack_items from anon, authenticated;
grant select, insert, update, delete on table public.ontrack_items to authenticated;
grant all on table public.ontrack_items to service_role;

create policy "ontrack_items_select_own"
  on public.ontrack_items
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "ontrack_items_insert_own"
  on public.ontrack_items
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "ontrack_items_update_own"
  on public.ontrack_items
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "ontrack_items_delete_own"
  on public.ontrack_items
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 5. Precomputed reminder queue
create table public.ontrack_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  item_id uuid not null references public.ontrack_items(id) on delete cascade,
  offset_unit text not null check (offset_unit in ('minutes', 'hours', 'days')),
  offset_value integer not null check (offset_value >= 0),
  at_time time,
  fire_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending', 'sent', 'cancelled', 'failed')),
  sent_at timestamptz,
  telegram_message_id bigint,
  error_message text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index idx_ontrack_alerts_pending_fire
  on public.ontrack_alerts (fire_at)
  where status = 'pending';

create index idx_ontrack_alerts_item_id
  on public.ontrack_alerts (item_id);

create index idx_ontrack_alerts_user_id
  on public.ontrack_alerts (user_id);

create trigger set_ontrack_alerts_updated_at
  before update on public.ontrack_alerts
  for each row
  execute function public.set_updated_at();

alter table public.ontrack_alerts enable row level security;

revoke all on table public.ontrack_alerts from anon, authenticated;
grant select, insert, update, delete on table public.ontrack_alerts to authenticated;
grant all on table public.ontrack_alerts to service_role;

create policy "ontrack_alerts_select_own"
  on public.ontrack_alerts
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "ontrack_alerts_insert_own"
  on public.ontrack_alerts
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "ontrack_alerts_update_own"
  on public.ontrack_alerts
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "ontrack_alerts_delete_own"
  on public.ontrack_alerts
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 6. Idempotent seed of the 3 initial OnTrack types per user
create or replace function public.ontrack_seed_default_types()
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  -- Types use soft-archive and are never physically deleted, so existence check is permanently idempotent.
  if exists (select 1 from public.ontrack_types where user_id = v_uid) then
    return false;
  end if;

  insert into public.ontrack_types (user_id, name, color, default_rrule, default_time, default_alerts)
  values
    (
      v_uid,
      'Pagos',
      'azul',
      'FREQ=MONTHLY',
      null,
      '[{"unit":"days","value":3,"at_time":null},{"unit":"days","value":0,"at_time":null}]'::jsonb
    ),
    (
      v_uid,
      'Cumpleaños',
      'naranja',
      'FREQ=YEARLY',
      null,
      '[{"unit":"days","value":7,"at_time":null},{"unit":"days","value":1,"at_time":null},{"unit":"days","value":0,"at_time":null}]'::jsonb
    ),
    (
      v_uid,
      'Personal',
      'violeta',
      null,
      null,
      '[{"unit":"days","value":1,"at_time":null},{"unit":"days","value":0,"at_time":null}]'::jsonb
    );

  return true;
end;
$$;

revoke all on function public.ontrack_seed_default_types() from public, anon;
grant execute on function public.ontrack_seed_default_types() to authenticated;

-- 7. Public read-only summary interface for the Home card
create or replace function public.ontrack_get_home_summary()
returns table (
  overdue_count integer,
  today_tasks_count integer,
  today_events_count integer
)
language plpgsql
security invoker
stable
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_tz text := 'America/Costa_Rica';
  v_today date;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  select coalesce(nullif(trim(p.timezone), ''), 'America/Costa_Rica')
    into v_tz
  from public.profiles p
  where p.id = v_uid;

  v_today := (timezone(v_tz, now()))::date;

  return query
  select
    count(*) filter (
      where i.kind = 'task'
        and i.status = 'pending'
        and i.is_daily = false
        and i.due_date < v_today
    )::integer as overdue_count,
    count(*) filter (
      where i.kind = 'task'
        and i.status = 'pending'
        and i.due_date = v_today
    )::integer as today_tasks_count,
    count(*) filter (
      where i.kind = 'event'
        and i.status = 'pending'
        and i.due_date = v_today
    )::integer as today_events_count
  from public.ontrack_items i
  where i.user_id = v_uid;
end;
$$;

revoke all on function public.ontrack_get_home_summary() from public, anon;
grant execute on function public.ontrack_get_home_summary() to authenticated;

-- 8. Recalculate pending alerts after a user updates timezone or default_alert_time in Settings
create or replace function public.ontrack_recalculate_pending_alerts()
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_tz text := 'America/Costa_Rica';
  v_default_time time := '07:00:00';
  v_updated integer := 0;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  select
    coalesce(nullif(trim(p.timezone), ''), 'America/Costa_Rica'),
    coalesce(p.default_alert_time, '07:00:00'::time)
    into v_tz, v_default_time
  from public.profiles p
  where p.id = v_uid;

  update public.ontrack_alerts a
  set fire_at = case
    when a.offset_unit = 'days' then
      ((i.due_date - a.offset_value) + coalesce(a.at_time, v_default_time)) at time zone v_tz
    when a.offset_unit = 'hours' then
      ((i.due_date + coalesce(i.due_time, v_default_time)) at time zone v_tz)
        - make_interval(hours => a.offset_value)
    else
      ((i.due_date + coalesce(i.due_time, v_default_time)) at time zone v_tz)
        - make_interval(mins => a.offset_value)
  end
  from public.ontrack_items i
  where a.item_id = i.id
    and a.user_id = v_uid
    and i.user_id = v_uid
    and a.status = 'pending'
    and i.status = 'pending'
    and i.due_date is not null;

  get diagnostics v_updated = row_count;
  return v_updated;
end;
$$;

revoke all on function public.ontrack_recalculate_pending_alerts() from public, anon;
grant execute on function public.ontrack_recalculate_pending_alerts() to authenticated;
