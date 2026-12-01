import { useFonts } from 'expo-font';
import { Slot } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppShell } from '@/core/navigation';
import { ModulesProvider, useModules } from '@/core/settings';
import { ThemeProvider, useTheme } from '@/core/theme';

void SplashScreen.preventAutoHideAsync();

function RootNavigator({ fontsReady }: { fontsReady: boolean }) {
  const { isDark, isHydrated: themeHydrated } = useTheme();
  const { isHydrated: modulesHydrated } = useModules();
  const isReady = fontsReady && themeHydrated && modulesHydrated;

  useEffect(() => {
    if (isReady) {
      void SplashScreen.hideAsync();
    }
  }, [isReady]);

  if (!isReady) {
    return null;
  }

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <AppShell>
        <Slot />
      </AppShell>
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
        <ModulesProvider>
          <RootNavigator fontsReady={fontsReady} />
        </ModulesProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
