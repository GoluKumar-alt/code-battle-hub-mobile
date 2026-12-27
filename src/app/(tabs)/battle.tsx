import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { ScreenShell } from '@/components/ScreenShell';
import { useAuth } from '@/context/AuthContext';
import { ApiClientError } from '@/lib/apiClient';
import { setActiveBattlePayload } from '@/lib/battleSessionCache';
import { triggerSelectionHaptic } from '@/lib/haptics';
import {
  BATTLE_MODES_QUERY_KEY,
  BATTLE_PROFILE_QUERY_KEY,
  CANONICAL_TO_V2_MODE,
  fetchBattleModes,
  fetchBattleProfile,
  startAdaptiveMatch,
  startBattleSession,
  startCtfLab,
  type CanonicalBattleMode,
  type SessionType,
} from '@/services/battleService';
import { radii, spacing, typography } from '@/theme/tokens';
import { useAppTheme } from '@/theme/useAppTheme';

const CANONICAL_MODE_META: ReadonlyArray<{
  id: CanonicalBattleMode;
  title: string;
  subtitle: string;
  fallbackTotal: number;
  accentKey: 'primary' | 'accentTeal' | 'success' | 'accentPurple';
}> = [
  {
    id: 'coding-problems',
    title: 'Coding Problem Battle',
    subtitle: 'Algorithms and implementation graded with hidden edge-case tests.',
    fallbackTotal: 21,
    accentKey: 'primary',
  },
  {
    id: 'coding-puzzles',
    title: 'Coding Puzzle Battle',
    subtitle: 'Output prediction, runtime traps, and debugging logic challenges.',
    fallbackTotal: 20,
    accentKey: 'accentTeal',
  },
  {
    id: 'hacking-battles',
    title: 'Hacking Battle (CTF)',
    subtitle: 'Authorized defensive security labs with live terminal flag capture.',
    fallbackTotal: 30,
    accentKey: 'success',
  },
  {
    id: 'problem-solving',
    title: 'Problem Solving',
    subtitle: 'Complexity, SQL indexing, concurrency, and real-world system logic.',
    fallbackTotal: 22,
    accentKey: 'accentPurple',
  },
];

const DIFFICULTIES = ['Auto', 'Beginner', 'Intermediate', 'Advanced', 'Professional'] as const;
const MATCH_COUNTS = [3, 5, 8] as const;

