import { useQuery } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import React, { useEffect, useMemo, useState } from 'react';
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
  buildPlaygroundDraftKey,
  clearDraft,
  loadDraft,
  saveDraft,
} from '@/lib/draftStorage';
import { triggerLightImpact } from '@/lib/haptics';
import {
  executePlaygroundCode,
  fetchPlaygroundRuntimes,
  PLAYGROUND_RUNTIMES_KEY,
  type PlaygroundExecuteResult,
} from '@/services/playgroundService';
import { radii, spacing, typography } from '@/theme/tokens';
import { useAppTheme } from '@/theme/useAppTheme';

export default function PlaygroundScreen() {
  const { colors, isDark } = useAppTheme();
  const { showNotice } = useAuth();

  const runtimesQuery = useQuery({
    queryKey: PLAYGROUND_RUNTIMES_KEY,
    queryFn: fetchPlaygroundRuntimes,
    staleTime: 10 * 60_000,
  });

  const remoteLanguages = useMemo(() => {
    const map = runtimesQuery.data ?? {};
    return Object.entries(map)
      .filter(([, spec]) => spec.mode === 'remote')
      .map(([id, spec]) => ({ id, ...spec }));
  }, [runtimesQuery.data]);

  const [selectedLang, setSelectedLang] = useState('python');
  const [code, setCode] = useState('');
  const [stdin, setStdin] = useState('');
  const [showStdin, setShowStdin] = useState(false);
  const [draftRestored, setDraftRestored] = useState(false);
  const [undoCode, setUndoCode] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<PlaygroundExecuteResult | null>(null);
  const [execError, setExecError] = useState<string | null>(null);

  const activeSpec = useMemo(() => {
    if (remoteLanguages.length === 0) return null;
    return remoteLanguages.find((item) => item.id === selectedLang) ?? remoteLanguages[0];
  }, [remoteLanguages, selectedLang]);

  const starterContent = activeSpec?.starterFiles[0]?.content ?? '';
  const draftKey = activeSpec ? buildPlaygroundDraftKey(activeSpec.id) : null;

  // Load draft or starter template whenever language switches
  useEffect(() => {
    if (!activeSpec || !draftKey) return;
    let active = true;
    setDraftRestored(false);
    setUndoCode(null);
    setResult(null);
    setExecError(null);
    setCode(starterContent);

    void loadDraft(draftKey).then((saved) => {
      if (active && saved !== null && saved !== starterContent) {
        setCode(saved);
        setDraftRestored(true);
      }
    });

    return () => {
      active = false;
    };
  }, [activeSpec, draftKey, starterContent]);

  // Debounced autosave (~500ms)
  useEffect(() => {
    if (!draftKey || !activeSpec) return;
    const timer = setTimeout(() => {
      void saveDraft(draftKey, code);
    }, 500);
    return () => clearTimeout(timer);
  }, [code, draftKey, activeSpec]);

  const handleRun = async () => {
    if (!activeSpec) return;
    setRunning(true);
    setExecError(null);
    setResult(null);

    try {
      const output = await executePlaygroundCode({
        language: activeSpec.id,
        files: [{ name: activeSpec.defaultFile, content: code }],
        stdin,
      });
      setResult(output);
    } catch (error) {
      setExecError(
        error instanceof ApiClientError
          ? error.message
          : 'Unable to execute code right now.'
      );
    } finally {
      setRunning(false);
    }
  };

  const handleCopyCode = async () => {
    await Clipboard.setStringAsync(code);
    triggerLightImpact();
    showNotice('success', 'Code copied to clipboard.');
  };

  const handleCopyOutput = async () => {
    const combined = [result?.stdout, result?.stderr].filter(Boolean).join('\n');
    await Clipboard.setStringAsync(combined);
    triggerLightImpact();
    showNotice('success', 'Output copied to clipboard.');
  };

  const handleReset = () => {
    setUndoCode(code);
    setCode(starterContent);
    setDraftRestored(false);
    if (draftKey) {
      void clearDraft(draftKey);
    }
  };

  const lineCount = code.split('\n').length;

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
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          {runtimesQuery.isLoading ? (
            <View style={styles.loadingState}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={[styles.body, { color: colors.textMuted }]}>Loading runtimes…</Text>
            </View>
          ) : runtimesQuery.isError ? (
            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.errorText, { color: colors.danger }]}>
                {runtimesQuery.error instanceof ApiClientError
                  ? runtimesQuery.error.message
                  : 'Unable to load Playground runtimes.'}
              </Text>
              <Pressable
                onPress={() => {
                  void runtimesQuery.refetch();
                }}
                style={[styles.primaryButton, { backgroundColor: colors.primary }]}
              >
                <Text style={[styles.primaryButtonText, { color: colors.primaryText }]}>Retry</Text>
              </Pressable>
            </View>
          ) : (
            <>
              {/* Language Picker */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.langRow}
              >
                {remoteLanguages.map((lang) => {
                  const active = activeSpec?.id === lang.id;
                  return (
                    <Pressable
                      key={lang.id}
                      accessibilityRole="button"
                      onPress={() => setSelectedLang(lang.id)}
                      style={[
                        styles.langChip,
                        {
                          backgroundColor: active ? colors.primary : colors.surface,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.langChipText,
                          { color: active ? colors.primaryText : colors.textMuted },
                        ]}
                      >
                        {lang.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {/* Code Editor Card */}
              <View
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={styles.editorHeader}>
                  <View style={styles.fileMeta}>
                    <Text style={[styles.label, { color: colors.text }]}>
                      {activeSpec?.defaultFile ?? 'main'}
                    </Text>
                    {draftRestored ? (
                      <View style={[styles.pill, { backgroundColor: colors.primaryMuted }]}>
                        <Text style={[styles.pillText, { color: colors.primary }]}>
                          Draft restored
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  <View style={styles.toolbar}>
                    <Pressable onPress={() => { void handleCopyCode(); }} hitSlop={8}>
                      <Text style={[styles.actionLink, { color: colors.primary }]}>Copy</Text>
                    </Pressable>
                    {undoCode !== null ? (
                      <Pressable
                        onPress={() => {
                          setCode(undoCode);
                          setUndoCode(null);
                        }}
                        hitSlop={8}
                      >
                        <Text style={[styles.actionLink, { color: colors.primary }]}>Undo</Text>
                      </Pressable>
                    ) : (
                      <Pressable onPress={handleReset} hitSlop={8}>
                        <Text style={[styles.actionLink, { color: colors.textMuted }]}>Reset</Text>
                      </Pressable>
                    )}
                  </View>
                </View>

                <TextInput
                  value={code}
                  onChangeText={setCode}
                  multiline
                  autoCapitalize="none"
                  autoCorrect={false}
                  spellCheck={false}
                  textAlignVertical="top"
                  style={[
                    styles.codeEditor,
                    {
                      backgroundColor: isDark ? '#070C18' : '#0F172A',
                      borderColor: colors.border,
                      color: '#E2E8F0',
                    },
                  ]}
                />

                <View style={styles.metaBar}>
                  <Text style={[styles.caption, { color: colors.textSubtle }]}>
                    {lineCount} line{lineCount === 1 ? '' : 's'} · {code.length} chars · Autosaved
                  </Text>
                  <Pressable onPress={() => setShowStdin((prev) => !prev)} hitSlop={8}>
                    <Text style={[styles.actionLink, { color: colors.primary }]}>
                      {showStdin ? 'Hide stdin' : 'Add stdin'}
                    </Text>
                  </Pressable>
                </View>

                {showStdin ? (
                  <TextInput
                    value={stdin}
                    onChangeText={setStdin}
                    placeholder="Optional standard input (stdin)…"
                    placeholderTextColor={colors.textSubtle}
                    multiline
                    autoCapitalize="none"
                    autoCorrect={false}
                    style={[
                      styles.stdinInput,
                      {
                        backgroundColor: colors.surfaceElevated,
                        borderColor: colors.border,
                        color: colors.text,
                      },
                    ]}
                  />
                ) : null}

                <Pressable
                  accessibilityRole="button"
                  disabled={running}
                  onPress={() => {
                    void handleRun();
                  }}
                  style={({ pressed }) => [
                    styles.primaryButton,
                    {
                      backgroundColor: colors.primary,
                      opacity: running ? 0.7 : pressed ? 0.85 : 1,
                    },
                  ]}
                >
                  {running ? (
                    <ActivityIndicator size="small" color={colors.primaryText} />
                  ) : (
                    <Text style={[styles.primaryButtonText, { color: colors.primaryText }]}>
                      Run Code
                    </Text>
                  )}
                </Pressable>
              </View>

              {/* Output Console */}
              {execError ? (
                <View
                  style={[
                    styles.card,
                    { backgroundColor: colors.dangerMuted, borderColor: colors.danger },
                  ]}
                >
                  <Text style={[styles.label, { color: colors.danger }]}>Execution Error</Text>
                  <Text style={[styles.caption, { color: colors.text }]}>{execError}</Text>
                </View>
              ) : null}

              {result ? (
                <View style={styles.consoleCard}>
                  <View style={styles.consoleHeader}>
                    <Text style={styles.consoleTitle}>
                      Exit {result.exitCode} · {result.elapsedMs}ms
                      {result.timedOut ? ' · Timed Out' : ''}
                    </Text>
                    <Pressable onPress={() => { void handleCopyOutput(); }} hitSlop={8}>
                      <Text style={styles.consoleCopy}>Copy Output</Text>
                    </Pressable>
                  </View>
                  <ScrollView style={styles.consoleBody} nestedScrollEnabled>
                    {result.stdout ? (
                      <Text selectable style={styles.stdoutText}>
                        {result.stdout}
                      </Text>
                    ) : null}
                    {result.stderr ? (
                      <Text selectable style={styles.stderrText}>
                        {result.stderr}
                      </Text>
                    ) : null}
                    {!result.stdout && !result.stderr ? (
                      <Text style={styles.emptyOutput}>(No output)</Text>
                    ) : null}
                  </ScrollView>
                </View>
              ) : null}
            </>
          )}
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
    gap: spacing.md,
    maxWidth: 720,
    width: '100%',
    alignSelf: 'center',
  },
  loadingState: {
    paddingVertical: spacing.xxxl,
    alignItems: 'center',
    gap: spacing.md,
  },
  langRow: {
    gap: spacing.sm,
    paddingRight: spacing.lg,
  },
  langChip: {
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  langChipText: {
    ...typography.label,
  },
  card: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  editorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  fileMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  toolbar: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  pill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  pillText: {
    ...typography.label,
    fontSize: 10,
  },
  actionLink: {
    ...typography.label,
  },
  label: {
    ...typography.bodyStrong,
    fontSize: 14,
  },
  body: {
    ...typography.body,
  },
  caption: {
    ...typography.caption,
  },
  errorText: {
    ...typography.body,
  },
  codeEditor: {
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
    minHeight: 240,
    fontFamily: 'monospace',
    fontSize: 13,
    lineHeight: 20,
  },
  metaBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stdinInput: {
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
    minHeight: 72,
    fontFamily: 'monospace',
    fontSize: 13,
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
  consoleCard: {
    backgroundColor: '#050811',
    borderWidth: 1,
    borderColor: '#1E293B',
    borderRadius: radii.lg,
    overflow: 'hidden',
  },
  consoleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: '#0F172A',
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  consoleTitle: {
    fontFamily: 'monospace',
    fontSize: 12,
    color: '#94A3B8',
  },
  consoleCopy: {
    ...typography.label,
    fontSize: 11,
    color: '#38BDF8',
  },
  consoleBody: {
    maxHeight: 220,
    padding: spacing.md,
  },
  stdoutText: {
    fontFamily: 'monospace',
    fontSize: 13,
    lineHeight: 19,
    color: '#E2E8F0',
  },
  stderrText: {
    fontFamily: 'monospace',
    fontSize: 13,
    lineHeight: 19,
    color: '#F87171',
    marginTop: 6,
  },
  emptyOutput: {
    fontFamily: 'monospace',
    fontSize: 12,
    color: '#64748B',
  },
});
