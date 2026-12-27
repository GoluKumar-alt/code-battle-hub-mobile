import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/context/AuthContext';
import { radii, spacing, typography } from '@/theme/tokens';
import { useAppTheme } from '@/theme/useAppTheme';

const AUTO_DISMISS_MS = 4_500;

export function NoticeBanner() {
  const { notice, clearNotice } = useAuth();
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!notice) {
      return;
    }
    const timer = setTimeout(() => {
      clearNotice();
    }, AUTO_DISMISS_MS);
    return () => clearTimeout(timer);
  }, [notice, clearNotice]);

  if (!notice) {
    return null;
  }

  const accent =
    notice.kind === 'success'
      ? colors.success
      : notice.kind === 'error'
        ? colors.danger
        : colors.primary;
  const bg =
    notice.kind === 'success'
      ? colors.successMuted
      : notice.kind === 'error'
        ? colors.dangerMuted
        : colors.primaryMuted;

  return (
    <View pointerEvents="box-none" style={[styles.wrapper, { top: insets.top + spacing.sm }]}>
      <Pressable
        accessibilityRole="alert"
        accessibilityLabel={`${notice.message}. Tap to dismiss.`}
        onPress={clearNotice}
        style={[
          styles.banner,
          {
            backgroundColor: bg,
            borderColor: accent,
          },
        ]}
      >
        <View style={[styles.dot, { backgroundColor: accent }]} />
        <Text style={[styles.text, { color: colors.text }]}>{notice.message}</Text>
        <Text style={[styles.dismiss, { color: colors.textMuted }]}>Dismiss</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    zIndex: 50,
    alignItems: 'center',
  },
  banner: {
    width: '100%',
    maxWidth: 640,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderWidth: 1,
    borderRadius: radii.md,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 6,
    elevation: 4,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radii.pill,
  },
  text: {
    ...typography.caption,
    fontWeight: '600',
    flex: 1,
  },
  dismiss: {
    ...typography.label,
    fontSize: 11,
  },
});
