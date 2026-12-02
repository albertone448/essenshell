import { type ThemeName, tokens } from '@/core/theme';
import {
  type OnTrackCadence,
  type OnTrackCategoryColor,
  type OnTrackType,
} from '@/modules/ontrack/types';

export const CATEGORY_COLOR_OPTIONS: readonly {
  id: OnTrackCategoryColor;
  label: string;
}[] = [
  { id: 'verde', label: 'Verde' },
  { id: 'turquesa', label: 'Turquesa' },
  { id: 'azul', label: 'Azul' },
  { id: 'indigo', label: 'Índigo' },
  { id: 'violeta', label: 'Violeta' },
  { id: 'rosa', label: 'Rosa' },
  { id: 'rojo', label: 'Rojo' },
  { id: 'naranja', label: 'Naranja' },
  { id: 'ocre', label: 'Ocre' },
  { id: 'pizarra', label: 'Pizarra' },
];

export function resolveCategorySwatch(color: OnTrackCategoryColor, scheme: ThemeName) {
  return tokens.color.category[color][scheme];
}

/**
 * Resolves the accent color for an item based on its Type and Routine/Punctual cadence.
 * Untyped items fall back to the neutral Essenshell brand/accent tokens.
 */
export function resolveItemAccentColor(
  type: OnTrackType | undefined,
  cadence: OnTrackCadence,
  scheme: ThemeName,
): string {
  if (!type) {
    const themeColors = tokens.color[scheme];
    return cadence === 'punctual' ? themeColors.brand : themeColors.accent;
  }
  const swatch = tokens.color.category[type.color][scheme];
  return cadence === 'punctual' ? swatch.strong : swatch.muted;
}
