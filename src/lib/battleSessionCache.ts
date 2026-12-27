import type {
  BattleSessionResponse,
  CanonicalBattleMode,
  CtfStartResponse,
  V2MatchStartResponse,
} from '@/services/battleService';

export type ActiveBattlePayload =
  | {
      kind: 'session';
      mode: CanonicalBattleMode;
      data: BattleSessionResponse;
    }
  | {
      kind: 'adaptive';
      mode: CanonicalBattleMode;
      data: V2MatchStartResponse;
    }
  | {
      kind: 'ctf';
      mode: CanonicalBattleMode;
      data: CtfStartResponse;
    };

let currentPayload: ActiveBattlePayload | null = null;

export function setActiveBattlePayload(payload: ActiveBattlePayload): void {
  currentPayload = payload;
}

export function getActiveBattlePayload(): ActiveBattlePayload | null {
  return currentPayload;
}

export function clearActiveBattlePayload(): void {
  currentPayload = null;
}
