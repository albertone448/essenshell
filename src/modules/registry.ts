import { exampleModule } from '@/modules/example';
import { secondExampleModule } from '@/modules/example-second';
import { type ModuleDefinition } from '@/modules/types';

/** Central typed registry of all modules compiled into Essenshell. */
export const MODULE_REGISTRY: readonly ModuleDefinition[] = [exampleModule, secondExampleModule];

/** Returns all registered modules in default registry order. */
export function getAllModules(): readonly ModuleDefinition[] {
  return MODULE_REGISTRY;
}

/** Looks up a registered module by its stable identifier. */
export function getModuleById(id: string): ModuleDefinition | undefined {
  return MODULE_REGISTRY.find((moduleItem) => moduleItem.id === id);
}
