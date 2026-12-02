-- Essenshell OnPace module schema:
-- - Helper: onpace_user_today(user_id)
-- - onpace_habits & onpace_habit_logs (with BEFORE INSERT started_on sync trigger)
-- - onpace_reflection_fields & onpace_reflection_entries
-- - onpace_months, onpace_monthly_goals & onpace_monthly_goal_items
-- - onpace_notification_log (server-only idempotency log)
-- - Public RPCs: onpace_seed_defaults, onpace_get_home_summary

-- 0. Helper returning today's civil date in the user's configured IANA timezone
create or replace function public.onpace_user_today(p_user_id uuid)
returns date
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(
    (
      select (timezone(coalesce(nullif(trim(p.timezone), ''), 'America/Costa_Rica'), now()))::date
      from public.profiles p
      where p.id = p_user_id
    ),
    (timezone('America/Costa_Rica', now()))::date
  );
$$;

revoke all on function public.onpace_user_today(uuid) from public, anon;
grant execute on function public.onpace_user_today(uuid) to authenticated, service_role;

-- 1. Continuous daily habits (soft-archive only; no physical DELETE for clients)
create table public.onpace_habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 60),
  position integer not null default 0 check (position >= 0),
  started_on date not null,
  archived_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint onpace_habits_id_user_unique unique (id, user_id)
);

create unique index idx_onpace_habits_active_name
  on public.onpace_habits (user_id, lower(trim(name)))
  where archived_at is null;

create index idx_onpace_habits_user_archived_pos
  on public.onpace_habits (user_id, archived_at, position);

create trigger set_onpace_habits_updated_at
  before update on public.onpace_habits
  for each row
  execute function public.set_updated_at();

alter table public.onpace_habits enable row level security;

revoke all on table public.onpace_habits from anon, authenticated;
grant select, insert, update on table public.onpace_habits to authenticated;
grant all on table public.onpace_habits to service_role;

create policy "onpace_habits_select_own"
  on public.onpace_habits
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "onpace_habits_insert_own"
  on public.onpace_habits
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "onpace_habits_update_own"
  on public.onpace_habits
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 2. Atomic daily habit logs (restricted to current month and <= local today for clients)
create table public.onpace_habit_logs (
  user_id uuid not null references auth.users(id) on delete cascade,
  habit_id uuid not null,
  log_date date not null,
  created_at timestamptz not null default timezone('utc', now()),
  primary key (habit_id, log_date),
  constraint onpace_habit_logs_habit_fk
    foreign key (habit_id, user_id)
    references public.onpace_habits (id, user_id)
    on delete cascade
);

create index idx_onpace_habit_logs_user_date
  on public.onpace_habit_logs (user_id, log_date);

create index idx_onpace_habit_logs_habit_user
  on public.onpace_habit_logs (habit_id, user_id);

-- Auto-adjust habit.started_on backward when logging an earlier day within the current month
create or replace function public.onpace_sync_habit_started_on()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.onpace_habits
  set started_on = least(started_on, new.log_date)
  where id = new.habit_id
    and user_id = new.user_id
    and started_on > new.log_date;

  return new;
end;
$$;

revoke all on function public.onpace_sync_habit_started_on() from public, anon, authenticated;

create trigger trg_onpace_habit_logs_sync_started_on
  before insert on public.onpace_habit_logs
  for each row
  execute function public.onpace_sync_habit_started_on();

alter table public.onpace_habit_logs enable row level security;

revoke all on table public.onpace_habit_logs from anon, authenticated;
grant select, insert, delete on table public.onpace_habit_logs to authenticated;
grant all on table public.onpace_habit_logs to service_role;

create policy "onpace_habit_logs_select_own"
  on public.onpace_habit_logs
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "onpace_habit_logs_insert_current_month"
  on public.onpace_habit_logs
  for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and log_date >= date_trunc('month', public.onpace_user_today((select auth.uid())))::date
    and log_date <= public.onpace_user_today((select auth.uid()))
  );

