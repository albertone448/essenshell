-- Harden trigger function execute grants and optimize RLS policies with InitPlan (select auth.uid()).

revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.set_updated_at() from public, anon, authenticated;

drop policy "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy "user_modules_select_own" on public.user_modules;
create policy "user_modules_select_own"
  on public.user_modules
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy "user_modules_insert_own" on public.user_modules;
create policy "user_modules_insert_own"
  on public.user_modules
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy "user_modules_update_own" on public.user_modules;
create policy "user_modules_update_own"
  on public.user_modules
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy "user_modules_delete_own" on public.user_modules;
create policy "user_modules_delete_own"
  on public.user_modules
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
