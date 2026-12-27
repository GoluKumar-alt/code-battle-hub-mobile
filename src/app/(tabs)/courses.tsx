import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ScreenShell } from '@/components/ScreenShell';
import { radii, spacing, typography } from '@/theme/tokens';
import { useAppTheme } from '@/theme/useAppTheme';

export default function CoursesScreen() {
  const { colors } = useAppTheme();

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
        <View style={[styles.badge, { backgroundColor: colors.primaryMuted }]}>
          <Text style={[styles.badgeText, { color: colors.primary }]}>Phase 3</Text>
        </View>
        <Text style={[styles.title, { color: colors.text }]}>Course Catalog</Text>
        <Text style={[styles.body, { color: colors.textMuted }]}>
          Browse Code Battle Hub learning tracks, interactive chapters, and downloadable study
          books once the catalog integration lands in Phase 3.
        </Text>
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
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Coming Soon</Text>
        <View style={styles.list}>
          {[
            'Track filtering across programming, web, SQL, and cybersecurity',
            'Lesson progress synced with your Code Battle Hub account',
            'Offline-friendly study book reading metadata',
          ].map((item) => (
            <View key={item} style={styles.listItem}>
              <View style={[styles.bullet, { backgroundColor: colors.primary }]} />
              <Text style={[styles.listText, { color: colors.textMuted }]}>{item}</Text>
            </View>
          ))}
        </View>
      </View>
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
  sectionTitle: {
    ...typography.subtitle,
  },
  body: {
    ...typography.body,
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
});