create policy "onpace_habit_logs_delete_current_month"
  on public.onpace_habit_logs
  for delete
  to authenticated
  using (
    (select auth.uid()) = user_id
    and log_date >= date_trunc('month', public.onpace_user_today((select auth.uid())))::date
    and log_date <= public.onpace_user_today((select auth.uid()))
  );

-- 3. Continuous daily reflection fields (soft-archive only; no physical DELETE for clients)
create table public.onpace_reflection_fields (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  position integer not null default 0 check (position >= 0),
  archived_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint onpace_reflection_fields_id_user_unique unique (id, user_id)
);

create unique index idx_onpace_reflection_fields_active_name
  on public.onpace_reflection_fields (user_id, lower(trim(name)))
  where archived_at is null;

create index idx_onpace_reflection_fields_user_archived_pos
  on public.onpace_reflection_fields (user_id, archived_at, position);

create trigger set_onpace_reflection_fields_updated_at
  before update on public.onpace_reflection_fields
  for each row
  execute function public.set_updated_at();

alter table public.onpace_reflection_fields enable row level security;

revoke all on table public.onpace_reflection_fields from anon, authenticated;
grant select, insert, update on table public.onpace_reflection_fields to authenticated;
grant all on table public.onpace_reflection_fields to service_role;

create policy "onpace_reflection_fields_select_own"
  on public.onpace_reflection_fields
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "onpace_reflection_fields_insert_own"
  on public.onpace_reflection_fields
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "onpace_reflection_fields_update_own"
  on public.onpace_reflection_fields
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 4. Daily reflection entries (restricted to current month and <= local today for clients)
create table public.onpace_reflection_entries (
  user_id uuid not null references auth.users(id) on delete cascade,
  field_id uuid not null,
  entry_date date not null,
  content text not null default '' check (char_length(content) <= 4000),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (field_id, entry_date),
  constraint onpace_reflection_entries_field_fk
    foreign key (field_id, user_id)
    references public.onpace_reflection_fields (id, user_id)
    on delete cascade
);

create index idx_onpace_reflection_entries_user_date
  on public.onpace_reflection_entries (user_id, entry_date);

create index idx_onpace_reflection_entries_field_user
  on public.onpace_reflection_entries (field_id, user_id);

create trigger set_onpace_reflection_entries_updated_at
  before update on public.onpace_reflection_entries
  for each row
  execute function public.set_updated_at();

alter table public.onpace_reflection_entries enable row level security;

revoke all on table public.onpace_reflection_entries from anon, authenticated;
grant select, insert, update, delete on table public.onpace_reflection_entries to authenticated;
grant all on table public.onpace_reflection_entries to service_role;

create policy "onpace_reflection_entries_select_own"
  on public.onpace_reflection_entries
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "onpace_reflection_entries_insert_current_month"
  on public.onpace_reflection_entries
  for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and entry_date >= date_trunc('month', public.onpace_user_today((select auth.uid())))::date
    and entry_date <= public.onpace_user_today((select auth.uid()))
  );

create policy "onpace_reflection_entries_update_current_month"
  on public.onpace_reflection_entries
  for update
  to authenticated
  using (
    (select auth.uid()) = user_id
    and entry_date >= date_trunc('month', public.onpace_user_today((select auth.uid())))::date
    and entry_date <= public.onpace_user_today((select auth.uid()))
  )
  with check (
    (select auth.uid()) = user_id
    and entry_date >= date_trunc('month', public.onpace_user_today((select auth.uid())))::date
    and entry_date <= public.onpace_user_today((select auth.uid()))
  );

create policy "onpace_reflection_entries_delete_current_month"
  on public.onpace_reflection_entries
  for delete
  to authenticated
  using (
    (select auth.uid()) = user_id
    and entry_date >= date_trunc('month', public.onpace_user_today((select auth.uid())))::date
    and entry_date <= public.onpace_user_today((select auth.uid()))
  );

