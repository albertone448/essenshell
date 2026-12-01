import { type Session, type User } from '@supabase/supabase-js';
import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { fetchUserProfile, markOnboardingCompleted } from '@/core/auth/authService';
import { isSupabaseConfigured, type ProfileRow, supabase } from '@/core/supabase';

export interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: ProfileRow | null;
  isHydrated: boolean;
  isAuthenticated: boolean;
  needsOnboarding: boolean;
  isRecoveryFlow: boolean;
  setIsRecoveryFlow: (active: boolean) => void;
  refreshProfile: () => Promise<void>;
  completeOnboarding: () => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Manages persistent Supabase session, user profile, and onboarding/recovery states. */
export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [isHydrated, setIsHydrated] = useState(!isSupabaseConfigured);
  const [isRecoveryFlow, setIsRecoveryFlow] = useState(false);

  const loadProfileForSession = useCallback(async (activeSession: Session | null) => {
    if (!activeSession?.user) {
      setProfile(null);
      return;
    }

    const row = await fetchUserProfile(activeSession.user.id);
    setProfile(row);
  }, []);

  useEffect(() => {
    let isMounted = true;

    if (!isSupabaseConfigured) {
      return;
    }

    async function hydrateAuth() {
      try {
        const { data } = await supabase.auth.getSession();
        if (!isMounted) {
          return;
        }
        setSession(data.session ?? null);
        await loadProfileForSession(data.session ?? null);
      } finally {
        if (isMounted) {
          setIsHydrated(true);
        }
      }
    }

    void hydrateAuth();

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!isMounted) {
        return;
      }

      if (event === 'PASSWORD_RECOVERY') {
        setIsRecoveryFlow(true);
      }

      setSession(nextSession);
      void loadProfileForSession(nextSession);
    });

    return () => {
      isMounted = false;
      listener.subscription.unsubscribe();
    };
  }, [loadProfileForSession]);

  const refreshProfile = useCallback(async () => {
    await loadProfileForSession(session);
  }, [session, loadProfileForSession]);

  const completeOnboarding = useCallback(async () => {
    if (!session?.user) {
      return { error: 'No hay sesión activa.' };
    }
    const result = await markOnboardingCompleted(session.user.id);
    if (!result.error) {
      await loadProfileForSession(session);
    }
    return result;
  }, [session, loadProfileForSession]);

  const signOut = useCallback(async () => {
    setIsRecoveryFlow(false);
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
  }, []);

  const user = session?.user ?? null;
  const isAuthenticated = Boolean(session && user);
  const needsOnboarding = Boolean(isAuthenticated && profile && !profile.onboarding_completed_at);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user,
      profile,
      isHydrated,
      isAuthenticated,
      needsOnboarding,
      isRecoveryFlow,
      setIsRecoveryFlow,
      refreshProfile,
      completeOnboarding,
      signOut,
    }),
    [
      session,
      user,
      profile,
      isHydrated,
      isAuthenticated,
      needsOnboarding,
      isRecoveryFlow,
      refreshProfile,
      completeOnboarding,
      signOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** Reads authentication and profile state from AuthProvider. */
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
