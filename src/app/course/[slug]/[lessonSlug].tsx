import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { CodeBlock } from '@/components/CodeBlock';
import { ScreenShell } from '@/components/ScreenShell';
import { useAuth } from '@/context/AuthContext';
import { ApiClientError } from '@/lib/apiClient';
import { triggerSuccessHaptic, triggerWarningHaptic } from '@/lib/haptics';
import { parseLessonHtmlToBlocks } from '@/lib/lessonContentParser';
import { LEADERBOARD_QUERY_KEY } from '@/services/leaderboardService';
import {
  buildTopicPdfUrl,
  COURSE_DETAIL_KEY,
  fetchLessonDetail,
  LEARNING_PROGRESS_KEY,
  LESSON_DETAIL_KEY,
  markLessonComplete,
  submitLessonQuiz,
  type QuizSubmitResult,
} from '@/services/learningService';
import { radii, spacing, typography } from '@/theme/tokens';
import { useAppTheme } from '@/theme/useAppTheme';

export default function LessonReaderScreen() {
  const { slug, lessonSlug } = useLocalSearchParams<{ slug: string; lessonSlug: string }>();
  const courseSlug = typeof slug === 'string' ? slug : '';
  const currentLessonSlug = typeof lessonSlug === 'string' ? lessonSlug : '';

  const { colors } = useAppTheme();
  const queryClient = useQueryClient();
  const { status: authStatus, refreshUser, showNotice } = useAuth();
  const isAuthenticated = authStatus === 'authenticated';

  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [quizResult, setQuizResult] = useState<QuizSubmitResult | null>(null);

  const lessonQuery = useQuery({
    queryKey: LESSON_DETAIL_KEY(courseSlug, currentLessonSlug),
    queryFn: () => fetchLessonDetail(courseSlug, currentLessonSlug),
    enabled: Boolean(courseSlug && currentLessonSlug),
  });

  const lesson = lessonQuery.data;

  const parsedBlocks = useMemo(() => {
    if (!lesson?.markdownHtml) return [];
    return parseLessonHtmlToBlocks(lesson.markdownHtml);
  }, [lesson?.markdownHtml]);

  const completeMutation = useMutation({
    mutationFn: () => markLessonComplete(courseSlug, lesson?.slug ?? currentLessonSlug),
    onSuccess: async (result) => {
      await Promise.allSettled([
        queryClient.invalidateQueries({ queryKey: LESSON_DETAIL_KEY(courseSlug, currentLessonSlug) }),
        queryClient.invalidateQueries({ queryKey: COURSE_DETAIL_KEY(courseSlug) }),
        queryClient.invalidateQueries({ queryKey: LEARNING_PROGRESS_KEY }),
        queryClient.invalidateQueries({ queryKey: LEADERBOARD_QUERY_KEY('master') }),
        refreshUser(),
      ]);
      showNotice(
        'success',
        result.xpAwarded > 0
          ? `Lesson complete! +${result.xpAwarded} XP earned.`
          : 'Lesson marked complete.'
      );
      triggerSuccessHaptic();
    },
    onError: (error) => {
      const msg =
        error instanceof ApiClientError ? error.message : 'Unable to save completion right now.';
      showNotice('error', msg);
    },
  });

  const quizMutation = useMutation({
    mutationFn: (answers: number[]) =>
      submitLessonQuiz(courseSlug, lesson?.slug ?? currentLessonSlug, answers),
    onSuccess: async (result) => {
      setQuizResult(result);
      if (isAuthenticated && result.xpAwarded > 0) {
        await Promise.allSettled([
          queryClient.invalidateQueries({ queryKey: LEARNING_PROGRESS_KEY }),
          queryClient.invalidateQueries({ queryKey: LESSON_DETAIL_KEY(courseSlug, currentLessonSlug) }),
          refreshUser(),
        ]);
      }
      if (result.passed) {
        triggerSuccessHaptic();
      } else {
        triggerWarningHaptic();
      }
      showNotice(
        result.passed ? 'success' : 'info',
        result.xpAwarded > 0
          ? `Quiz passed (${result.score}/${result.total})! +${result.xpAwarded} XP.`
          : `Quiz graded: ${result.score}/${result.total}.`
      );
    },
    onError: (error) => {
      const msg =
        error instanceof ApiClientError ? error.message : 'Unable to grade quiz right now.';
      showNotice('error', msg);
    },
  });

  const handleCompletePress = () => {
    if (!isAuthenticated) {
      showNotice('info', 'Sign in to mark lessons complete and earn XP.');
      router.push('/(auth)/login');
      return;
    }
    completeMutation.mutate();
  };

  const handleSubmitQuiz = () => {
    if (!lesson || lesson.quiz.length === 0) return;
    const answers = lesson.quiz.map((_, idx) => selectedAnswers[idx] ?? -1);
    if (answers.some((val) => val < 0)) {
      showNotice('info', 'Answer every question before checking your quiz.');
      return;
    }
    quizMutation.mutate(answers);
  };

  const goToLesson = (targetSlug: string) => {
    setSelectedAnswers({});
    setQuizResult(null);
    router.replace({
      pathname: '/course/[slug]/[lessonSlug]',
      params: { slug: courseSlug, lessonSlug: targetSlug },
    });
  };

  const handleOpenTopicPdf = () => {
    if (!lesson) return;
    void WebBrowser.openBrowserAsync(buildTopicPdfUrl(courseSlug, lesson.slug));
  };

  return (
    <ScreenShell
      refreshControl={
        <RefreshControl
          refreshing={lessonQuery.isRefetching}
          onRefresh={() => {
            void lessonQuery.refetch();
          }}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }
    >
      <Stack.Screen options={{ title: lesson?.title ?? 'Lesson' }} />

      {lessonQuery.isLoading ? (
        <View style={styles.loadingState}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={[styles.body, { color: colors.textMuted }]}>Loading lesson content…</Text>
        </View>
      ) : lessonQuery.isError || !lesson ? (
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.errorText, { color: colors.danger }]}>
            {lessonQuery.error instanceof ApiClientError
              ? lessonQuery.error.message
              : 'Unable to load this lesson.'}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              void lessonQuery.refetch();
            }}
            style={[styles.primaryButton, { backgroundColor: colors.primary }]}
          >
            <Text style={[styles.primaryButtonText, { color: colors.primaryText }]}>Retry</Text>
          </Pressable>
        </View>
      ) : (
        <>
          {/* Lesson Header */}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.pillRow}>
              <View style={[styles.pill, { backgroundColor: colors.primaryMuted }]}>
                <Text style={[styles.pillText, { color: colors.primary }]}>
                  {lesson.courseName}
                </Text>
              </View>
              {lesson.level ? (
                <View style={[styles.pill, { backgroundColor: colors.surfaceElevated }]}>
                  <Text style={[styles.pillText, { color: colors.textMuted }]}>{lesson.level}</Text>
                </View>
              ) : null}
              {lesson.completed ? (
                <View style={[styles.pill, { backgroundColor: colors.successMuted }]}>
                  <Text style={[styles.pillText, { color: colors.success }]}>Completed</Text>
                </View>
              ) : null}
            </View>
            <Text style={[styles.title, { color: colors.text }]}>{lesson.title}</Text>
            {lesson.sectionTitle ? (
              <Text style={[styles.caption, { color: colors.textSubtle }]}>
                {lesson.sectionTitle}
              </Text>
            ) : null}
            {lesson.topicPdfAvailable ? (
              <Pressable
                accessibilityRole="button"
                onPress={handleOpenTopicPdf}
                style={({ pressed }) => [
                  styles.pdfButton,
                  {
                    borderColor: colors.border,
                    backgroundColor: colors.surfaceElevated,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <Text style={[styles.pdfButtonText, { color: colors.text }]}>
                  Open Topic PDF
                </Text>
              </Pressable>
            ) : null}
          </View>

          {/* Main Reading Content */}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {parsedBlocks.length > 0 ? (
              <View style={styles.blocks}>
                {parsedBlocks.map((block, index) => {
                  const key = `${block.type}-${index}`;
                  if (block.type === 'heading') {
                    return (
                      <Text
                        key={key}
                        style={[
                          block.level === 1
                            ? styles.h1
                            : block.level === 2
                              ? styles.h2
                              : styles.h3,
                          { color: colors.text },
                        ]}
                      >
                        {block.text}
                      </Text>
                    );
                  }
                  if (block.type === 'code') {
                    return <CodeBlock key={key} code={block.code} language={block.language} />;
                  }
                  if (block.type === 'callout') {
                    return (
                      <View
                        key={key}
                        style={[
                          styles.callout,
                          {
                            backgroundColor: colors.primaryMuted,
                            borderLeftColor: colors.primary,
                          },
                        ]}
                      >
                        <Text style={[styles.body, { color: colors.text }]}>{block.text}</Text>
                      </View>
                    );
                  }
                  if (block.type === 'list') {
                    return (
                      <View key={key} style={styles.list}>
                        {block.items.map((item, liIdx) => (
                          <View key={`${key}-${liIdx}`} style={styles.listItem}>
                            <Text style={[styles.listMarker, { color: colors.primary }]}>
                              {block.ordered ? `${liIdx + 1}.` : '•'}
                            </Text>
                            <Text style={[styles.body, styles.flexText, { color: colors.textMuted }]}>
                              {item}
                            </Text>
                          </View>
                        ))}
                      </View>
                    );
                  }
                  return (
                    <Text key={key} style={[styles.body, { color: colors.textMuted }]}>
                      {block.text}
                    </Text>
                  );
                })}
              </View>
            ) : (
              <View style={styles.blocks}>
                {lesson.whatIs ? (
                  <>
                    <Text style={[styles.h2, { color: colors.text }]}>Overview</Text>
                    <Text style={[styles.body, { color: colors.textMuted }]}>{lesson.whatIs}</Text>
                  </>
                ) : null}
                {lesson.whyUsed ? (
                  <>
                    <Text style={[styles.h3, { color: colors.text }]}>Focus</Text>
                    <Text style={[styles.body, { color: colors.textMuted }]}>{lesson.whyUsed}</Text>
                  </>
                ) : null}
                {lesson.howItWorks ? (
                  <Text style={[styles.body, { color: colors.textMuted }]}>{lesson.howItWorks}</Text>
                ) : null}
                {lesson.exampleCode ? (
                  <>
                    <Text style={[styles.h3, { color: colors.text }]}>Starter Example</Text>
                    <CodeBlock code={lesson.exampleCode} language={lesson.exercise?.language} />
                  </>
                ) : null}
                {lesson.expectedOutput ? (
                  <View
                    style={[
                      styles.callout,
                      {
                        backgroundColor: colors.surfaceElevated,
                        borderLeftColor: colors.success,
                      },
                    ]}
                  >
                    <Text style={[styles.pillText, { color: colors.success }]}>
                      Expected Output
                    </Text>
                    <Text style={[styles.caption, { color: colors.text }]}>
                      {lesson.expectedOutput}
                    </Text>
                  </View>
                ) : null}
              </View>
            )}
          </View>

          {/* Interactive Lesson Quiz */}
          {lesson.quiz.length > 0 ? (
            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.sectionHeader}>
                <Text style={[styles.h2, { color: colors.text }]}>Knowledge Check</Text>
                {lesson.assessmentCompleted ? (
                  <View style={[styles.pill, { backgroundColor: colors.successMuted }]}>
                    <Text style={[styles.pillText, { color: colors.success }]}>Passed</Text>
                  </View>
                ) : null}
              </View>

              {lesson.quiz.map((q, qIdx) => {
                const picked = selectedAnswers[qIdx];
                const graded = quizResult?.results.find((r) => r.qIdx === qIdx);
                return (
                  <View key={q.id} style={styles.quizBlock}>
                    <Text style={[styles.bodyStrong, { color: colors.text }]}>
                      {qIdx + 1}. {q.question}
                    </Text>
                    <View style={styles.optionsList}>
                      {q.options.map((option, optIdx) => {
                        const isSelected = picked === optIdx;
                        const borderColor =
                          graded && isSelected
                            ? graded.correct
                              ? colors.success
                              : colors.danger
                            : isSelected
                              ? colors.primary
                              : colors.border;
                        const bgColor =
                          graded && isSelected
                            ? graded.correct
                              ? colors.successMuted
                              : colors.dangerMuted
                            : isSelected
                              ? colors.primaryMuted
                              : colors.surfaceElevated;
                        return (
                          <Pressable
                            key={`${q.id}-${optIdx}`}
                            accessibilityRole="radio"
                            accessibilityState={{ selected: isSelected }}
                            onPress={() => {
                              setSelectedAnswers((prev) => ({ ...prev, [qIdx]: optIdx }));
                              setQuizResult(null);
                            }}
                            style={[
                              styles.optionRow,
                              { backgroundColor: bgColor, borderColor },
                            ]}
                          >
                            <Text style={[styles.caption, { color: colors.text }]}>{option}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                    {graded ? (
                      <Text
                        style={[
                          styles.caption,
                          { color: graded.correct ? colors.success : colors.danger },
                        ]}
                      >
                        {graded.explanation}
                      </Text>
                    ) : null}
                  </View>
                );
              })}

              <Pressable
                accessibilityRole="button"
                disabled={quizMutation.isPending}
                onPress={handleSubmitQuiz}
                style={({ pressed }) => [
                  styles.secondaryButton,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.primary,
                    opacity: quizMutation.isPending ? 0.7 : pressed ? 0.85 : 1,
                  },
                ]}
              >
                {quizMutation.isPending ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <Text style={[styles.secondaryButtonText, { color: colors.primary }]}>
                    Check Answers
                  </Text>
                )}
              </Pressable>
              {!isAuthenticated ? (
                <Text style={[styles.caption, { color: colors.textSubtle }]}>
                  Sign in to save quiz scores and earn XP rewards.
                </Text>
              ) : null}
            </View>
          ) : null}

          {/* Mark Complete Action */}
          <Pressable
            accessibilityRole="button"
            disabled={completeMutation.isPending || lesson.completed}
            onPress={handleCompletePress}
            style={({ pressed }) => [
              styles.primaryButton,
              {
                backgroundColor: lesson.completed ? colors.success : colors.primary,
                opacity: completeMutation.isPending ? 0.7 : pressed ? 0.85 : 1,
              },
            ]}
          >
            {completeMutation.isPending ? (
              <ActivityIndicator size="small" color={colors.primaryText} />
            ) : (
              <Text
                style={[
                  styles.primaryButtonText,
                  { color: lesson.completed ? '#FFFFFF' : colors.primaryText },
                ]}
              >
                {lesson.completed
                  ? 'Lesson Completed ✓'
                  : isAuthenticated
                    ? 'Mark Complete (+25 XP)'
                    : 'Sign In to Mark Complete (+25 XP)'}
              </Text>
            )}
          </Pressable>

          {/* Previous / Next Navigation */}
          <View style={styles.navFooter}>
            {lesson.prevLesson ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => goToLesson(lesson.prevLesson!.slug)}
                style={({ pressed }) => [
                  styles.navButton,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <Text style={[styles.caption, { color: colors.textSubtle }]}>← Previous</Text>
                <Text style={[styles.navTitle, { color: colors.text }]} numberOfLines={1}>
                  {lesson.prevLesson.title}
                </Text>
              </Pressable>
            ) : (
              <View style={styles.navSpacer} />
            )}

            {lesson.nextLesson ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => goToLesson(lesson.nextLesson!.slug)}
                style={({ pressed }) => [
                  styles.navButton,
                  styles.navButtonRight,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <Text style={[styles.caption, { color: colors.textSubtle }]}>Next →</Text>
                <Text style={[styles.navTitle, { color: colors.text }]} numberOfLines={1}>
                  {lesson.nextLesson.title}
                </Text>
              </Pressable>
            ) : (
              <View style={styles.navSpacer} />
            )}
          </View>
        </>
      )}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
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
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  pill: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  pillText: {
    ...typography.label,
    fontSize: 11,
  },
  title: {
    ...typography.title,
    fontSize: 22,
    lineHeight: 28,
  },
  h1: {
    ...typography.title,
    fontSize: 22,
    marginTop: spacing.xs,
  },
  h2: {
    ...typography.subtitle,
    fontSize: 18,
    marginTop: spacing.xs,
  },
  h3: {
    ...typography.bodyStrong,
    marginTop: spacing.xs,
  },
  body: {
    ...typography.body,
  },
  bodyStrong: {
    ...typography.bodyStrong,
  },
  caption: {
    ...typography.caption,
  },
  flexText: {
    flex: 1,
  },
  errorText: {
    ...typography.body,
  },
  blocks: {
    gap: spacing.md,
  },
  callout: {
    borderLeftWidth: 3,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    gap: 4,
  },
  list: {
    gap: spacing.xs + 2,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  listMarker: {
    ...typography.bodyStrong,
    minWidth: 16,
  },
  pdfButton: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  pdfButtonText: {
    ...typography.label,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  quizBlock: {
    gap: spacing.sm,
  },
  optionsList: {
    gap: spacing.xs + 2,
  },
  optionRow: {
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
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
  navFooter: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  navButton: {
    flex: 1,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: 2,
  },
  navButtonRight: {
    alignItems: 'flex-end',
  },
  navTitle: {
    ...typography.bodyStrong,
    fontSize: 13,
  },
  navSpacer: {
    flex: 1,
  },
});
