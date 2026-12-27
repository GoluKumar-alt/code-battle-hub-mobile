import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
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
  CATALOG_QUERY_KEY,
  fetchLearningCatalog,
  fetchMyLearningProgress,
  LEARNING_PROGRESS_KEY,
  type CourseSummary,
} from '@/services/learningService';
import { radii, spacing, typography } from '@/theme/tokens';
import { useAppTheme } from '@/theme/useAppTheme';

function formatCategoryLabel(id: string): string {
  return id
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export default function CoursesScreen() {
  const { colors } = useAppTheme();
  const { status: authStatus } = useAuth();
  const isAuthenticated = authStatus === 'authenticated';

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');

  const catalogQuery = useQuery({
    queryKey: CATALOG_QUERY_KEY,
    queryFn: fetchLearningCatalog,
    staleTime: 5 * 60_000,
  });

  const progressQuery = useQuery({
    queryKey: LEARNING_PROGRESS_KEY,
    queryFn: fetchMyLearningProgress,
    enabled: isAuthenticated,
  });

  const progressBySlug = useMemo(() => {
    const map = new Map<string, { percent: number; completedCount: number; lessonCount: number }>();
    for (const item of progressQuery.data?.enrolledDetails ?? []) {
      map.set(item.slug, {
        percent: item.percent,
        completedCount: item.completedCount,
        lessonCount: item.lessonCount,
      });
    }
    return map;
  }, [progressQuery.data]);

  const categoryChips = useMemo(() => {
    const cats = catalogQuery.data?.categories ?? [];
    const chips: Array<{ id: string; label: string }> = [{ id: 'all', label: 'All' }];
    for (const cat of cats) {
      chips.push({
        id: cat.id,
        label: cat.title || cat.name || formatCategoryLabel(cat.id),
      });
    }
    return chips;
  }, [catalogQuery.data]);

  const categoryLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const chip of categoryChips) {
      map.set(chip.id, chip.label);
    }
    return map;
  }, [categoryChips]);

  const filteredCourses = useMemo(() => {
    const all = catalogQuery.data?.courses ?? [];
    const q = searchQuery.trim().toLowerCase();

    return all
      .filter((course) => {
        if (selectedCategory !== 'all') {
          const cats = course.categories.length > 0 ? course.categories : [course.category];
          if (!cats.includes(selectedCategory)) {
            return false;
          }
        }
        if (!q) {
          return true;
        }
        return (
          course.name.toLowerCase().includes(q) ||
          course.slug.toLowerCase().includes(q) ||
          course.summary.toLowerCase().includes(q) ||
          course.category.toLowerCase().includes(q) ||
          course.difficulty.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const bookDiff = Number(b.bookPdfAvailable) - Number(a.bookPdfAvailable);
        if (bookDiff !== 0) return bookDiff;
        const popDiff = Number(b.popular) - Number(a.popular);
        if (popDiff !== 0) return popDiff;
        return a.name.localeCompare(b.name);
      });
  }, [catalogQuery.data, searchQuery, selectedCategory]);

  const handleRefresh = () => {
    void catalogQuery.refetch();
    if (isAuthenticated) {
      void progressQuery.refetch();
    }
  };

  const renderCourseCard = ({ item }: { item: CourseSummary }) => {
    const progress = progressBySlug.get(item.slug);
    const categoryLabel =
      categoryLabelMap.get(item.category) ?? formatCategoryLabel(item.category);

    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Open course ${item.name}`}
        onPress={() =>
          router.push({
            pathname: '/course/[slug]',
            params: { slug: item.slug },
          })
        }
        style={({ pressed }) => [
          styles.courseCard,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            opacity: pressed ? 0.85 : 1,
          },
        ]}
      >
        <View style={styles.courseTopRow}>
          <View style={[styles.badge, { backgroundColor: colors.primaryMuted }]}>
            <Text style={[styles.badgeText, { color: colors.primary }]} numberOfLines={1}>
              {categoryLabel}
            </Text>
          </View>
          <View style={styles.metaPills}>
            {item.bookPdfAvailable ? (
              <View style={[styles.miniPill, { backgroundColor: colors.successMuted }]}>
                <Text style={[styles.miniPillText, { color: colors.success }]}>PDF</Text>
              </View>
            ) : null}
            <View style={[styles.miniPill, { backgroundColor: colors.surfaceElevated }]}>
              <Text style={[styles.miniPillText, { color: colors.textMuted }]}>
                {item.difficulty}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.titleRow}>
          <Text style={[styles.courseTitle, { color: colors.text }]} numberOfLines={1}>
            {item.name}
          </Text>
          {item.version ? (
            <Text style={[styles.versionTag, { color: colors.textSubtle }]}>{item.version}</Text>
          ) : null}
        </View>

        {item.summary ? (
          <Text style={[styles.courseSummary, { color: colors.textMuted }]} numberOfLines={2}>
            {item.summary}
          </Text>
        ) : null}

        <View style={styles.courseFooter}>
          <Text style={[styles.caption, { color: colors.textSubtle }]}>
            {item.lessonCount} lesson{item.lessonCount === 1 ? '' : 's'} · ~{item.estimatedHours}h
          </Text>
          {progress ? (
            <Text style={[styles.progressLabel, { color: colors.primary }]}>
              {progress.percent}% complete
            </Text>
          ) : (
            <Text style={[styles.openHint, { color: colors.primary }]}>Open →</Text>
          )}
        </View>

        {progress ? (
          <View style={[styles.progressTrack, { backgroundColor: colors.surfaceElevated }]}>
            <View
              style={[
                styles.progressFill,
                {
                  backgroundColor: progress.percent >= 100 ? colors.success : colors.primary,
                  width: `${Math.max(4, Math.min(100, progress.percent))}%`,
                },
              ]}
            />
          </View>
        ) : null}
      </Pressable>
    );
  };

  return (
    <SafeAreaView
      edges={['left', 'right']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <OfflineBanner />
      <FlatList
        data={filteredCourses}
        keyExtractor={(item) => item.slug}
        renderItem={renderCourseCard}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        initialNumToRender={10}
        maxToRenderPerBatch={12}
        windowSize={7}
        refreshControl={
          <RefreshControl
            refreshing={catalogQuery.isRefetching}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        ListHeaderComponent={
          <View style={styles.headerBlock}>
            <View style={styles.searchRow}>
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search courses, languages, topics…"
                placeholderTextColor={colors.textSubtle}
                autoCapitalize="none"
                autoCorrect={false}
                clearButtonMode="while-editing"
                style={[
                  styles.searchInput,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    color: colors.text,
                  },
                ]}
              />
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsScroll}
            >
              {categoryChips.map((chip) => {
                const active = selectedCategory === chip.id;
                return (
                  <Pressable
                    key={chip.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => setSelectedCategory(chip.id)}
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
                      {chip.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {catalogQuery.data ? (
              <Text style={[styles.countLabel, { color: colors.textSubtle }]}>
                Showing {filteredCourses.length} of {catalogQuery.data.totalCourses} courses
              </Text>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          catalogQuery.isLoading ? (
            <View style={styles.stateCard}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={[styles.stateText, { color: colors.textMuted }]}>
                Loading Code Battle Hub catalog…
              </Text>
            </View>
          ) : catalogQuery.isError ? (
            <View
              style={[
                styles.stateBox,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.errorText, { color: colors.danger }]}>
                {catalogQuery.error instanceof ApiClientError
                  ? catalogQuery.error.message
                  : 'Unable to load the course catalog.'}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={handleRefresh}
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
              <Text style={[styles.emptyTitle, { color: colors.text }]}>No matching courses</Text>
              <Text style={[styles.stateText, { color: colors.textMuted }]}>
                Try clearing your search term or selecting All categories.
              </Text>
            </View>
          )
        }
      />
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
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  searchInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    ...typography.body,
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
  countLabel: {
    ...typography.caption,
  },
  courseCard: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  courseTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  badge: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: radii.pill,
    flexShrink: 1,
  },
  badgeText: {
    ...typography.label,
    fontSize: 11,
  },
  metaPills: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  miniPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  miniPillText: {
    ...typography.label,
    fontSize: 10,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  courseTitle: {
    ...typography.subtitle,
    flex: 1,
  },
  versionTag: {
    ...typography.caption,
  },
  courseSummary: {
    ...typography.caption,
  },
  courseFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: 2,
  },
  caption: {
    ...typography.caption,
  },
  progressLabel: {
    ...typography.label,
    fontSize: 11,
  },
  openHint: {
    ...typography.label,
  },
  progressTrack: {
    height: 6,
    borderRadius: radii.pill,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radii.pill,
  },
  stateCard: {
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
