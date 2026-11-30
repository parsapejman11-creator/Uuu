/**
 * Hidden Admin Theme Preview store for UI 4 Main Menu.
 * Strictly locked by default, never persisted across sessions, and strictly scoped
 * to Main Menu UI styling (zero impact on gameplay, Client, PeerJS, or Online mode).
 */

export type UiV4MenuThemeId = 'default' | 'christmas';

export interface UiV4AdminThemeState {
  readonly unlocked: boolean;
  readonly theme: UiV4MenuThemeId;
}

export interface UiV4SnowflakeSpec {
  readonly id: number;
  readonly leftPct: number;
  readonly sizeTier: 'sm' | 'md';
  readonly kind: 'orb' | 'crystal';
  readonly sizePx: number;
  readonly durationSec: number;
  readonly delaySec: number;
  readonly swayAPx: number;
  readonly swayBPx: number;
  readonly swayCPx: number;
  readonly driftPx: number;
  readonly opacity: number;
}

export type UiV4LightColor = 'red' | 'gold' | 'green' | 'ice';

export interface UiV4FairyLightSpec {
  readonly id: number;
  readonly leftPct: number;
  readonly dropPx: number;
  readonly color: UiV4LightColor;
  readonly delaySec: number;
  readonly durationSec: number;
}

const ADMIN_THEME_ACCESS_CODE = 'parsa343501';

/**
 * 12 lightweight horizontal fairy-light bulbs draped beneath the Top Bar.
 * Uses strictly GPU opacity-only twinkle + static radial halo (zero filter / box-shadow / scale).
 */
export const UI_V4_CHRISTMAS_LIGHTS: readonly UiV4FairyLightSpec[] = Object.freeze([
  { id: 1, leftPct: 4.5, dropPx: 7, color: 'red', delaySec: 0.0, durationSec: 2.4 },
  { id: 2, leftPct: 12.8, dropPx: 11, color: 'gold', delaySec: 0.6, durationSec: 2.6 },
  { id: 3, leftPct: 21.1, dropPx: 8, color: 'green', delaySec: 1.2, durationSec: 2.3 },
  { id: 4, leftPct: 29.4, dropPx: 7, color: 'ice', delaySec: 1.8, durationSec: 2.5 },
  { id: 5, leftPct: 37.7, dropPx: 11, color: 'red', delaySec: 0.4, durationSec: 2.6 },
  { id: 6, leftPct: 46.0, dropPx: 8, color: 'gold', delaySec: 1.0, durationSec: 2.4 },
  { id: 7, leftPct: 54.3, dropPx: 7, color: 'green', delaySec: 1.6, durationSec: 2.5 },
  { id: 8, leftPct: 62.6, dropPx: 11, color: 'ice', delaySec: 0.2, durationSec: 2.3 },
  { id: 9, leftPct: 70.9, dropPx: 8, color: 'red', delaySec: 0.8, durationSec: 2.6 },
  { id: 10, leftPct: 79.2, dropPx: 7, color: 'gold', delaySec: 1.4, durationSec: 2.4 },
  { id: 11, leftPct: 87.5, dropPx: 11, color: 'green', delaySec: 0.3, durationSec: 2.5 },
  { id: 12, leftPct: 95.5, dropPx: 8, color: 'ice', delaySec: 0.9, durationSec: 2.3 },
]);

/**
 * 16 ultra-lightweight deterministic snowflakes (15-18 budget) for steady 60fps on mobile.
 * Mixes crisp solid snow orbs and ❄ crystals animated strictly via GPU translate3d().
 */
