/**
 * Pure, unit-testable state, constants, independent touch-layout storage,
 * spin-gating rules, and viewport budget helpers for UI 4 «مینیمال» (Alpha).
 *
 * ZERO React imports, ZERO DOM side-effects required for core logic, ZERO combat/game logic.
 */

import {
  getDefaultControlLayout,
  sanitizeControlLayout,
  type ControlSlotId,
  type ControlSlotLayout,
  type CustomControlsLayout,
} from '../game/controlLayout';
import {
  WEAPON_CATALOG,
  sanitizeLoadout,
  type BotDifficultyPreset,
  type HudLayoutPreset,
  type WeaponCatalogItem,
  type WeaponId,
} from '../game/rules';
import type { SkinFxMode } from '../game/perf';
import type { UiV3GfxPresetName, UiV3ScreenState } from '../ui-v3/uiV3Store';

/** Strict RTL right-to-left lowest -> highest order */
export const UI_V4_GFX_PRESET_ORDER: ReadonlyArray<{ id: UiV3GfxPresetName; label: string }> = [
  { id: 'auto', label: 'خودکار' },
  { id: 'potato', label: 'خیلی ضعیف' },
  { id: 'lite', label: 'سبک' },
  { id: 'low', label: 'کم' },
  { id: 'med', label: 'متوسط' },
  { id: 'high', label: 'بالا' },
  { id: 'ultra', label: 'اولترا' },
  { id: 'promax', label: 'پرو مکس' },
  { id: 'ultramax', label: 'اولترامکس' },
];

/** Strict RTL right-to-left lowest -> highest order (0 = Max, default 60) */
export const UI_V4_FPS_ORDER = [30, 45, 60, 90, 120, 0] as const;

/** Strict RTL right-to-left lowest -> highest order */
export const UI_V4_SKIN_FX_ORDER: ReadonlyArray<{ value: SkinFxMode; label: string }> = [
  { value: 'off', label: 'خاموش' },
  { value: 'simple', label: 'سبک' },
  { value: 'full', label: 'کامل' },
];

export {
  UI_V4_VERSION,
  UI_V4_STAGE,
  UI_V4_STAGE_LABEL,
  UI_V4_FULL_LABEL,
  UI_V4_TITLE_FA,
  UI_V4_OPTION_LABEL_FA,
  UI_V4_STAGE_NOTICE_FA,
  UI_V4_CACHE_TAG,
  UI_V4_CHANGELOG,
  formatUiV4StageLabel,
  formatUiV4FullLabel,
  formatUiV4OptionLabelFa,
  formatUiV4CacheTag,
  getNextUiV4Version,
  type UiV4VersionStage,
  type UiV4VersionNumber,
  type UiV4VersionSpec,
  type UiV4ChangelogCategory,
  type UiV4ChangelogSection,
  type UiV4ChangelogEntry,
} from './version';
export {
  DAILY_MISSIONS_STORAGE_KEY,
  UI_V4_DAILY_MISSIONS,
  createFreshDailyMissionsState,
  sanitizeDailyMissionsState,
  loadDailyMissionsState,
  saveDailyMissionsState,
  recordDailyMissionEvent,
  claimDailyMissionReward,
  getDailyMissionsView,
  type DailyMissionId,
  type DailyMissionEventType,
  type DailyMissionConfig,
  type DailyMissionsState,
  type DailyMissionViewItem,
  type DailyMissionsViewSummary,
} from './dailyMissions';
export type UiV4Stage = 'alpha' | 'beta' | 'final';

export const UI_V4_DESERT_BG_HD = './ui-v4/desert-bg-1280.webp';
export const UI_V4_DESERT_BG_LITE = './ui-v4/desert-bg-640.webp';
export const UI_V4_PERSIAN_TILE_BG = './assets/aistudio/img_theme_persian_tile_1795807291623_09490764.jpg';
export const UI_V4_DESERT_FALLBACK_COLOR = '#161015';
export const UI_V4_MENU_BG_INTERVAL_MS = 20_000;

