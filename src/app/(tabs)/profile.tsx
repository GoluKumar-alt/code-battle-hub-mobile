import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ScreenShell } from '@/components/ScreenShell';
import { radii, spacing, typography } from '@/theme/tokens';
import { useAppTheme } from '@/theme/useAppTheme';

export default function ProfileScreen() {
  const { colors } = useAppTheme();

  return (
    <ScreenShell>
      <View
        style={[
          styles.card,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      >
        <View style={[styles.avatarPlaceholder, { backgroundColor: colors.surfaceElevated }]}>
          <Text style={[styles.avatarInitials, { color: colors.textMuted }]}>CB</Text>
        </View>
        <View style={[styles.badge, { backgroundColor: colors.primaryMuted }]}>
          <Text style={[styles.badgeText, { color: colors.primary }]}>Signed Out · Phase 2</Text>
        </View>
        <Text style={[styles.title, { color: colors.text }]}>Your Profile</Text>
        <Text style={[styles.body, { color: colors.textMuted }]}>
          Sign in to your Code Battle Hub account in Phase 2 to sync progress, manage two-factor
          authentication, and review Active Devices.
        </Text>
      </View>

      <View
        style={[
          styles.card,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Phase 2 Security Roadmap</Text>
        <View style={styles.list}>
          {[
            'Account Sign-In backed by hardware-encrypted SecureStore tokens',
            'Two-Factor Authentication (TOTP & recovery codes)',
            'Active Devices session monitoring and instant revocation',
          ].map((item) => (
            <View key={item} style={styles.listItem}>
              <View style={[styles.bullet, { backgroundColor: colors.success }]} />
              <Text style={[styles.listText, { color: colors.textMuted }]}>{item}</Text>
            </View>
          ))}
        </View>
      </View>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.xl,
    gap: spacing.md,
  },
  avatarPlaceholder: {
    width: 64,
    height: 64,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    ...typography.title,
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
    ...typography.display,
  },
  sectionTitle: {
    ...typography.subtitle,
  },
  body: {
    ...typography.body,
  },
  list: {
    gap: spacing.sm,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  bullet: {
    width: 6,
    height: 6,
    borderRadius: radii.pill,
    marginTop: 8,
  },
  listText: {
    ...typography.body,
    flex: 1,
  },
});
