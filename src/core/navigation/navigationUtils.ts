import { tokens } from '@/core/theme';

export type NavigationMode = 'bottom-bar' | 'rail' | 'sidebar';

/** Selects the navigation layout matching the Brand Book responsive breakpoints. */
export function getNavigationMode(width: number): NavigationMode {
  if (width >= tokens.breakpoint.expanded) {
    return 'sidebar';
  }

  if (width >= tokens.breakpoint.medium) {
    return 'rail';
  }

  return 'bottom-bar';
}

function normalizePath(path: string): string {
  if (path.length > 1 && path.endsWith('/')) {
    return path.slice(0, -1);
  }
  return path;
}

/** Checks whether the current pathname corresponds to a given navigation destination. */
export function isRouteActive(pathname: string, targetRoute: string): boolean {
  const current = normalizePath(pathname || '/');
  const target = normalizePath(targetRoute || '/');

  if (target === '/') {
    return current === '/';
  }

  return current === target || current.startsWith(`${target}/`);
}
