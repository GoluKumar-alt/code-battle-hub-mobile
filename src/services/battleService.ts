import { z } from 'zod';

import { apiClient, ApiClientError } from '@/lib/apiClient';
import { getTokens } from '@/lib/secureStorage';

export const CANONICAL_MODES = [
  'coding-problems',
  'coding-puzzles',
  'hacking-battles',
  'problem-solving',
] as const;

export type CanonicalBattleMode = (typeof CANONICAL_MODES)[number];
export type SessionType = 'practice' | 'ranked' | 'rank-promotion';

export const CANONICAL_TO_V2_MODE: Record<
  CanonicalBattleMode,
  'coding' | 'debug' | 'ctf' | 'frontend_sql'
> = {
  'coding-problems': 'coding',
  'coding-puzzles': 'debug',
  'hacking-battles': 'ctf',
  'problem-solving': 'frontend_sql',
};

// Memory-only guest token for signed-out Practice Mode (never stored in AsyncStorage).
let memoryGuestToken: string | null = null;

function rememberGuestToken(maybeToken: unknown): void {
  if (typeof maybeToken === 'string' && maybeToken.trim().length > 0) {
    memoryGuestToken = maybeToken.trim();
  }
}

async function buildIdentityHeaders(): Promise<Record<string, string>> {
  const { accessToken } = await getTokens();
  if (accessToken) {
    return {};
  }
  return memoryGuestToken ? { 'X-Guest-Token': memoryGuestToken } : {};
}

export const battleModeInfoSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().default(''),
  totalQuestions: z.number().default(0),
  v1Questions: z.number().default(0),
  v2Questions: z.number().default(0),
  difficulties: z.record(z.string(), z.number()).default({}),
});

export type BattleModeInfo = z.infer<typeof battleModeInfoSchema>;

export const battleModesResponseSchema = z.object({
  modes: z.array(battleModeInfoSchema),
  difficulties: z.array(z.string()).default(['Auto', 'Beginner', 'Intermediate', 'Advanced', 'Professional']),
  sessionTypes: z.array(z.string()).default(['practice', 'ranked', 'rank-promotion']),
});

export type BattleModesResponse = z.infer<typeof battleModesResponseSchema>;

const rankTierSchema = z.object({
  name: z.string(),
  minScore: z.number().optional(),
  threshold: z.number().optional(),
  minChallengeTier: z.number().optional(),
  maxChallengeTier: z.number().optional(),
  label: z.string().optional(),
  description: z.string().optional(),
});

export type RankTier = z.infer<typeof rankTierSchema>;

const modeProfileStatsSchema = z.object({
  level: z.number().default(1),
  xp: z.number().default(0),
  rank: z.string().default('Bronze'),
  solvedCount: z.number().default(0),
  totalAvailable: z.number().default(0),
  v1Count: z.number().default(0),
  v2Count: z.number().default(0),
  streak: z.number().default(0),
  bestStreak: z.number().default(0),
  tierInfo: z
    .object({
      minTier: z.number().optional(),
      maxTier: z.number().optional(),
      label: z.string().optional(),
    })
    .optional(),
  attempts: z
    .object({
      played: z.number().default(0),
      won: z.number().default(0),
    })
    .default({ played: 0, won: 0 }),
});

export const battleHistoryItemSchema = z.object({
  id: z.string().optional(),
  mode: z.string().default(''),
  title: z.string().optional(),
  questionTitle: z.string().optional(),
  correct: z.boolean().optional(),
  pointsEarned: z.number().default(0),
  timestamp: z.string().optional(),
  createdAt: z.string().optional(),
});

export const battleProfileSchema = z.object({
  playerId: z.string(),
  authenticated: z.boolean().default(false),
  isGuest: z.boolean().default(false),
  guestToken: z.string().optional(),
  playerLabel: z.string().default('Player'),
  masterScore: z.number().default(0),
  masterRank: z.string().default('Bronze'),
  rankProgress: z
    .object({
      currentRank: rankTierSchema.optional(),
      nextRank: rankTierSchema.nullable().optional(),
      progressPct: z.number().optional(),
      percent: z.number().optional(),
      pointsToNext: z.number().optional(),
    })
    .optional(),
  rankTiers: z.array(rankTierSchema).default([]),
  earnedBadges: z.array(z.union([z.string(), z.object({ name: z.string().optional(), id: z.string().optional() })])).default([]),
  modes: z.record(z.string(), modeProfileStatsSchema).default({}),
  recentHistory: z.array(battleHistoryItemSchema).default([]),
});

