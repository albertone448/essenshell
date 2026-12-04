-- Add optional birth_date column to public.profiles for birthday seasonal logo/decor.
-- Readable by the authenticated owner under existing profiles_select_own RLS policy;
-- not editable by client users (managed administratively).

alter table public.profiles
  add column if not exists birth_date date null;

grant select (birth_date) on table public.profiles to authenticated;
