import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';

import { env } from '@/config/env';

type NitroGoogleSignInModule = typeof import('react-native-nitro-google-signin');

let cachedModule: NitroGoogleSignInModule | null | undefined;
let configuredClientId: string | null = null;

function isExpoGoRuntime(): boolean {
  return Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
}

function loadNitroGoogleModule(): NitroGoogleSignInModule | null {
  if (cachedModule !== undefined) {
    return cachedModule;
  }

  if (Platform.OS === 'web' || isExpoGoRuntime()) {
    cachedModule = null;
    return null;
  }

  try {
    // Lazy require avoids crashing at import time inside Expo Go / Web where NitroModules are absent.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('react-native-nitro-google-signin') as NitroGoogleSignInModule;
    cachedModule = mod && mod.GoogleOneTapSignIn ? mod : null;
  } catch {
    cachedModule = null;
  }

  return cachedModule;
}

export function isNativeGoogleSignInAvailable(): boolean {
  return loadNitroGoogleModule() !== null;
}

export function getGoogleSignInUnavailableMessage(): string {
  if (Platform.OS === 'web') {
    return 'Native Google Sign-In is available in the Android app. Please use username or email sign-in here.';
  }
  return 'Google Sign-In requires the standalone Android app build. Please use username or email sign-in while testing in Expo Go.';
}

export type NativeGoogleAuthOutcome =
  | { status: 'success'; idToken: string }
  | { status: 'cancelled' };

function ensureConfigured(mod: NitroGoogleSignInModule): string {
  const webClientId = env.googleWebClientId;
  if (!webClientId) {
    throw new Error('Google Sign-In is not configured. Missing EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID.');
  }
  if (configuredClientId !== webClientId) {
    mod.GoogleOneTapSignIn.configure({ webClientId });
    configuredClientId = webClientId;
  }
  return webClientId;
}

export async function signInWithGoogleNative(): Promise<NativeGoogleAuthOutcome> {
  const mod = loadNitroGoogleModule();
  if (!mod) {
    throw new Error(getGoogleSignInUnavailableMessage());
  }

  ensureConfigured(mod);

  const {
    GoogleOneTapSignIn,
    isCancelledResponse,
    isNoSavedCredentialFoundResponse,
    isSuccessResponse,
    isErrorWithCode,
    statusCodes,
  } = mod;

  try {
    await GoogleOneTapSignIn.checkPlayServices();

    let response = await GoogleOneTapSignIn.signIn();
    if (isNoSavedCredentialFoundResponse(response)) {
      response = await GoogleOneTapSignIn.presentExplicitSignIn();
    }

    if (isCancelledResponse(response)) {
      return { status: 'cancelled' };
    }

    if (isSuccessResponse(response) && response.data.idToken) {
      return { status: 'success', idToken: response.data.idToken };
    }

    throw new Error('Google Sign-In did not return an ID token. Please try again.');
  } catch (error) {
    if (isErrorWithCode(error)) {
      if (error.code === statusCodes.SIGN_IN_CANCELLED) {
        return { status: 'cancelled' };
      }
      if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        throw new Error('Google Play Services is unavailable or needs an update on this device.');
      }
      if (error.code === statusCodes.DEVELOPER_ERROR) {
        throw new Error('Google Sign-In configuration error. Please contact support or use email sign-in.');
      }
    }
    throw error;
  }
}

export async function signOutGoogleNativeQuietly(): Promise<void> {
  const mod = loadNitroGoogleModule();
  if (!mod) {
    return;
  }

  try {
    if (env.googleWebClientId && configuredClientId !== env.googleWebClientId) {
      mod.GoogleOneTapSignIn.configure({ webClientId: env.googleWebClientId });
      configuredClientId = env.googleWebClientId;
    }
    await mod.GoogleOneTapSignIn.signOut();
  } catch {
    // Best-effort native sign-out; never block local app logout.
  }
}