export type BattleProfile = z.infer<typeof battleProfileSchema>;

export const battleQuestionSchema = z.object({
  id: z.string().min(1),
  questionMode: z.string().optional(),
  tier: z.number().default(1),
  level: z.string().default('Beginner'),
  title: z.string().default('Challenge'),
  category: z.string().default('General'),
  difficulty: z.string().default('Beginner'),
  language: z.string().optional(),
  functionName: z.string().optional(),
  timeLimitSec: z.number().default(120),
  points: z.number().default(100),
  statement: z.string().optional(),
  question: z.string().optional(),
  scenario: z.string().optional(),
  codeSnippet: z.string().nullable().optional(),
  starterCode: z.string().optional(),
  options: z.array(z.string()).default([]),
  testCases: z.array(z.record(z.string(), z.unknown())).default([]),
  hiddenCaseCount: z.number().default(0),
  flagFormatHint: z.string().optional(),
  terminalPrompt: z.string().optional(),
});

export type BattleQuestion = z.infer<typeof battleQuestionSchema>;

export const battleSessionResponseSchema = z.object({
  sessionId: z.string().min(1),
  mode: z.string().optional(),
  sessionType: z.string().default('practice'),
  tierLabel: z.string().optional(),
  guestToken: z.string().optional(),
  expiresAt: z.string().optional(),
  questions: z.array(battleQuestionSchema).default([]),
});

export type BattleSessionResponse = z.infer<typeof battleSessionResponseSchema>;

export const battleSampleResultSchema = z.object({
  passed: z.boolean().optional(),
  allPassed: z.boolean().optional(),
  passedCount: z.number().optional(),
  totalCount: z.number().optional(),
  error: z.string().nullable().optional(),
  results: z.array(z.record(z.string(), z.unknown())).optional(),
  sampleResults: z.array(z.record(z.string(), z.unknown())).optional(),
});

export type BattleSampleResult = z.infer<typeof battleSampleResultSchema>;

export const battleSubmitResponseSchema = z.object({
  correct: z.boolean().default(false),
  skipped: z.boolean().default(false),
  pointsEarned: z.number().default(0),
  practiceMode: z.boolean().optional(),
  explanation: z.string().optional(),
  details: z.record(z.string(), z.unknown()).nullable().optional(),
});

export type BattleSubmitResponse = z.infer<typeof battleSubmitResponseSchema>;

export const battleFinishResponseSchema = z.object({
  accuracyPct: z.number().default(0),
  correctCount: z.number().default(0),
  incorrectCount: z.number().default(0),
  skippedCount: z.number().default(0),
  totalQuestions: z.number().default(0),
  totalPointsEarned: z.number().default(0),
  completionTimeSec: z.number().default(0),
  improvementSuggestions: z.array(z.string()).default([]),
  masterRank: z.string().optional(),
  masterScore: z.number().optional(),
});

export type BattleFinishResponse = z.infer<typeof battleFinishResponseSchema>;

export const arenaLanguageSchema = z.object({
  id: z.string(),
  label: z.string(),
  status: z.string().optional(),
  ready: z.boolean().optional(),
  defaultStarter: z.string().optional(),
});

export type ArenaLanguage = z.infer<typeof arenaLanguageSchema>;

export const arenaLanguagesResponseSchema = z.object({
  sandboxConfigured: z.boolean().default(false),
  languages: z.array(arenaLanguageSchema).default([]),
});

export const v2ProblemSchema = z.object({
  id: z.string(),
  slug: z.string().optional(),
  mode: z.string(),
  title: z.string(),
  statement: z.string().optional(),
  prompt: z.string().optional(),
  difficulty: z.string().optional(),
  starterCode: z.string().optional(),
  starter_code: z.string().optional(),
  language: z.string().optional(),
  sampleTests: z.array(z.record(z.string(), z.unknown())).default([]),
});

export type V2Problem = z.infer<typeof v2ProblemSchema>;

export const v2MatchStartResponseSchema = z.object({
  guestToken: z.string().optional(),
  match: z.object({
    id: z.string(),
    mode: z.string(),
    status: z.string(),
    matchType: z.string().default('practice'),
    durationSec: z.number().default(300),
    remainingSec: z.number().optional(),
    language: z.string().optional(),
  }),
  problem: v2ProblemSchema,
});

