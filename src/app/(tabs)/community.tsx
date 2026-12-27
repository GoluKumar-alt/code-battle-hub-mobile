import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { OfflineBanner } from '@/components/OfflineBanner';
import { useAuth } from '@/context/AuthContext';
import { ApiClientError } from '@/lib/apiClient';
import {
  COMMUNITY_ALL_POSTS_PREFIX,
  COMMUNITY_CATEGORIES,
  COMMUNITY_POSTS_QUERY_KEY,
  fetchCommunityPosts,
  togglePostLike,
  type CommunityCategoryFilter,
  type CommunityPost,
  type CommunitySort,
} from '@/services/communityService';
import {
  fetchLeaderboard,
  LEADERBOARD_QUERY_KEY,
  type LeaderboardEntry,
  type LeaderboardMode,
} from '@/services/leaderboardService';
import { radii, spacing, typography } from '@/theme/tokens';
import { useAppTheme } from '@/theme/useAppTheme';

const LEADERBOARD_MODES: ReadonlyArray<{ id: LeaderboardMode; label: string }> = [
  { id: 'master', label: 'Master' },
  { id: 'coding-problems', label: 'Problems' },
  { id: 'coding-puzzles', label: 'Puzzles' },
  { id: 'hacking-battles', label: 'CTF' },
  { id: 'problem-solving', label: 'Solving' },
];