export const UI_V4_CHRISTMAS_SNOWFLAKES: readonly UiV4SnowflakeSpec[] = Object.freeze([
  { id: 1, leftPct: 4, sizeTier: 'md', kind: 'crystal', sizePx: 14, durationSec: 9.2, delaySec: -2.1, swayAPx: 12, swayBPx: -10, swayCPx: 10, driftPx: 4, opacity: 0.85 },
  { id: 2, leftPct: 10, sizeTier: 'sm', kind: 'orb', sizePx: 4, durationSec: 11.4, delaySec: -6.8, swayAPx: -10, swayBPx: 12, swayCPx: -8, driftPx: -4, opacity: 0.72 },
  { id: 3, leftPct: 17, sizeTier: 'md', kind: 'orb', sizePx: 6, durationSec: 8.4, delaySec: -1.3, swayAPx: 14, swayBPx: -12, swayCPx: 10, driftPx: 5, opacity: 0.84 },
  { id: 4, leftPct: 23, sizeTier: 'sm', kind: 'crystal', sizePx: 11, durationSec: 12.0, delaySec: -8.5, swayAPx: -12, swayBPx: 11, swayCPx: -9, driftPx: -5, opacity: 0.78 },
  { id: 5, leftPct: 30, sizeTier: 'sm', kind: 'orb', sizePx: 4, durationSec: 10.6, delaySec: -4.2, swayAPx: 11, swayBPx: -11, swayCPx: 8, driftPx: 3, opacity: 0.68 },
  { id: 6, leftPct: 36, sizeTier: 'md', kind: 'crystal', sizePx: 15, durationSec: 8.9, delaySec: -5.9, swayAPx: -14, swayBPx: 14, swayCPx: -11, driftPx: 6, opacity: 0.9 },
  { id: 7, leftPct: 43, sizeTier: 'md', kind: 'orb', sizePx: 6, durationSec: 8.1, delaySec: -0.8, swayAPx: 13, swayBPx: -12, swayCPx: 11, driftPx: -4, opacity: 0.82 },
  { id: 8, leftPct: 49, sizeTier: 'sm', kind: 'orb', sizePx: 5, durationSec: 11.8, delaySec: -7.4, swayAPx: -11, swayBPx: 10, swayCPx: -9, driftPx: 4, opacity: 0.7 },
  { id: 9, leftPct: 56, sizeTier: 'md', kind: 'crystal', sizePx: 13, durationSec: 9.5, delaySec: -3.4, swayAPx: 14, swayBPx: -13, swayCPx: 11, driftPx: -5, opacity: 0.88 },
  { id: 10, leftPct: 62, sizeTier: 'sm', kind: 'orb', sizePx: 4, durationSec: 12.2, delaySec: -9.6, swayAPx: -10, swayBPx: 12, swayCPx: -8, driftPx: 3, opacity: 0.66 },
  { id: 11, leftPct: 68, sizeTier: 'md', kind: 'orb', sizePx: 7, durationSec: 8.3, delaySec: -2.7, swayAPx: 15, swayBPx: -14, swayCPx: 12, driftPx: 5, opacity: 0.86 },
  { id: 12, leftPct: 74, sizeTier: 'sm', kind: 'crystal', sizePx: 11, durationSec: 11.1, delaySec: -6.1, swayAPx: -13, swayBPx: 12, swayCPx: -10, driftPx: -4, opacity: 0.78 },
  { id: 13, leftPct: 81, sizeTier: 'sm', kind: 'orb', sizePx: 5, durationSec: 10.2, delaySec: -1.9, swayAPx: 12, swayBPx: -10, swayCPx: 9, driftPx: 4, opacity: 0.74 },
  { id: 14, leftPct: 87, sizeTier: 'md', kind: 'crystal', sizePx: 14, durationSec: 9.0, delaySec: -5.1, swayAPx: -14, swayBPx: 13, swayCPx: -11, driftPx: 5, opacity: 0.88 },
  { id: 15, leftPct: 92, sizeTier: 'md', kind: 'orb', sizePx: 6, durationSec: 8.6, delaySec: -7.9, swayAPx: 12, swayBPx: -11, swayCPx: 10, driftPx: -3, opacity: 0.82 },
  { id: 16, leftPct: 96.5, sizeTier: 'sm', kind: 'orb', sizePx: 4, durationSec: 11.6, delaySec: -3.8, swayAPx: -10, swayBPx: 11, swayCPx: -8, driftPx: -3, opacity: 0.7 },
]);

/** Case-insensitive secret admin code check for theme preview unlock. */
export function verifyUiV4AdminPasscode(rawInput: string): boolean {
  if (typeof rawInput !== 'string') return false;
  return rawInput.trim().toLowerCase() === ADMIN_THEME_ACCESS_CODE;
}

let currentState: UiV4AdminThemeState = Object.freeze({
  unlocked: false,
  theme: 'default',
});

const listeners = new Set<() => void>();

function notifyListeners(): void {
  listeners.forEach((fn) => fn());
}

export function syncBodyChristmasThemeClass(
  state: UiV4AdminThemeState,
  doc?: { body?: { classList: { toggle(token: string, force?: boolean): boolean } } } | null
): void {
  const targetDoc = doc === undefined ? (typeof document !== 'undefined' ? document : null) : doc;
  const classList = targetDoc?.body?.classList;
  if (!classList) return;
  classList.toggle('theme-christmas', state.unlocked && state.theme === 'christmas');
}

export function getUiV4AdminThemeState(): UiV4AdminThemeState {
  return currentState;
}

export function subscribeUiV4AdminTheme(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function tryUnlockUiV4AdminTheme(passcode: string): boolean {
  if (!verifyUiV4AdminPasscode(passcode)) {
    return false;
  }
  if (!currentState.unlocked) {
    currentState = Object.freeze({ ...currentState, unlocked: true });
    syncBodyChristmasThemeClass(currentState);
    notifyListeners();
  }
  return true;
}

export function setUiV4AdminPreviewTheme(theme: UiV4MenuThemeId): UiV4AdminThemeState {
  if (!currentState.unlocked) {
    return currentState;
  }
  const normalized: UiV4MenuThemeId = theme === 'christmas' ? 'christmas' : 'default';
  if (currentState.theme === normalized) {
    syncBodyChristmasThemeClass(currentState);
    return currentState;
  }
  currentState = Object.freeze({ unlocked: true, theme: normalized });
  syncBodyChristmasThemeClass(currentState);
  notifyListeners();
  return currentState;
}

export function lockUiV4AdminTheme(): UiV4AdminThemeState {
  if (!currentState.unlocked && currentState.theme === 'default') {
    syncBodyChristmasThemeClass(currentState);
    return currentState;
  }
  currentState = Object.freeze({ unlocked: false, theme: 'default' });
  syncBodyChristmasThemeClass(currentState);
  notifyListeners();
  return currentState;
}
