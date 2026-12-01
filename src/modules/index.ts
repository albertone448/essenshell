export {
  buildDefaultPreferences,
  FIXED_BOTTOM_BAR_DESTINATIONS,
  getActiveModules,
  getFavoriteModules,
  MAX_BOTTOM_BAR_DESTINATIONS,
  moveModulePosition,
  reconcileModulePreferences,
  toggleModuleEnabled,
} from './moduleState';
export { getAllModules, getModuleById, MODULE_REGISTRY } from './registry';
export type { ModuleDefinition, ResolvedModule, UserModulePreference } from './types';
