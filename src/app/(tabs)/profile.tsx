import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { ScreenShell } from '@/components/ScreenShell';
import { env } from '@/config/env';
import { useAuth } from '@/context/AuthContext';
import {
  ACTIVE_SESSIONS_QUERY_KEY,
  fetchActiveSessions,
} from '@/services/sessionsService';
import { radii, spacing, typography } from '@/theme/tokens';
import { useAppTheme } from '@/theme/useAppTheme';

function getInitials(username: string | null, email: string): string {
  const source = (username && username.trim()) || email.trim();
  if (!source) {
    return 'CB';
  }
  return source.slice(0, 2).toUpperCase();
}

export default function ProfileScreen() {
  const { colors } = useAppTheme();
  const { status, user, signOut, refreshUser } = useAuth();
  const [refreshing, setRefreshing] = useState(false);

  const isAuthenticated = status === 'authenticated' && Boolean(user);

  const sessionsQuery = useQuery({
    queryKey: ACTIVE_SESSIONS_QUERY_KEY,
    queryFn: fetchActiveSessions,
    enabled: isAuthenticated,
  });

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.allSettled([refreshUser(), sessionsQuery.refetch()]);
    } finally {
      setRefreshing(false);
    }
  };

  const confirmSignOut = () => {
    Alert.alert('Sign Out', 'Sign out of Code Battle Hub on this device?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: () => {
          void signOut();
        },
      },
    ]);
  };

  const openPrivacyNotice = () => {
    void WebBrowser.openBrowserAsync(`${env.apiBaseUrl}/legal/grievance`);
  };

  const privacyFooterLink = (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel="Privacy and DPDP Notice"
      onPress={openPrivacyNotice}
      hitSlop={8}
      style={({ pressed }) => [styles.footerLinkWrap, { opacity: pressed ? 0.7 : 1 }]}
    >
      <Text style={[styles.footerLinkText, { color: colors.textSubtle }]}>
        Privacy &amp; DPDP Notice
      </Text>
    </Pressable>
  );

  if (status === 'loading') {
    return (
      <ScreenShell>
        <View
          style={[
            styles.card,
            styles.loadingCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={[styles.body, { color: colors.textMuted }]}>Loading your profile…</Text>
        </View>
      </ScreenShell>
    );
  }

  if (!isAuthenticated || !user) {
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
          <View style={[styles.avatar, { backgroundColor: colors.primaryMuted }]}>
            <Text style={[styles.avatarText, { color: colors.primary }]}>CB</Text>
          </View>
          <Text style={[styles.title, { color: colors.text }]}>Code Battle Hub Account</Text>
          <Text style={[styles.body, { color: colors.textMuted }]}>
            Sign in to sync your courses, Battle Arena score, and progress across web and app.
          </Text>

          <View style={styles.ctaGroup}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Sign In"
              onPress={() => router.push('/(auth)/login')}
              style={({ pressed }) => [
                styles.primaryButton,
                {
                  backgroundColor: colors.primary,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Text style={[styles.primaryButtonText, { color: colors.primaryText }]}>
                Sign In
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Create Account"
              onPress={() => router.push('/(auth)/signup')}
              style={({ pressed }) => [
                styles.secondaryButton,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Text style={[styles.secondaryButtonText, { color: colors.text }]}>
                Create Account
              </Text>
            </Pressable>
          </View>
        </View>

        {privacyFooterLink}
      </ScreenShell>
    );
  }

  const handleLabel = user.username ? `@${user.username}` : null;
  const activeDeviceCount =
    sessionsQuery.isLoading || sessionsQuery.isError ? '—' : String(sessionsQuery.data?.length ?? 0);

  return (
    <ScreenShell
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            void handleRefresh();
          }}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }
    >
      {/* User Info Card */}
      <View
        style={[
          styles.card,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      >
        <View style={styles.identityRow}>
          <View style={[styles.avatar, { backgroundColor: colors.primaryMuted }]}>
            <Text style={[styles.avatarText, { color: colors.primary }]}>
              {getInitials(user.username, user.email)}
            </Text>
          </View>
          <View style={styles.identityMeta}>
            {handleLabel ? (
              <Text style={[styles.userHandle, { color: colors.text }]} numberOfLines={1}>
                {handleLabel}
              </Text>
            ) : null}
            <Text
              style={[handleLabel ? styles.userEmail : styles.userHandle, { color: handleLabel ? colors.textMuted : colors.text }]}
              numberOfLines={1}
            >
              {user.email}
            </Text>
          </View>
        </View>
      </View>

      {/* Active Devices Summary Card */}
      <View
        style={[
          styles.summaryCard,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      >
        <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>Active Devices</Text>
        <Text style={[styles.summaryCount, { color: colors.text }]}>{activeDeviceCount}</Text>
      </View>

      {/* Sign Out Button */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Sign out"
        onPress={confirmSignOut}
        style={({ pressed }) => [
          styles.signOutButton,
          {
            borderColor: colors.borderStrong,
            backgroundColor: colors.surface,
            opacity: pressed ? 0.85 : 1,
          },
        ]}
      >
        <Text style={[styles.signOutText, { color: colors.text }]}>Sign Out</Text>
      </Pressable>

      {privacyFooterLink}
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
  loadingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxxl,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    ...typography.title,
  },
  title: {
    ...typography.display,
  },
  body: {
    ...typography.body,
  },
  ctaGroup: {
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  primaryButton: {
    borderRadius: radii.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  primaryButtonText: {
    ...typography.bodyStrong,
  },
  secondaryButton: {
    borderWidth: 1,
    borderRadius: radii.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },
  secondaryButtonText: {
    ...typography.bodyStrong,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  identityMeta: {
    flex: 1,
    gap: 2,
  },
  userHandle: {
    ...typography.title,
  },
  userEmail: {
    ...typography.body,
  },
  summaryCard: {
    borderWidth: 1,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryLabel: {
    ...typography.bodyStrong,
  },
  summaryCount: {
    ...typography.title,
  },
  signOutButton: {
    borderWidth: 1,
    borderRadius: radii.lg,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  signOutText: {
    ...typography.bodyStrong,
  },
  footerLinkWrap: {
    alignSelf: 'center',
    paddingVertical: spacing.xs,
  },
  footerLinkText: {
    ...typography.caption,
  },
});