export type UiV4MenuBackdropId = 'desert' | 'persian-tile';

export interface UiV4MenuBackdropItem {
  id: UiV4MenuBackdropId;
  url: string;
}

/**
 * Resolves the local static WebP desert dunes backdrop URL for UI 4 menus.
 * Strictly returns null during active gameplay (HUD never shows menu background).
 */
export function resolveUiV4DesertBackdropUrl(params: {
  isPlayingHudOnly: boolean;
  gfxPreset: string;
  batterySaver: boolean;
  viewportWidth?: number;
}): string | null {
  if (params.isPlayingHudOnly) return null;
  const isLiteTier =
    params.batterySaver ||
    params.gfxPreset === 'lite' ||
    params.gfxPreset === 'potato' ||
    params.gfxPreset === 'low' ||
    (typeof params.viewportWidth === 'number' && params.viewportWidth > 0 && params.viewportWidth <= 700);
  return isLiteTier ? UI_V4_DESERT_BG_LITE : UI_V4_DESERT_BG_HD;
}

/**
 * Builds the ordered list of rotating main-menu backdrops (Desert Dunes + Persian Geometric Blue/Gold).
 * Returns an empty list during gameplay so menu imagery never runs in-match.
 */
export function resolveUiV4MenuBackdrops(params: {
  isPlayingHudOnly: boolean;
  gfxPreset: string;
  batterySaver: boolean;
  viewportWidth?: number;
}): readonly UiV4MenuBackdropItem[] {
  const desertUrl = resolveUiV4DesertBackdropUrl(params);
  if (!desertUrl) return [];
  return [
    { id: 'desert', url: desertUrl },
    { id: 'persian-tile', url: UI_V4_PERSIAN_TILE_BG },
  ];
}

/** Cycles to the next menu background index safely without out-of-bounds jumps. */
export function getNextUiV4MenuBgIndex(currentIndex: number, totalCount: number): number {
  if (!Number.isFinite(totalCount) || totalCount <= 1) return 0;
  const safeCurrent = Number.isFinite(currentIndex) && currentIndex >= 0 ? Math.floor(currentIndex) : 0;
  return (safeCurrent + 1) % Math.floor(totalCount);
}

/**
 * Guards the 20-second menu background rotation interval so it ONLY runs while:
 * 1) User is on the main menu ('title')
 * 2) Browser tab is visible (!isDocumentHidden)
 * 3) There are at least 2 backdrops to crossfade between.
 */
export function shouldRunUiV4MenuBgTimer(params: {
  screenState: UiV3ScreenState;
  isDocumentHidden: boolean;
  backdropCount: number;
}): boolean {
  return params.screenState === 'title' && !params.isDocumentHidden && params.backdropCount > 1;
}

export const UI_V4_SPIN_BLOCKED_MSG_FA =
  'اسپین فقط از منوی اصلی و بعد از پایان بازی در دسترسه';

export const UI_V4_CONTROL_LAYOUT_STORAGE_KEY = 'bodycam_custom_controls_layout_ui_v4';
export const UI_V4_CONTROL_LAYOUT_SCHEMA_VERSION = 1;

/** Independent touch button layout storage for UI 4 (never overwrites Legacy or UI 3 layouts) */
export function loadV4ControlLayout(
  preset: HudLayoutPreset = 'standard',
  storage?: Pick<Storage, 'getItem'> | null
): CustomControlsLayout {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    if (!store) return getDefaultControlLayout(preset);
    const raw = store.getItem(UI_V4_CONTROL_LAYOUT_STORAGE_KEY);
    if (!raw) return getDefaultControlLayout(preset);
    const parsed = JSON.parse(raw) as
      | { version?: number; layout?: Partial<Record<ControlSlotId, Partial<ControlSlotLayout>>> }
      | Partial<Record<ControlSlotId, Partial<ControlSlotLayout>>>;
    const candidate =
      parsed && typeof parsed === 'object' && 'layout' in parsed && parsed.layout && typeof parsed.layout === 'object'
        ? parsed.layout
        : (parsed as Partial<Record<ControlSlotId, Partial<ControlSlotLayout>>>);
    return sanitizeControlLayout(candidate, preset);
  } catch {
    return getDefaultControlLayout(preset);
  }
}

