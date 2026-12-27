import { env } from '@/config/env';

import { clearTokens, getTokens, setTokens } from './secureStorage';

const DEFAULT_TIMEOUT_MS = 15_000;
const REFRESH_ENDPOINT = '/api/mobile/auth/refresh';
// Internal HTTP identifier strictly for backend botGuard & Active Devices parsing.
// Never display this string as the app name in UI.
const INTERNAL_USER_AGENT = 'CodeBattleHub-Mobile/1.0.0';

export interface MobileApiEnvelope<T> {
  ok: boolean;
  data: T | null;
  error: {
    code: string;
    message: string;
  } | null;
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
  }
}

export interface RequestOptions extends Omit<RequestInit, 'headers' | 'signal'> {
  headers?: Record<string, string>;
  timeoutMs?: number;
  skipAuth?: boolean;
  skipAuthRefresh?: boolean;
}

type UnauthorizedHandler = () => void;

let unauthorizedHandler: UnauthorizedHandler | null = null;
let refreshPromise: Promise<string | null> | null = null;

export function setOnUnauthorized(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler;
}

function resolveUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${env.apiBaseUrl}${normalizedPath}`;
}

function isEnvelope(value: unknown): value is MobileApiEnvelope<unknown> {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return typeof record.ok === 'boolean' && 'data' in record && 'error' in record;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new ApiClientError(
        408,
        'REQUEST_TIMEOUT',
        'Request timed out after 15 seconds. Please try again.'
      );
    }
    throw new ApiClientError(
      0,
      'NETWORK_ERROR',
      error instanceof Error && error.message
        ? error.message
        : 'Unable to reach the server. Check your connection.'
    );
  } finally {
    clearTimeout(timeoutId);
  }
}

async function parseResponseBody(response: Response): Promise<unknown> {
  const contentType = response.headers.get('content-type') ?? '';
  if (response.status === 204) {
    return null;
  }
  const text = await response.text();
  if (!text) {
    return null;
  }
  if (contentType.includes('application/json') || text.startsWith('{') || text.startsWith('[')) {
    try {
      return JSON.parse(text) as unknown;
    } catch {
      throw new ApiClientError(
        response.status,
        'INVALID_JSON',
        'Received an invalid JSON response from the server.'
      );
    }
  }
  return text;
}

function extractError(status: number, body: unknown): ApiClientError {
  if (isEnvelope(body) && body.error) {
    return new ApiClientError(
      status,
      body.error.code || 'API_ERROR',
      body.error.message || `Request failed with status ${status}.`
    );
  }

  if (typeof body === 'object' && body !== null) {
    const record = body as Record<string, unknown>;
    const code = typeof record.code === 'string' ? record.code : 'API_ERROR';
    const message =
      typeof record.message === 'string'
        ? record.message
        : typeof record.error === 'string'
          ? record.error
          : `Request failed with status ${status}.`;
    return new ApiClientError(status, code, message);
  }

  return new ApiClientError(status, 'API_ERROR', `Request failed with status ${status}.`);
}

async function performTokenRefresh(): Promise<string | null> {
  const { refreshToken } = await getTokens();
  if (!refreshToken) {
    await clearTokens();
    unauthorizedHandler?.();
    return null;
  }

  try {
    const response = await fetchWithTimeout(
      resolveUrl(REFRESH_ENDPOINT),
      {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'User-Agent': INTERNAL_USER_AGENT,
        },
        body: JSON.stringify({ refreshToken }),
      },
      DEFAULT_TIMEOUT_MS
    );

    const body = await parseResponseBody(response);
    if (!response.ok || !isEnvelope(body) || !body.ok || !body.data) {
      await clearTokens();
      unauthorizedHandler?.();
      return null;
    }

    const payload = body.data as Record<string, unknown>;
    const nextAccessToken = payload.accessToken;
    const nextRefreshToken = payload.refreshToken;

    if (typeof nextAccessToken !== 'string' || typeof nextRefreshToken !== 'string') {
      await clearTokens();
      unauthorizedHandler?.();
      return null;
    }

    await setTokens({
      accessToken: nextAccessToken,
      refreshToken: nextRefreshToken,
    });

    return nextAccessToken;
  } catch {
    await clearTokens();
    unauthorizedHandler?.();
    return null;
  }
}

/**
 * Single-flight refresh mutex: concurrent 401 responses await the exact same refresh call.
 */
function refreshAccessTokenSingleFlight(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = performTokenRefresh().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

async function executeRequest<T>(
  path: string,
  options: RequestOptions,
  hasRetriedAfterRefresh: boolean
): Promise<T> {
  const {
    headers: customHeaders,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    skipAuth = false,
    skipAuthRefresh = false,
    ...fetchInit
  } = options;

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'User-Agent': INTERNAL_USER_AGENT,
    ...customHeaders,
  };

  if (!skipAuth && !headers.Authorization) {
    const { accessToken } = await getTokens();
    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }
  }

  const response = await fetchWithTimeout(
    resolveUrl(path),
    {
      ...fetchInit,
      headers,
    },
    timeoutMs
  );

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const isRefreshEndpoint = normalizedPath.startsWith(REFRESH_ENDPOINT);

  if (
    response.status === 401 &&
    !skipAuth &&
    !skipAuthRefresh &&
    !isRefreshEndpoint &&
    !hasRetriedAfterRefresh
  ) {
    const refreshedToken = await refreshAccessTokenSingleFlight();
    if (refreshedToken) {
      return executeRequest<T>(
        path,
        {
          ...options,
          headers: {
            ...customHeaders,
            Authorization: `Bearer ${refreshedToken}`,
          },
        },
        true
      );
    }
  }

  const body = await parseResponseBody(response);

  if (!response.ok) {
    throw extractError(response.status, body);
  }

  if (isEnvelope(body)) {
    if (!body.ok) {
      throw extractError(response.status, body);
    }
    return body.data as T;
  }

  return body as T;
}

export const apiClient = {
  request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    return executeRequest<T>(path, options, false);
  },

  get<T>(path: string, options: Omit<RequestOptions, 'method' | 'body'> = {}): Promise<T> {
    return executeRequest<T>(path, { ...options, method: 'GET' }, false);
  },

  post<T>(
    path: string,
    payload?: unknown,
    options: Omit<RequestOptions, 'method' | 'body'> = {}
  ): Promise<T> {
    return executeRequest<T>(
      path,
      {
        ...options,
        method: 'POST',
        body: payload === undefined ? undefined : JSON.stringify(payload),
      },
      false
    );
  },

  delete<T>(path: string, options: Omit<RequestOptions, 'method' | 'body'> = {}): Promise<T> {
    return executeRequest<T>(path, { ...options, method: 'DELETE' }, false);
  },
};