export type V2MatchStartResponse = z.infer<typeof v2MatchStartResponseSchema>;

export const v2MatchSubmitResponseSchema = z.object({
  verdict: z.string().default('WA'),
  awardedPoints: z.number().default(0),
  passedTests: z.number().optional(),
  totalTests: z.number().optional(),
  message: z.string().optional(),
  explanation: z.string().optional(),
});

export type V2MatchSubmitResponse = z.infer<typeof v2MatchSubmitResponseSchema>;

export const ctfStartResponseSchema = z.object({
  guestToken: z.string().optional(),
  instanceId: z.string().min(1),
  matchId: z.string().min(1),
  hostname: z.string().default('ctf-lab'),
  cwd: z.string().default('/lab'),
  promptBanner: z.string().default('Connected to isolated CTF terminal.'),
  expiresAt: z.string().optional(),
  problem: v2ProblemSchema,
});

export type CtfStartResponse = z.infer<typeof ctfStartResponseSchema>;

export const ctfExecResponseSchema = z.object({
  stdout: z.string().default(''),
  stderr: z.string().default(''),
  cwd: z.string().default('/lab'),
  exitCode: z.number().default(0),
  clearScreen: z.boolean().default(false),
});

export const ctfFlagResponseSchema = z.object({
  verdict: z.string().default('FLAG_BAD'),
  awardedPoints: z.number().default(0),
  bloodBonus: z.number().default(0),
  message: z.string().optional(),
  newRating: z.number().optional(),
  newTier: z.string().optional(),
  tierUp: z.boolean().optional(),
});

export type CtfFlagResponse = z.infer<typeof ctfFlagResponseSchema>;

export const BATTLE_MODES_QUERY_KEY = ['battles', 'modes'] as const;
export const BATTLE_PROFILE_QUERY_KEY = ['battles', 'profile'] as const;
export const ARENA_LANGUAGES_QUERY_KEY = ['battles', 'v2', 'languages'] as const;

function parseOrThrow<T>(schema: z.ZodType<T>, raw: unknown, code: string): T {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiClientError(
      502,
      code,
      'Received an unexpected response format from the Battle Arena.'
    );
  }
  return parsed.data;
}

export async function fetchBattleModes(): Promise<BattleModesResponse> {
  const raw = await apiClient.get<unknown>('/api/battles/modes', {
    skipAuth: true,
    skipAuthRefresh: true,
  });
  return parseOrThrow(battleModesResponseSchema, raw, 'INVALID_BATTLE_MODES_SCHEMA');
}

export async function fetchBattleProfile(): Promise<BattleProfile> {
  const headers = await buildIdentityHeaders();
  const raw = await apiClient.get<unknown>('/api/battles/profile', { headers });
  const parsed = parseOrThrow(battleProfileSchema, raw, 'INVALID_BATTLE_PROFILE_SCHEMA');
  rememberGuestToken(parsed.guestToken);
  return parsed;
}

export async function fetchArenaLanguages(): Promise<{
  sandboxConfigured: boolean;
  languages: ArenaLanguage[];
}> {
  const raw = await apiClient.get<unknown>('/api/battles/v2/languages', {
    skipAuth: true,
    skipAuthRefresh: true,
  });
  return parseOrThrow(arenaLanguagesResponseSchema, raw, 'INVALID_ARENA_LANGUAGES_SCHEMA');
}

export async function startBattleSession(input: {
  mode: CanonicalBattleMode;
  count: number;
  difficulty: string;
  sessionType: SessionType;
}): Promise<BattleSessionResponse> {
  const headers = await buildIdentityHeaders();
  const raw = await apiClient.post<unknown>('/api/battles/sessions', input, { headers });
  const parsed = parseOrThrow(battleSessionResponseSchema, raw, 'INVALID_SESSION_START_SCHEMA');
  rememberGuestToken(parsed.guestToken);
  return parsed;
}

export async function runSessionSampleTests(
  sessionId: string,
  questionId: string,
  code: string
): Promise<BattleSampleResult> {
  const headers = await buildIdentityHeaders();
  const raw = await apiClient.post<unknown>(
    `/api/battles/sessions/${encodeURIComponent(sessionId)}/run`,
    { questionId, code },
    { headers }
  );
  return parseOrThrow(battleSampleResultSchema, raw, 'INVALID_SAMPLE_RESULT_SCHEMA');
}

