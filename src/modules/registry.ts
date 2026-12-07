import { oncubeModule } from '@/modules/oncube';
import { onpaceModule } from '@/modules/onpace';
import { ontrackModule } from '@/modules/ontrack';
import { type ModuleDefinition } from '@/modules/types';

/** Central typed registry of all modules compiled into Essenshell. */
export const MODULE_REGISTRY: readonly ModuleDefinition[] = [
  ontrackModule,
  onpaceModule,
  oncubeModule,
];

/** Returns all registered modules in default registry order. */
export function getAllModules(): readonly ModuleDefinition[] {
  return MODULE_REGISTRY;
}

/** Looks up a registered module by its stable identifier. */
export function getModuleById(id: string): ModuleDefinition | undefined {
  return MODULE_REGISTRY.find((moduleItem) => moduleItem.id === id);
}
