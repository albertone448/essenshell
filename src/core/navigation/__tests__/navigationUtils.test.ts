import { getNavigationMode, isRouteActive } from '@/core/navigation/navigationUtils';

describe('navigationUtils', () => {
  describe('getNavigationMode', () => {
    it('selects bottom-bar below 600, rail from 600 to 1023, and sidebar from 1024+', () => {
      expect(getNavigationMode(360)).toBe('bottom-bar');
      expect(getNavigationMode(599)).toBe('bottom-bar');
      expect(getNavigationMode(600)).toBe('rail');
      expect(getNavigationMode(1023)).toBe('rail');
      expect(getNavigationMode(1024)).toBe('sidebar');
      expect(getNavigationMode(1440)).toBe('sidebar');
    });
  });

  describe('isRouteActive', () => {
    it('matches Home strictly and nested routes by segment prefix', () => {
      expect(isRouteActive('/', '/')).toBe(true);
      expect(isRouteActive('/settings', '/')).toBe(false);
      expect(isRouteActive('/modules/example', '/')).toBe(false);

      expect(isRouteActive('/settings', '/settings')).toBe(true);
      expect(isRouteActive('/settings/modules', '/settings')).toBe(true);
      expect(isRouteActive('/modules/example', '/modules/example')).toBe(true);
      expect(isRouteActive('/modules/example-second', '/modules/example')).toBe(false);
    });
  });
});