-- 5. Monthly mantra (starts fresh on day 1 of each month)
create table public.onpace_months (
  user_id uuid not null references auth.users(id) on delete cascade,
  month_start date not null check (extract(day from month_start) = 1),
  mantra text not null default '' check (char_length(mantra) <= 500),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (user_id, month_start)
);

create trigger set_onpace_months_updated_at
  before update on public.onpace_months
  for each row
  execute function public.set_updated_at();

alter table public.onpace_months enable row level security;

revoke all on table public.onpace_months from anon, authenticated;
grant select, insert, update on table public.onpace_months to authenticated;
grant all on table public.onpace_months to service_role;

create policy "onpace_months_select_own"
  on public.onpace_months
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "onpace_months_insert_current_month"
  on public.onpace_months
  for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and month_start = date_trunc('month', public.onpace_user_today((select auth.uid())))::date
  );

create policy "onpace_months_update_current_month"
  on public.onpace_months
  for update
  to authenticated
  using (
    (select auth.uid()) = user_id
    and month_start = date_trunc('month', public.onpace_user_today((select auth.uid())))::date
  )
  with check (
    (select auth.uid()) = user_id
    and month_start = date_trunc('month', public.onpace_user_today((select auth.uid())))::date
  );

-- 6. Monthly goal blocks (target_count NULL = open goal; >= 1 = numeric goal)
create table public.onpace_monthly_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  month_start date not null check (extract(day from month_start) = 1),
  title text not null check (char_length(trim(title)) between 1 and 80),
  target_count integer check (target_count is null or target_count between 1 and 100),
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint onpace_monthly_goals_id_user_month_unique unique (id, user_id, month_start)
);

create index idx_onpace_monthly_goals_user_month_pos
  on public.onpace_monthly_goals (user_id, month_start, position);

create trigger set_onpace_monthly_goals_updated_at
  before update on public.onpace_monthly_goals
  for each row
  execute function public.set_updated_at();

alter table public.onpace_monthly_goals enable row level security;

revoke all on table public.onpace_monthly_goals from anon, authenticated;
grant select, insert, update, delete on table public.onpace_monthly_goals to authenticated;
grant all on table public.onpace_monthly_goals to service_role;

create policy "onpace_monthly_goals_select_own"
  on public.onpace_monthly_goals
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "onpace_monthly_goals_insert_current_month"
  on public.onpace_monthly_goals
  for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and month_start = date_trunc('month', public.onpace_user_today((select auth.uid())))::date
  );

create policy "onpace_monthly_goals_update_current_month"
  on public.onpace_monthly_goals
  for update
  to authenticated
  using (
    (select auth.uid()) = user_id
    and month_start = date_trunc('month', public.onpace_user_today((select auth.uid())))::date
  )
  with check (
    (select auth.uid()) = user_id
    and month_start = date_trunc('month', public.onpace_user_today((select auth.uid())))::date
  );

create policy "onpace_monthly_goals_delete_current_month"
  on public.onpace_monthly_goals
  for delete
  to authenticated
  using (
    (select auth.uid()) = user_id
    and month_start = date_trunc('month', public.onpace_user_today((select auth.uid())))::date
  );

-- 7. Monthly goal items (completion is derived from char_length(trim(content)) > 0)
create table public.onpace_monthly_goal_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  goal_id uuid not null,
  month_start date not null check (extract(day from month_start) = 1),
  content text not null default '' check (char_length(content) <= 300),
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint onpace_monthly_goal_items_goal_fk
    foreign key (goal_id, user_id, month_start)
    references public.onpace_monthly_goals (id, user_id, month_start)
    on delete cascade
);

create index idx_onpace_monthly_goal_items_goal_pos
  on public.onpace_monthly_goal_items (goal_id, user_id, month_start, position);

create index idx_onpace_monthly_goal_items_user_month
  on public.onpace_monthly_goal_items (user_id, month_start);

create trigger set_onpace_monthly_goal_items_updated_at
  before update on public.onpace_monthly_goal_items
  for each row
  execute function public.set_updated_at();

