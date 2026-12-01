import { type LucideIcon } from 'lucide-react-native';
import { type ComponentType } from 'react';

export interface ModuleDefinition {
  id: string;
  name: string;
  shortName: string;
  description: string;
  icon: LucideIcon;
  route: string;
  telegramTag: string;
  Screen: ComponentType;
}

export interface UserModulePreference {
  moduleId: string;
  enabled: boolean;
  position: number;
}

export interface ResolvedModule {
  definition: ModuleDefinition;
  enabled: boolean;
  position: number;
}
