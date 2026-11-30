/**
 * Pure, unit-testable v1.0.5 Offline Game Mode helpers (TDM / Sniper Only / FFA)
 * and FFA target selection logic. ZERO React/DOM/Three.js dependencies.
 */

export type OfflineGameMode = 'tdm' | 'sniper' | 'ffa';

export interface OfflineGameModeMeta {
  readonly id: OfflineGameMode;
  readonly labelFa: string;
  readonly shortFa: string;
  readonly descFa: string;
  readonly tone: 'teal' | 'sky' | 'amber';
}

export const OFFLINE_GAME_MODE_STORAGE_KEY = 'bodycam_offline_game_mode_v1';

export const OFFLINE_GAME_MODE_CYCLE: readonly OfflineGameMode[] = ['tdm', 'sniper', 'ffa'];

const OFFLINE_GAME_MODE_META_MAP: Record<OfflineGameMode, OfflineGameModeMeta> = {
  tdm: {
    id: 'tdm',
    labelFa: 'تیم دث‌مچ (TDM)',
    shortFa: 'تیم دث‌مچ',
    descFa: 'نبرد تیمی معمولی با بات‌ها',
    tone: 'teal',
  },
  sniper: {
    id: 'sniper',
    labelFa: 'فقط اسنایپر (Sniper Only)',
    shortFa: 'فقط اسنایپر',
    descFa: 'بازیکن و بات‌ها فقط با اسنایپر',
    tone: 'sky',
  },
  ffa: {
    id: 'ffa',
    labelFa: 'همه علیه همه (FFA)',
    shortFa: 'همه علیه همه',
    descFa: 'همه بات‌ها دشمن و هر کس برای خودش',
    tone: 'amber',
  },
};

export function normalizeOfflineGameMode(raw: unknown): OfflineGameMode {
  if (raw === 'sniper' || raw === 'ffa' || raw === 'tdm') return raw;
  return 'tdm';
}

export function getNextOfflineGameMode(current: OfflineGameMode): OfflineGameMode {
  const idx = OFFLINE_GAME_MODE_CYCLE.indexOf(current);
  if (idx < 0) return 'tdm';
  return OFFLINE_GAME_MODE_CYCLE[(idx + 1) % OFFLINE_GAME_MODE_CYCLE.length];
}

export function getOfflineGameModeMeta(mode: OfflineGameMode): OfflineGameModeMeta {
  return OFFLINE_GAME_MODE_META_MAP[mode] ?? OFFLINE_GAME_MODE_META_MAP.tdm;
}

export function loadOfflineGameMode(
  storage?: Pick<Storage, 'getItem'> | null
): OfflineGameMode {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    if (!store) return 'tdm';
    return normalizeOfflineGameMode(store.getItem(OFFLINE_GAME_MODE_STORAGE_KEY));
  } catch {
    return 'tdm';
  }
}

export function saveOfflineGameMode(
  mode: OfflineGameMode,
  storage?: Pick<Storage, 'setItem'> | null
): void {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    if (store) {
      store.setItem(OFFLINE_GAME_MODE_STORAGE_KEY, normalizeOfflineGameMode(mode));
    }
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function resolveOfflineModeWeaponIndices(
  mode: OfflineGameMode,
  loadoutWeaponIndices: readonly number[],
  sniperWeaponIndex: number
): number[] {
  if (mode === 'sniper' && sniperWeaponIndex >= 0) {
    return [sniperWeaponIndex];
  }
  return loadoutWeaponIndices.length > 0 ? [...loadoutWeaponIndices] : [0, 2, 5];
}

export interface OfflineBotModeProfile {
  forceSniperBot: boolean;
  friendlyFireBetweenBots: boolean;
  dmgMult: number;
  fireIntervalMult: number;
  bulletSpeedMult: number;
  desiredRangeMult: number;
  displayNameFa: string | null;
}

export function resolveOfflineBotModeProfile(mode: OfflineGameMode): OfflineBotModeProfile {
  if (mode === 'sniper') {
    return {
      forceSniperBot: true,
      friendlyFireBetweenBots: false,
      dmgMult: 1.85,
      fireIntervalMult: 1.45,
      bulletSpeedMult: 1.65,
      desiredRangeMult: 1.45,
      displayNameFa: 'تک‌تیرانداز (AWM)',
    };
  }
  if (mode === 'ffa') {
    return {
      forceSniperBot: false,
      friendlyFireBetweenBots: true,
      dmgMult: 1.0,
      fireIntervalMult: 1.0,
      bulletSpeedMult: 1.0,
      desiredRangeMult: 1.0,
      displayNameFa: null,
    };
  }
  return {
    forceSniperBot: false,
    friendlyFireBetweenBots: false,
    dmgMult: 1.0,
    fireIntervalMult: 1.0,
    bulletSpeedMult: 1.0,
    desiredRangeMult: 1.0,
    displayNameFa: null,
  };
}

export interface FfaBotCandidate {
  alive: boolean;
  x: number;
  z: number;
}

export type FfaTargetSelection =
  | { kind: 'player'; distSq: number }
  | { kind: 'bot'; index: number; distSq: number };

/**
 * Selects the nearest live opponent (either the human player or another alive bot)
 * for Free-For-All offline combat.
 */
export function selectNearestFfaTarget(
  selfIdx: number,
  selfX: number,
  selfZ: number,
  playerX: number,
  playerZ: number,
  playerAlive: boolean,
  bots: readonly FfaBotCandidate[]
): FfaTargetSelection {
  let best: FfaTargetSelection = {
    kind: 'player',
    distSq: playerAlive
      ? (playerX - selfX) * (playerX - selfX) + (playerZ - selfZ) * (playerZ - selfZ)
      : Number.POSITIVE_INFINITY,
  };

  for (let j = 0; j < bots.length; j += 1) {
    if (j === selfIdx) continue;
    const other = bots[j];
    if (!other || !other.alive) continue;
    const dx = other.x - selfX;
    const dz = other.z - selfZ;
    const d2 = dx * dx + dz * dz;
    if (d2 < best.distSq) {
      best = { kind: 'bot', index: j, distSq: d2 };
    }
  }

  return best;
}
