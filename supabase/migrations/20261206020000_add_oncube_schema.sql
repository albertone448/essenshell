-- Essenshell OnCube module schema:
-- - oncube_puzzles (read-only catalog with stable slug IDs: '3x3', '2x2')
-- - oncube_user_puzzles (per-user puzzle activation and ordering without losing solves)
-- - oncube_solves (immutable solve records with duration_ms and scramble)
-- - Public RPCs: oncube_seed_defaults, oncube_get_home_summary,
--   oncube_get_puzzle_overview, oncube_get_puzzle_stats

-- 1. Base puzzle catalog (read-only for authenticated users; extensible via future migrations)
create table public.oncube_puzzles (
  id text primary key check (id ~ '^[a-z0-9_-]{2,32}$'),
  name text not null check (char_length(trim(name)) between 1 and 40),
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default timezone('utc', now())
);

insert into public.oncube_puzzles (id, name, position)
values
  ('3x3', '3x3', 0),
  ('2x2', '2x2', 1)
on conflict (id) do nothing;

alter table public.oncube_puzzles enable row level security;

revoke all on table public.oncube_puzzles from anon, authenticated;
grant select on table public.oncube_puzzles to authenticated;
grant all on table public.oncube_puzzles to service_role;

create policy "oncube_puzzles_select_authenticated"
  on public.oncube_puzzles
  for select
  to authenticated
  using (true);

-- 2. Per-user puzzle preferences (enabling/disabling never deletes solves)
create table public.oncube_user_puzzles (
  user_id uuid not null references auth.users(id) on delete cascade,
  puzzle_id text not null references public.oncube_puzzles(id) on delete restrict,
  enabled boolean not null default true,
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (user_id, puzzle_id)
);

create index idx_oncube_user_puzzles_puzzle_id
  on public.oncube_user_puzzles (puzzle_id);

create index idx_oncube_user_puzzles_user_enabled_pos
  on public.oncube_user_puzzles (user_id, enabled, position);

create trigger set_oncube_user_puzzles_updated_at
  before update on public.oncube_user_puzzles
  for each row
  execute function public.set_updated_at();

alter table public.oncube_user_puzzles enable row level security;

revoke all on table public.oncube_user_puzzles from anon, authenticated;
grant select, insert, update on table public.oncube_user_puzzles to authenticated;
grant all on table public.oncube_user_puzzles to service_role;

create policy "oncube_user_puzzles_select_own"
  on public.oncube_user_puzzles
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "oncube_user_puzzles_insert_own"
  on public.oncube_user_puzzles
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "oncube_user_puzzles_update_own"
  on public.oncube_user_puzzles
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 3. Immutable solve records (no UPDATE grant; solves are created or deleted)
create table public.oncube_solves (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  puzzle_id text not null references public.oncube_puzzles(id) on delete restrict,
  duration_ms integer not null check (duration_ms > 0 and duration_ms <= 86400000),
  scramble text not null check (char_length(trim(scramble)) between 1 and 1000),
  created_at timestamptz not null default timezone('utc', now())
);

create index idx_oncube_solves_user_puzzle_created
  on public.oncube_solves (user_id, puzzle_id, created_at desc);

create index idx_oncube_solves_user_created
  on public.oncube_solves (user_id, created_at desc);

create index idx_oncube_solves_user_puzzle_duration
  on public.oncube_solves (user_id, puzzle_id, duration_ms asc);

create index idx_oncube_solves_puzzle_id
  on public.oncube_solves (puzzle_id);

alter table public.oncube_solves enable row level security;

revoke all on table public.oncube_solves from anon, authenticated;
grant select, insert, delete on table public.oncube_solves to authenticated;
grant all on table public.oncube_solves to service_role;

create policy "oncube_solves_select_own"
  on public.oncube_solves
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "oncube_solves_insert_own"
  on public.oncube_solves
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "oncube_solves_delete_own"
  on public.oncube_solves
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 4. Idempotent initial seed: enables 3x3 and 2x2 only if the user has no puzzle rows yet
create or replace function public.oncube_seed_defaults()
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

  if exists (select 1 from public.oncube_user_puzzles where user_id = v_uid) then
    return false;
  end if;

  insert into public.oncube_user_puzzles (user_id, puzzle_id, enabled, position)
  select v_uid, p.id, true, p.position
  from public.oncube_puzzles p
  where p.id in ('3x3', '2x2')
  order by p.position asc
  on conflict (user_id, puzzle_id) do nothing;

  return true;
end;
$$;

revoke all on function public.oncube_seed_defaults() from public, anon;
grant execute on function public.oncube_seed_defaults() to authenticated;

-- 5. Public read-only Home summary interface (latest solve across active puzzles only)
create or replace function public.oncube_get_home_summary()
returns table (
  puzzle_id text,
  puzzle_name text,
  duration_ms integer,
  created_at timestamptz
)
language plpgsql
security invoker
stable
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  return query
  select
    s.puzzle_id,
    p.name as puzzle_name,
    s.duration_ms,
    s.created_at
  from public.oncube_solves s
  join public.oncube_user_puzzles up
    on up.user_id = s.user_id
   and up.puzzle_id = s.puzzle_id
   and up.enabled = true
  join public.oncube_puzzles p
    on p.id = s.puzzle_id
  where s.user_id = v_uid
  order by s.created_at desc
  limit 1;
end;
$$;

revoke all on function public.oncube_get_home_summary() from public, anon;
grant execute on function public.oncube_get_home_summary() to authenticated;

-- 6. Active puzzles overview (PB and latest solve per active puzzle without scanning full history to client)
create or replace function public.oncube_get_puzzle_overview()
returns table (
  puzzle_id text,
  puzzle_name text,
  "position" integer,
  solve_count integer,
  pb_ms integer,
  last_duration_ms integer,
  last_created_at timestamptz
)
language plpgsql
security invoker
stable
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  return query
  select
    p.id as puzzle_id,
    p.name as puzzle_name,
    up.position as "position",
    coalesce(agg.solve_count, 0)::integer as solve_count,
    agg.pb_ms,
    latest.duration_ms as last_duration_ms,
    latest.created_at as last_created_at
  from public.oncube_user_puzzles up
  join public.oncube_puzzles p
    on p.id = up.puzzle_id
  left join lateral (
    select
      count(*)::integer as solve_count,
      min(s.duration_ms) as pb_ms
    from public.oncube_solves s
    where s.user_id = v_uid
      and s.puzzle_id = p.id
  ) agg on true
  left join lateral (
    select
      s.duration_ms,
      s.created_at
    from public.oncube_solves s
    where s.user_id = v_uid
      and s.puzzle_id = p.id
    order by s.created_at desc
    limit 1
  ) latest on true
  where up.user_id = v_uid
    and up.enabled = true
  order by up.position asc, p.position asc;
end;
$$;

revoke all on function public.oncube_get_puzzle_overview() from public, anon;
grant execute on function public.oncube_get_puzzle_overview() to authenticated;

-- 7. Exact PB and solve count for a single puzzle (avoids fetching full history after save/delete)
create or replace function public.oncube_get_puzzle_stats(p_puzzle_id text)
returns table (
  solve_count integer,
  pb_ms integer
)
language plpgsql
security invoker
stable
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  return query
  select
    count(*)::integer as solve_count,
    min(s.duration_ms) as pb_ms
  from public.oncube_solves s
  where s.user_id = v_uid
    and s.puzzle_id = p_puzzle_id;
end;
$$;

revoke all on function public.oncube_get_puzzle_stats(text) from public, anon;
grant execute on function public.oncube_get_puzzle_stats(text) to authenticated;
