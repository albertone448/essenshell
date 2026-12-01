-- Grant explicit table privileges to service_role (required when auto_expose_new_tables is disabled).
-- Client roles (anon, authenticated) retain strict least-privilege grants and RLS policies.

grant all on table public.profiles to service_role;
grant all on table public.user_modules to service_role;
grant all on table public.telegram_link_codes to service_role;
grant all on table public.auth_rate_limits to service_role;
