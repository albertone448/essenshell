import { useFonts } from 'expo-font';
import { Slot, usePathname, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider, useAuth } from '@/core/auth';
import { AppShell } from '@/core/navigation';
import { ModulesProvider, useModules } from '@/core/settings';
import { SeasonalProvider, ThemeProvider, useTheme } from '@/core/theme';

void SplashScreen.preventAutoHideAsync();

const AUTH_ROUTES = new Set(['/login', '/recover']);

function RootNavigator({ fontsReady }: { fontsReady: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const { isDark, isHydrated: themeHydrated } = useTheme();
  const { isHydrated: authHydrated, isAuthenticated, needsOnboarding, isRecoveryFlow } = useAuth();
  const { isHydrated: modulesHydrated } = useModules();

  const isReady = fontsReady && themeHydrated && authHydrated && modulesHydrated;
  const isAuthRoute = AUTH_ROUTES.has(pathname);
  const isOnboardingRoute = pathname === '/onboarding';

  useEffect(() => {
    if (isReady) {
      void SplashScreen.hideAsync();
    }
  }, [isReady]);

  useEffect(() => {
    if (!isReady) {
      return;
    }

    if (!isAuthenticated) {
      if (!isAuthRoute) {
        router.replace('/login');
      }
      return;
    }

    if (isRecoveryFlow) {
      return;
    }

    if (needsOnboarding) {
      if (!isOnboardingRoute) {
        router.replace('/onboarding');
      }
      return;
    }

    if (isAuthRoute || isOnboardingRoute) {
      router.replace('/');
    }
  }, [
    isReady,
    isAuthenticated,
    isRecoveryFlow,
    needsOnboarding,
    isAuthRoute,
    isOnboardingRoute,
    router,
  ]);

  if (!isReady) {
    return null;
  }

  const showShell = isAuthenticated && !isAuthRoute && !isOnboardingRoute && !isRecoveryFlow;

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      {showShell ? (
        <AppShell>
          <Slot />
        </AppShell>
      ) : (
        <Slot />
      )}
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    'Manrope-Regular': require('../assets/brand/fonts/Manrope-Regular.ttf'),
    'Manrope-Medium': require('../assets/brand/fonts/Manrope-Medium.ttf'),
    'Manrope-SemiBold': require('../assets/brand/fonts/Manrope-SemiBold.ttf'),
    'Manrope-Bold': require('../assets/brand/fonts/Manrope-Bold.ttf'),
  });

  const fontsReady = Boolean(fontsLoaded || fontError);

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <SeasonalProvider>
            <ModulesProvider>
              <RootNavigator fontsReady={fontsReady} />
            </ModulesProvider>
          </SeasonalProvider>
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
