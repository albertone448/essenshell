export interface SupabaseEnvConfig {
  url: string;
  publishableKey: string;
  isConfigured: boolean;
}

/** Resolves public Supabase client configuration from Expo environment variables. */
export function resolveSupabaseConfig(
  env: Record<string, string | undefined> = process.env,
): SupabaseEnvConfig {
  const url = (env.EXPO_PUBLIC_SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
  const publishableKey = (
    env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    env.EXPO_PUBLIC_SUPABASE_ANON_KEY ??
    ''
  ).trim();

  return {
    url,
    publishableKey,
    isConfigured: url.length > 0 && publishableKey.length > 0,
  };
}
