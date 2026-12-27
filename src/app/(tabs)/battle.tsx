import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ScreenShell } from '@/components/ScreenShell';
import { radii, spacing, typography } from '@/theme/tokens';
import { useAppTheme } from '@/theme/useAppTheme';

interface ArenaMode {
  title: string;
  tag: string;
  description: string;
  accentKey: 'primary' | 'accentTeal' | 'success' | 'accentPurple';
}

const ARENA_MODES: ReadonlyArray<ArenaMode> = [
  {
    title: 'Coding Problem Battle',
    tag: 'Mode 1',
    description:
      'Algorithmic and implementation challenges evaluated against real test cases in sandboxed execution.',
    accentKey: 'primary',
  },
  {
    title: 'Coding Puzzle Battle',
    tag: 'Mode 2',
    description:
      'Fast-paced logic, bug-hunting, and code-reasoning puzzles that reward precision and clarity.',
    accentKey: 'accentTeal',
  },
  {
    title: 'Hacking Battle (CTF)',
    tag: 'Mode 3',
    description:
      'Capture-the-flag security challenges with verified dynamic flags and defensive engineering tasks.',
    accentKey: 'success',
  },
  {
    title: 'Problem Solving',
    tag: 'Mode 4',
    description:
      'Applied frontend, SQL, and system debugging scenarios built for real-world developer workflows.',
    accentKey: 'accentPurple',
  },
];

export default function BattleScreen() {
  const { colors } = useAppTheme();

  return (
    <ScreenShell>
      <View
        style={[
          styles.heroCard,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      >
        <View style={[styles.badge, { backgroundColor: colors.primaryMuted }]}>
          <Text style={[styles.badgeText, { color: colors.primary }]}>Phase 3</Text>
        </View>
        <Text style={[styles.title, { color: colors.text }]}>Battle Arena</Text>
        <Text style={[styles.body, { color: colors.textMuted }]}>
          The 4 canonical Code Battle Hub Arena modes below will connect to live matchmaking and
          submissions in Phase 3.
        </Text>
      </View>

      <View style={styles.modeList}>
        {ARENA_MODES.map((mode) => {
          const accentColor = colors[mode.accentKey];
          return (
            <View
              key={mode.title}
              style={[
                styles.modeCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={styles.modeHeader}>
                <View style={[styles.modeAccent, { backgroundColor: accentColor }]} />
                <Text style={[styles.modeTag, { color: accentColor }]}>{mode.tag}</Text>
              </View>
              <Text style={[styles.modeTitle, { color: colors.text }]}>{mode.title}</Text>
              <Text style={[styles.modeDescription, { color: colors.textMuted }]}>
                {mode.description}
              </Text>
            </View>
          );
        })}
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
  body: {
    ...typography.body,
  },
  modeList: {
    gap: spacing.md,
  },
  modeCard: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.xl,
    gap: spacing.sm,
  },
  modeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  modeAccent: {
    width: 8,
    height: 8,
    borderRadius: radii.pill,
  },
  modeTag: {
    ...typography.label,
  },
  modeTitle: {
    ...typography.subtitle,
  },
  modeDescription: {
    ...typography.body,
  },
});
