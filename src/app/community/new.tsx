import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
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
  createCommunityPost,
  createPostFormSchema,
  POST_CATEGORIES,
  type PostCategory,
} from '@/services/communityService';
import { radii, spacing, typography } from '@/theme/tokens';
import { useAppTheme } from '@/theme/useAppTheme';

export default function NewCommunityPostScreen() {
  const { colors } = useAppTheme();
  const queryClient = useQueryClient();
  const { status: authStatus, showNotice } = useAuth();
  const isAuthenticated = authStatus === 'authenticated';

  const [category, setCategory] = useState<PostCategory>('General');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ title?: string; content?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: createCommunityPost,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: COMMUNITY_ALL_POSTS_PREFIX });
      showNotice('success', 'Post published to Community.');
      router.back();
    },
    onError: (error) => {
      setFormError(
        error instanceof ApiClientError ? error.message : 'Unable to publish your post.'
      );
    },
  });

  const handleSubmit = () => {
    setFormError(null);
    if (!isAuthenticated) {
      showNotice('info', 'Sign in to publish a post.');
      router.push('/(auth)/login');
      return;
    }

    const parsed = createPostFormSchema.safeParse({ category, title, content });
    if (!parsed.success) {
      const next: { title?: string; content?: string } = {};
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === 'title' && !next.title) next.title = issue.message;
        if (issue.path[0] === 'content' && !next.content) next.content = issue.message;
      }
      setFieldErrors(next);
      return;
    }

    setFieldErrors({});
    createMutation.mutate(parsed.data);
  };

  return (
    <SafeAreaView
      edges={['left', 'right', 'bottom']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <OfflineBanner />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.label, { color: colors.text }]}>Category</Text>
            <View style={styles.categoryWrap}>
              {POST_CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <Pressable
                    key={cat}
                    accessibilityRole="button"
                    onPress={() => setCategory(cat)}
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
                      {cat}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {formError ? (
              <View
                accessibilityRole="alert"
                style={[
                  styles.errorBanner,
                  { backgroundColor: colors.dangerMuted, borderColor: colors.danger },
                ]}
              >
                <Text style={[styles.errorBannerText, { color: colors.danger }]}>{formError}</Text>
              </View>
            ) : null}

            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.text }]}>Title</Text>
              <TextInput
                value={title}
                onChangeText={(value) => {
                  setTitle(value);
                  if (fieldErrors.title) {
                    setFieldErrors((prev) => ({ ...prev, title: undefined }));
                  }
                }}
                placeholder="Ask a question or share a tip…"
                placeholderTextColor={colors.textSubtle}
                maxLength={120}
                editable={!createMutation.isPending}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: fieldErrors.title ? colors.danger : colors.border,
                    color: colors.text,
                  },
                ]}
              />
              {fieldErrors.title ? (
                <Text style={[styles.fieldError, { color: colors.danger }]}>
                  {fieldErrors.title}
                </Text>
              ) : null}
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.text }]}>Message</Text>
              <TextInput
                value={content}
                onChangeText={(value) => {
                  setContent(value);
                  if (fieldErrors.content) {
                    setFieldErrors((prev) => ({ ...prev, content: undefined }));
                  }
                }}
                placeholder="Share details, context, or what you have tried so far…"
                placeholderTextColor={colors.textSubtle}
                multiline
                maxLength={2000}
                editable={!createMutation.isPending}
                style={[
                  styles.textArea,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: fieldErrors.content ? colors.danger : colors.border,
                    color: colors.text,
                  },
                ]}
              />
              {fieldErrors.content ? (
                <Text style={[styles.fieldError, { color: colors.danger }]}>
                  {fieldErrors.content}
                </Text>
              ) : null}
            </View>

            <Pressable
              accessibilityRole="button"
              disabled={createMutation.isPending}
              onPress={handleSubmit}
              style={({ pressed }) => [
                styles.submitButton,
                {
                  backgroundColor: colors.primary,
                  opacity: createMutation.isPending ? 0.7 : pressed ? 0.85 : 1,
                },
              ]}
            >
              {createMutation.isPending ? (
                <ActivityIndicator size="small" color={colors.primaryText} />
              ) : (
                <Text style={[styles.submitText, { color: colors.primaryText }]}>Publish Post</Text>
              )}
            </Pressable>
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
  card: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.xl,
    gap: spacing.md,
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
  },
  label: {
    ...typography.bodyStrong,
  },
  categoryWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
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
  errorBanner: {
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  errorBannerText: {
    ...typography.caption,
    fontWeight: '600',
  },
  field: {
    gap: spacing.xs,
  },
  input: {
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    ...typography.body,
  },
  textArea: {
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    minHeight: 140,
    textAlignVertical: 'top',
    ...typography.body,
  },
  fieldError: {
    ...typography.caption,
    fontWeight: '500',
  },
  submitButton: {
    marginTop: spacing.xs,
    borderRadius: radii.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  submitText: {
    ...typography.bodyStrong,
  },
});
