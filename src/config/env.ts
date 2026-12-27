import { z } from 'zod';

const DEFAULT_API_BASE_URL = 'https://code-battle-hub.onrender.com';

function stripTrailingSlashes(url: string): string {
  return url.replace(/\/+$/, '');
}

const apiBaseUrlSchema = z
  .string()
  .trim()
  .transform((value) => (value.length === 0 ? DEFAULT_API_BASE_URL : stripTrailingSlashes(value)))
  .refine(
    (value) => {
      try {
        const parsed = new URL(value);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
      } catch {
        return false;
      }
    },
    { message: 'EXPO_PUBLIC_API_BASE_URL must be a valid http(s) URL.' }
  );

const envSchema = z.object({
  apiBaseUrl: apiBaseUrlSchema,
});

// Literal property access is required so Metro statically inlines EXPO_PUBLIC_* variables.
const rawApiBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL ?? '';

const parsedEnv = envSchema.safeParse({
  apiBaseUrl: rawApiBaseUrl,
});

if (!parsedEnv.success) {
  throw new Error(
    `Invalid mobile environment configuration: ${parsedEnv.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ')}`
  );
}

export const env = Object.freeze({
  apiBaseUrl: parsedEnv.data.apiBaseUrl,
});

export type AppEnv = typeof env;
