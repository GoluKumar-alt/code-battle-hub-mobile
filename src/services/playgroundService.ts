import { z } from 'zod';

import { apiClient, ApiClientError } from '@/lib/apiClient';

export const runtimeFileSchema = z.object({
  name: z.string(),
  content: z.string(),
});

export const runtimeSpecSchema = z.object({
  label: z.string(),
  mode: z.enum(['remote', 'iframe']),
  version: z.string().optional(),
  defaultFile: z.string(),
  starterFiles: z.array(runtimeFileSchema).default([]),
});

export type RuntimeSpec = z.infer<typeof runtimeSpecSchema>;
export type PlaygroundRuntimesMap = Record<string, RuntimeSpec>;

export const playgroundExecuteResultSchema = z.object({
  stdout: z.string().default(''),
  stderr: z.string().default(''),
  exitCode: z.number().default(0),
  timedOut: z.boolean().default(false),
  stage: z.string().default('run'),
  elapsedMs: z.number().default(0),
});

export type PlaygroundExecuteResult = z.infer<typeof playgroundExecuteResultSchema>;

export const PLAYGROUND_RUNTIMES_KEY = ['playground', 'runtimes'] as const;

export async function fetchPlaygroundRuntimes(): Promise<PlaygroundRuntimesMap> {
  const raw = await apiClient.get<unknown>('/api/playground/runtimes', {
    skipAuth: true,
    skipAuthRefresh: true,
  });
  const parsed = z.record(z.string(), runtimeSpecSchema).safeParse(raw);
  if (!parsed.success) {
    throw new ApiClientError(
      502,
      'INVALID_RUNTIMES_SCHEMA',
      'Received an unexpected runtime catalog from the Playground.'
    );
  }
  return parsed.data;
}

export async function executePlaygroundCode(input: {
  language: string;
  files: Array<{ name: string; content: string }>;
  stdin?: string;
}): Promise<PlaygroundExecuteResult> {
  const raw = await apiClient.post<unknown>(
    '/api/playground/execute',
    {
      language: input.language,
      files: input.files,
      stdin: input.stdin ?? '',
    },
    {
      timeoutMs: 25_000,
    }
  );
  const parsed = playgroundExecuteResultSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiClientError(
      502,
      'INVALID_EXECUTE_SCHEMA',
      'Received an unexpected execution output format.'
    );
  }
  return parsed.data;
}
