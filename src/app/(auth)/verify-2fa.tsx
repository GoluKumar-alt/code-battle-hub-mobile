import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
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
import { recoveryCodeSchema, totpCodeSchema } from '@/services/authService';
import { radii, spacing, typography } from '@/theme/tokens';
import { useAppTheme } from '@/theme/useAppTheme';

function formatCountdown(remainingSeconds: number): string {
  const safe = Math.max(0, remainingSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export default function VerifyTwoFactorScreen() {
  const { colors } = useAppTheme();
  const { pendingTwoFactor, verifyTwoFactor, clearPendingTwoFactor } = useAuth();

  const [useRecoveryCode, setUseRecoveryCode] = useState(false);
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [challengeDead, setChallengeDead] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(() =>
    pendingTwoFactor ? Math.max(0, Math.ceil((pendingTwoFactor.expiresAtMs - Date.now()) / 1000)) : 0
  );

  useEffect(() => {
    if (!pendingTwoFactor) {
      return;
    }

    const updateTimer = () => {
      const next = Math.max(0, Math.ceil((pendingTwoFactor.expiresAtMs - Date.now()) / 1000));
      setRemainingSeconds(next);
      if (next === 0) {
        setChallengeDead(true);
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [pendingTwoFactor]);

  const handleBackToLogin = () => {
    clearPendingTwoFactor();
    router.replace('/(auth)/login');
  };

  const handleToggleMode = () => {
    setUseRecoveryCode((prev) => !prev);
    setCode('');
    setFieldError(null);
    setFormError(null);
  };

  const handleVerify = async () => {
    setFieldError(null);
    setFormError(null);

    if (!pendingTwoFactor || remainingSeconds <= 0) {
      setChallengeDead(true);
      setFormError('Your 2FA verification window expired. Please sign in again.');
      return;
    }

    const schema = useRecoveryCode ? recoveryCodeSchema : totpCodeSchema;
    const parsed = schema.safeParse(code);
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message || 'Enter a valid verification code.');
      return;
    }

    setSubmitting(true);
    try {
      await verifyTwoFactor(parsed.data, useRecoveryCode);
      router.replace('/(tabs)/profile');
    } catch (error) {
      if (error instanceof ApiClientError) {
        if (error.code === 'MFA_CHALLENGE_LOCKED' || error.status === 429) {
          setChallengeDead(true);
          setFormError('Too many invalid codes. Please return to Sign In and start again.');
        } else if (
          error.code === 'MFA_CHALLENGE_INVALID' ||
          error.code === 'MFA_CHALLENGE_MISSING' ||
          error.code === 'MFA_NOT_ENABLED'
        ) {
          setChallengeDead(true);
          setFormError(error.message);
        } else if (error.code === 'TOTP_REPLAYED') {
          setFormError('This code was already used. Wait for the next 30-second code and try again.');
        } else {
          setFormError(error.message);
        }
      } else {
        setFormError('Unable to verify code right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!pendingTwoFactor) {
    return (
      <SafeAreaView
        edges={['left', 'right', 'bottom']}
        style={[styles.safeArea, { backgroundColor: colors.background }]}
      >
        <View style={styles.emptyContainer}>
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.title, { color: colors.text }]}>Verification Expired</Text>
            <Text style={[styles.subtitle, { color: colors.textMuted }]}>
              No active two-factor challenge was found in memory. Please sign in again to continue.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={handleBackToLogin}
              style={({ pressed }) => [
                styles.submitButton,
                {
                  backgroundColor: colors.primary,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Text style={[styles.submitButtonText, { color: colors.primaryText }]}>
                Back to Sign In
              </Text>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    );
  }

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
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.inner}>
            <View
              style={[
                styles.card,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={styles.topRow}>
                <View style={[styles.eyebrow, { backgroundColor: colors.primaryMuted }]}>
                  <Text style={[styles.eyebrowText, { color: colors.primary }]}>2FA Required</Text>
                </View>
                <View
                  style={[
                    styles.timerPill,
                    {
                      backgroundColor:
                        remainingSeconds <= 60 ? colors.warningMuted : colors.surfaceElevated,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.timerText,
                      {
                        color: remainingSeconds <= 60 ? colors.warning : colors.textMuted,
                      },
                    ]}
                  >
                    {remainingSeconds > 0
                      ? `Expires in ${formatCountdown(remainingSeconds)}`
                      : 'Expired'}
                  </Text>
                </View>
              </View>

              <Text style={[styles.title, { color: colors.text }]}>
                {useRecoveryCode ? 'Enter Recovery Code' : 'Verify Your Identity'}
              </Text>
              <Text style={[styles.subtitle, { color: colors.textMuted }]}>
                {useRecoveryCode
                  ? `Enter one of the single-use backup recovery codes saved for ${pendingTwoFactor.identifier}.`
                  : `Enter the 6-digit code from your authenticator app for ${pendingTwoFactor.identifier}.`}
              </Text>

              {formError ? (
                <View
                  accessibilityRole="alert"
                  style={[
                    styles.errorBanner,
                    {
                      backgroundColor: colors.dangerMuted,
                      borderColor: colors.danger,
                    },
                  ]}
                >
                  <Text style={[styles.errorBannerText, { color: colors.danger }]}>{formError}</Text>
                </View>
              ) : null}

              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.text }]}>
                  {useRecoveryCode ? 'Backup Recovery Code' : '6-Digit Authenticator Code'}
                </Text>
                <TextInput
                  value={code}
                  onChangeText={(value) => {
                    setCode(value);
                    if (fieldError) {
                      setFieldError(null);
                    }
                  }}
                  placeholder={useRecoveryCode ? 'XXXX-XXXX' : '123456'}
                  placeholderTextColor={colors.textSubtle}
                  keyboardType={useRecoveryCode ? 'default' : 'number-pad'}
                  autoCapitalize={useRecoveryCode ? 'characters' : 'none'}
                  autoCorrect={false}
                  autoComplete={useRecoveryCode ? 'off' : 'one-time-code'}
                  textContentType={useRecoveryCode ? 'none' : 'oneTimeCode'}
                  maxLength={useRecoveryCode ? 32 : 8}
                  editable={!submitting && !challengeDead}
                  returnKeyType="done"
                  onSubmitEditing={() => {
                    void handleVerify();
                  }}
                  style={[
                    styles.input,
                    !useRecoveryCode && styles.otpInput,
                    {
                      backgroundColor: colors.surfaceElevated,
                      borderColor: fieldError ? colors.danger : colors.border,
                      color: colors.text,
                    },
                  ]}
                />
                {fieldError ? (
                  <Text style={[styles.fieldError, { color: colors.danger }]}>{fieldError}</Text>
                ) : null}
              </View>

              {challengeDead ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={handleBackToLogin}
                  style={({ pressed }) => [
                    styles.submitButton,
                    {
                      backgroundColor: colors.primary,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}
                >
                  <Text style={[styles.submitButtonText, { color: colors.primaryText }]}>
                    Back to Sign In
                  </Text>
                </Pressable>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Verify code and sign in"
                  disabled={submitting}
                  onPress={() => {
                    void handleVerify();
                  }}
                  style={({ pressed }) => [
                    styles.submitButton,
                    {
                      backgroundColor: colors.primary,
                      opacity: submitting ? 0.7 : pressed ? 0.85 : 1,
                    },
                  ]}
                >
                  {submitting ? (
                    <ActivityIndicator size="small" color={colors.primaryText} />
                  ) : (
                    <Text style={[styles.submitButtonText, { color: colors.primaryText }]}>
                      Verify &amp; Sign In
                    </Text>
                  )}
                </Pressable>
              )}

              <View style={styles.secondaryActions}>
                <Pressable
                  accessibilityRole="button"
                  onPress={handleToggleMode}
                  disabled={submitting || challengeDead}
                  hitSlop={8}
                >
                  <Text style={[styles.linkText, { color: colors.primary }]}>
                    {useRecoveryCode ? 'Use 6-digit authenticator code instead' : 'Use a backup recovery code instead'}
                  </Text>
                </Pressable>
                <Pressable accessibilityRole="button" onPress={handleBackToLogin} hitSlop={8}>
                  <Text style={[styles.cancelText, { color: colors.textMuted }]}>
                    Cancel and return to Sign In
                  </Text>
                </Pressable>
              </View>
            </View>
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
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  inner: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
  card: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.xxl,
    gap: spacing.lg,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  eyebrow: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
  },
  eyebrowText: {
    ...typography.label,
  },
  timerPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
  },
  timerText: {
    ...typography.label,
    fontVariant: ['tabular-nums'],
  },
  title: {
    ...typography.display,
  },
  subtitle: {
    ...typography.body,
  },
  errorBanner: {
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  errorBannerText: {
    ...typography.caption,
    fontWeight: '600',
  },
  field: {
    gap: spacing.xs,
  },
  label: {
    ...typography.bodyStrong,
  },
  input: {
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    ...typography.body,
  },
  otpInput: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: 6,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  fieldError: {
    ...typography.caption,
    fontWeight: '500',
  },
  submitButton: {
    borderRadius: radii.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  submitButtonText: {
    ...typography.bodyStrong,
  },
  secondaryActions: {
    alignItems: 'center',
    gap: spacing.md,
  },
  linkText: {
    ...typography.caption,
    fontWeight: '600',
    textAlign: 'center',
  },
  cancelText: {
    ...typography.caption,
  },
});
