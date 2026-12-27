import { Stack } from 'expo-router';
import React from 'react';

import { useAppTheme } from '@/theme/useAppTheme';

export default function AuthLayout() {
  const { colors, typography } = useAppTheme();

  return (
    <Stack
      screenOptions={{
        headerStyle: {
          backgroundColor: colors.surface,
        },
        headerTintColor: colors.text,
        headerTitleStyle: {
          ...typography.subtitle,
          color: colors.text,
        },
        headerShadowVisible: true,
        contentStyle: {
          backgroundColor: colors.background,
        },
      }}
    >
      <Stack.Screen
        name="login"
        options={{
          title: 'Sign In',
        }}
      />
      <Stack.Screen
        name="signup"
        options={{
          title: 'Create Account',
        }}
      />
      <Stack.Screen
        name="verify-2fa"
        options={{
          title: 'Two-Factor Verification',
        }}
      />
    </Stack>
  );
}
