/**
 * Pure, unit-testable Daily Missions state, persistence, progression, and spin reward logic
 * for UI 4 «مینیمال».
 *
 * ZERO React imports, ZERO DOM side-effects required for core logic.
 */

import { getLocalCalendarDateKey } from '../game/cosmetics';

export type DailyMissionId = 'offline_kills' | 'headshots' | 'online_round_win';

export type DailyMissionEventType = 'offline_kill' | 'headshot' | 'online_round_win';

export interface DailyMissionConfig {
  readonly id: DailyMissionId;
  readonly eventType: DailyMissionEventType;
  readonly titleFa: string;
  readonly target: number;
  readonly rewardSpins: number;
}

export interface DailyMissionsState {
  version: 1;
  dateKey: string;
  progress: Record<DailyMissionId, number>;
  claimed: Record<DailyMissionId, boolean>;
}

export interface DailyMissionViewItem {
  id: DailyMissionId;
  titleFa: string;
  current: number;
  target: number;
  pct: number;
  rewardSpins: number;
  completed: boolean;
  claimed: boolean;
  canClaim: boolean;
}

export interface DailyMissionsViewSummary {
  dateKey: string;
  items: DailyMissionViewItem[];
  completedCount: number;
  claimableCount: number;
}

export const DAILY_MISSIONS_STORAGE_KEY = 'bodycam_daily_missions_v1';

export const UI_V4_DAILY_MISSIONS: readonly DailyMissionConfig[] = Object.freeze([
  {
    id: 'offline_kills',
    eventType: 'offline_kill',
    titleFa: '۵ کیل در حالت آفلاین',
    target: 5,
    rewardSpins: 1,
  },
  {
    id: 'headshots',
    eventType: 'headshot',
    titleFa: '۳ هدشات',
    target: 3,
    rewardSpins: 1,
  },
  {
    id: 'online_round_win',
    eventType: 'online_round_win',
    titleFa: 'برنده شدن در ۱ راند آنلاین',
    target: 1,
    rewardSpins: 1,
  },
]);

export function createFreshDailyMissionsState(
  todayDateKey = getLocalCalendarDateKey()
): DailyMissionsState {
  return {
    version: 1,
    dateKey: todayDateKey,
    progress: {
      offline_kills: 0,
      headshots: 0,
      online_round_win: 0,
    },
    claimed: {
      offline_kills: false,
      headshots: false,
      online_round_win: false,
    },
  };
}

export function sanitizeDailyMissionsState(
  raw: unknown,
  todayDateKey = getLocalCalendarDateKey()
): DailyMissionsState {
  const fresh = createFreshDailyMissionsState(todayDateKey);
  if (!raw || typeof raw !== 'object') return fresh;
  const obj = raw as Record<string, unknown>;
  if (obj.dateKey !== todayDateKey) {
    return fresh;
  }

  const rawProgress =
    obj.progress && typeof obj.progress === 'object'
      ? (obj.progress as Record<string, unknown>)
      : {};
  const rawClaimed =
    obj.claimed && typeof obj.claimed === 'object'
      ? (obj.claimed as Record<string, unknown>)
      : {};

  for (const mission of UI_V4_DAILY_MISSIONS) {
    const val = rawProgress[mission.id];
    const num = typeof val === 'number' && Number.isFinite(val) ? Math.floor(val) : 0;
    fresh.progress[mission.id] = Math.max(0, Math.min(mission.target, num));
    fresh.claimed[mission.id] =
      rawClaimed[mission.id] === true && fresh.progress[mission.id] >= mission.target;
  }

  return fresh;
}

export function loadDailyMissionsState(
  todayDateKey = getLocalCalendarDateKey(),
  storage?: Pick<Storage, 'getItem'> | null
): DailyMissionsState {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    if (!store) return createFreshDailyMissionsState(todayDateKey);
    const raw = store.getItem(DAILY_MISSIONS_STORAGE_KEY);
    if (!raw) return createFreshDailyMissionsState(todayDateKey);
    return sanitizeDailyMissionsState(JSON.parse(raw), todayDateKey);
  } catch {
    return createFreshDailyMissionsState(todayDateKey);
  }
}

export function saveDailyMissionsState(
  state: DailyMissionsState,
  storage?: Pick<Storage, 'setItem'> | null
): void {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    if (store) {
      store.setItem(DAILY_MISSIONS_STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function recordDailyMissionEvent(
  state: DailyMissionsState,
  event: { type: DailyMissionEventType; amount?: number },
  todayDateKey = getLocalCalendarDateKey()
): { state: DailyMissionsState; changed: boolean } {
  const base = state.dateKey === todayDateKey ? state : createFreshDailyMissionsState(todayDateKey);
  const delta =
    typeof event.amount === 'number' && Number.isFinite(event.amount)
      ? Math.max(0, Math.floor(event.amount))
      : 1;
  if (delta <= 0 && base === state) {
    return { state, changed: false };
  }

  let changed = base !== state;
  const nextProgress = { ...base.progress };

  for (const mission of UI_V4_DAILY_MISSIONS) {
    if (mission.eventType !== event.type) continue;
    const prevVal = nextProgress[mission.id] ?? 0;
    const nextVal = Math.min(mission.target, prevVal + delta);
    if (nextVal !== prevVal) {
      nextProgress[mission.id] = nextVal;
      changed = true;
    }
  }

  if (!changed) {
    return { state, changed: false };
  }

  return {
    state: {
      ...base,
      progress: nextProgress,
    },
    changed: true,
  };
}

export function claimDailyMissionReward(
  state: DailyMissionsState,
  missionId: DailyMissionId,
  todayDateKey = getLocalCalendarDateKey()
): { state: DailyMissionsState; grantedSpins: number } {
  const base = state.dateKey === todayDateKey ? state : createFreshDailyMissionsState(todayDateKey);
  const mission = UI_V4_DAILY_MISSIONS.find((m) => m.id === missionId);
  if (!mission) {
    return { state: base, grantedSpins: 0 };
  }

  const current = base.progress[missionId] ?? 0;
  const alreadyClaimed = base.claimed[missionId] === true;
  if (current < mission.target || alreadyClaimed) {
    return { state: base, grantedSpins: 0 };
  }

  return {
    state: {
      ...base,
      claimed: {
        ...base.claimed,
        [missionId]: true,
      },
    },
    grantedSpins: mission.rewardSpins,
  };
}

export function getDailyMissionsView(
  state: DailyMissionsState,
  todayDateKey = getLocalCalendarDateKey()
): DailyMissionsViewSummary {
  const active = sanitizeDailyMissionsState(state, todayDateKey);
  let completedCount = 0;
  let claimableCount = 0;

  const items: DailyMissionViewItem[] = UI_V4_DAILY_MISSIONS.map((mission) => {
    const current = Math.max(0, Math.min(mission.target, active.progress[mission.id] ?? 0));
    const completed = current >= mission.target;
    const claimed = active.claimed[mission.id] === true && completed;
    const canClaim = completed && !claimed;
    if (completed) completedCount += 1;
    if (canClaim) claimableCount += 1;
    const pct = mission.target > 0 ? Math.round((current / mission.target) * 100) : 0;

    return {
      id: mission.id,
      titleFa: mission.titleFa,
      current,
      target: mission.target,
      pct,
      rewardSpins: mission.rewardSpins,
      completed,
      claimed,
      canClaim,
    };
  });

  return {
    dateKey: active.dateKey,
    items,
    completedCount,
    claimableCount,
  };
}
