import { useQuery } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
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
import { ApiClientError } from '@/lib/apiClient';
import {
  buildCourseBookPdfUrl,
  COURSE_DETAIL_KEY,
  fetchCourseDetail,
} from '@/services/learningService';
import { radii, spacing, typography } from '@/theme/tokens';
import { useAppTheme } from '@/theme/useAppTheme';

export default function CourseDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const courseSlug = typeof slug === 'string' ? slug : '';
  const { colors } = useAppTheme();

  const courseQuery = useQuery({
    queryKey: COURSE_DETAIL_KEY(courseSlug),
    queryFn: () => fetchCourseDetail(courseSlug),
    enabled: Boolean(courseSlug),
  });

  const course = courseQuery.data;
  const completedSet = new Set(course?.userProgress?.completedSlugs ?? []);
  const startLessonSlug =
    course?.userProgress?.nextLessonSlug ?? course?.flatLessons[0]?.slug ?? null;
  const hasStarted = (course?.userProgress?.completedCount ?? 0) > 0;

  const openLesson = (lessonSlug: string) => {
    router.push({
      pathname: '/course/[slug]/[lessonSlug]',
      params: { slug: courseSlug, lessonSlug },
    });
  };

  const handleOpenBookPdf = (part = 1) => {
    if (!course) return;
    void WebBrowser.openBrowserAsync(buildCourseBookPdfUrl(course.slug, part));
  };

  return (
    <ScreenShell
      refreshControl={
        <RefreshControl
          refreshing={courseQuery.isRefetching}
          onRefresh={() => {
            void courseQuery.refetch();
          }}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }
    >
      <Stack.Screen options={{ title: course?.name ?? 'Course' }} />

      {courseQuery.isLoading ? (
        <View style={styles.loadingState}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={[styles.body, { color: colors.textMuted }]}>Loading course syllabus…</Text>
        </View>
      ) : courseQuery.isError || !course ? (
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.errorText, { color: colors.danger }]}>
            {courseQuery.error instanceof ApiClientError
              ? courseQuery.error.message
              : 'Unable to load this course right now.'}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              void courseQuery.refetch();
            }}
            style={[styles.primaryButton, { backgroundColor: colors.primary }]}
          >
            <Text style={[styles.primaryButtonText, { color: colors.primaryText }]}>Retry</Text>
          </Pressable>
        </View>
      ) : (
        <>
          {/* Hero Summary */}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.pillRow}>
              <View style={[styles.pill, { backgroundColor: colors.primaryMuted }]}>
                <Text style={[styles.pillText, { color: colors.primary }]}>
                  {course.difficulty}
                </Text>
              </View>
              <View style={[styles.pill, { backgroundColor: colors.surfaceElevated }]}>
                <Text style={[styles.pillText, { color: colors.textMuted }]}>
                  {course.lessonCount} Lessons
                </Text>
              </View>
              <View style={[styles.pill, { backgroundColor: colors.surfaceElevated }]}>
                <Text style={[styles.pillText, { color: colors.textMuted }]}>
                  ~{course.estimatedHours}h
                </Text>
              </View>
            </View>

            <Text style={[styles.title, { color: colors.text }]}>{course.name}</Text>
            {course.version ? (
              <Text style={[styles.caption, { color: colors.textSubtle }]}>{course.version}</Text>
            ) : null}
            {course.summary ? (
              <Text style={[styles.body, { color: colors.textMuted }]}>{course.summary}</Text>
            ) : null}

            {course.userProgress?.authenticated ? (
              <View style={styles.progressBlock}>
                <View style={styles.progressRow}>
                  <Text style={[styles.caption, { color: colors.textMuted }]}>
                    {course.userProgress.completedCount} of {course.lessonCount} completed
                  </Text>
                  <Text style={[styles.pillText, { color: colors.primary }]}>
                    {course.userProgress.percent}%
                  </Text>
                </View>
                <View style={[styles.progressTrack, { backgroundColor: colors.surfaceElevated }]}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        backgroundColor:
                          course.userProgress.percent >= 100 ? colors.success : colors.primary,
                        width: `${Math.max(
                          course.userProgress.completedCount > 0 ? 4 : 0,
                          Math.min(100, course.userProgress.percent)
                        )}%`,
                      },
                    ]}
                  />
                </View>
              </View>
            ) : null}

            {startLessonSlug ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => openLesson(startLessonSlug)}
                style={({ pressed }) => [
                  styles.primaryButton,
                  {
                    backgroundColor: colors.primary,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <Text style={[styles.primaryButtonText, { color: colors.primaryText }]}>
                  {hasStarted ? 'Continue Learning' : 'Start Learning'}
                </Text>
              </Pressable>
            ) : null}

            {course.bookPdfAvailable ? (
              <View style={styles.pdfRow}>
                {(course.availableBookParts.length > 0 ? course.availableBookParts : [1]).map(
                  (part) => (
                    <Pressable
                      key={part}
                      accessibilityRole="button"
                      onPress={() => handleOpenBookPdf(part)}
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
                        {course.availableBookParts.length > 1
                          ? `Download PDF (Part ${part})`
                          : 'Download Course PDF'}
                      </Text>
                    </Pressable>
                  )
                )}
              </View>
            ) : null}
          </View>

          {/* Learning Outcomes */}
          {course.learningOutcomes.length > 0 ? (
            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.sectionTitle, { color: colors.text }]}>What You Will Learn</Text>
              <View style={styles.outcomesList}>
                {course.learningOutcomes.slice(0, 6).map((outcome) => (
                  <View key={outcome} style={styles.outcomeItem}>
                    <View style={[styles.bullet, { backgroundColor: colors.success }]} />
                    <Text style={[styles.caption, styles.flexText, { color: colors.textMuted }]}>
                      {outcome}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {/* Syllabus / Chapters */}
          <View style={styles.chaptersWrap}>
            {course.chapters.map((chapter, idx) => (
              <View
                key={chapter.id || `${chapter.title}-${idx}`}
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.sectionTitle, { color: colors.text }]}>{chapter.title}</Text>
                <View style={styles.lessonList}>
                  {chapter.lessons.map((lesson, lessonIdx) => {
                    const done = completedSet.has(lesson.slug);
                    return (
                      <Pressable
                        key={lesson.slug}
                        accessibilityRole="button"
                        onPress={() => openLesson(lesson.slug)}
                        style={({ pressed }) => [
                          styles.lessonRow,
                          {
                            backgroundColor: colors.surfaceElevated,
                            borderColor: done ? colors.success : colors.border,
                            opacity: pressed ? 0.85 : 1,
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.lessonIndex,
                            {
                              backgroundColor: done ? colors.success : colors.surface,
                              borderColor: done ? colors.success : colors.border,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.lessonIndexText,
                              { color: done ? '#FFFFFF' : colors.textMuted },
                            ]}
                          >
                            {done ? '✓' : lessonIdx + 1}
                          </Text>
                        </View>
                        <View style={styles.lessonMeta}>
                          <Text style={[styles.lessonTitle, { color: colors.text }]}>
                            {lesson.title}
                          </Text>
                          {lesson.level ? (
                            <Text style={[styles.caption, { color: colors.textSubtle }]}>
                              {lesson.level}
                            </Text>
                          ) : null}
                        </View>
                        <Text style={[styles.arrow, { color: colors.textSubtle }]}>→</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}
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
    ...typography.display,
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
  flexText: {
    flex: 1,
  },
  errorText: {
    ...typography.body,
  },
  progressBlock: {
    gap: spacing.xs,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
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
  pdfRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  pdfButton: {
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 2,
  },
  pdfButtonText: {
    ...typography.label,
  },
  outcomesList: {
    gap: spacing.sm,
  },
  outcomeItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  bullet: {
    width: 6,
    height: 6,
    borderRadius: radii.pill,
    marginTop: 7,
  },
  chaptersWrap: {
    gap: spacing.md,
  },
  lessonList: {
    gap: spacing.sm,
  },
  lessonRow: {
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  lessonIndex: {
    width: 28,
    height: 28,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lessonIndexText: {
    ...typography.label,
    fontSize: 12,
  },
  lessonMeta: {
    flex: 1,
    gap: 2,
  },
  lessonTitle: {
    ...typography.bodyStrong,
    fontSize: 14,
  },
  arrow: {
    ...typography.body,
  },
});
