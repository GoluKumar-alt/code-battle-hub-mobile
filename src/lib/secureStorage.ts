import * as SecureStore from 'expo-secure-store';

const ACCESS_TOKEN_KEY = 'cbh.auth.accessToken';
const REFRESH_TOKEN_KEY = 'cbh.auth.refreshToken';

export interface AuthTokens {
  accessToken: string | null;
  refreshToken: string | null;
}

// Memory-only fallback strictly for platforms without hardware keystore support (e.g., web preview).
// Credentials are never written to AsyncStorage or localStorage.
let memoryFallback: AuthTokens = {
  accessToken: null,
  refreshToken: null,
};

let secureStoreAvailablePromise: Promise<boolean> | null = null;

async function isSecureStoreAvailable(): Promise<boolean> {
  if (!secureStoreAvailablePromise) {
    secureStoreAvailablePromise = SecureStore.isAvailableAsync().catch(() => false);
  }
  return secureStoreAvailablePromise;
}

export async function getTokens(): Promise<AuthTokens> {
  if (!(await isSecureStoreAvailable())) {
    return { ...memoryFallback };
  }

  const [accessToken, refreshToken] = await Promise.all([
    SecureStore.getItemAsync(ACCESS_TOKEN_KEY),
    SecureStore.getItemAsync(REFRESH_TOKEN_KEY),
  ]);

  return {
    accessToken,
    refreshToken,
  };
}

export async function setTokens(tokens: {
  accessToken: string;
  refreshToken: string;
}): Promise<void> {
  if (!(await isSecureStoreAvailable())) {
    memoryFallback = {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
    return;
  }

  await Promise.all([
    SecureStore.setItemAsync(ACCESS_TOKEN_KEY, tokens.accessToken, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    }),
    SecureStore.setItemAsync(REFRESH_TOKEN_KEY, tokens.refreshToken, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    }),
  ]);
}

export async function clearTokens(): Promise<void> {
  memoryFallback = {
    accessToken: null,
    refreshToken: null,
  };

  if (!(await isSecureStoreAvailable())) {
    return;
  }

  await Promise.all([
    SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY),
    SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY),
  ]);
}
