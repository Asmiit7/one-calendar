import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import React, { useEffect } from 'react';
import { Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { AppProvider, useApp } from '../context/AppContext';
import { FONT_NAMES } from '../theme/tokens';

if (typeof SplashScreen.preventAutoHideAsync === 'function') {
  void SplashScreen.preventAutoHideAsync().catch(() => {});
}

function RootNavigator() {
  const { resolvedScheme, theme } = useApp();

  useEffect(() => {
    if (typeof SystemUI.setBackgroundColorAsync === 'function') {
      void SystemUI.setBackgroundColorAsync(theme.background).catch(() => {});
    }
  }, [theme.background]);

  // Remove browser default white :focus outline boxes on click across all web Pressables
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const styleId = 'one-calendar-web-reset';
    if (document.getElementById(styleId)) return;
    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = '*:focus { outline: none; } *:focus-visible { outline: none; }';
    document.head.appendChild(style);
  }, []);

  return (
    <>
      <StatusBar style={resolvedScheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    [FONT_NAMES.devanagari]: require('../../assets/fonts/NotoSansDevanagari-Subset.ttf'),
    [FONT_NAMES.sc]: require('../../assets/fonts/NotoSansSC-Subset.ttf'),
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      if (typeof SplashScreen.hideAsync === 'function') {
        void SplashScreen.hideAsync().catch(() => {});
      }
    }
  }, [fontsLoaded, fontError]);

  return (
    <ErrorBoundary>
      <SafeAreaProvider>
        <AppProvider>
          <RootNavigator />
        </AppProvider>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}
