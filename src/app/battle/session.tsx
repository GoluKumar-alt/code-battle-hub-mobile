import { useQueryClient } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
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

import { CodeBlock } from '@/components/CodeBlock';
import { OfflineBanner } from '@/components/OfflineBanner';
import { useAuth } from '@/context/AuthContext';
import { ApiClientError } from '@/lib/apiClient';
import {
  clearActiveBattlePayload,
  getActiveBattlePayload,
  type ActiveBattlePayload,
} from '@/lib/battleSessionCache';
import {
  buildBattleDraftKey,
  clearDraft,
  loadDraft,
  saveDraft,
} from '@/lib/draftStorage';
import {
  triggerErrorHaptic,
  triggerSuccessHaptic,
  triggerWarningHaptic,
} from '@/lib/haptics';
import {
  BATTLE_PROFILE_QUERY_KEY,
  execCtfLabCommand,
  finishSession,
  requestSessionHint,
  runSessionSampleTests,
  stopCtfLab,
  submitAdaptiveMatch,
  submitCtfLabFlag,
  submitSessionAnswer,
  type BattleFinishResponse,
  type BattleSampleResult,
  type BattleSubmitResponse,
  type CtfFlagResponse,
  type V2MatchSubmitResponse,
} from '@/services/battleService';
import { LEADERBOARD_QUERY_KEY } from '@/services/leaderboardService';
import { radii, spacing, typography } from '@/theme/tokens';
import { useAppTheme } from '@/theme/useAppTheme';

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

interface TerminalLine {
  id: number;
  kind: 'cmd' | 'stdout' | 'stderr' | 'system';
  text: string;
}

const QUICK_CTF_COMMANDS = ['ls', 'pwd', 'cat README.txt', 'help', 'clear'] as const;

export default function BattleSessionScreen() {
  const { colors, isDark } = useAppTheme();
  const queryClient = useQueryClient();
  const { refreshUser, showNotice } = useAuth();

  const payloadRef = useRef<ActiveBattlePayload | null>(getActiveBattlePayload());
  const payload = payloadRef.current;

  const invalidateProgress = async () => {
    await Promise.allSettled([
      queryClient.invalidateQueries({ queryKey: BATTLE_PROFILE_QUERY_KEY }),
      queryClient.invalidateQueries({ queryKey: LEADERBOARD_QUERY_KEY('master') }),
      refreshUser(),
    ]);
  };

  if (!payload) {
    return (
      <SafeAreaView
        edges={['left', 'right', 'bottom']}
        style={[styles.safeArea, { backgroundColor: colors.background }]}
      >
        <View style={styles.centerBox}>
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.title, { color: colors.text }]}>No Active Battle</Text>
            <Text style={[styles.body, { color: colors.textMuted }]}>
              Start a Practice, Ranked, Adaptive, or CTF Lab session from the Battle Arena tab.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.replace('/(tabs)/battle')}
              style={[styles.primaryButton, { backgroundColor: colors.primary }]}
            >
              <Text style={[styles.primaryButtonText, { color: colors.primaryText }]}>
                Back to Battle Arena
              </Text>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  if (payload.kind === 'ctf') {
    return (
      <CtfLabRunner
        data={payload.data}
        colors={colors}
        isDark={isDark}
        onComplete={invalidateProgress}
        showNotice={showNotice}
      />
    );
  }

  if (payload.kind === 'adaptive') {
    return (
      <AdaptiveMatchRunner
        data={payload.data}
        colors={colors}
        isDark={isDark}
        onComplete={invalidateProgress}
        showNotice={showNotice}
      />
    );
  }

  return (
    <StandardSessionRunner
      data={payload.data}
      mode={payload.mode}
      colors={colors}
      isDark={isDark}
      onComplete={invalidateProgress}
      showNotice={showNotice}
    />
  );
}

/* ========================= 1. STANDARD V1 MULTI-QUESTION SESSION ========================= */