export default function BattleScreen() {
  const { colors } = useAppTheme();
  const { status: authStatus, showNotice } = useAuth();
  const isAuthenticated = authStatus === 'authenticated';

  const [selectedMode, setSelectedMode] = useState<CanonicalBattleMode>('coding-problems');
  const [difficulty, setDifficulty] = useState<string>('Auto');
  const [sessionType, setSessionType] = useState<SessionType>('practice');
  const [matchCount, setMatchCount] = useState<number>(5);
  const [launching, setLaunching] = useState<'session' | 'adaptive' | null>(null);
  const [showRankModal, setShowRankModal] = useState(false);

  const modesQuery = useQuery({
    queryKey: BATTLE_MODES_QUERY_KEY,
    queryFn: fetchBattleModes,
    staleTime: 5 * 60_000,
  });

  const profileQuery = useQuery({
    queryKey: BATTLE_PROFILE_QUERY_KEY,
    queryFn: fetchBattleProfile,
  });

  const modeCountsMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of modesQuery.data?.modes ?? []) {
      map.set(m.id, m.totalQuestions);
    }
    return map;
  }, [modesQuery.data]);

  const profile = profileQuery.data;
  const progressPct = Math.max(
    0,
    Math.min(100, profile?.rankProgress?.progressPct ?? profile?.rankProgress?.percent ?? 0)
  );
  const nextRankName = profile?.rankProgress?.nextRank?.name ?? null;
  const rankTiers = profile?.rankTiers ?? [];

  const handleSelectSessionType = (next: SessionType) => {
    if (next === 'ranked' && !isAuthenticated) {
      showNotice('info', 'Sign in to play Ranked battles and earn competitive XP.');
      router.push('/(auth)/login');
      return;
    }
    setSessionType(next);
  };

  const handleStartSession = async () => {
    if (sessionType === 'ranked' && !isAuthenticated) {
      showNotice('info', 'Sign in to start a Ranked battle.');
      router.push('/(auth)/login');
      return;
    }

    setLaunching('session');
    try {
      const data = await startBattleSession({
        mode: selectedMode,
        count: matchCount,
        difficulty,
        sessionType,
      });
      setActiveBattlePayload({ kind: 'session', mode: selectedMode, data });
      router.push('/battle/session');
    } catch (error) {
      showNotice(
        'error',
        error instanceof ApiClientError ? error.message : 'Unable to start battle session.'
      );
    } finally {
      setLaunching(null);
    }
  };

  const handleStartAdaptive = async () => {
    if (sessionType === 'ranked' && !isAuthenticated) {
      showNotice('info', 'Sign in for Ranked adaptive challenges.');
      router.push('/(auth)/login');
      return;
    }

    setLaunching('adaptive');
    try {
      const matchType = sessionType === 'ranked' ? 'ranked' : 'practice';
      if (selectedMode === 'hacking-battles') {
        const ctfData = await startCtfLab({ matchType });
        setActiveBattlePayload({ kind: 'ctf', mode: selectedMode, data: ctfData });
        router.push('/battle/session');
        return;
      }

      const v2Mode = CANONICAL_TO_V2_MODE[selectedMode];
      const adaptiveData = await startAdaptiveMatch({
        mode: v2Mode,
        matchType,
        durationSec: 300,
      });
      setActiveBattlePayload({ kind: 'adaptive', mode: selectedMode, data: adaptiveData });
      router.push('/battle/session');
    } catch (error) {
      showNotice(
        'error',
        error instanceof ApiClientError ? error.message : 'Unable to launch adaptive challenge.'
      );
    } finally {
      setLaunching(null);
    }
  };

  const selectedMeta =
    CANONICAL_MODE_META.find((m) => m.id === selectedMode) ?? CANONICAL_MODE_META[0];

  return (
    <ScreenShell
      refreshControl={
        <RefreshControl
          refreshing={modesQuery.isRefetching || profileQuery.isRefetching}
          onRefresh={() => {
            void modesQuery.refetch();
            void profileQuery.refetch();
          }}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }
    >
      {/* Rank & Master Score Header Card */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.rankTopRow}>
          <View style={styles.rankHeading}>
            <View style={[styles.badge, { backgroundColor: colors.primaryMuted }]}>
              <Text style={[styles.badgeText, { color: colors.primary }]}>
                {profile?.masterRank ?? 'Bronze'}
              </Text>
            </View>
            <Text style={[styles.title, { color: colors.text }]}>Battle Arena</Text>
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/playground')}
            style={({ pressed }) => [
              styles.playgroundButton,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.primary,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <Text style={[styles.playgroundButtonText, { color: colors.primary }]}>
              Playground
            </Text>
          </Pressable>
        </View>

        <View style={styles.scoreRow}>
          <View style={[styles.scoreBox, { backgroundColor: colors.surfaceElevated }]}>
            <Text style={[styles.caption, { color: colors.textSubtle }]}>Master Score</Text>
            <Text style={[styles.scoreValue, { color: colors.text }]}>
              {(profile?.masterScore ?? 0).toLocaleString()}
            </Text>
          </View>
          <View style={[styles.scoreBox, { backgroundColor: colors.surfaceElevated }]}>
            <Text style={[styles.caption, { color: colors.textSubtle }]}>Total Challenges</Text>
            <Text style={[styles.scoreValue, { color: colors.text }]}>
              {(modesQuery.data?.modes ?? []).reduce((sum, m) => sum + m.totalQuestions, 0) || 93}
            </Text>
          </View>
        </View>

        <View style={styles.progressBlock}>
          <View style={styles.progressLabels}>
            <Text style={[styles.caption, { color: colors.textMuted }]}>
              {nextRankName ? `Next Rank: ${nextRankName}` : 'Peak Rank Reached'}
            </Text>
            <Text style={[styles.badgeText, { color: colors.primary }]}>
              {Math.round(progressPct)}%
            </Text>
          </View>
          <View style={[styles.progressTrack, { backgroundColor: colors.surfaceElevated }]}>
            <View
              style={[
                styles.progressFill,
                {
                  backgroundColor: colors.primary,
                  width: `${Math.max(4, Math.min(100, progressPct))}%`,
                },
              ]}
            />
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={() => setShowRankModal(true)}
          style={styles.ladderLink}
        >
          <Text style={[styles.ladderLinkText, { color: colors.primary }]}>
            View Rank Badges &amp; Difficulty Ladder →
          </Text>
        </Pressable>
      </View>

      {/* Strictly 4 Canonical Mode Cards */}
      <View style={styles.modeList}>
        {CANONICAL_MODE_META.map((mode) => {
          const isSelected = selectedMode === mode.id;
          const accent = colors[mode.accentKey];
          const stats = profile?.modes?.[mode.id];
          const total = stats?.totalAvailable ?? modeCountsMap.get(mode.id) ?? mode.fallbackTotal;
          const solved = stats?.solvedCount ?? 0;

          return (
            <Pressable
              key={mode.id}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              onPress={() => {
                triggerSelectionHaptic();
                setSelectedMode(mode.id);
              }}
              style={({ pressed }) => [
                styles.modeCard,
                {
                  backgroundColor: isSelected ? colors.surfaceElevated : colors.surface,
                  borderColor: isSelected ? accent : colors.border,
                  borderWidth: isSelected ? 2 : 1,
                  opacity: pressed ? 0.9 : 1,
                },
              ]}
            >
              <View style={styles.modeTop}>
                <View style={styles.modeTitleWrap}>
                  <View style={[styles.modeDot, { backgroundColor: accent }]} />
                  <Text style={[styles.modeTitle, { color: colors.text }]}>{mode.title}</Text>
                </View>
                <View style={[styles.miniPill, { backgroundColor: colors.surface }]}>
                  <Text style={[styles.miniPillText, { color: accent }]}>
                    {solved} / {total} Solved
                  </Text>
                </View>
              </View>
              <Text style={[styles.caption, { color: colors.textMuted }]}>{mode.subtitle}</Text>
              <View style={styles.modeMetaRow}>
                <Text style={[styles.caption, { color: colors.textSubtle }]}>
                  Mode XP: {(stats?.xp ?? 0).toLocaleString()}
                </Text>
                <Text style={[styles.caption, { color: colors.textSubtle }]}>
                  Rank: {stats?.rank ?? 'Bronze'}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      {/* Inline Match Setup Bar */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          Setup: {selectedMeta.title}
        </Text>

        <View style={styles.setupGroup}>
          <Text style={[styles.setupLabel, { color: colors.textMuted }]}>Session Type</Text>
          <View style={styles.chipRow}>
            {(['practice', 'ranked'] as const).map((type) => {
              const active = sessionType === type;
              return (
                <Pressable
                  key={type}
                  accessibilityRole="button"
                  onPress={() => handleSelectSessionType(type)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? colors.primary : colors.surfaceElevated,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      { color: active ? colors.primaryText : colors.textMuted },
                    ]}
                  >
                    {type === 'practice' ? 'Practice' : 'Ranked (XP)'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.setupGroup}>
          <Text style={[styles.setupLabel, { color: colors.textMuted }]}>Difficulty</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {DIFFICULTIES.map((diff) => {
              const active = difficulty === diff;
              return (
                <Pressable
                  key={diff}
                  accessibilityRole="button"
                  onPress={() => setDifficulty(diff)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? colors.primaryMuted : colors.surfaceElevated,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      { color: active ? colors.primary : colors.textMuted },
                    ]}
                  >
                    {diff}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <View style={styles.setupGroup}>
          <Text style={[styles.setupLabel, { color: colors.textMuted }]}>Match Length</Text>
          <View style={styles.chipRow}>
            {MATCH_COUNTS.map((len) => {
              const active = matchCount === len;
              return (
                <Pressable
                  key={len}
                  accessibilityRole="button"
                  onPress={() => setMatchCount(len)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? colors.primaryMuted : colors.surfaceElevated,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      { color: active ? colors.primary : colors.textMuted },
                    ]}
                  >
                    {len} Challenges
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.ctaRow}>
          <Pressable
            accessibilityRole="button"
            disabled={launching !== null}
            onPress={() => {
              void handleStartSession();
            }}
            style={({ pressed }) => [
              styles.primaryButton,
              styles.ctaHalf,
              {
                backgroundColor: colors.primary,
                opacity: launching !== null ? 0.7 : pressed ? 0.85 : 1,
              },
            ]}
          >
            {launching === 'session' ? (
              <ActivityIndicator size="small" color={colors.primaryText} />
            ) : (
              <Text style={[styles.primaryButtonText, { color: colors.primaryText }]}>
                Start Battle
              </Text>
            )}
          </Pressable>

          <Pressable
            accessibilityRole="button"
            disabled={launching !== null}
            onPress={() => {
              void handleStartAdaptive();
            }}
            style={({ pressed }) => [
              styles.secondaryButton,
              styles.ctaHalf,
              {
                borderColor: colors.primary,
                backgroundColor: colors.surfaceElevated,
                opacity: launching !== null ? 0.7 : pressed ? 0.85 : 1,
              },
            ]}
          >
            {launching === 'adaptive' ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Text style={[styles.secondaryButtonText, { color: colors.primary }]}>
                {selectedMode === 'hacking-battles' ? 'Launch CTF Lab' : 'Adaptive Challenge'}
              </Text>
            )}
          </Pressable>
        </View>
      </View>

      {/* Recent Activity */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Recent Battle Activity</Text>
        {(profile?.recentHistory ?? []).length === 0 ? (
          <Text style={[styles.caption, { color: colors.textMuted }]}>
            No completed battle attempts yet. Start a Practice or Ranked battle above!
          </Text>
        ) : (
          <View style={styles.historyList}>
            {(profile?.recentHistory ?? []).slice(0, 6).map((item, idx) => (
              <View
                key={item.id ?? `${item.mode}-${idx}`}
                style={[
                  styles.historyRow,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.border,
                  },
                ]}
              >
                <View style={styles.historyMeta}>
                  <Text style={[styles.historyTitle, { color: colors.text }]} numberOfLines={1}>
                    {item.title || item.questionTitle || item.mode || 'Battle Challenge'}
                  </Text>
                  <Text style={[styles.caption, { color: colors.textSubtle }]}>
                    {item.mode}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.historyPoints,
                    { color: item.correct ? colors.success : colors.textMuted },
                  ]}
                >
                  {item.pointsEarned > 0 ? `+${item.pointsEarned} XP` : item.correct ? 'Solved' : 'Attempt'}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Rank Ladder Modal */}
      <Modal
        visible={showRankModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowRankModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalSheet,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Developer Rank Ladder
              </Text>
              <Pressable onPress={() => setShowRankModal(false)} hitSlop={8}>
                <Text style={[styles.ladderLinkText, { color: colors.primary }]}>Close</Text>
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.modalList}>
              {(rankTiers.length > 0
                ? rankTiers
                : [
                    { name: 'Bronze', label: 'Init Shell', minScore: 0 },
                    { name: 'Silver', label: 'Script Runner', minScore: 500 },
                    { name: 'Gold', label: 'Bug Hunter', minScore: 1500 },
                    { name: 'Platinum', label: 'System Builder', minScore: 3000 },
                    { name: 'Diamond', label: 'Security Architect', minScore: 5500 },
                    { name: 'Grandmaster', label: 'Arena Legend', minScore: 9000 },
                  ]
              ).map((tier) => {
                const isCurrent =
                  (profile?.masterRank ?? 'Bronze').toLowerCase() === tier.name.toLowerCase();
                return (
                  <View
                    key={tier.name}
                    style={[
                      styles.tierRow,
                      {
                        backgroundColor: isCurrent ? colors.primaryMuted : colors.surfaceElevated,
                        borderColor: isCurrent ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <View style={styles.tierMeta}>
                      <Text style={[styles.historyTitle, { color: colors.text }]}>
                        {tier.name}
                        {isCurrent ? ' (Current)' : ''}
                      </Text>
                      <Text style={[styles.caption, { color: colors.textMuted }]}>
                        {tier.label || tier.description || `Challenge tiers ${tier.minChallengeTier ?? 1}-${tier.maxChallengeTier ?? 5}`}
                      </Text>
                    </View>
                    <Text style={[styles.badgeText, { color: colors.primary }]}>
                      {(tier.minScore ?? tier.threshold ?? 0).toLocaleString()}+ pts
                    </Text>
                  </View>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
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
  rankTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  rankHeading: {
    gap: 4,
    flexShrink: 1,
  },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  badgeText: {
    ...typography.label,
    fontSize: 11,
  },
  title: {
    ...typography.display,
  },
  playgroundButton: {
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  playgroundButtonText: {
    ...typography.label,
  },
  scoreRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  scoreBox: {
    flex: 1,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: 2,
  },
  scoreValue: {
    ...typography.title,
  },
  caption: {
    ...typography.caption,
  },
  progressBlock: {
    gap: 6,
  },
  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  progressTrack: {
    height: 8,
    borderRadius: radii.pill,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radii.pill,
  },
  ladderLink: {
    alignSelf: 'flex-start',
  },
  ladderLinkText: {
    ...typography.label,
  },
  modeList: {
    gap: spacing.sm,
  },
  modeCard: {
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.xs + 2,
  },
  modeTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  modeTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  modeDot: {
    width: 9,
    height: 9,
    borderRadius: radii.pill,
  },
  modeTitle: {
    ...typography.subtitle,
    fontSize: 15,
    flexShrink: 1,
  },
  miniPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  miniPillText: {
    ...typography.label,
    fontSize: 10,
  },
  modeMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  sectionTitle: {
    ...typography.subtitle,
  },
  setupGroup: {
    gap: spacing.xs,
  },
  setupLabel: {
    ...typography.label,
    fontSize: 11,
  },
  chipRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    flexWrap: 'nowrap',
  },
  chip: {
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
  },
  chipText: {
    ...typography.label,
    fontSize: 11,
  },
  ctaRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  ctaHalf: {
    flex: 1,
  },
  primaryButton: {
    borderRadius: radii.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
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
    minHeight: 46,
  },
  secondaryButtonText: {
    ...typography.bodyStrong,
    fontSize: 14,
  },
  historyList: {
    gap: spacing.sm,
  },
  historyRow: {
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  historyMeta: {
    flex: 1,
    gap: 2,
  },
  historyTitle: {
    ...typography.bodyStrong,
    fontSize: 14,
  },
  historyPoints: {
    ...typography.label,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    borderWidth: 1,
    padding: spacing.xl,
    maxHeight: '75%',
    gap: spacing.md,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalList: {
    gap: spacing.sm,
    paddingBottom: spacing.xl,
  },
  tierRow: {
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tierMeta: {
    flex: 1,
    gap: 2,
  },
});
