export {
  buildDefaultPreferences,
  FIXED_BOTTOM_BAR_DESTINATIONS,
  getActiveModules,
  getFavoriteModules,
  MAX_BOTTOM_BAR_DESTINATIONS,
  moveModulePosition,
  reconcileModulePreferences,
  toggleModuleEnabled,
  toggleModuleNotificationsMuted,
} from './moduleState';
export { getAllModules, getModuleById, MODULE_REGISTRY } from './registry';
export type {
  ModuleDefinition,
  ModuleHomeSummary,
  ModuleIconComponent,
  ModuleIconProps,
  ResolvedModule,
  UserModulePreference,
} from './types';