export async function requestSessionHint(
  sessionId: string,
  questionId: string
): Promise<{ hint: string }> {
  const headers = await buildIdentityHeaders();
  const raw = await apiClient.post<unknown>(
    `/api/battles/sessions/${encodeURIComponent(sessionId)}/hint`,
    { questionId },
    { headers }
  );
  return parseOrThrow(z.object({ hint: z.string() }), raw, 'INVALID_HINT_SCHEMA');
}

export async function submitSessionAnswer(
  sessionId: string,
  payload: { questionId: string; answer: unknown; hintUsed: boolean; skipped?: boolean }
): Promise<BattleSubmitResponse> {
  const headers = await buildIdentityHeaders();
  const raw = await apiClient.post<unknown>(
    `/api/battles/sessions/${encodeURIComponent(sessionId)}/submit`,
    payload,
    { headers }
  );
  return parseOrThrow(battleSubmitResponseSchema, raw, 'INVALID_SUBMIT_SCHEMA');
}

export async function finishSession(sessionId: string): Promise<BattleFinishResponse> {
  const headers = await buildIdentityHeaders();
  const raw = await apiClient.post<unknown>(
    `/api/battles/sessions/${encodeURIComponent(sessionId)}/finish`,
    {},
    { headers }
  );
  return parseOrThrow(battleFinishResponseSchema, raw, 'INVALID_FINISH_SCHEMA');
}

export async function startAdaptiveMatch(input: {
  mode: 'coding' | 'debug' | 'frontend_sql' | 'ctf';
  matchType: 'practice' | 'ranked';
  durationSec?: number;
  language?: string;
}): Promise<V2MatchStartResponse> {
  const headers = await buildIdentityHeaders();
  const raw = await apiClient.post<unknown>('/api/battles/v2/matches/start', input, { headers });
  const parsed = parseOrThrow(v2MatchStartResponseSchema, raw, 'INVALID_V2_START_SCHEMA');
  rememberGuestToken(parsed.guestToken);
  return parsed;
}

export async function submitAdaptiveMatch(
  matchId: string,
  payload: { sourceCode?: string; language?: string; sql?: string }
): Promise<V2MatchSubmitResponse> {
  const headers = await buildIdentityHeaders();
  const raw = await apiClient.post<unknown>(
    `/api/battles/v2/matches/${encodeURIComponent(matchId)}/submit`,
    payload,
    { headers }
  );
  return parseOrThrow(v2MatchSubmitResponseSchema, raw, 'INVALID_V2_SUBMIT_SCHEMA');
}

export async function startCtfLab(input: {
  matchType: 'practice' | 'ranked';
  problemId?: string;
}): Promise<CtfStartResponse> {
  const headers = await buildIdentityHeaders();
  const raw = await apiClient.post<unknown>('/api/battles/v2/ctf/start', input, { headers });
  const parsed = parseOrThrow(ctfStartResponseSchema, raw, 'INVALID_CTF_START_SCHEMA');
  rememberGuestToken(parsed.guestToken);
  return parsed;
}

export async function execCtfLabCommand(instanceId: string, command: string) {
  const headers = await buildIdentityHeaders();
  const raw = await apiClient.post<unknown>(
    `/api/battles/v2/ctf/${encodeURIComponent(instanceId)}/exec`,
    { command },
    { headers }
  );
  return parseOrThrow(ctfExecResponseSchema, raw, 'INVALID_CTF_EXEC_SCHEMA');
}

export async function submitCtfLabFlag(instanceId: string, flag: string): Promise<CtfFlagResponse> {
  const headers = await buildIdentityHeaders();
  const raw = await apiClient.post<unknown>(
    `/api/battles/v2/ctf/${encodeURIComponent(instanceId)}/submit-flag`,
    { flag },
    { headers }
  );
  return parseOrThrow(ctfFlagResponseSchema, raw, 'INVALID_CTF_FLAG_SCHEMA');
}

export async function stopCtfLab(instanceId: string): Promise<void> {
  const headers = await buildIdentityHeaders();
  await apiClient.post<unknown>(
    `/api/battles/v2/ctf/${encodeURIComponent(instanceId)}/stop`,
    {},
    { headers }
  );
}
