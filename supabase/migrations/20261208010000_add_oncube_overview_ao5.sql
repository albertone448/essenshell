-- Essenshell OnCube: add ao5_ms to oncube_get_puzzle_overview()
-- Computes Average of 5 from the 5 most recent solves per active puzzle (dropping fastest and slowest).

drop function if exists public.oncube_get_puzzle_overview();

create function public.oncube_get_puzzle_overview()
returns table (
  puzzle_id text,
  puzzle_name text,
  "position" integer,
  solve_count integer,
  pb_ms integer,
  ao5_ms integer,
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
    ao5.ao5_ms,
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
      case
        when count(*) = 5 then
          round((sum(recent.duration_ms) - min(recent.duration_ms) - max(recent.duration_ms)) / 3.0)::integer
        else null
      end as ao5_ms
    from (
      select s.duration_ms
      from public.oncube_solves s
      where s.user_id = v_uid
        and s.puzzle_id = p.id
      order by s.created_at desc
      limit 5
    ) recent
  ) ao5 on true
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