export function saveV4ControlLayout(
  layout: CustomControlsLayout,
  storage?: Pick<Storage, 'setItem'> | null
): void {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    if (store) {
      store.setItem(
        UI_V4_CONTROL_LAYOUT_STORAGE_KEY,
        JSON.stringify({
          version: UI_V4_CONTROL_LAYOUT_SCHEMA_VERSION,
          layout,
        })
      );
    }
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function resetV4ControlLayoutStorage(storage?: Pick<Storage, 'removeItem'> | null): void {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    if (store) {
      store.removeItem(UI_V4_CONTROL_LAYOUT_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

/**
 * Resolves Spin wheel availability for UI 4:
 * - Allowed ONLY from main menu ('title') or post-match ('gameover') when OG mode is off.
 * - Blocked during active or paused matches with the exact required Persian notice.
 */
export function resolveUiV4SpinAvailability(
  screenState: UiV3ScreenState,
  ogSpinEnabled: boolean
): { allowed: boolean; blockedMessageFa: string | null } {
  if (!ogSpinEnabled) {
    return {
      allowed: false,
      blockedMessageFa: 'در حالت OG گردونهٔ اسپین غیرفعال است.',
    };
  }
  if (screenState === 'title' || screenState === 'gameover') {
    return { allowed: true, blockedMessageFa: null };
  }
  return {
    allowed: false,
    blockedMessageFa: UI_V4_SPIN_BLOCKED_MSG_FA,
  };
}

/**
 * Computes chrome/content vertical budget for UI 4 landscape screens.
 * Enforces compact header (<= 48px) and content area >= 80% of viewport height.
 */
export function computeUiV4ViewportBudget(
  viewportHeightPx: number,
  headerHeightPx: number,
  footerHeightPx = 0
): {
  chromePct: number;
  contentPct: number;
  withinBudget: boolean;
} {
  if (viewportHeightPx <= 0) {
    return { chromePct: 100, contentPct: 0, withinBudget: false };
  }
  const chromePx = Math.max(0, headerHeightPx) + Math.max(0, footerHeightPx);
  const chromePct = +((chromePx / viewportHeightPx) * 100).toFixed(2);
  const contentPct = +(Math.max(0, 100 - chromePct)).toFixed(2);
  return {
    chromePct,
    contentPct,
    withinBudget: headerHeightPx <= 48 && contentPct >= 80,
  };
}

export type UiV4SettingsTabId = 'gfx' | 'controls' | 'loadout' | 'audio' | 'advanced';

let pendingSettingsV4Tab: UiV4SettingsTabId | null = null;

/** Requests a specific initial tab when UI 4 Settings opens (e.g. 'loadout' from weapon chips). */
export function requestSettingsV4InitialTab(tab: UiV4SettingsTabId): void {
  pendingSettingsV4Tab = tab;
}

/** Consumes and clears any pending UI 4 Settings initial tab request. */
export function consumeSettingsV4InitialTab(): UiV4SettingsTabId | null {
  const next = pendingSettingsV4Tab;
  pendingSettingsV4Tab = null;
  return next;
}

const SHORT_WEAPON_LABELS: Record<string, string> = {
  ak47: 'AK-47',
  m4a1: 'M4A1-S',
  sniper: 'AWM',
  smg: 'MP5-SD',
  mp5: 'MP5-SD',
  shotgun: 'SPAS-12',
  pistol: 'G18',
  katana: 'Blade',
  lmg: 'M249',
  deagle: 'Deagle',
  rpg: 'RPG-7V',
};

/** Compact weapon name for UI 4 menu loadout chips so 3 chips fit cleanly on 667px mobile screens. */
export function formatUiV4ShortWeaponName(weaponId: string, fallbackNameEn: string): string {
  const mapped = SHORT_WEAPON_LABELS[weaponId];
  if (mapped) return mapped;
  return fallbackNameEn.split(/\s+/)[0] || fallbackNameEn;
}

export type UiV4LoadoutSlotIndex = 0 | 1 | 2;

export interface UiV4QuickLoadoutSlotConfig {
  readonly slotIndex: UiV4LoadoutSlotIndex;
  readonly badgeFa: string;
  readonly titleFa: string;
  readonly subtitleFa: string;
  readonly weaponIds: readonly WeaponId[];
}

/**
 * Per-slot dedicated weapon pools for the UI 4 Quick Loadout Drawer.
 * Each bottom slot opens ONLY its own category list so players swap weapons cleanly:
 * - Slot 0: Primary rifles, carbines, SMGs, shotguns & LMGs (e.g. AK-47, M4A1-S, MP5, SPAS-12, M249)
 * - Slot 1: Long-range sniper & heavy launcher (AWM, RPG-7V)
 * - Slot 2: Sidearms & tactical melee (G18, Desert Eagle, Tactical Blade)
 */
export const UI_V4_QUICK_LOADOUT_SLOTS: readonly UiV4QuickLoadoutSlotConfig[] = Object.freeze([
  {
    slotIndex: 0,
    badgeFa: 'اسلات ۱',
    titleFa: 'سلاح اصلی',
    subtitleFa: 'رایفل، کارباین، SMG و شاتگان',
    weaponIds: ['ak47', 'm4a1', 'mp5', 'shotgun', 'lmg'],
  },
  {
    slotIndex: 1,
    badgeFa: 'اسلات ۲',
    titleFa: 'دوربرد و سنگین',
    subtitleFa: 'اسنایپر و راکت‌انداز',
    weaponIds: ['sniper', 'rpg'],
  },
  {
    slotIndex: 2,
    badgeFa: 'اسلات ۳',
    titleFa: 'کمری و نبرد نزدیک',
    subtitleFa: 'کلت کمری و سلاح سرد',
    weaponIds: ['pistol', 'deagle', 'katana'],
  },
]);

export function getUiV4QuickLoadoutSlotMeta(slotIndex: UiV4LoadoutSlotIndex): UiV4QuickLoadoutSlotConfig {
  return UI_V4_QUICK_LOADOUT_SLOTS[slotIndex] ?? UI_V4_QUICK_LOADOUT_SLOTS[0];
}

/**
 * Returns ONLY the weapons belonging to the requested slot's category.
 * If the player previously put an out-of-category weapon into this slot via another menu,
 * that currently equipped weapon is included first so the active slot state is always visible.
 */
export function getUiV4QuickLoadoutSlotWeapons(
  slotIndex: UiV4LoadoutSlotIndex,
  currentLoadout: readonly WeaponId[]
): WeaponCatalogItem[] {
  const meta = getUiV4QuickLoadoutSlotMeta(slotIndex);
  const ids: WeaponId[] = [...meta.weaponIds];
  const equippedInSlot = currentLoadout[slotIndex];
  if (equippedInSlot && !ids.includes(equippedInSlot)) {
    ids.unshift(equippedInSlot);
  }
  return ids
    .map((id) => WEAPON_CATALOG.find((w) => w.id === id))
    .filter((w): w is WeaponCatalogItem => Boolean(w));
}

/** Toggles a Quick Loadout slot drawer: clicking the same active slot closes it; clicking another switches directly. */
export function toggleUiV4QuickLoadoutSlot(
  current: UiV4LoadoutSlotIndex | null,
  requested: UiV4LoadoutSlotIndex
): UiV4LoadoutSlotIndex | null {
  return current === requested ? null : requested;
}

/**
 * Pure slot-specific loadout replacement:
 * - Places `weaponId` at exact `slotIndex` (0, 1, or 2).
 * - If `weaponId` is already equipped in another slot, swaps the two slots cleanly so all 3 slots remain unique.
 * - Never mutates `currentLoadout`.
 */
export function replaceUiV4LoadoutSlot(
  currentLoadout: readonly WeaponId[],
  slotIndex: UiV4LoadoutSlotIndex,
  weaponId: WeaponId
): WeaponId[] {
  const clean = sanitizeLoadout(currentLoadout);
  const validWeapon = WEAPON_CATALOG.some((w) => w.id === weaponId);
  if (!validWeapon || slotIndex < 0 || slotIndex > 2) return clean;
  if (clean[slotIndex] === weaponId) return clean;

  const next = [...clean];
  const existingIdx = next.indexOf(weaponId);
  if (existingIdx !== -1) {
    const previousInTarget = next[slotIndex];
    next[slotIndex] = weaponId;
    next[existingIdx] = previousInTarget;
  } else {
    next[slotIndex] = weaponId;
  }
  return sanitizeLoadout(next);
}

export type UiV4SidebarPanelId = 'stats' | 'redeem' | 'news';
export type UiV4SidebarSwitchDirection = 'none' | 'down' | 'up';

export const UI_V4_SIDEBAR_PANEL_ORDER: readonly UiV4SidebarPanelId[] = Object.freeze([
  'stats',
  'redeem',
  'news',
]);

/** Toggles a left-sidebar drawer panel: clicking the active panel closes it back to Map/Weapons. */
export function toggleUiV4SidebarPanel(
  current: UiV4SidebarPanelId | null,
  requested: UiV4SidebarPanelId
): UiV4SidebarPanelId | null {
  return current === requested ? null : requested;
}

/** Returns the 0-based vertical rail index for a drawer panel, or -1 when closed. */
export function getUiV4SidebarPanelIndex(panelId: UiV4SidebarPanelId | null): number {
  if (!panelId) return -1;
  return UI_V4_SIDEBAR_PANEL_ORDER.indexOf(panelId);
}

/**
 * Resolves the vertical content switch direction when transitioning between two already-open
 * sidebar panels:
 * - 'down' when moving to a lower button (new content enters from +14px -> 0)
 * - 'up' when moving to an upper button (new content enters from -14px -> 0)
 * - 'none' when opening from closed, closing, or staying on the same panel.
 */
export function resolveUiV4SidebarSwitchDirection(
  prev: UiV4SidebarPanelId | null,
  next: UiV4SidebarPanelId | null
): UiV4SidebarSwitchDirection {
  if (!prev || !next || prev === next) return 'none';
  const prevIdx = getUiV4SidebarPanelIndex(prev);
  const nextIdx = getUiV4SidebarPanelIndex(next);
  if (prevIdx < 0 || nextIdx < 0 || prevIdx === nextIdx) return 'none';
  return nextIdx > prevIdx ? 'down' : 'up';
}

export const UI_V4_BOT_DIFFICULTY_CYCLE: readonly BotDifficultyPreset[] = Object.freeze([
  'weak',
  'medium',
  'strong',
]);

/** Cycles bot difficulty smoothly across Easy ('weak') -> Medium ('medium') -> Hard ('strong'). */
export function getNextUiV4BotDifficulty(current: BotDifficultyPreset): BotDifficultyPreset {
  const idx = UI_V4_BOT_DIFFICULTY_CYCLE.indexOf(current);
  if (idx === -1) return 'weak';
  return UI_V4_BOT_DIFFICULTY_CYCLE[(idx + 1) % UI_V4_BOT_DIFFICULTY_CYCLE.length];
}

export function getUiV4BotDifficultyMeta(difficulty: BotDifficultyPreset): {
  labelFa: string;
  tone: 'easy' | 'medium' | 'hard';
  level: 1 | 2 | 3;
} {
  switch (difficulty) {
    case 'weak':
      return { labelFa: 'آسان', tone: 'easy', level: 1 };
    case 'strong':
      return { labelFa: 'سخت', tone: 'hard', level: 3 };
    case 'custom':
      return { labelFa: 'سفارشی', tone: 'medium', level: 2 };
    case 'medium':
    default:
      return { labelFa: 'متوسط', tone: 'medium', level: 2 };
  }
}

export * from './v105Helpers';
export * from './smartHints';
export * from './adminTheme';



