import { type ComponentType } from 'react';

export interface ModuleIconProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
}

export type ModuleIconComponent = ComponentType<ModuleIconProps>;

export interface ModuleHomeSummary {
  text: string;
  tone: 'default' | 'error' | 'muted';
}

export interface ModuleDefinition {
  id: string;
  name: string;
  shortName: string;
  description: string;
  icon: ModuleIconComponent;
  route: string;
  telegramTag: string;
  Screen: ComponentType;
  /** Optional custom maxWidth override for wide-canvas modules (e.g. OnPace 1440px). */
  contentMaxWidth?: number;
  /** Optional public summary interface displayed on the Home card. */
  getHomeSummary?: () => Promise<ModuleHomeSummary>;
  /** Optional floating quick-action overlay rendered on Home and inside the module when active. */
  QuickAction?: ComponentType<{ onCreated?: () => void }>;
}

export interface UserModulePreference {
  moduleId: string;
  enabled: boolean;
  position: number;
  notificationsMuted?: boolean;
}

export interface ResolvedModule {
  definition: ModuleDefinition;
  enabled: boolean;
  position: number;
  notificationsMuted: boolean;
}
