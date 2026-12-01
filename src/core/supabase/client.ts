import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { resolveSupabaseConfig } from '@/core/supabase/config';

const config = resolveSupabaseConfig();

export const isSupabaseConfigured = config.isConfigured;
export const supabaseUrl = config.url;
export const supabasePublishableKey = config.publishableKey;

// Use placeholder values when env vars are absent (for example in unit tests or CI)
// so module import stays safe; runtime callers check `isSupabaseConfigured`.
export const supabase = createClient(
  config.url || 'https://placeholder.supabase.co',
  config.publishableKey || 'placeholder-publishable-key',
  {
    auth: {
      storage: Platform.OS === 'web' ? undefined : AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  },
);

if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (nextState) => {
    if (nextState === 'active') {
      void supabase.auth.startAutoRefresh();
    } else {
      void supabase.auth.stopAutoRefresh();
    }
  });
}
