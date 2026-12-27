import { router, Stack } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { radii, spacing, typography } from '@/theme/tokens';
import { useAppTheme } from '@/theme/useAppTheme';

export default function NotFoundScreen() {
  const { colors } = useAppTheme();

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <Stack.Screen options={{ title: 'Code Battle Hub' }} />
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={[styles.badge, { backgroundColor: colors.warningMuted }]}>
          <Text style={[styles.badgeText, { color: colors.warning }]}>Page Not Found</Text>
        </View>
        <Text style={[styles.title, { color: colors.text }]}>We could not find that screen</Text>
        <Text style={[styles.body, { color: colors.textMuted }]}>
          The link you opened does not match an active route in Code Battle Hub.
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.replace('/(tabs)')}
          style={({ pressed }) => [
            styles.button,
            {
              backgroundColor: colors.primary,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <Text style={[styles.buttonText, { color: colors.primaryText }]}>
            Return to Home
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.xxl,
  },
  card: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.xxl,
    gap: spacing.md,
    maxWidth: 460,
    width: '100%',
    alignSelf: 'center',
  },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
  },
  badgeText: {
    ...typography.label,
  },
  title: {
    ...typography.title,
  },
  body: {
    ...typography.body,
  },
  button: {
    marginTop: spacing.xs,
    borderRadius: radii.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  buttonText: {
    ...typography.bodyStrong,
  },
});
