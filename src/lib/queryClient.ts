import { QueryClient } from '@tanstack/react-query';

import { ApiClientError } from './apiClient';

const NON_RETRYABLE_STATUS_CODES = new Set([401, 403, 404]);

export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiClientError && NON_RETRYABLE_STATUS_CODES.has(error.status)) {
    return false;
  }
  return failureCount < 2;
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 5 * 60_000,
      retry: shouldRetryQuery,
      refetchOnReconnect: true,
    },
    mutations: {
      retry: false,
    },
  },
});
