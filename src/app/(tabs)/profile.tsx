import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';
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
import { ApiClientError } from '@/lib/apiClient';
import {
  fetchTwoFactorStatus,
  TWO_FACTOR_STATUS_QUERY_KEY,
} from '@/services/authService';
import {
  ACTIVE_SESSIONS_QUERY_KEY,
  fetchActiveSessions,
  revokeActiveSession,
  revokeOtherSessions,
  type ActiveSession,
} from '@/services/sessionsService';
import { radii, spacing, typography } from '@/theme/tokens';
import { useAppTheme } from '@/theme/useAppTheme';

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return 'Unknown';
  }
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getInitials(username: string | null, email: string): string {
  const source = (username && username.trim()) || email.trim();
  if (!source) {
    return 'CB';
  }
  return source.slice(0, 2).toUpperCase();
}

function formatProvider(provider: string): string {
  const normalized = provider.toLowerCase();
  if (normalized === 'google') return 'Google';
  if (normalized === 'github') return 'GitHub';
  return 'Email';
}

export default function ProfileScreen() {
  const { colors } = useAppTheme();
  const queryClient = useQueryClient();
  const { status, user, signOut, refreshUser, showNotice } = useAuth();
  const [refreshing, setRefreshing] = useState(false);

  const isAuthenticated = status === 'authenticated' && Boolean(user);
  const appVersion = Constants.expoConfig?.version ?? '1.0.0';

  const twoFactorQuery = useQuery({
    queryKey: TWO_FACTOR_STATUS_QUERY_KEY,
    queryFn: fetchTwoFactorStatus,
    enabled: isAuthenticated,
  });

  const sessionsQuery = useQuery({
    queryKey: ACTIVE_SESSIONS_QUERY_KEY,
    queryFn: fetchActiveSessions,
    enabled: isAuthenticated,
  });

  const revokeOneMutation = useMutation({
    mutationFn: revokeActiveSession,
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ACTIVE_SESSIONS_QUERY_KEY });
      if (result.revokedCurrent) {
        await signOut('Current session was revoked. Please sign in again.');
      } else {
        showNotice('success', 'Device session revoked.');
      }
    },
    onError: (error) => {
      const msg =
        error instanceof ApiClientError
          ? error.message
          : 'Unable to revoke that device right now.';
      showNotice('error', msg);
    },
  });

  const revokeOthersMutation = useMutation({
    mutationFn: revokeOtherSessions,
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ACTIVE_SESSIONS_QUERY_KEY });
      showNotice(
        'success',
        result.revokedCount === 0
          ? 'No other active sessions were found.'
          : `Signed out ${result.revokedCount} session${result.revokedCount === 1 ? '' : 's'}.`
      );
    },
    onError: (error) => {
      const msg =
        error instanceof ApiClientError
          ? error.message
          : 'Unable to revoke other sessions right now.';
      showNotice('error', msg);
    },
  });

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.allSettled([
        refreshUser(),
        twoFactorQuery.refetch(),
        sessionsQuery.refetch(),
      ]);
    } finally {
      setRefreshing(false);
    }
  };

  const confirmRevokeSession = (session: ActiveSession) => {
    Alert.alert(
      'Revoke Device Session',
      `Sign out "${session.deviceLabel}" (${session.kind === 'web' ? 'Web' : 'App'})?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Revoke',
          style: 'destructive',
          onPress: () => {
            revokeOneMutation.mutate(session.sessionId);
          },
        },
      ]
    );
  };

  const confirmRevokeOthers = () => {
    Alert.alert(
      'Log Out Other Devices',
      'This revokes all other active Web and App sessions for your account. Your current access token remains valid until it expires, after which you may need to sign in again.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Log Out Others',
          style: 'destructive',
          onPress: () => {
            revokeOthersMutation.mutate();
          },
        },
      ]
    );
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
          <Text style={[styles.body, { color: colors.textMuted }]}>
            Restoring your secure session…
          </Text>
        </View>
      </ScreenShell>
    );
  }

  const openExternalUrl = (path: string) => {
    void WebBrowser.openBrowserAsync(`${env.apiBaseUrl}${path}`);
  };

  const aboutCard = (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
        },
      ]}
    >
      <Text style={[styles.sectionTitle, { color: colors.text }]}>About Code Battle Hub</Text>
      <Text style={[styles.caption, { color: colors.textMuted }]}>
        Version {appVersion} · Build for Android &amp; iOS
      </Text>
      <View style={styles.legalLinks}>
        {[
          { label: 'Privacy & DPDP Notice', path: '/legal/grievance' },
          { label: 'Grievance Redressal & Legal', path: '/legal/grievance' },
          { label: 'Open Web Platform', path: '/' },
        ].map((link) => (
          <Pressable
            key={link.label}
            accessibilityRole="link"
            onPress={() => openExternalUrl(link.path)}
            style={({ pressed }) => [
              styles.legalRow,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <Text style={[styles.legalLabel, { color: colors.text }]}>{link.label}</Text>
            <Text style={[styles.refreshLink, { color: colors.primary }]}>Open →</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );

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
          <View style={[styles.badge, { backgroundColor: colors.surfaceElevated }]}>
            <Text style={[styles.badgeText, { color: colors.textMuted }]}>Signed Out</Text>
          </View>
          <Text style={[styles.title, { color: colors.text }]}>Code Battle Hub Account</Text>
          <Text style={[styles.body, { color: colors.textMuted }]}>
            Sign in to sync your courses, Battle Arena score, two-factor protection, and Active
            Devices across web and app.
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

        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Account Security</Text>
          <View style={styles.list}>
            {[
              'Hardware-encrypted tokens stored in device SecureStore',
              'Two-Factor Authentication (TOTP & backup recovery codes)',
              'Active Devices session monitoring and instant revocation',
            ].map((item) => (
              <View key={item} style={styles.listItem}>
                <View style={[styles.bullet, { backgroundColor: colors.success }]} />
                <Text style={[styles.listText, { color: colors.textMuted }]}>{item}</Text>
              </View>
            ))}
          </View>
        </View>

        {aboutCard}
      </ScreenShell>
    );
  }

  const displayName = user.username ? `@${user.username}` : user.email;
  const sessions = sessionsQuery.data ?? [];
  const revokingId = revokeOneMutation.isPending ? revokeOneMutation.variables : null;
  const twoFactorEnabled = twoFactorQuery.data?.enabled === true;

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
      {/* Identity Card */}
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
            <Text style={[styles.userTitle, { color: colors.text }]} numberOfLines={1}>
              {displayName}
            </Text>
            <Text style={[styles.userEmail, { color: colors.textMuted }]} numberOfLines={1}>
              {user.email}
            </Text>
            <View style={styles.pillRow}>
              <View style={[styles.smallPill, { backgroundColor: colors.surfaceElevated }]}>
                <Text style={[styles.smallPillText, { color: colors.textMuted }]}>
                  {formatProvider(user.provider)}
                </Text>
              </View>
              <View
                style={[
                  styles.smallPill,
                  {
                    backgroundColor: twoFactorQuery.isLoading
                      ? colors.surfaceElevated
                      : twoFactorEnabled
                        ? colors.successMuted
                        : colors.warningMuted,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.smallPillText,
                    {
                      color: twoFactorQuery.isLoading
                        ? colors.textMuted
                        : twoFactorEnabled
                          ? colors.success
                          : colors.warning,
                    },
                  ]}
                >
                  {twoFactorQuery.isLoading
                    ? '2FA…'
                    : twoFactorEnabled
                      ? `2FA On (${twoFactorQuery.data?.recoveryCodesRemaining ?? 0} backup)`
                      : '2FA Off'}
                </Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.statsRow}>
          <View style={[styles.statBox, { backgroundColor: colors.surfaceElevated }]}>
            <Text style={[styles.statLabel, { color: colors.textSubtle }]}>Arena Score / XP</Text>
            <Text style={[styles.statValue, { color: colors.text }]}>
              {user.score.toLocaleString()}
            </Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: colors.surfaceElevated }]}>
            <Text style={[styles.statLabel, { color: colors.textSubtle }]}>Active Devices</Text>
            <Text style={[styles.statValue, { color: colors.text }]}>
              {sessionsQuery.isLoading ? '—' : sessions.length}
            </Text>
          </View>
        </View>

        {user.needsUsername ? (
          <View
            style={[
              styles.infoBox,
              {
                backgroundColor: colors.warningMuted,
                borderColor: colors.warning,
              },
            ]}
          >
            <Text style={[styles.infoBoxText, { color: colors.text }]}>
              Your account does not have a public username yet. Set one on the web profile to
              appear on leaderboards.
            </Text>
          </View>
        ) : null}
      </View>

      {/* Active Devices & Sessions */}
      <View
        style={[
          styles.card,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      >
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Active Devices &amp; Sessions
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Refresh active devices"
            onPress={() => {
              void sessionsQuery.refetch();
            }}
            hitSlop={8}
          >
            <Text style={[styles.refreshLink, { color: colors.primary }]}>Refresh</Text>
          </Pressable>
        </View>

        {sessionsQuery.isLoading ? (
          <View style={styles.inlineLoading}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={[styles.caption, { color: colors.textMuted }]}>Loading sessions…</Text>
          </View>
        ) : sessionsQuery.isError ? (
          <View style={styles.errorBlock}>
            <Text style={[styles.errorText, { color: colors.danger }]}>
              {sessionsQuery.error instanceof ApiClientError
                ? sessionsQuery.error.message
                : 'Unable to load active devices.'}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                void sessionsQuery.refetch();
              }}
              style={[styles.retryChip, { backgroundColor: colors.primary }]}
            >
              <Text style={[styles.retryChipText, { color: colors.primaryText }]}>Retry</Text>
            </Pressable>
          </View>
        ) : sessions.length === 0 ? (
          <Text style={[styles.body, { color: colors.textMuted }]}>
            No active sessions returned by the server.
          </Text>
        ) : (
          <View style={styles.sessionList}>
            {sessions.map((session) => {
              const isRevokingThis = revokingId === session.sessionId;
              return (
                <View
                  key={session.sessionId}
                  style={[
                    styles.sessionItem,
                    {
                      backgroundColor: colors.surfaceElevated,
                      borderColor: session.isCurrent ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <View style={styles.sessionInfo}>
                    <View style={styles.sessionTitleRow}>
                      <Text
                        style={[styles.sessionDevice, { color: colors.text }]}
                        numberOfLines={1}
                      >
                        {session.deviceLabel}
                      </Text>
                      <View
                        style={[
                          styles.kindBadge,
                          {
                            backgroundColor:
                              session.kind === 'web' ? colors.primaryMuted : colors.successMuted,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.kindBadgeText,
                            {
                              color: session.kind === 'web' ? colors.primary : colors.success,
                            },
                          ]}
                        >
                          {session.kind === 'web' ? 'Web' : 'App'}
                        </Text>
                      </View>
                      {session.isCurrent ? (
                        <View
                          style={[styles.kindBadge, { backgroundColor: colors.primary }]}
                        >
                          <Text
                            style={[styles.kindBadgeText, { color: colors.primaryText }]}
                          >
                            Current
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={[styles.caption, { color: colors.textMuted }]}>
                      Created {formatTimestamp(session.createdAt)} · Last used{' '}
                      {formatTimestamp(session.lastUsedAt)}
                    </Text>
                  </View>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Revoke ${session.deviceLabel}`}
                    disabled={revokeOneMutation.isPending || revokeOthersMutation.isPending}
                    onPress={() => confirmRevokeSession(session)}
                    style={({ pressed }) => [
                      styles.revokeButton,
                      {
                        borderColor: colors.danger,
                        opacity: isRevokingThis ? 0.6 : pressed ? 0.8 : 1,
                      },
                    ]}
                  >
                    {isRevokingThis ? (
                      <ActivityIndicator size="small" color={colors.danger} />
                    ) : (
                      <Text style={[styles.revokeButtonText, { color: colors.danger }]}>
                        Revoke
                      </Text>
                    )}
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}

        {sessions.length > 1 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Log out other devices"
            disabled={revokeOthersMutation.isPending || revokeOneMutation.isPending}
            onPress={confirmRevokeOthers}
            style={({ pressed }) => [
              styles.secondaryButton,
              {
                borderColor: colors.danger,
                backgroundColor: colors.dangerMuted,
                opacity: revokeOthersMutation.isPending ? 0.7 : pressed ? 0.85 : 1,
              },
            ]}
          >
            {revokeOthersMutation.isPending ? (
              <ActivityIndicator size="small" color={colors.danger} />
            ) : (
              <Text style={[styles.secondaryButtonText, { color: colors.danger }]}>
                Log Out Other Devices
              </Text>
            )}
          </Pressable>
        ) : null}
      </View>

      {/* Sign Out Card */}
      <View
        style={[
          styles.card,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sign out"
          onPress={confirmSignOut}
          style={({ pressed }) => [
            styles.signOutButton,
            {
              borderColor: colors.borderStrong,
              backgroundColor: colors.surfaceElevated,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <Text style={[styles.signOutText, { color: colors.text }]}>Sign Out</Text>
        </Pressable>
        <Text style={[styles.versionText, { color: colors.textSubtle }]}>
          Code Battle Hub v{appVersion} · Pull down to refresh
        </Text>
      </View>

      {aboutCard}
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
  body: {
    ...typography.body,
  },
  caption: {
    ...typography.caption,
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
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.subtitle,
  },
  refreshLink: {
    ...typography.label,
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
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  identityMeta: {
    flex: 1,
    gap: 4,
  },
  userTitle: {
    ...typography.title,
  },
  userEmail: {
    ...typography.caption,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: 2,
  },
  smallPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  smallPillText: {
    ...typography.label,
    fontSize: 11,
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  statBox: {
    flex: 1,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: 2,
  },
  statLabel: {
    ...typography.caption,
  },
  statValue: {
    ...typography.title,
  },
  infoBox: {
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  infoBoxText: {
    ...typography.caption,
    fontWeight: '500',
  },
  inlineLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  errorBlock: {
    gap: spacing.sm,
  },
  errorText: {
    ...typography.caption,
    fontWeight: '600',
  },
  retryChip: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
    borderRadius: radii.md,
  },
  retryChipText: {
    ...typography.label,
  },
  sessionList: {
    gap: spacing.sm,
  },
  sessionItem: {
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  sessionInfo: {
    flex: 1,
    gap: 4,
  },
  sessionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  sessionDevice: {
    ...typography.bodyStrong,
    flexShrink: 1,
  },
  kindBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  kindBadgeText: {
    ...typography.label,
    fontSize: 10,
  },
  revokeButton: {
    borderWidth: 1,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    minWidth: 68,
    alignItems: 'center',
  },
  revokeButtonText: {
    ...typography.label,
  },
  signOutButton: {
    borderWidth: 1,
    borderRadius: radii.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
  },
  signOutText: {
    ...typography.bodyStrong,
  },
  versionText: {
    ...typography.caption,
    textAlign: 'center',
  },
  legalLinks: {
    gap: spacing.sm,
  },
  legalRow: {
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  legalLabel: {
    ...typography.bodyStrong,
    fontSize: 14,
  },
});
