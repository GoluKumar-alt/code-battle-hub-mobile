import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { ScreenShell } from '@/components/ScreenShell';
import { useAuth } from '@/context/AuthContext';
import { ApiClientError } from '@/lib/apiClient';
import { CATALOG_QUERY_KEY, fetchLearningCatalog } from '@/services/learningService';
import {
  fetchMobileConfig,
  MOBILE_CONFIG_QUERY_KEY,
  type MobileFeatures,
} from '@/services/mobileConfig';
import { radii, spacing, typography } from '@/theme/tokens';
import { useAppTheme } from '@/theme/useAppTheme';

const FEATURE_LABELS: ReadonlyArray<{ key: keyof MobileFeatures; label: string }> = [
  { key: 'mobileAuth', label: 'Sign-In API' },
  { key: 'twoFactorAuth', label: '2FA Security' },
  { key: 'codingBattles', label: 'Coding Sandbox' },
  { key: 'debugBattles', label: 'Debug Battles' },
  { key: 'frontendSqlBattles', label: 'SQL & UI' },
  { key: 'ctfBattles', label: 'CTF Labs' },
  { key: 'communityV2', label: 'Community' },
  { key: 'pdfBooks', label: 'Study Books' },
];

export default function HomeScreen() {
  const { colors } = useAppTheme();
  const { status: authStatus, user } = useAuth();

  const {
    data: config,
    isLoading,
    isError,
    error,
    isRefetching,
    refetch,
  } = useQuery({
    queryKey: MOBILE_CONFIG_QUERY_KEY,
    queryFn: fetchMobileConfig,
  });

  const catalogQuery = useQuery({
    queryKey: CATALOG_QUERY_KEY,
    queryFn: fetchLearningCatalog,
    staleTime: 5 * 60_000,
  });

  const totalCourses = catalogQuery.data?.totalCourses ?? 121;
  const errorMessage =
    error instanceof ApiClientError
      ? error.message
      : error instanceof Error
        ? error.message
        : 'Unable to reach the backend.';

  return (
    <ScreenShell
      refreshControl={
        <RefreshControl
          refreshing={isRefetching || catalogQuery.isRefetching}
          onRefresh={() => {
            void refetch();
            void catalogQuery.refetch();
          }}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }
    >
      {/* Hero Banner */}
      <View
        style={[
          styles.heroCard,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      >
        <View style={[styles.eyebrowPill, { backgroundColor: colors.primaryMuted }]}>
          <Text style={[styles.eyebrowText, { color: colors.primary }]}>LEARN · COMPETE · GROW</Text>
        </View>
        <Text style={[styles.heroTitle, { color: colors.text }]}>Code Battle Hub</Text>
        {authStatus === 'authenticated' && user ? (
          <Text style={[styles.greetingText, { color: colors.primary }]}>
            Welcome back, {user.username ? `@${user.username}` : user.email}
          </Text>
        ) : null}
        <Text style={[styles.heroSubtitle, { color: colors.textMuted }]}>
          Master real-world engineering through structured courses, live Battle Arena challenges,
          and developer community discussions.
        </Text>

        {/* Compact Live Stats Strip */}
        <View style={styles.statsStrip}>
          <View style={[styles.statPill, { backgroundColor: colors.surfaceElevated }]}>
            <Text style={[styles.statValue, { color: colors.text }]}>{totalCourses}</Text>
            <Text style={[styles.statLabel, { color: colors.textSubtle }]}>Courses</Text>
          </View>
          <View style={[styles.statPill, { backgroundColor: colors.surfaceElevated }]}>
            <Text style={[styles.statValue, { color: colors.text }]}>4</Text>
            <Text style={[styles.statLabel, { color: colors.textSubtle }]}>Battle Modes</Text>
          </View>
          <View style={[styles.statPill, { backgroundColor: colors.surfaceElevated }]}>
            <Text style={[styles.statValue, { color: colors.primary }]}>
              {authStatus === 'authenticated' && user ? user.score.toLocaleString() : '—'}
            </Text>
            <Text style={[styles.statLabel, { color: colors.textSubtle }]}>
              {authStatus === 'authenticated' ? 'Your XP' : 'Sign In for XP'}
            </Text>
          </View>
        </View>
      </View>

      {/* Live Backend Status Card */}
      <View
        style={[
          styles.card,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      >
        <View style={styles.cardHeader}>
          <View style={styles.titleRow}>
            <View
              style={[
                styles.statusDot,
                {
                  backgroundColor: isLoading
                    ? colors.warning
                    : isError
                      ? colors.danger
                      : colors.success,
                },
              ]}
            />
            <Text style={[styles.cardTitle, { color: colors.text }]}>Live Backend Status</Text>
          </View>
          <View
            style={[
              styles.statusPill,
              {
                backgroundColor: isLoading
                  ? colors.warningMuted
                  : isError
                    ? colors.dangerMuted
                    : colors.successMuted,
              },
            ]}
          >
            <Text
              style={[
                styles.statusPillText,
                {
                  color: isLoading ? colors.warning : isError ? colors.danger : colors.success,
                },
              ]}
            >
              {isLoading ? 'Connecting' : isError ? 'Unavailable' : 'Online'}
            </Text>
          </View>
        </View>

        {isLoading ? (
          <View style={styles.loadingState}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={[styles.mutedBody, { color: colors.textMuted }]}>
              Connecting to Code Battle Hub (initial wake-up may take a few seconds)…
            </Text>
          </View>
        ) : isError ? (
          <View style={styles.errorState}>
            <Text style={[styles.errorText, { color: colors.danger }]}>{errorMessage}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Retry backend connection"
              onPress={() => {
                void refetch();
              }}
              style={({ pressed }) => [
                styles.retryButton,
                {
                  backgroundColor: colors.primary,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Text style={[styles.retryButtonText, { color: colors.primaryText }]}>Retry</Text>
            </Pressable>
          </View>
        ) : config ? (
          <View style={styles.configBody}>
            <View style={styles.metaGrid}>
              <View style={[styles.metaItem, { backgroundColor: colors.surfaceElevated }]}>
                <Text style={[styles.metaLabel, { color: colors.textSubtle }]}>API Version</Text>
                <Text style={[styles.metaValue, { color: colors.text }]}>v{config.apiVersion}</Text>
              </View>
              <View style={[styles.metaItem, { backgroundColor: colors.surfaceElevated }]}>
                <Text style={[styles.metaLabel, { color: colors.textSubtle }]}>Min / Latest</Text>
                <Text style={[styles.metaValue, { color: colors.text }]}>
                  {config.minAppVersion} / {config.latestAppVersion}
                </Text>
              </View>
            </View>

            <Text style={[styles.flagsHeading, { color: colors.textMuted }]}>
              Platform Feature Flags
            </Text>
            <View style={styles.flagsGrid}>
              {FEATURE_LABELS.map(({ key, label }) => {
                const enabled = config.features[key];
                return (
                  <View
                    key={key}
                    style={[
                      styles.flagChip,
                      {
                        backgroundColor: enabled ? colors.successMuted : colors.surfaceElevated,
                        borderColor: enabled ? colors.success : colors.border,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.flagDot,
                        { backgroundColor: enabled ? colors.success : colors.textSubtle },
                      ]}
                    />
                    <Text
                      style={[
                        styles.flagText,
                        { color: enabled ? colors.text : colors.textMuted },
                      ]}
                    >
                      {label}
                    </Text>
                  </View>
                );
              })}
            </View>
            <Text style={[styles.hintText, { color: colors.textSubtle }]}>
              Pull down to refresh live status.
            </Text>
          </View>
        ) : null}
      </View>

      {/* Quick Action Cards */}
      <View style={styles.quickGrid}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open Courses"
          onPress={() => router.push('/courses')}
          style={({ pressed }) => [
            styles.quickCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <View style={[styles.quickAccent, { backgroundColor: colors.primary }]} />
          <Text style={[styles.quickTitle, { color: colors.text }]}>Learn</Text>
          <Text style={[styles.quickDesc, { color: colors.textMuted }]}>
            {totalCourses} structured courses, interactive lessons, quizzes, and study PDFs.
          </Text>
          <Text style={[styles.quickAction, { color: colors.primary }]}>Explore Courses →</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open Battle Arena"
          onPress={() => router.push('/battle')}
          style={({ pressed }) => [
            styles.quickCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <View style={[styles.quickAccent, { backgroundColor: colors.accentPurple }]} />
          <Text style={[styles.quickTitle, { color: colors.text }]}>Battle</Text>
          <Text style={[styles.quickDesc, { color: colors.textMuted }]}>
            4 competitive Arena modes including CTF and puzzles.
          </Text>
          <Text style={[styles.quickAction, { color: colors.accentPurple }]}>Enter Arena →</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open Community and Leaderboard"
          onPress={() =>
            router.push({
              pathname: '/community',
              params: { tab: 'leaderboard' },
            })
          }
          style={({ pressed }) => [
            styles.quickCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <View style={[styles.quickAccent, { backgroundColor: colors.success }]} />
          <Text style={[styles.quickTitle, { color: colors.text }]}>Leaderboard &amp; Community</Text>
          <Text style={[styles.quickDesc, { color: colors.textMuted }]}>
            Global developer rankings, discussions, write-ups, and study tips.
          </Text>
          <Text style={[styles.quickAction, { color: colors.success }]}>View Rankings →</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open Code Playground"
          onPress={() => router.push('/playground')}
          style={({ pressed }) => [
            styles.quickCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <View style={[styles.quickAccent, { backgroundColor: colors.accentTeal }]} />
          <Text style={[styles.quickTitle, { color: colors.text }]}>Code Playground</Text>
          <Text style={[styles.quickDesc, { color: colors.textMuted }]}>
            Run Python, JavaScript, TypeScript, C++, Java, Go, Rust, SQL, and more with autosaved drafts.
          </Text>
          <Text style={[styles.quickAction, { color: colors.accentTeal }]}>Open Playground →</Text>
        </Pressable>
      </View>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.xl,
    gap: spacing.sm,
  },
  eyebrowPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
  },
  eyebrowText: {
    ...typography.label,
    fontSize: 11,
  },
  heroTitle: {
    ...typography.display,
  },
  greetingText: {
    ...typography.bodyStrong,
  },
  heroSubtitle: {
    ...typography.body,
  },
  statsStrip: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  statPill: {
    flex: 1,
    borderRadius: radii.md,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
    gap: 2,
  },
  statValue: {
    ...typography.subtitle,
  },
  statLabel: {
    ...typography.caption,
    fontSize: 11,
    textAlign: 'center',
  },
  card: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.xl,
    gap: spacing.md,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexShrink: 1,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: radii.pill,
  },
  cardTitle: {
    ...typography.subtitle,
  },
  statusPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
  },
  statusPillText: {
    ...typography.label,
  },
  loadingState: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  mutedBody: {
    ...typography.body,
  },
  errorState: {
    gap: spacing.md,
  },
  errorText: {
    ...typography.body,
  },
  retryButton: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
    borderRadius: radii.md,
  },
  retryButtonText: {
    ...typography.bodyStrong,
  },
  configBody: {
    gap: spacing.md,
  },
  metaGrid: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  metaItem: {
    flex: 1,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: 2,
  },
  metaLabel: {
    ...typography.caption,
  },
  metaValue: {
    ...typography.bodyStrong,
  },
  flagsHeading: {
    ...typography.label,
  },
  flagsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  flagChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderWidth: 1,
    borderRadius: radii.pill,
  },
  flagDot: {
    width: 6,
    height: 6,
    borderRadius: radii.pill,
  },
  flagText: {
    ...typography.caption,
    fontWeight: '600',
  },
  hintText: {
    ...typography.caption,
  },
  quickGrid: {
    gap: spacing.md,
  },
  quickCard: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.xl,
    gap: spacing.sm,
  },
  quickAccent: {
    width: 32,
    height: 4,
    borderRadius: radii.pill,
    marginBottom: spacing.xs,
  },
  quickTitle: {
    ...typography.title,
  },
  quickDesc: {
    ...typography.body,
  },
  quickAction: {
    ...typography.bodyStrong,
    marginTop: spacing.xs,
  },
});
