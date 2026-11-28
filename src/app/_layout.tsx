import {
  FiraSansCondensed_700Bold,
  FiraSansCondensed_900Black,
} from '@expo-google-fonts/fira-sans-condensed';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { CaptureProvider } from '@/capture/composition/CaptureProvider';
import { DebugOutboundMediaPanel } from '@/debug/DebugOutboundMediaPanel';
import { InformeProvider } from '@/state/informe';
import { colors } from '@/theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    FiraSansCondensed_700Bold,
    FiraSansCondensed_900Black,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      void SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <CaptureProvider>
      <InformeProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.canvas },
          }}
        />
        {__DEV__ ? <DebugOutboundMediaPanel /> : null}
      </InformeProvider>
    </CaptureProvider>
  );
}
