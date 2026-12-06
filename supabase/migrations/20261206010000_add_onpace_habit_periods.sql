-- Essenshell OnPace: fluctuating habit active periods [started_on, ended_on)
-- Supports multiple archive/restore cycles with same-day effect:
-- - Creating or restoring a habit takes effect on today's local date (started_on = today, ended_on = NULL).
-- - Archiving a habit takes effect on today's local date (ended_on = today, exclusive; or deleted if started >= today).

-- 1. Active period intervals per habit (half-open [started_on, ended_on))
create table public.onpace_habit_periods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  habit_id uuid not null,
  started_on date not null,
  ended_on date,
  created_at timestamptz not null default timezone('utc', now()),
  constraint onpace_habit_periods_habit_fk
    foreign key (habit_id, user_id)
    references public.onpace_habits (id, user_id)
    on delete cascade,
  constraint onpace_habit_periods_valid_range
    check (ended_on is null or ended_on > started_on)
);

-- Guarantee at most one open (currently active) period per habit
create unique index idx_onpace_habit_periods_one_open
  on public.onpace_habit_periods (habit_id)
  where ended_on is null;

-- Support composite FK (habit_id, user_id) and fast per-user/per-habit lookups
create index idx_onpace_habit_periods_habit_user
  on public.onpace_habit_periods (habit_id, user_id);

create index idx_onpace_habit_periods_user_habit_start
  on public.onpace_habit_periods (user_id, habit_id, started_on);

alter table public.onpace_habit_periods enable row level security;

revoke all on table public.onpace_habit_periods from anon, authenticated;
grant select on table public.onpace_habit_periods to authenticated;
grant all on table public.onpace_habit_periods to service_role;

create policy "onpace_habit_periods_select_own"
  on public.onpace_habit_periods
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- 2. Backfill existing habits with their initial period
insert into public.onpace_habit_periods (user_id, habit_id, started_on, ended_on)
select
  h.user_id,
  h.id,
  h.started_on,
  case
    when h.archived_at is null then null
    else (
      timezone(
        coalesce(nullif(trim(p.timezone), ''), 'America/Costa_Rica'),
        h.archived_at
      )
    )::date
  end as ended_on
from public.onpace_habits h
left join public.profiles p on p.id = h.user_id
where not exists (
  select 1
  from public.onpace_habit_periods hp
  where hp.habit_id = h.id
)
and (
  h.archived_at is null
  or (
    timezone(
      coalesce(nullif(trim(p.timezone), ''), 'America/Costa_Rica'),
      h.archived_at
    )
  )::date > h.started_on
);

-- 3. Trigger: open initial period when a new habit is inserted
create or replace function public.onpace_init_habit_period()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.archived_at is null then
    insert into public.onpace_habit_periods (user_id, habit_id, started_on, ended_on)
    values (new.user_id, new.id, new.started_on, null)
    on conflict do nothing;
  end if;

  return new;
end;
$$;

revoke all on function public.onpace_init_habit_period() from public, anon, authenticated;

create trigger trg_onpace_habits_init_period
  after insert on public.onpace_habits
  for each row
  execute function public.onpace_init_habit_period();

-- 4. Trigger: keep onpace_habit_periods synced on archive / restore (same-day effect)
create or replace function public.onpace_sync_habit_periods_on_archive()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date;
  v_reopened_id uuid;
begin
  if old.archived_at is not distinct from new.archived_at then
    return new;
  end if;

  v_today := public.onpace_user_today(new.user_id);

  -- Transition: active -> archived (takes effect today, exclusive end = v_today)
  if old.archived_at is null and new.archived_at is not null then
    -- If created or restored today, remove that zero-day open period
    delete from public.onpace_habit_periods
    where habit_id = new.id
      and user_id = new.user_id
      and ended_on is null
      and started_on >= v_today;

    -- Otherwise close the open period so it is active up to yesterday (ended_on = v_today)
    update public.onpace_habit_periods
    set ended_on = v_today
    where habit_id = new.id
      and user_id = new.user_id
      and ended_on is null
      and started_on < v_today;

    return new;
  end if;

  -- Transition: archived -> active (takes effect today)
  if old.archived_at is not null and new.archived_at is null then
    -- If archived earlier today, simply reopen that period without leaving a gap
    select id into v_reopened_id
    from public.onpace_habit_periods
    where habit_id = new.id
      and user_id = new.user_id
      and ended_on = v_today
    order by started_on desc
    limit 1;

    if v_reopened_id is not null then
      update public.onpace_habit_periods
      set ended_on = null
      where id = v_reopened_id;
    else
      insert into public.onpace_habit_periods (user_id, habit_id, started_on, ended_on)
      values (new.user_id, new.id, v_today, null)
      on conflict do nothing;
    end if;

    return new;
  end if;

  return new;
end;
$$;

revoke all on function public.onpace_sync_habit_periods_on_archive() from public, anon, authenticated;

create trigger trg_onpace_habits_sync_periods
  after update of archived_at on public.onpace_habits
  for each row
  execute function public.onpace_sync_habit_periods_on_archive();

-- 5. Keep onpace_sync_habit_started_on aligned with the earliest period if a past log is inserted
create or replace function public.onpace_sync_habit_started_on()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_earliest_period_id uuid;
begin
  update public.onpace_habits
  set started_on = least(started_on, new.log_date)
  where id = new.habit_id
    and user_id = new.user_id
    and started_on > new.log_date;

  select id into v_earliest_period_id
  from public.onpace_habit_periods
  where habit_id = new.habit_id
    and user_id = new.user_id
  order by started_on asc
  limit 1;

  if v_earliest_period_id is not null then
    update public.onpace_habit_periods
    set started_on = least(started_on, new.log_date)
    where id = v_earliest_period_id
      and started_on > new.log_date;
  end if;

  return new;
end;
$$;

-- 6. Update public Home summary RPC to check active period coverage for today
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
      where l.user_id = v_uid
        and l.log_date = v_today
        and exists (
          select 1
          from public.onpace_habit_periods p
          where p.habit_id = l.habit_id
            and p.user_id = v_uid
            and p.started_on <= v_today
            and (p.ended_on is null or p.ended_on > v_today)
        )
    ) as completed_today,
    (
      select count(*)::integer
      from public.onpace_habits h
      where h.user_id = v_uid
        and exists (
          select 1
          from public.onpace_habit_periods p
          where p.habit_id = h.id
            and p.user_id = v_uid
            and p.started_on <= v_today
            and (p.ended_on is null or p.ended_on > v_today)
        )
    ) as active_habits_count;
end;
$$;
