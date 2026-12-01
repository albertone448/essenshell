import {
  FONT_FAMILIES,
  getFontFamilyForWeight,
  getMotionDuration,
  getResponsiveGutter,
  getTextStyle,
  isThemePreference,
  resolveThemeName,
} from '@/core/theme/themeUtils';
import { tokens } from '@/core/theme/tokens';

describe('themeUtils', () => {
  describe('isThemePreference', () => {
    it('accepts valid preference strings', () => {
      expect(isThemePreference('system')).toBe(true);
      expect(isThemePreference('light')).toBe(true);
      expect(isThemePreference('dark')).toBe(true);
    });

    it('rejects invalid preference values', () => {
      expect(isThemePreference('auto')).toBe(false);
      expect(isThemePreference(null)).toBe(false);
      expect(isThemePreference(123)).toBe(false);
    });
  });

  describe('resolveThemeName', () => {
    it('follows the system scheme when preference is system', () => {
      expect(resolveThemeName('system', 'dark')).toBe('dark');
      expect(resolveThemeName('system', 'light')).toBe('light');
      expect(resolveThemeName('system', null)).toBe('light');
      expect(resolveThemeName('system', undefined)).toBe('light');
    });

    it('overrides system scheme when an explicit preference is set', () => {
      expect(resolveThemeName('light', 'dark')).toBe('light');
      expect(resolveThemeName('dark', 'light')).toBe('dark');
    });
  });

  describe('typography helpers', () => {
    it('maps font weights to Manrope family names', () => {
      expect(getFontFamilyForWeight(400)).toBe(FONT_FAMILIES[400]);
      expect(getFontFamilyForWeight(500)).toBe('Manrope-Medium');
      expect(getFontFamilyForWeight(600)).toBe('Manrope-SemiBold');
      expect(getFontFamilyForWeight(700)).toBe('Manrope-Bold');
    });

    it('builds text styles from design tokens', () => {
      expect(getTextStyle('title-1')).toEqual({
        fontFamily: 'Manrope-SemiBold',
        fontSize: tokens.type['title-1'].size,
        lineHeight: tokens.type['title-1'].lineHeight,
        letterSpacing: tokens.type['title-1'].letterSpacing,
      });

      expect(getTextStyle('body')).toEqual({
        fontFamily: 'Manrope-Regular',
        fontSize: tokens.type.body.size,
        lineHeight: tokens.type.body.lineHeight,
        letterSpacing: tokens.type.body.letterSpacing,
      });
    });
  });

  describe('getMotionDuration', () => {
    it('returns standard token durations when reduced motion is off', () => {
      expect(getMotionDuration('fast', false)).toBe(tokens.motion.duration.fast);
      expect(getMotionDuration('base', false)).toBe(tokens.motion.duration.base);
      expect(getMotionDuration('slow', false)).toBe(tokens.motion.duration.slow);
    });

    it('collapses regular transitions to 0 when reduced motion is on', () => {
      expect(getMotionDuration('fast', true)).toBe(0);
      expect(getMotionDuration('base', true)).toBe(0);
      expect(getMotionDuration('slow', true)).toBe(0);
    });

    it('caps opacity-only transitions at 120ms when reduced motion is on', () => {
      expect(getMotionDuration('instant', true, true)).toBe(0);
      expect(getMotionDuration('fast', true, true)).toBe(120);
      expect(getMotionDuration('base', true, true)).toBe(120);
      expect(getMotionDuration('slow', true, true)).toBe(120);
    });
  });

  describe('getResponsiveGutter', () => {
    it('returns compact, medium, and expanded gutters across breakpoints', () => {
      expect(getResponsiveGutter(375)).toBe(tokens.layout.gutter.compact);
      expect(getResponsiveGutter(599)).toBe(tokens.layout.gutter.compact);
      expect(getResponsiveGutter(600)).toBe(tokens.layout.gutter.medium);
      expect(getResponsiveGutter(1023)).toBe(tokens.layout.gutter.medium);
      expect(getResponsiveGutter(1024)).toBe(tokens.layout.gutter.expanded);
    });
  });
});
