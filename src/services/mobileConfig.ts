import { z } from 'zod';

import { apiClient, ApiClientError } from '@/lib/apiClient';

export const mobileFeaturesSchema = z.object({
  mobileAuth: z.boolean(),
  twoFactorAuth: z.boolean(),
  codingBattles: z.boolean(),
  debugBattles: z.boolean(),
  frontendSqlBattles: z.boolean(),
  ctfBattles: z.boolean(),
  communityV2: z.boolean(),
  pdfBooks: z.boolean(),
});

export const mobileConfigSchema = z.object({
  apiVersion: z.string().min(1),
  minAppVersion: z.string().min(1),
  latestAppVersion: z.string().min(1),
  features: mobileFeaturesSchema,
});

export type MobileFeatures = z.infer<typeof mobileFeaturesSchema>;
export type MobileConfig = z.infer<typeof mobileConfigSchema>;

export const MOBILE_CONFIG_QUERY_KEY = ['mobile', 'config'] as const;

export async function fetchMobileConfig(): Promise<MobileConfig> {
  const raw = await apiClient.get<unknown>('/api/mobile/config', {
    skipAuth: true,
    skipAuthRefresh: true,
  });

  const parsed = mobileConfigSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiClientError(
      502,
      'INVALID_CONFIG_SCHEMA',
      'Received an unexpected configuration format from the server.'
    );
  }

  return parsed.data;
}