alter table public.onpace_monthly_goal_items enable row level security;

revoke all on table public.onpace_monthly_goal_items from anon, authenticated;
grant select, insert, update, delete on table public.onpace_monthly_goal_items to authenticated;
grant all on table public.onpace_monthly_goal_items to service_role;

create policy "onpace_monthly_goal_items_select_own"
  on public.onpace_monthly_goal_items
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "onpace_monthly_goal_items_insert_current_month"
  on public.onpace_monthly_goal_items
  for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and month_start = date_trunc('month', public.onpace_user_today((select auth.uid())))::date
  );

create policy "onpace_monthly_goal_items_update_current_month"
  on public.onpace_monthly_goal_items
  for update
  to authenticated
  using (
    (select auth.uid()) = user_id
    and month_start = date_trunc('month', public.onpace_user_today((select auth.uid())))::date
  )
  with check (
    (select auth.uid()) = user_id
    and month_start = date_trunc('month', public.onpace_user_today((select auth.uid())))::date
  );

create policy "onpace_monthly_goal_items_delete_current_month"
  on public.onpace_monthly_goal_items
  for delete
  to authenticated
  using (
    (select auth.uid()) = user_id
    and month_start = date_trunc('month', public.onpace_user_today((select auth.uid())))::date
  );

-- 8. Server-only notification idempotency log (empty_day & monthly_summary)
create table public.onpace_notification_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('empty_day', 'monthly_summary')),
  ref_date date not null,
  status text not null default 'sent' check (status in ('sent', 'skipped', 'failed')),
  error_message text,
  sent_at timestamptz not null default timezone('utc', now()),
  constraint onpace_notification_log_unique unique (user_id, kind, ref_date)
);

alter table public.onpace_notification_log enable row level security;

revoke all on table public.onpace_notification_log from anon, authenticated;
grant all on table public.onpace_notification_log to service_role;

-- 9. Idempotent seed of starter habits and reflection field on first activation
create or replace function public.onpace_seed_defaults()
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_today date;
  v_seeded boolean := false;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  v_today := public.onpace_user_today(v_uid);

  -- Habits and fields use soft-archive only, so existence checks are permanently idempotent.
  if not exists (select 1 from public.onpace_habits where user_id = v_uid) then
    insert into public.onpace_habits (user_id, name, position, started_on)
    values
      (v_uid, 'Movimiento', 0, v_today),
      (v_uid, 'Lectura', 1, v_today),
      (v_uid, 'Enfoque', 2, v_today);
    v_seeded := true;
  end if;

  if not exists (select 1 from public.onpace_reflection_fields where user_id = v_uid) then
    insert into public.onpace_reflection_fields (user_id, name, position)
    values (v_uid, 'Hechos relevantes', 0);
    v_seeded := true;
  end if;

  return v_seeded;
end;
$$;

revoke all on function public.onpace_seed_defaults() from public, anon;
grant execute on function public.onpace_seed_defaults() to authenticated;

-- 10. Public read-only Home summary interface ("Hoy: X/Y hábitos" / "Sin hábitos activos")
create or replace function public.onpace_get_home_summary()
returns table (
  completed_today integer,
  active_habits_count integer
)
language plpgsql
security invoker
stable
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_today date;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  v_today := public.onpace_user_today(v_uid);

  return query
  select
    (
      select count(*)::integer
      from public.onpace_habit_logs l
      join public.onpace_habits h
        on h.id = l.habit_id and h.user_id = l.user_id
      where l.user_id = v_uid
        and l.log_date = v_today
        and h.archived_at is null
    ) as completed_today,
    (
      select count(*)::integer
      from public.onpace_habits h
      where h.user_id = v_uid
        and h.archived_at is null
        and h.started_on <= v_today
    ) as active_habits_count;
end;
$$;

revoke all on function public.onpace_get_home_summary() from public, anon;
grant execute on function public.onpace_get_home_summary() to authenticated;
