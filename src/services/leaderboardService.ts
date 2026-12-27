import { z } from 'zod';

import { apiClient, ApiClientError } from '@/lib/apiClient';

export const modeRankSchema = z.object({
  score: z.number().default(0),
  rank: z.string().optional(),
  tier: z.string().optional(),
});

export const leaderboardEntrySchema = z.object({
  name: z.string().default('@Learner'),
  masterScore: z.number().default(0),
  courseXp: z.number().default(0),
  masterRank: z.string().default('Recruit'),
  badgeCount: z.number().default(0),
  rankFlag: z.string().nullable().optional(),
  modeRanks: z.record(z.string(), modeRankSchema).optional(),
});

export type LeaderboardEntry = z.infer<typeof leaderboardEntrySchema>;

export type LeaderboardMode =
  | 'master'
  | 'coding-problems'
  | 'coding-puzzles'
  | 'hacking-battles'
  | 'problem-solving';

export const LEADERBOARD_QUERY_KEY = (mode: LeaderboardMode) =>
  ['leaderboard', mode] as const;

export async function fetchLeaderboard(
  mode: LeaderboardMode = 'master',
  limit = 50
): Promise<LeaderboardEntry[]> {
  const raw = await apiClient.get<unknown>(
    `/api/leaderboard?mode=${encodeURIComponent(mode)}&limit=${encodeURIComponent(String(limit))}`,
    {
      skipAuth: true,
      skipAuthRefresh: true,
    }
  );

  const parsed = z.array(leaderboardEntrySchema).safeParse(raw);
  if (!parsed.success) {
    throw new ApiClientError(
      502,
      'INVALID_LEADERBOARD_SCHEMA',
      'Received an unexpected leaderboard format from the server.'
    );
  }
  return parsed.data;
}