function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export default function CommunityScreen() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const { colors } = useAppTheme();
  const queryClient = useQueryClient();
  const { status: authStatus, user, showNotice } = useAuth();
  const isAuthenticated = authStatus === 'authenticated';

  const [activeSegment, setActiveSegment] = useState<'feed' | 'leaderboard'>(
    params.tab === 'leaderboard' ? 'leaderboard' : 'feed'
  );
  const [category, setCategory] = useState<CommunityCategoryFilter>('all');
  const [sort, setSort] = useState<CommunitySort>('latest');
  const [lbMode, setLbMode] = useState<LeaderboardMode>('master');

  useEffect(() => {
    if (params.tab === 'leaderboard') {
      setActiveSegment('leaderboard');
    } else if (params.tab === 'feed') {
      setActiveSegment('feed');
    }
  }, [params.tab]);

  const postsQuery = useQuery({
    queryKey: COMMUNITY_POSTS_QUERY_KEY(category, sort),
    queryFn: () => fetchCommunityPosts({ category, sort }),
    enabled: activeSegment === 'feed',
  });

  const leaderboardQuery = useQuery({
    queryKey: LEADERBOARD_QUERY_KEY(lbMode),
    queryFn: () => fetchLeaderboard(lbMode, 50),
    enabled: activeSegment === 'leaderboard',
  });

  const likeMutation = useMutation({
    mutationFn: (postId: string) => togglePostLike(postId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: COMMUNITY_ALL_POSTS_PREFIX });
    },
    onError: (error) => {
      const msg =
        error instanceof ApiClientError ? error.message : 'Unable to update vote right now.';
      showNotice('error', msg);
    },
  });

  const handleNewPost = () => {
    if (!isAuthenticated) {
      showNotice('info', 'Sign in to create a community post.');
      router.push('/(auth)/login');
      return;
    }
    router.push('/community/new');
  };

  const handleLikePress = (postId: string) => {
    if (!isAuthenticated) {
      showNotice('info', 'Sign in to upvote community posts.');
      router.push('/(auth)/login');
      return;
    }
    likeMutation.mutate(postId);
  };

  const myHandle = user?.username ? `@${user.username}`.toLowerCase() : null;

  const renderPostCard = ({ item }: { item: CommunityPost }) => (
    <Pressable
      accessibilityRole="button"
      onPress={() =>
        router.push({
          pathname: '/community/[id]',
          params: { id: item.id },
        })
      }
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          opacity: pressed ? 0.88 : 1,
        },
      ]}
    >
      <View style={styles.postHeader}>
        <View style={[styles.badge, { backgroundColor: colors.primaryMuted }]}>
          <Text style={[styles.badgeText, { color: colors.primary }]}>{item.category}</Text>
        </View>
        <Text style={[styles.caption, { color: colors.textSubtle }]}>
          {item.author} · {formatRelativeDate(item.createdAt)}
        </Text>
      </View>

      <Text style={[styles.postTitle, { color: colors.text }]}>{item.title}</Text>
      <Text style={[styles.postPreview, { color: colors.textMuted }]} numberOfLines={3}>
        {item.content}
      </Text>

      <View style={styles.postFooter}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Upvote post ${item.title}`}
          hitSlop={8}
          onPress={(event) => {
            event.stopPropagation();
            handleLikePress(item.id);
          }}
          style={[
            styles.statPill,
            {
              backgroundColor: item.likedByMe ? colors.primaryMuted : colors.surfaceElevated,
              borderColor: item.likedByMe ? colors.primary : colors.border,
            },
          ]}
        >
          <Text
            style={[
              styles.statPillText,
              { color: item.likedByMe ? colors.primary : colors.textMuted },
            ]}
          >
            ▲ {item.likeCount}
          </Text>
        </Pressable>

        <View
          style={[
            styles.statPill,
            {
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.border,
            },
          ]}
        >
          <Text style={[styles.statPillText, { color: colors.textMuted }]}>
            {item.replyCount} {item.replyCount === 1 ? 'reply' : 'replies'}
          </Text>
        </View>

        <Text style={[styles.openHint, { color: colors.primary }]}>View →</Text>
      </View>
    </Pressable>
  );

  const renderLeaderboardRow = ({
    item,
    index,
  }: {
    item: LeaderboardEntry;
    index: number;
  }) => {
    const rank = index + 1;
    const isMe = Boolean(myHandle && item.name.toLowerCase() === myHandle);
    const score =
      lbMode === 'master'
        ? item.masterScore
        : (item.modeRanks?.[lbMode]?.score ?? item.masterScore);

    return (
      <View
        style={[
          styles.rankRow,
          {
            backgroundColor: isMe ? colors.primaryMuted : colors.surface,
            borderColor: isMe ? colors.primary : colors.border,
          },
        ]}
      >
        <View
          style={[
            styles.rankBadge,
            {
              backgroundColor:
                rank === 1
                  ? colors.warningMuted
                  : rank <= 3
                    ? colors.primaryMuted
                    : colors.surfaceElevated,
            },
          ]}
        >
          <Text
            style={[
              styles.rankNumber,
              {
                color:
                  rank === 1 ? colors.warning : rank <= 3 ? colors.primary : colors.textMuted,
              },
            ]}
          >
            #{rank}
          </Text>
        </View>

        <View style={styles.rankMeta}>
          <Text style={[styles.rankName, { color: colors.text }]} numberOfLines={1}>
            {item.name}
            {isMe ? ' (You)' : ''}
          </Text>
          <Text style={[styles.caption, { color: colors.textMuted }]}>
            {item.masterRank} · {item.courseXp.toLocaleString()} Course XP
            {item.badgeCount > 0 ? ` · ${item.badgeCount} badges` : ''}
          </Text>
        </View>

        <View style={styles.rankScoreBox}>
          <Text style={[styles.rankScore, { color: colors.text }]}>{score.toLocaleString()}</Text>
          <Text style={[styles.caption, { color: colors.textSubtle }]}>pts</Text>
        </View>
      </View>
    );
  };

  const segmentedHeader = (
    <View style={styles.topControls}>
      <View
        style={[
          styles.segmentedWrap,
          {
            backgroundColor: colors.surfaceElevated,
            borderColor: colors.border,
          },
        ]}
      >
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: activeSegment === 'feed' }}
          onPress={() => setActiveSegment('feed')}
          style={[
            styles.segmentButton,
            activeSegment === 'feed' && { backgroundColor: colors.surface },
          ]}
        >
          <Text
            style={[
              styles.segmentText,
              { color: activeSegment === 'feed' ? colors.text : colors.textMuted },
            ]}
          >
            Feed
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: activeSegment === 'leaderboard' }}
          onPress={() => setActiveSegment('leaderboard')}
          style={[
            styles.segmentButton,
            activeSegment === 'leaderboard' && { backgroundColor: colors.surface },
          ]}
        >
          <Text
            style={[
              styles.segmentText,
              { color: activeSegment === 'leaderboard' ? colors.text : colors.textMuted },
            ]}
          >
            Leaderboard
          </Text>
        </Pressable>
      </View>
    </View>
  );

  const topThree = (leaderboardQuery.data ?? []).slice(0, 3);

  return (
    <SafeAreaView
      edges={['left', 'right']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <OfflineBanner />
      {activeSegment === 'feed' ? (
        <FlatList
          data={postsQuery.data ?? []}
          keyExtractor={(item) => item.id}
          renderItem={renderPostCard}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={postsQuery.isRefetching}
              onRefresh={() => {
                void postsQuery.refetch();
              }}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          ListHeaderComponent={
            <View style={styles.headerBlock}>
              {segmentedHeader}

              <View style={styles.feedActionRow}>
                <View style={styles.sortToggle}>
                  {(['latest', 'popular'] as const).map((option) => {
                    const active = sort === option;
                    return (
                      <Pressable
                        key={option}
                        accessibilityRole="button"
                        onPress={() => setSort(option)}
                        style={[
                          styles.sortChip,
                          {
                            backgroundColor: active ? colors.primaryMuted : colors.surface,
                            borderColor: active ? colors.primary : colors.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.sortChipText,
                            { color: active ? colors.primary : colors.textMuted },
                          ]}
                        >
                          {option === 'latest' ? 'Latest' : 'Popular'}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Create new post"
                  onPress={handleNewPost}
                  style={({ pressed }) => [
                    styles.newPostButton,
                    {
                      backgroundColor: colors.primary,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}
                >
                  <Text style={[styles.newPostText, { color: colors.primaryText }]}>
                    + New Post
                  </Text>
                </Pressable>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipsScroll}
              >
                {COMMUNITY_CATEGORIES.map((cat) => {
                  const active = category === cat;
                  return (
                    <Pressable
                      key={cat}
                      accessibilityRole="button"
                      onPress={() => setCategory(cat)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? colors.primary : colors.surface,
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
                        {cat === 'all' ? 'All' : cat}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          }
          ListEmptyComponent={
            postsQuery.isLoading ? (
              <View style={styles.stateCenter}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={[styles.stateText, { color: colors.textMuted }]}>
                  Loading discussions…
                </Text>
              </View>
            ) : postsQuery.isError ? (
              <View
                style={[
                  styles.stateBox,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.errorText, { color: colors.danger }]}>
                  {postsQuery.error instanceof ApiClientError
                    ? postsQuery.error.message
                    : 'Unable to load community posts.'}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    void postsQuery.refetch();
                  }}
                  style={[styles.retryButton, { backgroundColor: colors.primary }]}
                >
                  <Text style={[styles.retryText, { color: colors.primaryText }]}>Retry</Text>
                </Pressable>
              </View>
            ) : (
              <View
                style={[
                  styles.stateBox,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.emptyTitle, { color: colors.text }]}>No posts yet</Text>
                <Text style={[styles.stateText, { color: colors.textMuted }]}>
                  Start the conversation with a question, solution write-up, or puzzle tip.
                </Text>
              </View>
            )
          }
        />
      ) : (
        <FlatList
          data={leaderboardQuery.data ?? []}
          keyExtractor={(item, idx) => `${item.name}-${idx}`}
          renderItem={renderLeaderboardRow}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={leaderboardQuery.isRefetching}
              onRefresh={() => {
                void leaderboardQuery.refetch();
              }}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          ListHeaderComponent={
            <View style={styles.headerBlock}>
              {segmentedHeader}

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipsScroll}
              >
                {LEADERBOARD_MODES.map((m) => {
                  const active = lbMode === m.id;
                  return (
                    <Pressable
                      key={m.id}
                      accessibilityRole="button"
                      onPress={() => setLbMode(m.id)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? colors.primary : colors.surface,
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
                        {m.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {topThree.length > 0 ? (
                <View style={styles.podiumRow}>
                  {topThree.map((entry, idx) => {
                    const place = idx + 1;
                    const accent =
                      place === 1
                        ? colors.warning
                        : place === 2
                          ? colors.primary
                          : colors.accentPurple;
                    const score =
                      lbMode === 'master'
                        ? entry.masterScore
                        : (entry.modeRanks?.[lbMode]?.score ?? entry.masterScore);
                    return (
                      <View
                        key={`podium-${entry.name}-${place}`}
                        style={[
                          styles.podiumCard,
                          {
                            backgroundColor: colors.surface,
                            borderColor: accent,
                          },
                        ]}
                      >
                        <Text style={[styles.podiumPlace, { color: accent }]}>#{place}</Text>
                        <Text
                          style={[styles.podiumName, { color: colors.text }]}
                          numberOfLines={1}
                        >
                          {entry.name}
                        </Text>
                        <Text style={[styles.podiumScore, { color: colors.textMuted }]}>
                          {score.toLocaleString()} pts
                        </Text>
                      </View>
                    );
                  })}
                </View>
              ) : null}
            </View>
          }
          ListEmptyComponent={
            leaderboardQuery.isLoading ? (
              <View style={styles.stateCenter}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={[styles.stateText, { color: colors.textMuted }]}>
                  Loading global rankings…
                </Text>
              </View>
            ) : leaderboardQuery.isError ? (
              <View
                style={[
                  styles.stateBox,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.errorText, { color: colors.danger }]}>
                  {leaderboardQuery.error instanceof ApiClientError
                    ? leaderboardQuery.error.message
                    : 'Unable to load the leaderboard.'}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    void leaderboardQuery.refetch();
                  }}
                  style={[styles.retryButton, { backgroundColor: colors.primary }]}
                >
                  <Text style={[styles.retryText, { color: colors.primaryText }]}>Retry</Text>
                </Pressable>
              </View>
            ) : (
              <View
                style={[
                  styles.stateBox,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.emptyTitle, { color: colors.text }]}>No rankings yet</Text>
                <Text style={[styles.stateText, { color: colors.textMuted }]}>
                  Complete courses and Battle Arena matches to appear here.
                </Text>
              </View>
            )
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxxl,
    gap: spacing.md,
    maxWidth: 720,
    width: '100%',
    alignSelf: 'center',
  },
  headerBlock: {
    gap: spacing.md,
    marginBottom: spacing.xs,
  },
  topControls: {
    width: '100%',
  },
  segmentedWrap: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: radii.md,
    padding: 4,
    gap: 4,
  },
  segmentButton: {
    flex: 1,
    borderRadius: radii.sm,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  segmentText: {
    ...typography.bodyStrong,
    fontSize: 14,
  },
  feedActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  sortToggle: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  sortChip: {
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  sortChipText: {
    ...typography.label,
    fontSize: 11,
  },
  newPostButton: {
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  newPostText: {
    ...typography.label,
  },
  chipsScroll: {
    gap: spacing.sm,
    paddingRight: spacing.lg,
  },
  chip: {
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  chipText: {
    ...typography.label,
  },
  card: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  postHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  badge: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  badgeText: {
    ...typography.label,
    fontSize: 11,
  },
  postTitle: {
    ...typography.subtitle,
  },
  postPreview: {
    ...typography.body,
    fontSize: 14,
  },
  postFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: 2,
  },
  statPill: {
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
  },
  statPillText: {
    ...typography.label,
    fontSize: 11,
  },
  openHint: {
    ...typography.label,
    marginLeft: 'auto',
  },
  caption: {
    ...typography.caption,
  },
  podiumRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  podiumCard: {
    flex: 1,
    borderWidth: 1.5,
    borderRadius: radii.lg,
    padding: spacing.md,
    alignItems: 'center',
    gap: 4,
  },
  podiumPlace: {
    ...typography.title,
  },
  podiumName: {
    ...typography.bodyStrong,
    fontSize: 13,
  },
  podiumScore: {
    ...typography.caption,
    fontSize: 11,
  },
  rankRow: {
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  rankBadge: {
    width: 42,
    height: 36,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankNumber: {
    ...typography.bodyStrong,
    fontSize: 13,
  },
  rankMeta: {
    flex: 1,
    gap: 2,
  },
  rankName: {
    ...typography.bodyStrong,
    fontSize: 14,
  },
  rankScoreBox: {
    alignItems: 'flex-end',
  },
  rankScore: {
    ...typography.bodyStrong,
  },
  stateCenter: {
    paddingVertical: spacing.xxxl,
    alignItems: 'center',
    gap: spacing.md,
  },
  stateBox: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.md,
  },
  emptyTitle: {
    ...typography.subtitle,
  },
  stateText: {
    ...typography.body,
    textAlign: 'center',
  },
  errorText: {
    ...typography.body,
    textAlign: 'center',
  },
  retryButton: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
    borderRadius: radii.md,
  },
  retryText: {
    ...typography.bodyStrong,
  },
});