function StandardSessionRunner({
  data,
  mode,
  colors,
  isDark,
  onComplete,
  showNotice,
}: {
  data: Extract<ActiveBattlePayload, { kind: 'session' }>['data'];
  mode: string;
  colors: ReturnType<typeof useAppTheme>['colors'];
  isDark: boolean;
  onComplete: () => Promise<void>;
  showNotice: (kind: 'info' | 'success' | 'error', message: string) => void;
}) {
  const questions = data.questions;
  const [index, setIndex] = useState(0);
  const currentQ = questions[index];
  const [secondsLeft, setSecondsLeft] = useState(currentQ?.timeLimitSec ?? 120);
  const [streak, setStreak] = useState(0);

  const [code, setCode] = useState(currentQ?.starterCode ?? '');
  const [draftRestored, setDraftRestored] = useState(false);
  const [undoCode, setUndoCode] = useState<string | null>(null);

  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [flagInput, setFlagInput] = useState('');

  const [hintText, setHintText] = useState<string | null>(null);
  const [hintUsed, setHintUsed] = useState(false);
  const [sampleResult, setSampleResult] = useState<BattleSampleResult | null>(null);
  const [submitResult, setSubmitResult] = useState<BattleSubmitResponse | null>(null);
  const [summary, setSummary] = useState<BattleFinishResponse | null>(null);
  const [busy, setBusy] = useState<'hint' | 'run' | 'submit' | 'finish' | null>(null);

  const draftKey = useMemo(
    () => (currentQ ? buildBattleDraftKey(mode, currentQ.id, currentQ.language) : null),
    [mode, currentQ]
  );

  // Reset state & restore saved code draft on question change
  useEffect(() => {
    if (!currentQ) return;
    setSecondsLeft(currentQ.timeLimitSec || 120);
    setSelectedOption(null);
    setFlagInput('');
    setHintText(null);
    setHintUsed(false);
    setSampleResult(null);
    setSubmitResult(null);
    setUndoCode(null);
    setDraftRestored(false);

    const starter = currentQ.starterCode ?? '';
    setCode(starter);

    if (currentQ.questionMode === 'coding-problems' || (!currentQ.options.length && starter)) {
      let active = true;
      void loadDraft(buildBattleDraftKey(mode, currentQ.id, currentQ.language)).then((saved) => {
        if (active && saved !== null && saved !== starter) {
          setCode(saved);
          setDraftRestored(true);
        }
      });
      return () => {
        active = false;
      };
    }
    return undefined;
  }, [currentQ, mode]);

  // Debounced draft autosave
  useEffect(() => {
    if (!draftKey || !currentQ || !currentQ.starterCode || summary) return;
    const timer = setTimeout(() => {
      void saveDraft(draftKey, code);
    }, 500);
    return () => clearTimeout(timer);
  }, [code, draftKey, currentQ, summary]);

  // Countdown timer
  useEffect(() => {
    if (summary || submitResult) return;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [summary, submitResult]);

  const isCoding = Boolean(
    currentQ && (currentQ.questionMode === 'coding-problems' || currentQ.starterCode)
  );
  const isMcq = Boolean(currentQ && currentQ.options && currentQ.options.length > 0);
  const isFlag = Boolean(currentQ && !isCoding && !isMcq);

  const handleRequestHint = async () => {
    if (!currentQ) return;
    setBusy('hint');
    try {
      const res = await requestSessionHint(data.sessionId, currentQ.id);
      setHintText(res.hint);
      setHintUsed(true);
    } catch (error) {
      showNotice(
        'error',
        error instanceof ApiClientError ? error.message : 'Unable to load hint.'
      );
    } finally {
      setBusy(null);
    }
  };

  const handleRunSamples = async () => {
    if (!currentQ) return;
    setBusy('run');
    setSampleResult(null);
    try {
      const res = await runSessionSampleTests(data.sessionId, currentQ.id, code);
      setSampleResult(res);
    } catch (error) {
      showNotice(
        'error',
        error instanceof ApiClientError ? error.message : 'Unable to run sample tests.'
      );
    } finally {
      setBusy(null);
    }
  };

  const handleSubmit = async (skipped = false) => {
    if (!currentQ) return;
    let answer: unknown = '';
    if (!skipped) {
      if (isCoding) {
        answer = code;
      } else if (isMcq) {
        if (selectedOption === null) {
          showNotice('info', 'Select an answer option first.');
          return;
        }
        answer = selectedOption;
      } else {
        if (!flagInput.trim()) {
          showNotice('info', 'Enter a flag before submitting.');
          return;
        }
        answer = flagInput.trim();
      }
    }

    setBusy('submit');
    try {
      const res = await submitSessionAnswer(data.sessionId, {
        questionId: currentQ.id,
        answer,
        hintUsed,
        skipped,
      });
      setSubmitResult(res);
      setStreak((prev) => (res.correct ? prev + 1 : 0));
      if (res.correct) {
        triggerSuccessHaptic();
      } else if (!res.skipped) {
        triggerWarningHaptic();
      }
      if (res.correct && draftKey) {
        await clearDraft(draftKey);
      }
    } catch (error) {
      showNotice(
        'error',
        error instanceof ApiClientError ? error.message : 'Unable to submit answer.'
      );
    } finally {
      setBusy(null);
    }
  };

  const handleNextOrFinish = async () => {
    if (index < questions.length - 1) {
      setIndex((prev) => prev + 1);
      return;
    }
    setBusy('finish');
    try {
      const res = await finishSession(data.sessionId);
      setSummary(res);
      await onComplete();
    } catch (error) {
      showNotice(
        'error',
        error instanceof ApiClientError ? error.message : 'Unable to finalize battle session.'
      );
    } finally {
      setBusy(null);
    }
  };

  const handleResetCode = () => {
    if (!currentQ) return;
    setUndoCode(code);
    setCode(currentQ.starterCode ?? '');
    setDraftRestored(false);
    if (draftKey) {
      void clearDraft(draftKey);
    }
  };

  const handleUndoReset = () => {
    if (undoCode !== null) {
      setCode(undoCode);
      setUndoCode(null);
    }
  };

  if (summary) {
    return (
      <SafeAreaView
        edges={['left', 'right', 'bottom']}
        style={[styles.safeArea, { backgroundColor: colors.background }]}
      >
        <Stack.Screen options={{ title: 'Match Summary' }} />
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={[styles.pill, { backgroundColor: colors.successMuted }]}>
              <Text style={[styles.pillText, { color: colors.success }]}>Battle Complete</Text>
            </View>
            <Text style={[styles.title, { color: colors.text }]}>{summary.accuracyPct}% Accuracy</Text>
            <View style={styles.summaryGrid}>
              <View style={[styles.summaryStat, { backgroundColor: colors.surfaceElevated }]}>
                <Text style={[styles.summaryVal, { color: colors.success }]}>
                  {summary.correctCount}/{summary.totalQuestions}
                </Text>
                <Text style={[styles.caption, { color: colors.textMuted }]}>Solved</Text>
              </View>
              <View style={[styles.summaryStat, { backgroundColor: colors.surfaceElevated }]}>
                <Text style={[styles.summaryVal, { color: colors.primary }]}>
                  +{summary.totalPointsEarned}
                </Text>
                <Text style={[styles.caption, { color: colors.textMuted }]}>XP Earned</Text>
              </View>
              <View style={[styles.summaryStat, { backgroundColor: colors.surfaceElevated }]}>
                <Text style={[styles.summaryVal, { color: colors.text }]}>
                  {formatClock(summary.completionTimeSec)}
                </Text>
                <Text style={[styles.caption, { color: colors.textMuted }]}>Time</Text>
              </View>
            </View>

            {summary.improvementSuggestions.length > 0 ? (
              <View style={styles.tipsBox}>
                {summary.improvementSuggestions.map((tip) => (
                  <Text key={tip} style={[styles.caption, { color: colors.textMuted }]}>
                    • {tip}
                  </Text>
                ))}
              </View>
            ) : null}

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                clearActiveBattlePayload();
                router.replace('/(tabs)/battle');
              }}
              style={[styles.primaryButton, { backgroundColor: colors.primary }]}
            >
              <Text style={[styles.primaryButtonText, { color: colors.primaryText }]}>
                Return to Battle Arena
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (!currentQ) {
    return null;
  }

  return (
    <SafeAreaView
      edges={['left', 'right', 'bottom']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <Stack.Screen options={{ title: currentQ.title }} />
      <OfflineBanner />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          {/* HUD Bar */}
          <View
            style={[
              styles.hudBar,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.hudText, { color: colors.text }]}>
              {index + 1} / {questions.length}
            </Text>
            <View style={[styles.pill, { backgroundColor: secondsLeft <= 20 ? colors.dangerMuted : colors.surfaceElevated }]}>
              <Text
                style={[
                  styles.pillText,
                  { color: secondsLeft <= 20 ? colors.danger : colors.text },
                ]}
              >
                {formatClock(secondsLeft)}
              </Text>
            </View>
            {streak > 0 ? (
              <View style={[styles.pill, { backgroundColor: colors.warningMuted }]}>
                <Text style={[styles.pillText, { color: colors.warning }]}>{streak}× Streak</Text>
              </View>
            ) : null}
            <Pressable
              accessibilityRole="button"
              disabled={busy !== null || hintUsed}
              onPress={() => {
                void handleRequestHint();
              }}
              style={[
                styles.hintBtn,
                {
                  borderColor: colors.warning,
                  backgroundColor: hintUsed ? colors.surfaceElevated : colors.warningMuted,
                },
              ]}
            >
              <Text style={[styles.pillText, { color: colors.warning }]}>
                {hintUsed ? 'Hint Shown' : 'Hint (-20%)'}
              </Text>
            </Pressable>
          </View>

          {/* Prompt Card */}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.pillRow}>
              <View style={[styles.pill, { backgroundColor: colors.primaryMuted }]}>
                <Text style={[styles.pillText, { color: colors.primary }]}>
                  {currentQ.difficulty}
                </Text>
              </View>
              <View style={[styles.pill, { backgroundColor: colors.surfaceElevated }]}>
                <Text style={[styles.pillText, { color: colors.textMuted }]}>
                  {currentQ.points} pts
                </Text>
              </View>
            </View>
            <Text style={[styles.title, { color: colors.text }]}>{currentQ.title}</Text>
            <Text style={[styles.body, { color: colors.textMuted }]}>
              {currentQ.statement || currentQ.question || currentQ.scenario || ''}
            </Text>
            {currentQ.codeSnippet ? (
              <CodeBlock code={currentQ.codeSnippet} language={currentQ.language || 'code'} />
            ) : null}
            {hintText ? (
              <View
                style={[
                  styles.hintBox,
                  { backgroundColor: colors.warningMuted, borderColor: colors.warning },
                ]}
              >
                <Text style={[styles.caption, { color: colors.text }]}>Hint: {hintText}</Text>
              </View>
            ) : null}
          </View>

          {/* Challenge Input Area */}
          {isCoding ? (
            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.editorHeader}>
                <Text style={[styles.label, { color: colors.text }]}>
                  {(currentQ.language || 'javascript').toUpperCase()} Editor
                </Text>
                <View style={styles.editorActions}>
                  {draftRestored ? (
                    <View style={[styles.pill, { backgroundColor: colors.primaryMuted }]}>
                      <Text style={[styles.pillText, { color: colors.primary }]}>
                        Draft restored
                      </Text>
                    </View>
                  ) : null}
                  {undoCode !== null ? (
                    <Pressable onPress={handleUndoReset} hitSlop={8}>
                      <Text style={[styles.pillText, { color: colors.primary }]}>Undo Reset</Text>
                    </Pressable>
                  ) : (
                    <Pressable onPress={handleResetCode} hitSlop={8}>
                      <Text style={[styles.pillText, { color: colors.textMuted }]}>
                        Reset Starter
                      </Text>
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

              {sampleResult ? (
                <View
                  style={[
                    styles.resultBox,
                    {
                      backgroundColor:
                        sampleResult.allPassed || sampleResult.passed
                          ? colors.successMuted
                          : colors.dangerMuted,
                      borderColor:
                        sampleResult.allPassed || sampleResult.passed
                          ? colors.success
                          : colors.danger,
                    },
                  ]}
                >
                  <Text style={[styles.bodyStrong, { color: colors.text }]}>
                    {sampleResult.error
                      ? sampleResult.error
                      : `Sample Tests: ${sampleResult.passedCount ?? 0} / ${sampleResult.totalCount ?? 0} passed`}
                  </Text>
                </View>
              ) : null}

              <Pressable
                accessibilityRole="button"
                disabled={busy !== null || Boolean(submitResult)}
                onPress={() => {
                  void handleRunSamples();
                }}
                style={[
                  styles.secondaryButton,
                  { borderColor: colors.primary, backgroundColor: colors.surfaceElevated },
                ]}
              >
                {busy === 'run' ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <Text style={[styles.secondaryButtonText, { color: colors.primary }]}>
                    Run Sample Tests
                  </Text>
                )}
              </Pressable>
            </View>
          ) : isMcq ? (
            <View style={styles.optionsList}>
              {currentQ.options.map((opt, optIdx) => {
                const selected = selectedOption === optIdx;
                return (
                  <Pressable
                    key={`${currentQ.id}-${optIdx}`}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    disabled={Boolean(submitResult)}
                    onPress={() => setSelectedOption(optIdx)}
                    style={[
                      styles.optionCard,
                      {
                        backgroundColor: selected ? colors.primaryMuted : colors.surface,
                        borderColor: selected ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text style={[styles.body, { color: colors.text }]}>{opt}</Text>
                  </Pressable>
                );
              })}
            </View>
          ) : isFlag ? (
            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.label, { color: colors.text }]}>
                Submit Flag ({currentQ.flagFormatHint || 'CBH{...}'})
              </Text>
              <TextInput
                value={flagInput}
                onChangeText={setFlagInput}
                placeholder={currentQ.flagFormatHint || 'CBH{...}'}
                placeholderTextColor={colors.textSubtle}
                autoCapitalize="none"
                autoCorrect={false}
                editable={!submitResult}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.border,
                    color: colors.text,
                  },
                ]}
              />
            </View>
          ) : null}

          {/* Submission Feedback */}
          {submitResult ? (
            <View
              style={[
                styles.resultBox,
                {
                  backgroundColor: submitResult.correct ? colors.successMuted : colors.dangerMuted,
                  borderColor: submitResult.correct ? colors.success : colors.danger,
                },
              ]}
            >
              <Text style={[styles.bodyStrong, { color: colors.text }]}>
                {submitResult.skipped
                  ? 'Skipped'
                  : submitResult.correct
                    ? `Correct! ${submitResult.pointsEarned > 0 ? `+${submitResult.pointsEarned} XP` : '(Practice Mode)'}`
                    : 'Not quite right'}
              </Text>
              {submitResult.explanation ? (
                <Text style={[styles.caption, { color: colors.text }]}>
                  {submitResult.explanation}
                </Text>
              ) : null}
            </View>
          ) : null}

          {/* Action Footer */}
          {!submitResult ? (
            <View style={styles.footerRow}>
              <Pressable
                accessibilityRole="button"
                disabled={busy !== null}
                onPress={() => {
                  void handleSubmit(true);
                }}
                style={[
                  styles.skipButton,
                  { borderColor: colors.border, backgroundColor: colors.surface },
                ]}
              >
                <Text style={[styles.label, { color: colors.textMuted }]}>Skip</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={busy !== null}
                onPress={() => {
                  void handleSubmit(false);
                }}
                style={[
                  styles.primaryButton,
                  styles.flex,
                  { backgroundColor: colors.primary },
                ]}
              >
                {busy === 'submit' ? (
                  <ActivityIndicator size="small" color={colors.primaryText} />
                ) : (
                  <Text style={[styles.primaryButtonText, { color: colors.primaryText }]}>
                    Submit Solution
                  </Text>
                )}
              </Pressable>
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              disabled={busy !== null}
              onPress={() => {
                void handleNextOrFinish();
              }}
              style={[styles.primaryButton, { backgroundColor: colors.primary }]}
            >
              {busy === 'finish' ? (
                <ActivityIndicator size="small" color={colors.primaryText} />
              ) : (
                <Text style={[styles.primaryButtonText, { color: colors.primaryText }]}>
                  {index < questions.length - 1 ? 'Next Challenge →' : 'View Match Summary'}
                </Text>
              )}
            </Pressable>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/* ========================= 2. ADAPTIVE V2 MATCH RUNNER ========================= */

function AdaptiveMatchRunner({
  data,
  colors,
  isDark,
  onComplete,
  showNotice,
}: {
  data: Extract<ActiveBattlePayload, { kind: 'adaptive' }>['data'];
  colors: ReturnType<typeof useAppTheme>['colors'];
  isDark: boolean;
  onComplete: () => Promise<void>;
  showNotice: (kind: 'info' | 'success' | 'error', message: string) => void;
}) {
  const starter = data.problem.starterCode ?? data.problem.starter_code ?? '';
  const lang = data.match.language || data.problem.language || 'javascript';
  const draftKey = buildBattleDraftKey('adaptive', data.problem.id, lang);

  const [code, setCode] = useState(starter);
  const [draftRestored, setDraftRestored] = useState(false);
  const [undoCode, setUndoCode] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(data.match.remainingSec ?? data.match.durationSec);
  const [result, setResult] = useState<V2MatchSubmitResponse | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    void loadDraft(draftKey).then((saved) => {
      if (active && saved !== null && saved !== starter) {
        setCode(saved);
        setDraftRestored(true);
      }
    });
    return () => {
      active = false;
    };
  }, [draftKey, starter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void saveDraft(draftKey, code);
    }, 500);
    return () => clearTimeout(timer);
  }, [code, draftKey]);

  useEffect(() => {
    if (result) return;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [result]);

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const res = await submitAdaptiveMatch(data.match.id, {
        sourceCode: code,
        language: lang,
        sql: lang === 'sql' ? code : undefined,
      });
      setResult(res);
      if (res.verdict === 'AC') {
        await clearDraft(draftKey);
      }
      await onComplete();
    } catch (error) {
      showNotice(
        'error',
        error instanceof ApiClientError ? error.message : 'Unable to submit solution.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView
      edges={['left', 'right', 'bottom']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <Stack.Screen options={{ title: data.problem.title }} />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View
            style={[
              styles.hudBar,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.hudText, { color: colors.text }]}>Adaptive Challenge</Text>
            <View style={[styles.pill, { backgroundColor: colors.primaryMuted }]}>
              <Text style={[styles.pillText, { color: colors.primary }]}>
                {formatClock(secondsLeft)}
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.title, { color: colors.text }]}>{data.problem.title}</Text>
            <Text style={[styles.body, { color: colors.textMuted }]}>
              {data.problem.statement || data.problem.prompt || ''}
            </Text>
          </View>

          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.editorHeader}>
              <Text style={[styles.label, { color: colors.text }]}>{lang.toUpperCase()} Editor</Text>
              <View style={styles.editorActions}>
                {draftRestored ? (
                  <View style={[styles.pill, { backgroundColor: colors.primaryMuted }]}>
                    <Text style={[styles.pillText, { color: colors.primary }]}>Draft restored</Text>
                  </View>
                ) : null}
                {undoCode !== null ? (
                  <Pressable onPress={() => { setCode(undoCode); setUndoCode(null); }}>
                    <Text style={[styles.pillText, { color: colors.primary }]}>Undo Reset</Text>
                  </Pressable>
                ) : (
                  <Pressable
                    onPress={() => {
                      setUndoCode(code);
                      setCode(starter);
                      setDraftRestored(false);
                      void clearDraft(draftKey);
                    }}
                  >
                    <Text style={[styles.pillText, { color: colors.textMuted }]}>Reset Starter</Text>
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
          </View>

          {result ? (
            <View
              style={[
                styles.resultBox,
                {
                  backgroundColor: result.verdict === 'AC' ? colors.successMuted : colors.dangerMuted,
                  borderColor: result.verdict === 'AC' ? colors.success : colors.danger,
                },
              ]}
            >
              <Text style={[styles.bodyStrong, { color: colors.text }]}>
                Verdict: {result.verdict}
                {result.awardedPoints > 0 ? ` (+${result.awardedPoints} XP)` : ''}
              </Text>
              {result.message || result.explanation ? (
                <Text style={[styles.caption, { color: colors.text }]}>
                  {result.message || result.explanation}
                </Text>
              ) : null}
            </View>
          ) : null}

          <Pressable
            accessibilityRole="button"
            disabled={submitting}
            onPress={() => {
              void handleSubmit();
            }}
            style={[styles.primaryButton, { backgroundColor: colors.primary }]}
          >
            {submitting ? (
              <ActivityIndicator size="small" color={colors.primaryText} />
            ) : (
              <Text style={[styles.primaryButtonText, { color: colors.primaryText }]}>
                Submit Solution
              </Text>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/* ========================= 3. NATIVE CTF VFS TERMINAL CONSOLE ========================= */

function CtfLabRunner({
  data,
  colors,
  onComplete,
  showNotice,
}: {
  data: Extract<ActiveBattlePayload, { kind: 'ctf' }>['data'];
  colors: ReturnType<typeof useAppTheme>['colors'];
  isDark: boolean;
  onComplete: () => Promise<void>;
  showNotice: (kind: 'info' | 'success' | 'error', message: string) => void;
}) {
  const [cwd, setCwd] = useState(data.cwd || '/lab');
  const [command, setCommand] = useState('');
  const [flag, setFlag] = useState('');
  const [execBusy, setExecBusy] = useState(false);
  const [flagBusy, setFlagBusy] = useState(false);
  const [flagResult, setFlagResult] = useState<CtfFlagResponse | null>(null);
  const nextIdRef = useRef(2);
  const [lines, setLines] = useState<TerminalLine[]>([
    { id: 1, kind: 'system', text: data.promptBanner },
  ]);

  useEffect(() => {
    return () => {
      void stopCtfLab(data.instanceId).catch(() => {
        // Safe cleanup if instance already stopped or expired.
      });
    };
  }, [data.instanceId]);

  const appendLine = (kind: TerminalLine['kind'], text: string) => {
    const id = nextIdRef.current++;
    setLines((prev) => [...prev.slice(-120), { id, kind, text }]);
  };

  const runCommand = async (rawCmd: string) => {
    const clean = rawCmd.trim();
    if (!clean) return;
    setCommand('');
    appendLine('cmd', `${data.hostname}:${cwd}$ ${clean}`);

    if (clean === 'clear') {
      setLines([]);
      return;
    }

    setExecBusy(true);
    try {
      const res = await execCtfLabCommand(data.instanceId, clean);
      if (res.clearScreen) {
        setLines([]);
      }
      setCwd(res.cwd);
      if (res.stdout) appendLine('stdout', res.stdout.trimEnd());
      if (res.stderr) appendLine('stderr', res.stderr.trimEnd());
    } catch (error) {
      appendLine(
        'stderr',
        error instanceof ApiClientError ? error.message : 'Command execution failed.'
      );
    } finally {
      setExecBusy(false);
    }
  };

  const handleSubmitFlag = async () => {
    if (!flag.trim()) {
      showNotice('info', 'Enter the captured flag first.');
      return;
    }
    setFlagBusy(true);
    try {
      const res = await submitCtfLabFlag(data.instanceId, flag.trim());
      setFlagResult(res);
      if (res.verdict === 'FLAG_OK') {
        triggerSuccessHaptic();
        showNotice(
          'success',
          res.awardedPoints > 0
            ? `Flag accepted! +${res.awardedPoints} XP.`
            : 'Flag verified!'
        );
        await onComplete();
      } else {
        triggerErrorHaptic();
        showNotice('error', res.message || 'Incorrect flag. Keep investigating.');
      }
    } catch (error) {
      showNotice(
        'error',
        error instanceof ApiClientError ? error.message : 'Unable to submit flag.'
      );
    } finally {
      setFlagBusy(false);
    }
  };

  return (
    <SafeAreaView
      edges={['left', 'right', 'bottom']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <Stack.Screen options={{ title: data.problem.title }} />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={[styles.pill, { backgroundColor: colors.successMuted }]}>
              <Text style={[styles.pillText, { color: colors.success }]}>CTF Terminal Lab</Text>
            </View>
            <Text style={[styles.title, { color: colors.text }]}>{data.problem.title}</Text>
            <Text style={[styles.body, { color: colors.textMuted }]}>
              {data.problem.statement || data.problem.prompt || 'Explore the isolated lab and capture the flag.'}
            </Text>
          </View>

          {/* Terminal Console */}
          <View style={styles.terminalShell}>
            <View style={styles.terminalHeader}>
              <Text style={styles.terminalHost}>
                {data.hostname}:{cwd}
              </Text>
              {execBusy ? <ActivityIndicator size="small" color="#34D399" /> : null}
            </View>
            <ScrollView style={styles.terminalOutput} nestedScrollEnabled>
              {lines.map((line) => (
                <Text
                  key={line.id}
                  selectable
                  style={[
                    styles.terminalLine,
                    line.kind === 'cmd' && styles.termCmd,
                    line.kind === 'stderr' && styles.termErr,
                    line.kind === 'system' && styles.termSys,
                  ]}
                >
                  {line.text}
                </Text>
              ))}
            </ScrollView>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.quickCmdRow}
            >
              {QUICK_CTF_COMMANDS.map((quick) => (
                <Pressable
                  key={quick}
                  onPress={() => {
                    void runCommand(quick);
                  }}
                  style={styles.quickCmdChip}
                >
                  <Text style={styles.quickCmdText}>{quick}</Text>
                </Pressable>
              ))}
            </ScrollView>

            <View style={styles.termInputRow}>
              <Text style={styles.termPrompt}>$</Text>
              <TextInput
                value={command}
                onChangeText={setCommand}
                placeholder="Enter command…"
                placeholderTextColor="#64748B"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="send"
                onSubmitEditing={() => {
                  void runCommand(command);
                }}
                style={styles.termInput}
              />
              <Pressable
                onPress={() => {
                  void runCommand(command);
                }}
                style={styles.termRunBtn}
              >
                <Text style={styles.termRunText}>Run</Text>
              </Pressable>
            </View>
          </View>

          {/* Flag Submission */}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.label, { color: colors.text }]}>Submit Captured Flag</Text>
            <TextInput
              value={flag}
              onChangeText={setFlag}
              placeholder="CBH{...}"
              placeholderTextColor={colors.textSubtle}
              autoCapitalize="none"
              autoCorrect={false}
              style={[
                styles.input,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
            />
            {flagResult ? (
              <View
                style={[
                  styles.resultBox,
                  {
                    backgroundColor:
                      flagResult.verdict === 'FLAG_OK'
                        ? colors.successMuted
                        : colors.dangerMuted,
                    borderColor:
                      flagResult.verdict === 'FLAG_OK' ? colors.success : colors.danger,
                  },
                ]}
              >
                <Text style={[styles.bodyStrong, { color: colors.text }]}>
                  {flagResult.verdict === 'FLAG_OK'
                    ? `Flag Captured! ${flagResult.awardedPoints > 0 ? `+${flagResult.awardedPoints} XP` : '(Practice)'}`
                    : flagResult.message || 'Incorrect flag.'}
                </Text>
              </View>
            ) : null}
            <Pressable
              accessibilityRole="button"
              disabled={flagBusy || flagResult?.verdict === 'FLAG_OK'}
              onPress={() => {
                void handleSubmitFlag();
              }}
              style={[
                styles.primaryButton,
                {
                  backgroundColor:
                    flagResult?.verdict === 'FLAG_OK' ? colors.success : colors.primary,
                },
              ]}
            >
              {flagBusy ? (
                <ActivityIndicator size="small" color={colors.primaryText} />
              ) : (
                <Text
                  style={[
                    styles.primaryButtonText,
                    { color: flagResult?.verdict === 'FLAG_OK' ? '#FFFFFF' : colors.primaryText },
                  ]}
                >
                  {flagResult?.verdict === 'FLAG_OK' ? 'Lab Solved ✓' : 'Submit Flag'}
                </Text>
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
  centerBox: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
    gap: spacing.md,
    maxWidth: 720,
    width: '100%',
    alignSelf: 'center',
  },
  card: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  hudBar: {
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  hudText: {
    ...typography.bodyStrong,
  },
  pillRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    flexWrap: 'wrap',
  },
  pill: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  pillText: {
    ...typography.label,
    fontSize: 11,
  },
  hintBtn: {
    marginLeft: 'auto',
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
  },
  hintBox: {
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  title: {
    ...typography.title,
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
  label: {
    ...typography.bodyStrong,
    fontSize: 14,
  },
  editorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  editorActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  codeEditor: {
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
    minHeight: 200,
    fontFamily: 'monospace',
    fontSize: 13,
    lineHeight: 20,
  },
  input: {
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    ...typography.body,
  },
  optionsList: {
    gap: spacing.sm,
  },
  optionCard: {
    borderWidth: 1.5,
    borderRadius: radii.md,
    padding: spacing.lg,
  },
  resultBox: {
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: 4,
  },
  footerRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  skipButton: {
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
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
    paddingVertical: spacing.sm + 2,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },
  secondaryButtonText: {
    ...typography.label,
  },
  summaryGrid: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  summaryStat: {
    flex: 1,
    borderRadius: radii.md,
    padding: spacing.md,
    alignItems: 'center',
    gap: 2,
  },
  summaryVal: {
    ...typography.title,
  },
  tipsBox: {
    gap: 4,
  },
  terminalShell: {
    backgroundColor: '#050811',
    borderWidth: 1,
    borderColor: '#1E293B',
    borderRadius: radii.lg,
    overflow: 'hidden',
  },
  terminalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: '#0F172A',
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  terminalHost: {
    fontFamily: 'monospace',
    fontSize: 12,
    color: '#34D399',
  },
  terminalOutput: {
    maxHeight: 240,
    minHeight: 150,
    padding: spacing.md,
  },
  terminalLine: {
    fontFamily: 'monospace',
    fontSize: 12,
    lineHeight: 18,
    color: '#E2E8F0',
    marginBottom: 4,
  },
  termCmd: {
    color: '#38BDF8',
    fontWeight: '700',
  },
  termErr: {
    color: '#F87171',
  },
  termSys: {
    color: '#94A3B8',
  },
  quickCmdRow: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    gap: spacing.xs,
    backgroundColor: '#0B1120',
  },
  quickCmdChip: {
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: '#111A2E',
  },
  quickCmdText: {
    fontFamily: 'monospace',
    fontSize: 11,
    color: '#CBD5E1',
  },
  termInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
    backgroundColor: '#0F172A',
  },
  termPrompt: {
    fontFamily: 'monospace',
    fontSize: 14,
    color: '#34D399',
    fontWeight: '700',
  },
  termInput: {
    flex: 1,
    fontFamily: 'monospace',
    fontSize: 13,
    color: '#F8FAFC',
    paddingVertical: 4,
  },
  termRunBtn: {
    backgroundColor: '#0284C7',
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.sm,
  },
  termRunText: {
    ...typography.label,
    color: '#FFFFFF',
    fontSize: 11,
  },
});
