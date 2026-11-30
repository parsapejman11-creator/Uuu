/**
 * Pure, unit-testable state and rules for the hidden Christmas Event & Rewards
 * (strictly gated behind admin theme-christmas unlocked via parsa343501)
 * plus the 60fps Christmas Frostbite Bodycam Lens opacity calculator.
 *
 * ZERO React imports, ZERO DOM side-effects required for core logic.
 */

export const EPIC_M249_SAKURA_ID = 'm249_sakura_crimson';
export const EPIC_M249_SAKURA_IMAGE_URL = './assets/aistudio/HXXFTxgW0AA1hWz_ba940284.jpg';
export const EPIC_M249_SAKURA_CRIMSON_HEX = '#7a2233';
export const EPIC_M249_SAKURA_PINK_HEX = '#f4a4b8';

export type ChristmasEventMissionId = 'bell_headshots' | 'snowman_pop' | 'christmas_win';
export type ChristmasEventMetricType = 'headshot' | 'snowman_pop' | 'match_win';

export interface ChristmasEventMissionConfig {
  readonly id: ChristmasEventMissionId;
  readonly metric: ChristmasEventMetricType;
  readonly titleFa: string;
  readonly descFa: string;
  readonly target: number;
  readonly rewardSpins: number;
}

export interface ChristmasEventState {
  version: 1;
  progress: Record<ChristmasEventMissionId, number>;
  claimedMissions: Record<ChristmasEventMissionId, boolean>;
  grandRewardClaimed: boolean;
}

export interface ChristmasEventMissionView {
  id: ChristmasEventMissionId;
  titleFa: string;
  descFa: string;
  current: number;
  target: number;
  pct: number;
  rewardSpins: number;
  completed: boolean;
  claimed: boolean;
  canClaim: boolean;
}

export interface ChristmasEventViewSummary {
  missions: ChristmasEventMissionView[];
  completedCount: number;
  totalCount: number;
  claimableMissionCount: number;
  grandRewardUnlocked: boolean;
  grandRewardClaimed: boolean;
  canClaimGrandReward: boolean;
}

export const CHRISTMAS_EVENT_STORAGE_KEY = 'bodycam_christmas_event_v1';
export const CHRISTMAS_EVENT_GRAND_REWARD_MIN_MISSIONS = 1;

export const CHRISTMAS_EVENT_MISSIONS: readonly ChristmasEventMissionConfig[] = Object.freeze([
  {
    id: 'bell_headshots',
    metric: 'headshot',
    titleFa: 'هدشات زنگوله‌ای',
    descFa: '۳ دشمن را با هدشات زمستانی از پای درآورید',
    target: 3,
    rewardSpins: 1,
  },
  {
    id: 'snowman_pop',
    metric: 'snowman_pop',
    titleFa: 'ترکاندن آدم‌برفی',
    descFa: '۳ آدم‌برفی در نقشه‌های برفی را با تیراندازی بترکانید',
    target: 3,
    rewardSpins: 1,
  },
  {
    id: 'christmas_win',
    metric: 'match_win',
    titleFa: 'پیروزی در نبرد کریسمس',
    descFa: 'در ۱ مسابقه آفلاین یا آنلاین پیروز شوید',
    target: 1,
    rewardSpins: 1,
  },
]);

export function createFreshChristmasEventState(): ChristmasEventState {
  return {
    version: 1,
    progress: {
      bell_headshots: 0,
      snowman_pop: 0,
      christmas_win: 0,
    },
    claimedMissions: {
      bell_headshots: false,
      snowman_pop: false,
      christmas_win: false,
    },
    grandRewardClaimed: false,
  };
}

export function sanitizeChristmasEventState(raw: unknown): ChristmasEventState {
  const fresh = createFreshChristmasEventState();
  if (!raw || typeof raw !== 'object') return fresh;
  const obj = raw as Record<string, unknown>;
  const rawProgress =
    obj.progress && typeof obj.progress === 'object'
      ? (obj.progress as Record<string, unknown>)
      : {};
  const rawClaimed =
    obj.claimedMissions && typeof obj.claimedMissions === 'object'
      ? (obj.claimedMissions as Record<string, unknown>)
      : {};

  for (const m of CHRISTMAS_EVENT_MISSIONS) {
    const v = rawProgress[m.id];
    const n = typeof v === 'number' && Number.isFinite(v) ? Math.floor(v) : 0;
    fresh.progress[m.id] = Math.max(0, Math.min(m.target, n));
    fresh.claimedMissions[m.id] =
      rawClaimed[m.id] === true && fresh.progress[m.id] >= m.target;
  }

  fresh.grandRewardClaimed = obj.grandRewardClaimed === true;
  return fresh;
}

export function loadChristmasEventState(
  storage?: Pick<Storage, 'getItem'> | null
): ChristmasEventState {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    if (!store) return createFreshChristmasEventState();
    const raw = store.getItem(CHRISTMAS_EVENT_STORAGE_KEY);
    if (!raw) return createFreshChristmasEventState();
    return sanitizeChristmasEventState(JSON.parse(raw));
  } catch {
    return createFreshChristmasEventState();
  }
}

