import { QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ErrorBoundary } from '@/components/ErrorBoundary';
import { NoticeBanner } from '@/components/NoticeBanner';
import { AuthProvider } from '@/context/AuthContext';
import { queryClient } from '@/lib/queryClient';
import { darkPalette, lightPalette } from '@/theme/tokens';

void SplashScreen.preventAutoHideAsync().catch(() => {
  // Ignore if splash screen is already prevented or unavailable in web preview.
});

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const palette = isDark ? darkPalette : lightPalette;

  const navigationTheme = useMemo(() => {
    const base = isDark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        background: palette.background,
        card: palette.surface,
        text: palette.text,
        border: palette.border,
        primary: palette.primary,
      },
    };
  }, [isDark, palette]);

  useEffect(() => {
    void SplashScreen.hideAsync().catch(() => {
      // Safe no-op when splash screen has already hidden.
    });
  }, []);

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <ThemeProvider value={navigationTheme}>
              <StatusBar style="auto" />
              <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="(auth)" options={{ presentation: 'card' }} />
                <Stack.Screen
                  name="course/[slug]"
                  options={{
                    headerShown: true,
                    title: 'Course',
                    headerStyle: { backgroundColor: palette.surface },
                    headerTintColor: palette.text,
                  }}
                />
                <Stack.Screen
                  name="course/[slug]/[lessonSlug]"
                  options={{
                    headerShown: true,
                    title: 'Lesson',
                    headerStyle: { backgroundColor: palette.surface },
                    headerTintColor: palette.text,
                  }}
                />
                <Stack.Screen
                  name="community/[id]"
                  options={{
                    headerShown: true,
                    title: 'Discussion',
                    headerStyle: { backgroundColor: palette.surface },
                    headerTintColor: palette.text,
                  }}
                />
                <Stack.Screen
                  name="community/new"
                  options={{
                    headerShown: true,
                    title: 'New Post',
                    presentation: 'modal',
                    headerStyle: { backgroundColor: palette.surface },
                    headerTintColor: palette.text,
                  }}
                />
                <Stack.Screen
                  name="battle/session"
                  options={{
                    headerShown: true,
                    title: 'Battle Arena',
                    headerStyle: { backgroundColor: palette.surface },
                    headerTintColor: palette.text,
                  }}
                />
                <Stack.Screen
                  name="playground"
                  options={{
                    headerShown: true,
                    title: 'Code Playground',
                    headerStyle: { backgroundColor: palette.surface },
                    headerTintColor: palette.text,
                  }}
                />
              </Stack>
              <NoticeBanner />
            </ThemeProvider>
          </AuthProvider>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
