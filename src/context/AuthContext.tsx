import { useQueryClient } from '@tanstack/react-query';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { ApiClientError, setOnUnauthorized } from '@/lib/apiClient';
import { signInWithGoogleNative, signOutGoogleNativeQuietly } from '@/lib/googleAuth';
import { clearTokens, getTokens, setTokens } from '@/lib/secureStorage';
import {
  fetchMobileMe,
  loginWithGoogleIdToken,
  loginWithPassword,
  logoutMobileSession,
  signupAccount,
  TWO_FACTOR_STATUS_QUERY_KEY,
  verifyTwoFactorCode,
  type AuthUser,
} from '@/services/authService';
import { ACTIVE_SESSIONS_QUERY_KEY } from '@/services/sessionsService';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

export interface PendingTwoFactorChallenge {
  challengeToken: string;
  expiresAtMs: number;
  identifier: string;
}

export interface AuthNotice {
  id: number;
  kind: 'info' | 'success' | 'error';
  message: string;
}

export type SignInResult =
  | { status: 'authenticated'; user: AuthUser }
  | { status: 'requires_2fa' };

export type GoogleSignInResult =
  | SignInResult
  | { status: 'cancelled' };

interface AuthContextValue {
  status: AuthStatus;
  user: AuthUser | null;
  pendingTwoFactor: PendingTwoFactorChallenge | null;
  notice: AuthNotice | null;
  signIn: (identifier: string, password: string) => Promise<SignInResult>;
  signInWithGoogle: () => Promise<GoogleSignInResult>;
  verifyTwoFactor: (
    code: string,
    isRecoveryCode: boolean
  ) => Promise<{ usedRecoveryCode: boolean; recoveryCodesRemaining: number }>;
  clearPendingTwoFactor: () => void;
  signUp: (input: { username: string; email: string; password: string }) => Promise<SignInResult>;
  signOut: (reason?: string) => Promise<void>;
  refreshUser: () => Promise<AuthUser | null>;
  showNotice: (kind: AuthNotice['kind'], message: string) => void;
  clearNotice: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<AuthUser | null>(null);
  // 2FA challenge token stays strictly in React memory — NEVER written to disk.
  const [pendingTwoFactor, setPendingTwoFactor] = useState<PendingTwoFactorChallenge | null>(null);
  const [notice, setNotice] = useState<AuthNotice | null>(null);

  const statusRef = useRef<AuthStatus>(status);
  const noticeIdRef = useRef(0);
  const handlingUnauthorizedRef = useRef(false);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const showNotice = useCallback((kind: AuthNotice['kind'], message: string) => {
    noticeIdRef.current += 1;
    setNotice({ id: noticeIdRef.current, kind, message });
  }, []);

  const clearNotice = useCallback(() => {
    setNotice(null);
  }, []);

  const clearAuthCaches = useCallback(() => {
    queryClient.removeQueries({ queryKey: ACTIVE_SESSIONS_QUERY_KEY });
    queryClient.removeQueries({ queryKey: TWO_FACTOR_STATUS_QUERY_KEY });
  }, [queryClient]);

  const resetToSignedOut = useCallback(async () => {
    await clearTokens();
    clearAuthCaches();
    setPendingTwoFactor(null);
    setUser(null);
    setStatus('unauthenticated');
  }, [clearAuthCaches]);

  // Auto-logout hook wired directly to apiClient single-flight refresh failures
  useEffect(() => {
    setOnUnauthorized(() => {
      if (handlingUnauthorizedRef.current) {
        return;
      }
      handlingUnauthorizedRef.current = true;
      const wasAuthenticated = statusRef.current === 'authenticated';
      void resetToSignedOut()
        .then(() => {
          if (wasAuthenticated) {
            showNotice('info', 'Your session expired. Please sign in again.');
          }
        })
        .finally(() => {
          handlingUnauthorizedRef.current = false;
        });
    });

    return () => {
      setOnUnauthorized(null);
    };
  }, [resetToSignedOut, showNotice]);

  // Bootstrap persisted session from hardware-encrypted SecureStore on app launch
  useEffect(() => {
    let active = true;

    async function bootstrapSession() {
      try {
        const tokens = await getTokens();
        if (!tokens.accessToken && !tokens.refreshToken) {
          if (active) {
            setUser(null);
            setStatus('unauthenticated');
          }
          return;
        }

        const currentUser = await fetchMobileMe();
        if (active) {
          setUser(currentUser);
          setStatus('authenticated');
        }
      } catch (error) {
        if (!active) {
          return;
        }
        if (error instanceof ApiClientError && error.status === 401) {
          await resetToSignedOut();
        } else {
          // Keep stored tokens intact on transient offline/timeout errors during boot
          setUser(null);
          setStatus('unauthenticated');
          if (error instanceof ApiClientError && (error.status === 0 || error.status === 408)) {
            showNotice('info', 'Offline mode active. Sign-in status will refresh when online.');
          }
        }
      }
    }

    void bootstrapSession();

    return () => {
      active = false;
    };
  }, [resetToSignedOut, showNotice]);

