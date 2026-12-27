import { useNetworkState } from 'expo-network';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { radii, spacing, typography } from '@/theme/tokens';
import { useAppTheme } from '@/theme/useAppTheme';

export function OfflineBanner() {
  const networkState = useNetworkState();
  const { colors } = useAppTheme();

  const isOffline =
    networkState.isConnected === false || networkState.isInternetReachable === false;

  if (!isOffline) {
    return null;
  }

  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[
        styles.banner,
        {
          backgroundColor: colors.warningMuted,
          borderColor: colors.warning,
        },
      ]}
    >
      <View style={[styles.dot, { backgroundColor: colors.warning }]} />
      <Text style={[styles.text, { color: colors.text }]}>
        You are offline. Showing cached data until your connection returns.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.lg,
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderRadius: radii.md,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radii.pill,
  },
  text: {
    ...typography.caption,
    flex: 1,
    fontWeight: '500',
  },
});
