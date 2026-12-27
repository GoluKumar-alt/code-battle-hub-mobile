import AsyncStorage from '@react-native-async-storage/async-storage';

const DRAFT_PREFIX = 'cbh_draft:';

function assertSafeDraftKey(key: string): string {
  const clean = key.trim();
  if (!clean.startsWith(DRAFT_PREFIX)) {
    throw new Error('Draft storage keys must be namespaced with cbh_draft:.');
  }
  return clean;
}

export function buildPlaygroundDraftKey(language: string): string {
  return `${DRAFT_PREFIX}playground:${language.trim().toLowerCase()}`;
}

export function buildBattleDraftKey(scope: string, challengeId: string, language?: string): string {
  const langSuffix = language ? `:${language.trim().toLowerCase()}` : '';
  return `${DRAFT_PREFIX}battle:${scope}:${challengeId}${langSuffix}`;
}

/**
 * Loads a non-sensitive code draft from AsyncStorage.
 * Auth tokens and user secrets must never be passed to this helper.
 */
export async function loadDraft(key: string): Promise<string | null> {
  try {
    const safeKey = assertSafeDraftKey(key);
    return await AsyncStorage.getItem(safeKey);
  } catch {
    return null;
  }
}

export async function saveDraft(key: string, content: string): Promise<void> {
  try {
    const safeKey = assertSafeDraftKey(key);
    await AsyncStorage.setItem(safeKey, content);
  } catch {
    // Draft autosave is best-effort and must never interrupt coding flow.
  }
}

export async function clearDraft(key: string): Promise<void> {
  try {
    const safeKey = assertSafeDraftKey(key);
    await AsyncStorage.removeItem(safeKey);
  } catch {
    // Ignore storage cleanup errors.
  }
}
