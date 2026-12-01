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

import {
  buildDefaultPreferences,
  getActiveModules,
  getFavoriteModules,
  MODULE_REGISTRY,
  moveModulePosition,
  reconcileModulePreferences,
  type ResolvedModule,
  toggleModuleEnabled,
  type UserModulePreference,
} from '@/modules';

const USER_MODULES_STORAGE_KEY = '@essenshell/user-modules';

export interface ModulesContextValue {
  modules: ResolvedModule[];
  activeModules: ResolvedModule[];
  favoriteModules: ResolvedModule[];
  isHydrated: boolean;
  toggleModule: (moduleId: string, enabled: boolean) => void;
  moveModule: (moduleId: string, direction: 'up' | 'down') => void;
}

const ModulesContext = createContext<ModulesContextValue | null>(null);

function isUserModulePreferenceArray(value: unknown): value is UserModulePreference[] {
  if (!Array.isArray(value)) {
    return false;
  }

  return value.every(
    (item) =>
      typeof item === 'object' &&
      item !== null &&
      typeof (item as UserModulePreference).moduleId === 'string' &&
      typeof (item as UserModulePreference).enabled === 'boolean' &&
      typeof (item as UserModulePreference).position === 'number',
  );
}

/**
 * Provides active, favorite, and ordered module state.
 * Uses AsyncStorage during Phase 1 and will sync with Supabase `user_modules` in Phase 3.
 */
export function ModulesProvider({ children }: PropsWithChildren) {
  const [preferences, setPreferences] = useState<UserModulePreference[]>(() =>
    buildDefaultPreferences(MODULE_REGISTRY),
  );
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function hydratePreferences() {
      try {
        const raw = await AsyncStorage.getItem(USER_MODULES_STORAGE_KEY);
        if (raw && isMounted) {
          const parsed: unknown = JSON.parse(raw);
          if (isUserModulePreferenceArray(parsed)) {
            setPreferences(parsed);
          }
        }
      } catch {
        // Fall back to default module preferences if local storage fails.
      } finally {
        if (isMounted) {
          setIsHydrated(true);
        }
      }
    }

    void hydratePreferences();

    return () => {
      isMounted = false;
    };
  }, []);

  const modules = useMemo(
    () => reconcileModulePreferences(MODULE_REGISTRY, preferences),
    [preferences],
  );

  const activeModules = useMemo(() => getActiveModules(modules), [modules]);
  const favoriteModules = useMemo(() => getFavoriteModules(modules), [modules]);

  const persistPreferences = useCallback((next: UserModulePreference[]) => {
    setPreferences(next);
    void AsyncStorage.setItem(USER_MODULES_STORAGE_KEY, JSON.stringify(next)).catch(() => {
      // Keep in-memory selection if local persistence fails.
    });
  }, []);

  const toggleModule = useCallback(
    (moduleId: string, enabled: boolean) => {
      const next = toggleModuleEnabled(modules, moduleId, enabled);
      persistPreferences(next);
    },
    [modules, persistPreferences],
  );

  const moveModule = useCallback(
    (moduleId: string, direction: 'up' | 'down') => {
      const next = moveModulePosition(modules, moduleId, direction);
      persistPreferences(next);
    },
    [modules, persistPreferences],
  );

  const value = useMemo<ModulesContextValue>(
    () => ({
      modules,
      activeModules,
      favoriteModules,
      isHydrated,
      toggleModule,
      moveModule,
    }),
    [modules, activeModules, favoriteModules, isHydrated, toggleModule, moveModule],
  );

  return <ModulesContext.Provider value={value}>{children}</ModulesContext.Provider>;
}

/** Reads module activation and ordering state from the shell context. */
export function useModules(): ModulesContextValue {
  const context = useContext(ModulesContext);
  if (!context) {
    throw new Error('useModules must be used within a ModulesProvider');
  }

  return context;
}
