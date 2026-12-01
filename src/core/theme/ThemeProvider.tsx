import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { AccessibilityInfo, Platform, useColorScheme } from 'react-native';

import {
  getMotionDuration,
  isThemePreference,
  type MotionDurationKey,
  resolveThemeName,
  type ThemePreference,
} from '@/core/theme/themeUtils';
import { theme, type ThemeName, tokens } from '@/core/theme/tokens';

const THEME_PREFERENCE_STORAGE_KEY = '@essenshell/theme-preference';

export type ThemeColors = ReturnType<typeof theme>;

export interface ThemeContextValue {
  preference: ThemePreference;
  setPreference: (next: ThemePreference) => void;
  colorScheme: ThemeName;
  isDark: boolean;
  isHydrated: boolean;
  colors: ThemeColors;
  tokens: typeof tokens;
  reduceMotion: boolean;
  getDuration: (key: MotionDurationKey, isOpacityOnly?: boolean) => number;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

/** Provides resolved theme colors, design tokens, persisted preference, and motion settings. */
export function ThemeProvider({ children }: PropsWithChildren) {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>('system');
  const [isHydrated, setIsHydrated] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function hydratePreference() {
      try {
        const stored = await AsyncStorage.getItem(THEME_PREFERENCE_STORAGE_KEY);
        if (isMounted && isThemePreference(stored)) {
          setPreferenceState(stored);
        }
      } catch {
        // Fall back to system theme if local storage is unavailable.
      } finally {
        if (isMounted) {
          setIsHydrated(true);
        }
      }
    }

    void hydratePreference();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (isMounted) {
          setReduceMotion(enabled);
        }
      })
      .catch(() => {
        // Ignore on platforms where query fails.
      });

    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      setReduceMotion(enabled);
    });

    return () => {
      isMounted = false;
      subscription.remove();
    };
  }, []);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    void AsyncStorage.setItem(THEME_PREFERENCE_STORAGE_KEY, next).catch(() => {
      // Keep the in-memory selection even if persistence fails.
    });
  }, []);

  const colorScheme = resolveThemeName(preference, systemScheme);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') {
      return;
    }

    document.documentElement.style.colorScheme = colorScheme;
    document.documentElement.dataset.theme = colorScheme;

    const ensureMeta = (name: string, content?: string) => {
      if (document.head.querySelector(`meta[name="${name}"]`)) {
        return;
      }

      const meta = document.createElement('meta');
      meta.name = name;
      if (content !== undefined) {
        meta.content = content;
      }
      document.head.appendChild(meta);
    };

    ensureMeta('color-scheme', 'light dark');
    ensureMeta('darkreader-lock');
  }, [colorScheme]);

  const getDuration = useCallback(
    (key: MotionDurationKey, isOpacityOnly = false) =>
      getMotionDuration(key, reduceMotion, isOpacityOnly),
    [reduceMotion],
  );

  const value = useMemo<ThemeContextValue>(
    () => ({
      preference,
      setPreference,
      colorScheme,
      isDark: colorScheme === 'dark',
      isHydrated,
      colors: theme(colorScheme),
      tokens,
      reduceMotion,
      getDuration,
    }),
    [preference, setPreference, colorScheme, isHydrated, reduceMotion, getDuration],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** Reads the active Essenshell theme context. */
export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }

  return context;
}
