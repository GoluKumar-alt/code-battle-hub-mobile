import { Link, router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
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
import { env } from '@/config/env';
import { useAuth } from '@/context/AuthContext';
import { ApiClientError } from '@/lib/apiClient';
import { signupFormSchema } from '@/services/authService';
import { radii, spacing, typography } from '@/theme/tokens';
import { useAppTheme } from '@/theme/useAppTheme';

export default function SignupScreen() {
  const { colors } = useAppTheme();
  const { signUp } = useAuth();

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    username?: string;
    email?: string;
    password?: string;
  }>({});
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = async () => {
    setFormError(null);

    const parsed = signupFormSchema.safeParse({ username, email, password });
    if (!parsed.success) {
      const nextErrors: { username?: string; email?: string; password?: string } = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === 'username' && !nextErrors.username) nextErrors.username = issue.message;
        if (key === 'email' && !nextErrors.email) nextErrors.email = issue.message;
        if (key === 'password' && !nextErrors.password) nextErrors.password = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const result = await signUp(parsed.data);
      if (result.status === 'requires_2fa') {
        router.push('/(auth)/verify-2fa');
        return;
      }
      router.replace('/(tabs)/profile');
    } catch (error) {
      if (error instanceof ApiClientError) {
        if (error.status === 429) {
          setFormError('Too many signup attempts. Please wait a moment and try again.');
        } else {
          setFormError(error.message);
        }
      } else {
        setFormError('Unable to create your account right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenWebSignup = () => {
    void WebBrowser.openBrowserAsync(`${env.apiBaseUrl}/login.html`);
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
              <View style={[styles.eyebrow, { backgroundColor: colors.primaryMuted }]}>
                <Text style={[styles.eyebrowText, { color: colors.primary }]}>
                  Code Battle Hub
                </Text>
              </View>
              <Text style={[styles.title, { color: colors.text }]}>Create Account</Text>
              <Text style={[styles.subtitle, { color: colors.textMuted }]}>
                Join Code Battle Hub to track courses, compete in Battle Arena, and save your rank.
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
                <Text style={[styles.label, { color: colors.text }]}>Username</Text>
                <TextInput
                  value={username}
                  onChangeText={(value) => {
                    setUsername(value);
                    if (fieldErrors.username) {
                      setFieldErrors((prev) => ({ ...prev, username: undefined }));
                    }
                  }}
                  placeholder="coder_handle"
                  placeholderTextColor={colors.textSubtle}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="username"
                  textContentType="username"
                  returnKeyType="next"
                  editable={!submitting}
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.surfaceElevated,
                      borderColor: fieldErrors.username ? colors.danger : colors.border,
                      color: colors.text,
                    },
                  ]}
                />
                {fieldErrors.username ? (
                  <Text style={[styles.fieldError, { color: colors.danger }]}>
                    {fieldErrors.username}
                  </Text>
                ) : (
                  <Text style={[styles.helperText, { color: colors.textSubtle }]}>
                    3 to 20 characters: letters, numbers, and underscores.
                  </Text>
                )}
              </View>

              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.text }]}>Email</Text>
                <TextInput
                  value={email}
                  onChangeText={(value) => {
                    setEmail(value);
                    if (fieldErrors.email) {
                      setFieldErrors((prev) => ({ ...prev, email: undefined }));
                    }
                  }}
                  placeholder="you@example.com"
                  placeholderTextColor={colors.textSubtle}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  textContentType="emailAddress"
                  returnKeyType="next"
                  editable={!submitting}
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.surfaceElevated,
                      borderColor: fieldErrors.email ? colors.danger : colors.border,
                      color: colors.text,
                    },
                  ]}
                />
                {fieldErrors.email ? (
                  <Text style={[styles.fieldError, { color: colors.danger }]}>
                    {fieldErrors.email}
                  </Text>
                ) : null}
              </View>

              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.text }]}>Password</Text>
                <View
                  style={[
                    styles.passwordRow,
                    {
                      backgroundColor: colors.surfaceElevated,
                      borderColor: fieldErrors.password ? colors.danger : colors.border,
                    },
                  ]}
                >
                  <TextInput
                    value={password}
                    onChangeText={(value) => {
                      setPassword(value);
                      if (fieldErrors.password) {
                        setFieldErrors((prev) => ({ ...prev, password: undefined }));
                      }
                    }}
                    placeholder="At least 6 characters"
                    placeholderTextColor={colors.textSubtle}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="new-password"
                    textContentType="newPassword"
                    returnKeyType="done"
                    onSubmitEditing={() => {
                      void handleSubmit();
                    }}
                    editable={!submitting}
                    style={[styles.passwordInput, { color: colors.text }]}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                    onPress={() => setShowPassword((prev) => !prev)}
                    hitSlop={8}
                    style={styles.toggleButton}
                  >
                    <Text style={[styles.toggleText, { color: colors.primary }]}>
                      {showPassword ? 'Hide' : 'Show'}
                    </Text>
                  </Pressable>
                </View>
                {fieldErrors.password ? (
                  <Text style={[styles.fieldError, { color: colors.danger }]}>
                    {fieldErrors.password}
                  </Text>
                ) : null}
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Create Code Battle Hub account"
                disabled={submitting}
                onPress={() => {
                  void handleSubmit();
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
                    Create Account
                  </Text>
                )}
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={handleOpenWebSignup}
                style={({ pressed }) => [
                  styles.secondaryButton,
                  {
                    borderColor: colors.border,
                    backgroundColor: colors.surfaceElevated,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <Text style={[styles.secondaryButtonText, { color: colors.text }]}>
                  Use Google / GitHub on Web
                </Text>
              </Pressable>

              <View style={styles.footerRow}>
                <Text style={[styles.footerText, { color: colors.textMuted }]}>
                  Already have an account?
                </Text>
                <Link href="/(auth)/login" replace asChild>
                  <Pressable accessibilityRole="link" hitSlop={8}>
                    <Text style={[styles.footerLink, { color: colors.primary }]}>Sign In</Text>
                  </Pressable>
                </Link>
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
  eyebrow: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
  },
  eyebrowText: {
    ...typography.label,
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
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radii.md,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
  },
  passwordInput: {
    flex: 1,
    paddingVertical: spacing.md,
    ...typography.body,
  },
  toggleButton: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  toggleText: {
    ...typography.label,
  },
  helperText: {
    ...typography.caption,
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
  submitButtonText: {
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
    ...typography.caption,
    fontWeight: '600',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  footerText: {
    ...typography.caption,
  },
  footerLink: {
    ...typography.caption,
    fontWeight: '700',
  },
});
