import { resolveSupabaseConfig } from '@/core/supabase/config';

describe('resolveSupabaseConfig', () => {
  it('resolves URL and publishable key and strips trailing slashes', () => {
    expect(
      resolveSupabaseConfig({
        EXPO_PUBLIC_SUPABASE_URL: 'https://demo.supabase.co///',
        EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_123',
      }),
    ).toEqual({
      url: 'https://demo.supabase.co',
      publishableKey: 'sb_publishable_123',
      isConfigured: true,
    });
  });

  it('falls back to legacy anon key if publishable key is not set', () => {
    expect(
      resolveSupabaseConfig({
        EXPO_PUBLIC_SUPABASE_URL: 'https://demo.supabase.co',
        EXPO_PUBLIC_SUPABASE_ANON_KEY: 'legacy_anon_key',
      }),
    ).toEqual({
      url: 'https://demo.supabase.co',
      publishableKey: 'legacy_anon_key',
      isConfigured: true,
    });
  });

  it('marks config as unconfigured when required values are missing', () => {
    expect(resolveSupabaseConfig({})).toEqual({
      url: '',
      publishableKey: '',
      isConfigured: false,
    });
  });
});