  const signIn = useCallback(
    async (identifier: string, password: string): Promise<SignInResult> => {
      const response = await loginWithPassword({ identifier, password });

      if ('requires2FA' in response) {
        setPendingTwoFactor({
          challengeToken: response.challengeToken,
          expiresAtMs: Date.now() + response.expiresInSec * 1000,
          identifier: identifier.trim(),
        });
        return { status: 'requires_2fa' };
      }

      await setTokens({
        accessToken: response.accessToken,
        refreshToken: response.refreshToken,
      });
      clearAuthCaches();
      setPendingTwoFactor(null);
      setUser(response.user);
      setStatus('authenticated');
      const displayName = response.user.username ? `@${response.user.username}` : response.user.email;
      showNotice('success', `Signed in as ${displayName}.`);
      return { status: 'authenticated', user: response.user };
    },
    [clearAuthCaches, showNotice]
  );

  const signInWithGoogle = useCallback(async (): Promise<GoogleSignInResult> => {
    const nativeResult = await signInWithGoogleNative();
    if (nativeResult.status === 'cancelled') {
      return { status: 'cancelled' };
    }

    const response = await loginWithGoogleIdToken(nativeResult.idToken);

    if ('requires2FA' in response) {
      setPendingTwoFactor({
        challengeToken: response.challengeToken,
        expiresAtMs: Date.now() + response.expiresInSec * 1000,
        identifier: 'your Google account',
      });
      return { status: 'requires_2fa' };
    }

    await setTokens({
      accessToken: response.accessToken,
      refreshToken: response.refreshToken,
    });
    clearAuthCaches();
    setPendingTwoFactor(null);
    setUser(response.user);
    setStatus('authenticated');
    const displayName = response.user.username ? `@${response.user.username}` : response.user.email;
    showNotice('success', `Signed in as ${displayName}.`);
    return { status: 'authenticated', user: response.user };
  }, [clearAuthCaches, showNotice]);

  const verifyTwoFactor = useCallback(
    async (code: string, isRecoveryCode: boolean) => {
      if (!pendingTwoFactor) {
        throw new ApiClientError(
          401,
          'MFA_CHALLENGE_MISSING',
          'Your verification session expired. Please sign in again.'
        );
      }

      const response = await verifyTwoFactorCode({
        challengeToken: pendingTwoFactor.challengeToken,
        code,
        isRecoveryCode,
      });

      await setTokens({
        accessToken: response.accessToken,
        refreshToken: response.refreshToken,
      });
      clearAuthCaches();
      setPendingTwoFactor(null);
      setUser(response.user);
      setStatus('authenticated');

      if (response.usedRecoveryCode) {
        showNotice(
          'success',
          `Signed in with a recovery code (${response.recoveryCodesRemaining} remaining).`
        );
      } else {
        const displayName = response.user.username ? `@${response.user.username}` : response.user.email;
        showNotice('success', `Signed in as ${displayName}.`);
      }

      return {
        usedRecoveryCode: response.usedRecoveryCode,
        recoveryCodesRemaining: response.recoveryCodesRemaining,
      };
    },
    [clearAuthCaches, pendingTwoFactor, showNotice]
  );

  const clearPendingTwoFactor = useCallback(() => {
    setPendingTwoFactor(null);
  }, []);

  const signUp = useCallback(
    async (input: { username: string; email: string; password: string }): Promise<SignInResult> => {
      await signupAccount(input);
      return signIn(input.email, input.password);
    },
    [signIn]
  );

  const signOut = useCallback(
    async (reason?: string) => {
      try {
        const { refreshToken } = await getTokens();
        if (refreshToken) {
          await logoutMobileSession(refreshToken);
        }
      } catch {
        // Always complete local logout even if the server revocation call fails.
      } finally {
        await signOutGoogleNativeQuietly();
        await resetToSignedOut();
        showNotice('info', reason || 'You have been signed out.');
      }
    },
    [resetToSignedOut, showNotice]
  );

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    const tokens = await getTokens();
    if (!tokens.accessToken && !tokens.refreshToken) {
      setUser(null);
      setStatus('unauthenticated');
      return null;
    }
    const freshUser = await fetchMobileMe();
    setUser(freshUser);
    setStatus('authenticated');
    return freshUser;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      pendingTwoFactor,
      notice,
      signIn,
      signInWithGoogle,
      verifyTwoFactor,
      clearPendingTwoFactor,
      signUp,
      signOut,
      refreshUser,
      showNotice,
      clearNotice,
    }),
    [
      status,
      user,
      pendingTwoFactor,
      notice,
      signIn,
      signInWithGoogle,
      verifyTwoFactor,
      clearPendingTwoFactor,
      signUp,
      signOut,
      refreshUser,
      showNotice,
      clearNotice,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return ctx;
}