export function saveChristmasEventState(
  state: ChristmasEventState,
  storage?: Pick<Storage, 'setItem'> | null
): void {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    if (store) {
      store.setItem(CHRISTMAS_EVENT_STORAGE_KEY, JSON.stringify(sanitizeChristmasEventState(state)));
    }
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function recordChristmasEventProgress(
  state: ChristmasEventState,
  metric: ChristmasEventMetricType,
  amount = 1
): { state: ChristmasEventState; changed: boolean } {
  const safe = sanitizeChristmasEventState(state);
  const delta = Number.isFinite(amount) ? Math.max(0, Math.floor(amount)) : 0;
  if (delta <= 0) return { state: safe, changed: false };

  let changed = false;
  const nextProgress = { ...safe.progress };
  for (const m of CHRISTMAS_EVENT_MISSIONS) {
    if (m.metric !== metric) continue;
    const prev = nextProgress[m.id] ?? 0;
    const next = Math.min(m.target, prev + delta);
    if (next !== prev) {
      nextProgress[m.id] = next;
      changed = true;
    }
  }
  if (!changed) return { state: safe, changed: false };

  return {
    state: {
      ...safe,
      progress: nextProgress,
    },
    changed: true,
  };
}

export function claimChristmasEventMission(
  state: ChristmasEventState,
  missionId: ChristmasEventMissionId
): { state: ChristmasEventState; grantedSpins: number } {
  const safe = sanitizeChristmasEventState(state);
  const mission = CHRISTMAS_EVENT_MISSIONS.find((m) => m.id === missionId);
  if (!mission) return { state: safe, grantedSpins: 0 };
  if ((safe.progress[missionId] ?? 0) < mission.target || safe.claimedMissions[missionId]) {
    return { state: safe, grantedSpins: 0 };
  }
  return {
    state: {
      ...safe,
      claimedMissions: {
        ...safe.claimedMissions,
        [missionId]: true,
      },
    },
    grantedSpins: mission.rewardSpins,
  };
}

export function claimChristmasGrandReward(
  state: ChristmasEventState,
  options?: { allowAdminPreviewClaim?: boolean }
): { state: ChristmasEventState; grantedSkinId: string | null } {
  const safe = sanitizeChristmasEventState(state);
  if (safe.grandRewardClaimed) {
    return { state: safe, grantedSkinId: null };
  }
  const view = getChristmasEventView(safe);
  const eligible = view.grandRewardUnlocked || options?.allowAdminPreviewClaim === true;
  if (!eligible) {
    return { state: safe, grantedSkinId: null };
  }
  return {
    state: {
      ...safe,
      grandRewardClaimed: true,
    },
    grantedSkinId: EPIC_M249_SAKURA_ID,
  };
}

export function getChristmasEventView(
  state: ChristmasEventState,
  ownedIds?: readonly string[]
): ChristmasEventViewSummary {
  const safe = sanitizeChristmasEventState(state);
  let completedCount = 0;
  let claimableMissionCount = 0;

  const missions: ChristmasEventMissionView[] = CHRISTMAS_EVENT_MISSIONS.map((m) => {
    const current = Math.max(0, Math.min(m.target, safe.progress[m.id] ?? 0));
    const completed = current >= m.target;
    const claimed = safe.claimedMissions[m.id] === true && completed;
    const canClaim = completed && !claimed;
    if (completed) completedCount += 1;
    if (canClaim) claimableMissionCount += 1;
    const pct = m.target > 0 ? Math.round((current / m.target) * 100) : 0;
    return {
      id: m.id,
      titleFa: m.titleFa,
      descFa: m.descFa,
      current,
      target: m.target,
      pct,
      rewardSpins: m.rewardSpins,
      completed,
      claimed,
      canClaim,
    };
  });

  const alreadyOwnsSkin = Array.isArray(ownedIds) && ownedIds.includes(EPIC_M249_SAKURA_ID);
  const grandRewardClaimed = safe.grandRewardClaimed || alreadyOwnsSkin;
  const grandRewardUnlocked = completedCount >= CHRISTMAS_EVENT_GRAND_REWARD_MIN_MISSIONS;

  return {
    missions,
    completedCount,
    totalCount: CHRISTMAS_EVENT_MISSIONS.length,
    claimableMissionCount,
    grandRewardUnlocked,
    grandRewardClaimed,
    canClaimGrandReward: grandRewardUnlocked && !grandRewardClaimed,
  };
}

/**
 * Pure opacity calculator for the GPU-composited Christmas Frostbite Bodycam Lens overlay.
 * Active strictly when theme-christmas is enabled AND player is in active gameplay.
 * Combines subtle persistent low-HP frost (< 72% HP) with an immediate crystalline hit pulse.
 */
export function computeChristmasFrostLensOpacity(params: {
  isChristmasActive: boolean;
  isPlaying: boolean;
  hp: number;
  maxHp: number;
  damageFlash01: number;
  godMode?: boolean;
}): number {
  if (!params.isChristmasActive || !params.isPlaying || params.godMode) {
    return 0;
  }
  const maxHp = Number.isFinite(params.maxHp) && params.maxHp > 0 ? params.maxHp : 100;
  const hp = Number.isFinite(params.hp) ? Math.max(0, Math.min(maxHp, params.hp)) : maxHp;
  const hpRatio = hp / maxHp;

  let lowHpFrost = 0;
  if (hpRatio < 0.72) {
    const severity = Math.min(1, Math.max(0, (0.72 - hpRatio) / 0.56));
    // Smooth ease-out curve so damage feels progressive and never blinds the center viewport
    lowHpFrost = (0.18 + severity * 0.6) * (0.65 + 0.35 * severity);
  }

  const flash = Number.isFinite(params.damageFlash01)
    ? Math.max(0, Math.min(1, params.damageFlash01))
    : 0;
  const hitFrost = flash * 0.86;

  return Number(Math.min(0.94, Math.max(lowHpFrost, hitFrost)).toFixed(3));
}
