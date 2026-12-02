import {
  type ModuleDefinition,
  type ResolvedModule,
  type UserModulePreference,
} from '@/modules/types';

export const MAX_BOTTOM_BAR_DESTINATIONS = 5;
export const FIXED_BOTTOM_BAR_DESTINATIONS = 2; // Inicio + Ajustes

function toNormalizedPreferences(items: readonly ResolvedModule[]): UserModulePreference[] {
  return items.map((item, index) => ({
    moduleId: item.definition.id,
    enabled: item.enabled,
    position: index,
    notificationsMuted: item.notificationsMuted,
  }));
}

/** Builds default module preferences with all registered modules enabled in registry order. */
export function buildDefaultPreferences(
  registry: readonly ModuleDefinition[],
): UserModulePreference[] {
  return registry.map((moduleItem, index) => ({
    moduleId: moduleItem.id,
    enabled: true,
    position: index,
    notificationsMuted: false,
  }));
}

/**
 * Reconciles persisted user preferences against the current module registry.
 * Unknown IDs are ignored, user ordering is preserved, and newly registered
 * modules default to disabled so niche modules do not clutter existing users.
 */
export function reconcileModulePreferences(
  registry: readonly ModuleDefinition[],
  stored: readonly UserModulePreference[],
): ResolvedModule[] {
  const byId = new Map(registry.map((moduleItem) => [moduleItem.id, moduleItem]));
  const seen = new Set<string>();
  const resolvedStored: ResolvedModule[] = [];

  const sortedStored = [...stored].sort((a, b) => a.position - b.position);

  for (const pref of sortedStored) {
    const definition = byId.get(pref.moduleId);
    if (!definition || seen.has(pref.moduleId)) {
      continue;
    }
    seen.add(pref.moduleId);
    resolvedStored.push({
      definition,
      enabled: pref.enabled,
      position: resolvedStored.length,
      notificationsMuted: Boolean(pref.notificationsMuted),
    });
  }

  for (const moduleItem of registry) {
    if (seen.has(moduleItem.id)) {
      continue;
    }
    resolvedStored.push({
      definition: moduleItem,
      enabled: false,
      position: resolvedStored.length,
      notificationsMuted: false,
    });
  }

  return resolvedStored;
}

/** Returns only enabled modules sorted by user position. */
export function getActiveModules(resolved: readonly ResolvedModule[]): ResolvedModule[] {
  return resolved.filter((item) => item.enabled).sort((a, b) => a.position - b.position);
}

/** Returns the first active modules that fit alongside Inicio and Ajustes in the mobile bar. */
export function getFavoriteModules(
  resolved: readonly ResolvedModule[],
  maxDestinations = MAX_BOTTOM_BAR_DESTINATIONS,
): ResolvedModule[] {
  const maxFavorites = Math.max(0, maxDestinations - FIXED_BOTTOM_BAR_DESTINATIONS);
  return getActiveModules(resolved).slice(0, maxFavorites);
}

/** Toggles a module's enabled state, keeping active modules ordered ahead of disabled ones. */
export function toggleModuleEnabled(
  resolved: readonly ResolvedModule[],
  moduleId: string,
  enabled: boolean,
): UserModulePreference[] {
  const active = getActiveModules(resolved);
  const inactive = resolved.filter((item) => !item.enabled).sort((a, b) => a.position - b.position);

  const target = resolved.find((item) => item.definition.id === moduleId);
  if (!target || target.enabled === enabled) {
    return toNormalizedPreferences([...active, ...inactive]);
  }

  const updatedTarget: ResolvedModule = { ...target, enabled };

  if (enabled) {
    const nextActive = [...active, updatedTarget];
    const nextInactive = inactive.filter((item) => item.definition.id !== moduleId);
    return toNormalizedPreferences([...nextActive, ...nextInactive]);
  }

  const nextActive = active.filter((item) => item.definition.id !== moduleId);
  const nextInactive = [updatedTarget, ...inactive];
  return toNormalizedPreferences([...nextActive, ...nextInactive]);
}

/** Moves an active module up or down by one slot among active modules. */
export function moveModulePosition(
  resolved: readonly ResolvedModule[],
  moduleId: string,
  direction: 'up' | 'down',
): UserModulePreference[] {
  const active = getActiveModules(resolved);
  const inactive = resolved.filter((item) => !item.enabled).sort((a, b) => a.position - b.position);

  const currentIndex = active.findIndex((item) => item.definition.id === moduleId);
  if (currentIndex === -1) {
    return toNormalizedPreferences([...active, ...inactive]);
  }

  const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
  if (targetIndex < 0 || targetIndex >= active.length) {
    return toNormalizedPreferences([...active, ...inactive]);
  }

  const reorderedActive = [...active];
  const currentItem = reorderedActive[currentIndex];
  const targetItem = reorderedActive[targetIndex];
  reorderedActive[currentIndex] = targetItem;
  reorderedActive[targetIndex] = currentItem;

  return toNormalizedPreferences([...reorderedActive, ...inactive]);
}

/** Toggles whether notifications are muted for a specific module. */
export function toggleModuleNotificationsMuted(
  resolved: readonly ResolvedModule[],
  moduleId: string,
  muted: boolean,
): UserModulePreference[] {
  return toNormalizedPreferences(
    resolved.map((item) =>
      item.definition.id === moduleId ? { ...item, notificationsMuted: muted } : item,
    ),
  );
}
