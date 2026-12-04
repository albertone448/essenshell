import { createContext, type PropsWithChildren, useContext, useMemo } from 'react';

import { useAuth } from '@/core/auth/AuthProvider';
import { resolveSeason, type SeasonId } from '@/core/theme/seasonal';

export interface SeasonalContextValue {
  season: SeasonId;
}

const SeasonalContext = createContext<SeasonalContextValue>({
  season: 'default',
});

/**
 * Resolves the active seasonal theme automatically from the authenticated user's
 * timezone and optional birth_date (or device local date on unauthenticated screens like Login).
 */
export function SeasonalProvider({ children }: PropsWithChildren) {
  const { isAuthenticated, profile } = useAuth();

  const season = useMemo<SeasonId>(
    () =>
      resolveSeason({
        timezone: isAuthenticated ? profile?.timezone : undefined,
        birthDate: isAuthenticated ? profile?.birth_date : null,
      }),
    [isAuthenticated, profile?.timezone, profile?.birth_date],
  );

  const value = useMemo<SeasonalContextValue>(() => ({ season }), [season]);

  return <SeasonalContext.Provider value={value}>{children}</SeasonalContext.Provider>;
}

export function useSeason(): SeasonalContextValue {
  return useContext(SeasonalContext);
}
