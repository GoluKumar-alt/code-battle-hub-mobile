import * as Clipboard from 'expo-clipboard';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { triggerLightImpact } from '@/lib/haptics';
import { radii, spacing, typography } from '@/theme/tokens';
import { useAppTheme } from '@/theme/useAppTheme';

interface CodeBlockProps {
  code: string;
  language?: string;
}

export function CodeBlock({ code, language }: CodeBlockProps) {
  const { colors, isDark } = useAppTheme();
  const { showNotice } = useAuth();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await Clipboard.setStringAsync(code);
      triggerLightImpact();
      setCopied(true);
      showNotice('success', 'Code copied to clipboard.');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      showNotice('error', 'Unable to copy code right now.');
    }
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: isDark ? '#070C18' : '#0F172A',
          borderColor: isDark ? colors.border : '#1E293B',
        },
      ]}
    >
      <View style={styles.header}>
        <Text style={styles.langLabel}>{(language || 'code').toUpperCase()}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Copy code snippet"
          onPress={() => {
            void handleCopy();
          }}
          style={({ pressed }) => [
            styles.copyButton,
            {
              backgroundColor: copied ? '#059669' : '#1E293B',
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          <Text style={styles.copyText}>{copied ? 'Copied' : 'Copy Code'}</Text>
        </Pressable>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator
        contentContainerStyle={styles.scrollContent}
      >
        <Text selectable style={styles.codeText}>
          {code}
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderRadius: radii.md,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
    backgroundColor: '#111A2E',
  },
  langLabel: {
    ...typography.label,
    color: '#94A3B8',
    fontSize: 11,
  },
  copyButton: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.sm,
  },
  copyText: {
    ...typography.label,
    color: '#F1F5F9',
    fontSize: 11,
  },
  scrollContent: {
    padding: spacing.md,
  },
  codeText: {
    fontFamily: 'monospace',
    fontSize: 13,
    lineHeight: 20,
    color: '#E2E8F0',
  },
});
