import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ThemeProvider, useTheme } from '@/core/theme';

void SplashScreen.preventAutoHideAsync();

function RootNavigator({ fontsReady }: { fontsReady: boolean }) {
  const { colors, isDark, isHydrated } = useTheme();

  useEffect(() => {
    if (fontsReady && isHydrated) {
      void SplashScreen.hideAsync();
    }
  }, [fontsReady, isHydrated]);

  if (!fontsReady || !isHydrated) {
    return null;
  }

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
        }}
      />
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
        <RootNavigator fontsReady={fontsReady} />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
