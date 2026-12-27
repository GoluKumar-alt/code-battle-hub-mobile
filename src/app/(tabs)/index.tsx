import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { ScreenShell } from '@/components/ScreenShell';
import { useAuth } from '@/context/AuthContext';
import { CATALOG_QUERY_KEY, fetchLearningCatalog } from '@/services/learningService';
import { radii, spacing, typography } from '@/theme/tokens';
import { useAppTheme } from '@/theme/useAppTheme';

export default function HomeScreen() {
  const { colors } = useAppTheme();
  const { status: authStatus, user, refreshUser } = useAuth();

  const catalogQuery = useQuery({
    queryKey: CATALOG_QUERY_KEY,
    queryFn: fetchLearningCatalog,
    staleTime: 5 * 60_000,
  });

  const totalCourses = catalogQuery.data?.totalCourses ?? 121;

  const handleRefresh = () => {
    void catalogQuery.refetch();
    if (authStatus === 'authenticated') {
      void refreshUser();
    }
  };

  return (
    <ScreenShell
      refreshControl={
        <RefreshControl
          refreshing={catalogQuery.isRefetching}
          onRefresh={handleRefresh}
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

      {catalogQuery.isError ? (
        <View
          style={[
            styles.errorBanner,
            {
              backgroundColor: colors.dangerMuted,
              borderColor: colors.danger,
            },
          ]}
        >
          <Text style={[styles.errorText, { color: colors.danger }]}>
            Could not refresh the latest course count.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={handleRefresh}
            style={[styles.retryButton, { backgroundColor: colors.primary }]}
          >
            <Text style={[styles.retryButtonText, { color: colors.primaryText }]}>Retry</Text>
          </Pressable>
        </View>
      ) : null}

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
          <Text style={[styles.quickTitle, { color: colors.text }]}>
            Leaderboard &amp; Community
          </Text>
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
            Run Python, JavaScript, TypeScript, C++, Java, Go, Rust, SQL, and more with autosaved
            drafts.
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
  errorBanner: {
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  errorText: {
    ...typography.caption,
    fontWeight: '600',
    flex: 1,
  },
  retryButton: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.md,
  },
  retryButtonText: {
    ...typography.label,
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
