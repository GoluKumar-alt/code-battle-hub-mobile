import { z } from 'zod';

import { apiClient, ApiClientError } from '@/lib/apiClient';

export const authUserSchema = z.object({
  id: z.string().min(1),
  username: z.string().nullable(),
  email: z.string().email(),
  score: z.number().default(0),
  provider: z.string().default('local'),
  hasPassword: z.boolean().default(false),
  needsUsername: z.boolean().default(false),
});

export type AuthUser = z.infer<typeof authUserSchema>;

export const tokenPairResponseSchema = z.object({
  accessToken: z.string().min(1),
  accessTokenExpiresInSec: z.number().optional(),
  accessTokenExpiresAt: z.union([z.string(), z.number()]).optional(),
  refreshToken: z.string().min(1),
  refreshTokenExpiresAt: z.union([z.string(), z.number()]).optional(),
  user: authUserSchema,
});

export const twoFactorChallengeResponseSchema = z.object({
  requires2FA: z.literal(true),
  challengeToken: z.string().min(1),
  expiresInSec: z.number().positive(),
});

export const loginResponseSchema = z.union([
  twoFactorChallengeResponseSchema,
  tokenPairResponseSchema,
]);

export type LoginResponse = z.infer<typeof loginResponseSchema>;

export const twoFactorVerifyResponseSchema = tokenPairResponseSchema.extend({
  usedRecoveryCode: z.boolean().default(false),
  recoveryCodesRemaining: z.number().int().min(0).default(0),
});

export type TwoFactorVerifyResponse = z.infer<typeof twoFactorVerifyResponseSchema>;

const meResponseSchema = z.object({
  user: authUserSchema,
});

const logoutResponseSchema = z.object({
  loggedOut: z.boolean(),
});

export const signupResponseSchema = z.object({
  token: z.string().min(1),
  user: authUserSchema,
});

export const twoFactorStatusSchema = z.object({
  enabled: z.boolean(),
  enabledAt: z.string().nullable().optional(),
  recoveryCodesRemaining: z.number().int().min(0).default(0),
});

export type TwoFactorStatus = z.infer<typeof twoFactorStatusSchema>;

export const TWO_FACTOR_STATUS_QUERY_KEY = ['auth', '2fa-status'] as const;

export const loginFormSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, 'Enter your username or email address.'),
  password: z
    .string()
    .min(1, 'Enter your password.')
    .max(256, 'Password must not exceed 256 characters.'),
});

export const signupFormSchema = z.object({
  username: z
    .string()
    .trim()
    .regex(
      /^[a-zA-Z0-9_]{3,20}$/,
      'Username must be 3 to 20 characters (letters, numbers, and underscores only).'
    ),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Enter a valid email address.'),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters long.')
    .max(256, 'Password must not exceed 256 characters.'),
});

export const totpCodeSchema = z
  .string()
  .trim()
  .transform((val) => val.replace(/\s+/g, ''))
  .refine((val) => /^\d{6}$/.test(val), {
    message: 'Enter the 6-digit verification code from your authenticator app.',
  });

export const recoveryCodeSchema = z
  .string()
  .trim()
  .min(4, 'Enter a valid backup recovery code.');

function parseOrThrow<T>(schema: z.ZodType<T>, raw: unknown, errorCode: string): T {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiClientError(
      502,
      errorCode,
      'Received an unexpected response format from the server.'
    );
  }
  return parsed.data;
}

export async function fetchMobileMe(): Promise<AuthUser> {
  const raw = await apiClient.get<unknown>('/api/mobile/me');
  return parseOrThrow(meResponseSchema, raw, 'INVALID_ME_SCHEMA').user;
}

export async function loginWithPassword(input: {
  identifier: string;
  password: string;
}): Promise<LoginResponse> {
  const trimmedIdentifier = input.identifier.trim();
  const payload = trimmedIdentifier.includes('@')
    ? { email: trimmedIdentifier, password: input.password }
    : { username: trimmedIdentifier, password: input.password };

  const raw = await apiClient.post<unknown>('/api/mobile/auth/login', payload, {
    skipAuth: true,
    skipAuthRefresh: true,
  });

  return parseOrThrow(loginResponseSchema, raw, 'INVALID_LOGIN_SCHEMA');
}

export function mapGoogleAuthError(error: unknown): string {
  if (error instanceof ApiClientError) {
    switch (error.code) {
      case 'EMAIL_UNVERIFIED':
        return 'Your Google email address must be verified before signing in.';
      case 'GOOGLE_ACCOUNT_MISMATCH':
        return 'This email is already linked to a different Google account. Please sign in with that account or your password.';
      case 'GOOGLE_AUTH_UNAVAILABLE':
        return 'Google Sign-In is temporarily unavailable on the server. Please use email sign-in.';
      case 'INVALID_GOOGLE_TOKEN':
        return 'Your Google sign-in token expired or was rejected. Please try again.';
      case 'INVALID_INPUT':
        return 'Google Sign-In request was incomplete. Please try again.';
      default:
        return error.message;
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return 'Unable to sign in with Google right now. Please try again.';
}

export async function loginWithGoogleIdToken(idToken: string): Promise<LoginResponse> {
  const raw = await apiClient.post<unknown>(
    '/api/mobile/auth/google',
    { idToken },
    {
      skipAuth: true,
      skipAuthRefresh: true,
    }
  );
  return parseOrThrow(loginResponseSchema, raw, 'INVALID_GOOGLE_LOGIN_SCHEMA');
}

export async function verifyTwoFactorCode(input: {
  challengeToken: string;
  code: string;
  isRecoveryCode: boolean;
}): Promise<TwoFactorVerifyResponse> {
  const raw = await apiClient.post<unknown>(
    '/api/mobile/auth/2fa/verify',
    {
      challengeToken: input.challengeToken,
      code: input.code.trim(),
      isRecoveryCode: input.isRecoveryCode,
    },
    {
      skipAuth: true,
      skipAuthRefresh: true,
    }
  );

  return parseOrThrow(twoFactorVerifyResponseSchema, raw, 'INVALID_2FA_RESPONSE_SCHEMA');
}

export async function logoutMobileSession(refreshToken: string | null): Promise<void> {
  const raw = await apiClient.post<unknown>(
    '/api/mobile/auth/logout',
    refreshToken ? { refreshToken } : {},
    {
      skipAuth: true,
      skipAuthRefresh: true,
      timeoutMs: 8_000,
    }
  );
  parseOrThrow(logoutResponseSchema, raw, 'INVALID_LOGOUT_SCHEMA');
}

/**
 * Uses the cookie-free signup path (`credentials: 'omit'` prevents storing browser session cookies).
 * After account creation succeeds, AuthContext immediately performs a mobile login to obtain
 * hardware-encrypted JWT + rotating refresh tokens.
 */
export async function signupAccount(input: {
  username: string;
  email: string;
  password: string;
}): Promise<AuthUser> {
  const raw = await apiClient.post<unknown>(
    '/api/auth/signup',
    {
      username: input.username.trim(),
      email: input.email.trim().toLowerCase(),
      password: input.password,
    },
    {
      skipAuth: true,
      skipAuthRefresh: true,
      credentials: 'omit',
    }
  );
  return parseOrThrow(signupResponseSchema, raw, 'INVALID_SIGNUP_SCHEMA').user;
}

export async function fetchTwoFactorStatus(): Promise<TwoFactorStatus> {
  const raw = await apiClient.get<unknown>('/api/auth/2fa/status');
  return parseOrThrow(twoFactorStatusSchema, raw, 'INVALID_2FA_STATUS_SCHEMA');
}
