import { Layers } from 'lucide-react-native';

import {
  buildDefaultPreferences,
  getActiveModules,
  getFavoriteModules,
  moveModulePosition,
  reconcileModulePreferences,
  toggleModuleEnabled,
} from '@/modules/moduleState';
import { type ModuleDefinition, type UserModulePreference } from '@/modules/types';

function createTestRegistry(ids: string[]): ModuleDefinition[] {
  const EmptyComponent = () => null;
  return ids.map((id) => ({
    id,
    name: `Module ${id}`,
    shortName: id,
    description: `Description for ${id}`,
    icon: Layers,
    route: `/modules/${id}`,
    telegramTag: id,
    Screen: EmptyComponent,
  }));
}

describe('moduleState', () => {
  const registry = createTestRegistry(['alpha', 'beta', 'gamma', 'delta']);

  it('builds default preferences with all modules enabled in registry order', () => {
    expect(buildDefaultPreferences(registry)).toEqual([
      { moduleId: 'alpha', enabled: true, position: 0, notificationsMuted: false },
      { moduleId: 'beta', enabled: true, position: 1, notificationsMuted: false },
      { moduleId: 'gamma', enabled: true, position: 2, notificationsMuted: false },
      { moduleId: 'delta', enabled: true, position: 3, notificationsMuted: false },
    ]);
  });

  it('reconciles stored preferences, drops unknown IDs, and appends new modules disabled', () => {
    const stored: UserModulePreference[] = [
      { moduleId: 'gamma', enabled: true, position: 0 },
      { moduleId: 'removed', enabled: true, position: 1 },
      { moduleId: 'alpha', enabled: false, position: 2 },
      { moduleId: 'gamma', enabled: false, position: 3 }, // duplicate ignored
    ];

    const resolved = reconcileModulePreferences(registry, stored);

    expect(
      resolved.map((item) => ({
        id: item.definition.id,
        enabled: item.enabled,
        position: item.position,
      })),
    ).toEqual([
      { id: 'gamma', enabled: true, position: 0 },
      { id: 'alpha', enabled: false, position: 1 },
      { id: 'beta', enabled: false, position: 2 },
      { id: 'delta', enabled: false, position: 3 },
    ]);
  });

  it('filters active modules in order and allows disabling all modules', () => {
    const allDisabled = reconcileModulePreferences(
      registry,
      registry.map((mod, position) => ({ moduleId: mod.id, enabled: false, position })),
    );

    expect(getActiveModules(allDisabled)).toEqual([]);
    expect(getFavoriteModules(allDisabled)).toEqual([]);
  });

  it('caps favorite modules for the bottom bar at maxDestinations - 2', () => {
    const resolved = reconcileModulePreferences(registry, buildDefaultPreferences(registry));

    expect(getFavoriteModules(resolved).map((item) => item.definition.id)).toEqual([
      'alpha',
      'beta',
      'gamma',
    ]);
    expect(getFavoriteModules(resolved, 4).map((item) => item.definition.id)).toEqual([
      'alpha',
      'beta',
    ]);
  });

  it('toggles modules on and off while keeping active modules ordered ahead of disabled ones', () => {
    const initial = reconcileModulePreferences(registry, buildDefaultPreferences(registry));

    const afterDisable = toggleModuleEnabled(initial, 'beta', false);
    const resolvedAfterDisable = reconcileModulePreferences(registry, afterDisable);
    expect(getActiveModules(resolvedAfterDisable).map((item) => item.definition.id)).toEqual([
      'alpha',
      'gamma',
      'delta',
    ]);

    const afterReenable = toggleModuleEnabled(resolvedAfterDisable, 'beta', true);
    const resolvedAfterReenable = reconcileModulePreferences(registry, afterReenable);
    expect(getActiveModules(resolvedAfterReenable).map((item) => item.definition.id)).toEqual([
      'alpha',
      'gamma',
      'delta',
      'beta',
    ]);
  });

  it('moves active modules up and down and ignores out-of-bounds or disabled moves', () => {
    const prefs: UserModulePreference[] = [
      { moduleId: 'alpha', enabled: true, position: 0 },
      { moduleId: 'beta', enabled: true, position: 1 },
      { moduleId: 'gamma', enabled: true, position: 2 },
      { moduleId: 'delta', enabled: false, position: 3 },
    ];
    const resolved = reconcileModulePreferences(registry, prefs);

    const movedUp = reconcileModulePreferences(
      registry,
      moveModulePosition(resolved, 'gamma', 'up'),
    );
    expect(getActiveModules(movedUp).map((item) => item.definition.id)).toEqual([
      'alpha',
      'gamma',
      'beta',
    ]);

    const movedDown = reconcileModulePreferences(
      registry,
      moveModulePosition(movedUp, 'alpha', 'down'),
    );
    expect(getActiveModules(movedDown).map((item) => item.definition.id)).toEqual([
      'gamma',
      'alpha',
      'beta',
    ]);

    // No-op at top bound and for disabled module
    const atTopBound = reconcileModulePreferences(
      registry,
      moveModulePosition(movedDown, 'gamma', 'up'),
    );
    expect(getActiveModules(atTopBound).map((item) => item.definition.id)).toEqual([
      'gamma',
      'alpha',
      'beta',
    ]);

    const disabledMove = reconcileModulePreferences(
      registry,
      moveModulePosition(movedDown, 'delta', 'up'),
    );
    expect(getActiveModules(disabledMove).map((item) => item.definition.id)).toEqual([
      'gamma',
      'alpha',
      'beta',
    ]);
  });
});
