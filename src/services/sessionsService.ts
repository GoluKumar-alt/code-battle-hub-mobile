import { z } from 'zod';

import { apiClient, ApiClientError } from '@/lib/apiClient';

export const activeSessionSchema = z.object({
  sessionId: z.string().min(1),
  kind: z.enum(['web', 'mobile']),
  deviceLabel: z.string().default('Unknown device'),
  createdAt: z.string(),
  lastUsedAt: z.string(),
  expiresAt: z.string(),
  isCurrent: z.boolean().default(false),
});

export type ActiveSession = z.infer<typeof activeSessionSchema>;

const sessionsListResponseSchema = z.object({
  sessions: z.array(activeSessionSchema),
});

const revokeSessionResponseSchema = z.object({
  revoked: z.boolean(),
  sessionId: z.string(),
  revokedCurrent: z.boolean().default(false),
});

const revokeOthersResponseSchema = z.object({
  revokedCount: z.number().int().min(0),
  webRevoked: z.number().int().min(0).default(0),
  mobileRevoked: z.number().int().min(0).default(0),
});

export type RevokeOthersResult = z.infer<typeof revokeOthersResponseSchema>;

export const ACTIVE_SESSIONS_QUERY_KEY = ['auth', 'sessions'] as const;

export async function fetchActiveSessions(): Promise<ActiveSession[]> {
  const raw = await apiClient.get<unknown>('/api/auth/sessions');
  const parsed = sessionsListResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiClientError(
      502,
      'INVALID_SESSIONS_SCHEMA',
      'Received an unexpected active sessions format from the server.'
    );
  }
  return parsed.data.sessions;
}

export async function revokeActiveSession(sessionId: string): Promise<{
  revoked: boolean;
  sessionId: string;
  revokedCurrent: boolean;
}> {
  const encodedId = encodeURIComponent(sessionId);
  const raw = await apiClient.delete<unknown>(`/api/auth/sessions/${encodedId}`);
  const parsed = revokeSessionResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiClientError(
      502,
      'INVALID_REVOKE_SCHEMA',
      'Received an unexpected response while revoking the device session.'
    );
  }
  return parsed.data;
}

export async function revokeOtherSessions(): Promise<RevokeOthersResult> {
  const raw = await apiClient.post<unknown>('/api/auth/sessions/revoke-others', {});
  const parsed = revokeOthersResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiClientError(
      502,
      'INVALID_REVOKE_OTHERS_SCHEMA',
      'Received an unexpected response while revoking other sessions.'
    );
  }
  return parsed.data;
}
