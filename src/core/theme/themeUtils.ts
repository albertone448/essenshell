import { type ThemeName, tokens } from '@/core/theme/tokens';

export type ThemePreference = 'system' | 'light' | 'dark';
export type FontWeightValue = 400 | 500 | 600 | 700;
export type TextVariant = keyof typeof tokens.type;
export type MotionDurationKey = keyof typeof tokens.motion.duration;

export const FONT_FAMILIES: Record<FontWeightValue, string> = {
  400: 'Manrope-Regular',
  500: 'Manrope-Medium',
  600: 'Manrope-SemiBold',
  700: 'Manrope-Bold',
};

/** Type guard for persisted theme preferences read from storage. */
export function isThemePreference(value: unknown): value is ThemePreference {
  return value === 'system' || value === 'light' || value === 'dark';
}

/** Resolves the active light/dark theme from the user preference and OS scheme. */
export function resolveThemeName(
  preference: ThemePreference,
  systemScheme: 'light' | 'dark' | null | undefined,
): ThemeName {
  if (preference === 'light' || preference === 'dark') {
    return preference;
  }

  return systemScheme === 'dark' ? 'dark' : 'light';
}

/** Maps a numeric weight to the loaded Manrope font family name for React Native. */
export function getFontFamilyForWeight(weight: FontWeightValue): string {
  return FONT_FAMILIES[weight];
}

/** Returns token-driven text style properties for a typography variant. */
export function getTextStyle(variant: TextVariant): {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
} {
  const spec = tokens.type[variant];

  return {
    fontFamily: getFontFamilyForWeight(spec.weight),
    fontSize: spec.size,
    lineHeight: spec.lineHeight,
    letterSpacing: spec.letterSpacing,
  };
}

/**
 * Returns animation duration in ms, collapsing transitions to 0 when
 * reduced motion is enabled (capping opacity-only fades at 120 ms).
 */
export function getMotionDuration(
  key: MotionDurationKey,
  reduceMotion: boolean,
  isOpacityOnly = false,
): number {
  const baseDuration = tokens.motion.duration[key];

  if (!reduceMotion) {
    return baseDuration;
  }

  if (isOpacityOnly) {
    return Math.min(baseDuration, tokens.motion.duration.fast);
  }

  return tokens.motion.duration.instant;
}

/** Returns horizontal gutter size matching the Brand Book responsive breakpoints. */
export function getResponsiveGutter(width: number): number {
  if (width >= tokens.breakpoint.expanded) {
    return tokens.layout.gutter.expanded;
  }

  if (width >= tokens.breakpoint.medium) {
    return tokens.layout.gutter.medium;
  }

  return tokens.layout.gutter.compact;
}
