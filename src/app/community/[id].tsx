import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { OfflineBanner } from '@/components/OfflineBanner';
import { useAuth } from '@/context/AuthContext';
import { ApiClientError } from '@/lib/apiClient';
import {
  COMMUNITY_ALL_POSTS_PREFIX,
  COMMUNITY_POSTS_QUERY_KEY,
  createPostReply,
  createReplyFormSchema,
  deleteCommunityPost,
  fetchCommunityPosts,
  togglePostLike,
} from '@/services/communityService';
import { radii, spacing, typography } from '@/theme/tokens';
import { useAppTheme } from '@/theme/useAppTheme';

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function CommunityPostDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const postId = typeof id === 'string' ? id : '';
  const { colors } = useAppTheme();
  const queryClient = useQueryClient();
  const { status: authStatus, showNotice } = useAuth();
  const isAuthenticated = authStatus === 'authenticated';

  const [replyText, setReplyText] = useState('');
  const [replyError, setReplyError] = useState<string | null>(null);

  const postsQuery = useQuery({
    queryKey: COMMUNITY_POSTS_QUERY_KEY('all', 'latest'),
    queryFn: () => fetchCommunityPosts({ category: 'all', sort: 'latest', limit: 100 }),
  });

  const post = useMemo(
    () => (postsQuery.data ?? []).find((item) => item.id === postId) ?? null,
    [postsQuery.data, postId]
  );

  const likeMutation = useMutation({
    mutationFn: () => togglePostLike(postId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: COMMUNITY_ALL_POSTS_PREFIX });
    },
    onError: (error) => {
      showNotice(
        'error',
        error instanceof ApiClientError ? error.message : 'Unable to update vote right now.'
      );
    },
  });

  const replyMutation = useMutation({
    mutationFn: (text: string) => createPostReply(postId, text),
    onSuccess: async () => {
      setReplyText('');
      setReplyError(null);
      await queryClient.invalidateQueries({ queryKey: COMMUNITY_ALL_POSTS_PREFIX });
      showNotice('success', 'Reply posted.');
    },
    onError: (error) => {
      setReplyError(
        error instanceof ApiClientError ? error.message : 'Unable to post reply right now.'
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteCommunityPost(postId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: COMMUNITY_ALL_POSTS_PREFIX });
      showNotice('info', 'Post deleted.');
      router.back();
    },
    onError: (error) => {
      showNotice(
        'error',
        error instanceof ApiClientError ? error.message : 'Unable to delete this post.'
      );
    },
  });

  const handleLike = () => {
    if (!isAuthenticated) {
      showNotice('info', 'Sign in to upvote posts.');
      router.push('/(auth)/login');
      return;
    }
    likeMutation.mutate();
  };

  const handleReplySubmit = () => {
    setReplyError(null);
    if (!isAuthenticated) {
      showNotice('info', 'Sign in to reply to discussions.');
      router.push('/(auth)/login');
      return;
    }
    const parsed = createReplyFormSchema.safeParse({ text: replyText });
    if (!parsed.success) {
      setReplyError(parsed.error.issues[0]?.message || 'Enter a valid reply.');
      return;
    }
    replyMutation.mutate(parsed.data.text);
  };

  const confirmDelete = () => {
    Alert.alert('Delete Post', 'Permanently delete this post?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => deleteMutation.mutate(),
      },
    ]);
  };

  return (
    <SafeAreaView
      edges={['left', 'right', 'bottom']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <Stack.Screen options={{ title: post?.category ?? 'Discussion' }} />
      <OfflineBanner />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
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
        >
          <View style={styles.inner}>
            {postsQuery.isLoading ? (
              <View style={styles.loadingState}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={[styles.body, { color: colors.textMuted }]}>Loading discussion…</Text>
              </View>
            ) : !post ? (
              <View
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.title, { color: colors.text }]}>Post Not Found</Text>
                <Text style={[styles.body, { color: colors.textMuted }]}>
                  This discussion may have been deleted or is no longer available.
                </Text>
              </View>
            ) : (
              <>
                <View
                  style={[
                    styles.card,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <View style={styles.topRow}>
                    <View style={[styles.badge, { backgroundColor: colors.primaryMuted }]}>
                      <Text style={[styles.badgeText, { color: colors.primary }]}>
                        {post.category}
                      </Text>
                    </View>
                    {post.canDelete ? (
                      <Pressable accessibilityRole="button" onPress={confirmDelete} hitSlop={8}>
                        <Text style={[styles.deleteText, { color: colors.danger }]}>Delete</Text>
                      </Pressable>
                    ) : null}
                  </View>

                  <Text style={[styles.title, { color: colors.text }]}>{post.title}</Text>
                  <Text style={[styles.caption, { color: colors.textSubtle }]}>
                    {post.author} · {formatTimestamp(post.createdAt)}
                  </Text>
                  <Text style={[styles.body, { color: colors.text }]}>{post.content}</Text>

                  <View style={styles.actionRow}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={handleLike}
                      style={[
                        styles.likeButton,
                        {
                          backgroundColor: post.likedByMe
                            ? colors.primaryMuted
                            : colors.surfaceElevated,
                          borderColor: post.likedByMe ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.likeText,
                          { color: post.likedByMe ? colors.primary : colors.text },
                        ]}
                      >
                        ▲ {post.likeCount} Upvote{post.likeCount === 1 ? '' : 's'}
                      </Text>
                    </Pressable>
                    <Text style={[styles.caption, { color: colors.textMuted }]}>
                      {post.replies.length} {post.replies.length === 1 ? 'reply' : 'replies'}
                    </Text>
                  </View>
                </View>

                {/* Replies */}
                <View
                  style={[
                    styles.card,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Text style={[styles.sectionTitle, { color: colors.text }]}>Replies</Text>
                  {post.replies.length === 0 ? (
                    <Text style={[styles.caption, { color: colors.textMuted }]}>
                      No replies yet. Be the first to share a helpful answer!
                    </Text>
                  ) : (
                    <View style={styles.replyList}>
                      {post.replies.map((reply) => (
                        <View
                          key={reply.id}
                          style={[
                            styles.replyItem,
                            {
                              backgroundColor: colors.surfaceElevated,
                              borderColor: colors.border,
                            },
                          ]}
                        >
                          <Text style={[styles.replyMeta, { color: colors.textSubtle }]}>
                            {reply.author} · {formatTimestamp(reply.createdAt)}
                          </Text>
                          <Text style={[styles.body, { color: colors.text }]}>{reply.text}</Text>
                        </View>
                      ))}
                    </View>
                  )}

                  <View style={styles.composer}>
                    <TextInput
                      value={replyText}
                      onChangeText={(val) => {
                        setReplyText(val);
                        if (replyError) setReplyError(null);
                      }}
                      placeholder={isAuthenticated ? 'Write a reply…' : 'Sign in to reply…'}
                      placeholderTextColor={colors.textSubtle}
                      multiline
                      editable={!replyMutation.isPending}
                      style={[
                        styles.replyInput,
                        {
                          backgroundColor: colors.surfaceElevated,
                          borderColor: replyError ? colors.danger : colors.border,
                          color: colors.text,
                        },
                      ]}
                    />
                    {replyError ? (
                      <Text style={[styles.errorText, { color: colors.danger }]}>{replyError}</Text>
                    ) : null}
                    <Pressable
                      accessibilityRole="button"
                      disabled={replyMutation.isPending}
                      onPress={handleReplySubmit}
                      style={({ pressed }) => [
                        styles.submitButton,
                        {
                          backgroundColor: colors.primary,
                          opacity: replyMutation.isPending ? 0.7 : pressed ? 0.85 : 1,
                        },
                      ]}
                    >
                      {replyMutation.isPending ? (
                        <ActivityIndicator size="small" color={colors.primaryText} />
                      ) : (
                        <Text style={[styles.submitText, { color: colors.primaryText }]}>
                          {isAuthenticated ? 'Post Reply' : 'Sign In to Reply'}
                        </Text>
                      )}
                    </Pressable>
                  </View>
                </View>
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  inner: {
    gap: spacing.lg,
    maxWidth: 680,
    width: '100%',
    alignSelf: 'center',
  },
  loadingState: {
    paddingVertical: spacing.xxxl,
    alignItems: 'center',
    gap: spacing.md,
  },
  card: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.xl,
    gap: spacing.md,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  deleteText: {
    ...typography.label,
  },
  title: {
    ...typography.title,
    fontSize: 22,
    lineHeight: 28,
  },
  sectionTitle: {
    ...typography.subtitle,
  },
  body: {
    ...typography.body,
  },
  caption: {
    ...typography.caption,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.xs,
  },
  likeButton: {
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  likeText: {
    ...typography.label,
  },
  replyList: {
    gap: spacing.sm,
  },
  replyItem: {
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: 4,
  },
  replyMeta: {
    ...typography.caption,
    fontSize: 12,
  },
  composer: {
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  replyInput: {
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    minHeight: 84,
    textAlignVertical: 'top',
    ...typography.body,
  },
  errorText: {
    ...typography.caption,
    fontWeight: '600',
  },
  submitButton: {
    borderRadius: radii.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
  },
  submitText: {
    ...typography.bodyStrong,
  },
});
