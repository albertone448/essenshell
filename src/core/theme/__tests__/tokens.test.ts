import { theme, tokens } from '@/core/theme/tokens';

describe('Essenshell design tokens', () => {
  it('provides light and dark color themes', () => {
    const light = theme('light');
    const dark = theme('dark');

    expect(light.bg).toBe('#F6F2E9');
    expect(dark.bg).toBe('#0D1511');
    expect(light.brand).toBe('#1F4A35');
    expect(dark.brand).toBe('#9CC3A7');
  });

  it('meets minimum 48dp accessible touch target layout token', () => {
    expect(tokens.layout.minTouchTarget).toBeGreaterThanOrEqual(48);
  });
});
