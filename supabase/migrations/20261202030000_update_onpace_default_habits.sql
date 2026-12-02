-- OnPace incremental migration: update default starter habits to the 6 confirmed habits
-- and migrate existing starter rows (Movimiento, Lectura, Enfoque) cleanly.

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
      (v_uid, 'Ejercicio', 0, v_today),
      (v_uid, 'Guitarra', 1, v_today),
      (v_uid, 'Alimentación', 2, v_today),
      (v_uid, 'Lectura', 3, v_today),
      (v_uid, 'Postulaciones', 4, v_today),
      (v_uid, 'Formación', 5, v_today);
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

-- Replace the previous 3 placeholder habits (Movimiento, Lectura, Enfoque) for existing users
do $$
declare
  v_uid uuid;
  v_today date;
begin
  for v_uid in
    select distinct user_id
    from public.onpace_habits
    where name in ('Movimiento', 'Enfoque')
  loop
    v_today := public.onpace_user_today(v_uid);

    delete from public.onpace_habits
    where user_id = v_uid
      and name in ('Movimiento', 'Lectura', 'Enfoque');

    insert into public.onpace_habits (user_id, name, position, started_on)
    values
      (v_uid, 'Ejercicio', 0, v_today),
      (v_uid, 'Guitarra', 1, v_today),
      (v_uid, 'Alimentación', 2, v_today),
      (v_uid, 'Lectura', 3, v_today),
      (v_uid, 'Postulaciones', 4, v_today),
      (v_uid, 'Formación', 5, v_today);
  end loop;
end;
$$;
