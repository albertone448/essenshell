import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { useAuth } from '@/core/auth';
import { isSupabaseConfigured, supabase, type UserModuleRow } from '@/core/supabase';
import {
  buildDefaultPreferences,
  getActiveModules,
  getFavoriteModules,
  MODULE_REGISTRY,
  moveModulePosition,
  reconcileModulePreferences,
  type ResolvedModule,
  toggleModuleEnabled,
  toggleModuleNotificationsMuted,
  type UserModulePreference,
} from '@/modules';

export interface ModulesContextValue {
  modules: ResolvedModule[];
  activeModules: ResolvedModule[];
  favoriteModules: ResolvedModule[];
  isHydrated: boolean;
  toggleModule: (moduleId: string, enabled: boolean) => void;
  toggleModuleNotifications: (moduleId: string, muted: boolean) => void;
  moveModule: (moduleId: string, direction: 'up' | 'down') => void;
  saveInitialSelection: (selectedIds: string[]) => Promise<{ error: string | null }>;
}

const ModulesContext = createContext<ModulesContextValue | null>(null);

/**
 * Provides active, favorite, and ordered module state synced with Supabase `public.user_modules`.
 */
export function ModulesProvider({ children }: PropsWithChildren) {
  const { user, isHydrated: authHydrated } = useAuth();
  const [preferences, setPreferences] = useState<UserModulePreference[]>(() =>
    buildDefaultPreferences(MODULE_REGISTRY),
  );
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    if (!authHydrated || !user || !isSupabaseConfigured) {
      return;
    }

    async function loadUserModules(userId: string) {
      try {
        const { data, error } = await supabase
          .from('user_modules')
          .select('module_id, enabled, position, notifications_muted')
          .eq('user_id', userId)
          .order('position', { ascending: true });

        if (!isMounted) {
          return;
        }

        if (!error && Array.isArray(data) && data.length > 0) {
          const rows = data as Pick<
            UserModuleRow,
            'module_id' | 'enabled' | 'position' | 'notifications_muted'
          >[];
          setPreferences(
            rows.map((row) => ({
              moduleId: row.module_id,
              enabled: row.enabled,
              position: row.position,
              notificationsMuted: Boolean(row.notifications_muted),
            })),
          );
        } else if (!error) {
          // No rows yet: all modules start disabled until onboarding or manual activation.
          setPreferences(
            MODULE_REGISTRY.map((mod, position) => ({
              moduleId: mod.id,
              enabled: false,
              position,
              notificationsMuted: false,
            })),
          );
        }
      } finally {
        if (isMounted) {
          setLoadedUserId(userId);
        }
      }
    }

    void loadUserModules(user.id);

    return () => {
      isMounted = false;
    };
  }, [user, authHydrated]);

  const isHydrated = !authHydrated
    ? false
    : !user || !isSupabaseConfigured
      ? true
      : loadedUserId === user.id;

  const effectivePreferences = useMemo(
    () =>
      !user || !isSupabaseConfigured || loadedUserId !== user.id
        ? buildDefaultPreferences(MODULE_REGISTRY)
        : preferences,
    [user, loadedUserId, preferences],
  );

  const modules = useMemo(
    () => reconcileModulePreferences(MODULE_REGISTRY, effectivePreferences),
    [effectivePreferences],
  );

  const activeModules = useMemo(() => getActiveModules(modules), [modules]);
  const favoriteModules = useMemo(() => getFavoriteModules(modules), [modules]);

  const upsertPreferencesToSupabase = useCallback(
    async (next: UserModulePreference[]): Promise<{ error: string | null }> => {
      if (!user || !isSupabaseConfigured) {
        return { error: null };
      }

      const rows = next.map((pref) => ({
        user_id: user.id,
        module_id: pref.moduleId,
        enabled: pref.enabled,
        position: pref.position,
        notifications_muted: Boolean(pref.notificationsMuted),
      }));

      const { error } = await supabase
        .from('user_modules')
        .upsert(rows, { onConflict: 'user_id,module_id' });

      if (error) {
        return { error: 'No pudimos guardar el estado de tus miniapps.' };
      }

      return { error: null };
    },
    [user],
  );

  const toggleModule = useCallback(
    (moduleId: string, enabled: boolean) => {
      const next = toggleModuleEnabled(modules, moduleId, enabled);
      setPreferences(next);
      void upsertPreferencesToSupabase(next);
    },
    [modules, upsertPreferencesToSupabase],
  );

  const toggleModuleNotifications = useCallback(
    (moduleId: string, muted: boolean) => {
      const next = toggleModuleNotificationsMuted(modules, moduleId, muted);
      setPreferences(next);
      void upsertPreferencesToSupabase(next);
    },
    [modules, upsertPreferencesToSupabase],
  );

  const moveModule = useCallback(
    (moduleId: string, direction: 'up' | 'down') => {
      const next = moveModulePosition(modules, moduleId, direction);
      setPreferences(next);
      void upsertPreferencesToSupabase(next);
    },
    [modules, upsertPreferencesToSupabase],
  );

  const saveInitialSelection = useCallback(
    async (selectedIds: string[]): Promise<{ error: string | null }> => {
      const selectedSet = new Set(selectedIds);
      const selected = MODULE_REGISTRY.filter((mod) => selectedSet.has(mod.id));
      const unselected = MODULE_REGISTRY.filter((mod) => !selectedSet.has(mod.id));

      const next: UserModulePreference[] = [
        ...selected.map((mod, index) => ({
          moduleId: mod.id,
          enabled: true,
          position: index,
        })),
        ...unselected.map((mod, index) => ({
          moduleId: mod.id,
          enabled: false,
          position: selected.length + index,
        })),
      ];

      setPreferences(next);
      return upsertPreferencesToSupabase(next);
    },
    [upsertPreferencesToSupabase],
  );

  const value = useMemo<ModulesContextValue>(
    () => ({
      modules,
      activeModules,
      favoriteModules,
      isHydrated,
      toggleModule,
      toggleModuleNotifications,
      moveModule,
      saveInitialSelection,
    }),
    [
      modules,
      activeModules,
      favoriteModules,
      isHydrated,
      toggleModule,
      toggleModuleNotifications,
      moveModule,
      saveInitialSelection,
    ],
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
