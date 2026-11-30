/**
 * Single Source of Truth for First-Person View, ADS, Custom Optics, Emote, Reload,
 * Weapon Switch, and Death States.
 *
 * Strictly pure & deterministic (zero DOM / Three.js / React imports).
 * Covers ALL optics:
 *  - Default AWM Sniper & Legendary Void Piercer Sniper (2D scope)
 *  - Mythic M249 Tempest Aegis (2D holographic sight)
 *  - Mythic SPAS-12 Eclipse Breacher (2D holographic sight)
 *  - All 3D iron-sight weapons
 */

import { resolveActiveSightMode, type ActiveSightMode } from './perf';

export interface PlayerViewState {
  isPlaying: boolean;
  isSpectating: boolean;
  isDead: boolean;
  isADS: boolean;
  isEmoting: boolean;
  emoteId: string | null;
  isReloading: boolean;
  isSwitchingWeapon: boolean;
  weaponId: string;
  isMelee: boolean;
  userCrosshairVisible: boolean;
  hasEclipseShotgunSkin: boolean;
  hasTempestLmgSkin: boolean;
  isOgMode: boolean;
  isMatchOver?: boolean;
}

export interface ResolvedPlayerView {
  /** Effective ADS after enforcing emote / reload / weaponSwitch / death / melee guards */
  effectiveAds: boolean;
  /** Resolved single-sight visibility (reticle/scope NEVER visible while emoting/reloading/switching/dead) */
  sightMode: ActiveSightMode;
  /** Whether the first-person weapon pivot should be visible */
  showWeaponPivot: boolean;
  /** Whether the active weapon 3D mesh group should be visible */
  showWeaponModel: boolean;
  /** Whether camera/FOV should return to neutral hipfire FOV (not zoomed) */
  forceNeutralFov: boolean;
}

export interface EmoteTransitionResult {
  isADS: boolean;
  isEmoting: boolean;
  emoteId: string | null;
  shouldSyncSight: boolean;
  shouldResetFov: boolean;
  shouldClearAdsButton: boolean;
}

export interface RemoteEmoteDisplayState {
  active: boolean;
  emoteId: string | null;
  actionState: 'emote' | 'idle';
}

/**
 * Returns true ONLY when the player is allowed to enter ADS.
 * Strictly blocks ADS while emoting, dead, spectating, switching weapons, holding melee, or not playing.
 */
export function canEnterAds(params: {
  isPlaying: boolean;
  isDead: boolean;
  isSpectating: boolean;
  isEmoting: boolean;
  isSwitchingWeapon?: boolean;
  isMelee: boolean;
  isMatchOver?: boolean;
}): boolean {
  if (!params.isPlaying || params.isDead || params.isSpectating || params.isMatchOver) return false;
  if (params.isEmoting) return false;
  if (params.isSwitchingWeapon) return false;
  if (params.isMelee) return false;
  return true;
}

/**
 * Resolves the complete view, reticle, scope, and weapon visibility from the single source of truth.
 * Invariant: Reticle / custom scope is ONLY visible when ADS is active AND
 * emote, reload, weaponSwitch, dead, spectating, and matchOver are ALL false.
 */
export function resolvePlayerView(state: PlayerViewState): ResolvedPlayerView {
  const blockedByAction =
    !state.isPlaying ||
    Boolean(state.isMatchOver) ||
    state.isDead ||
    state.isSpectating ||
    state.isEmoting ||
    state.isReloading ||
    state.isSwitchingWeapon ||
    state.isMelee;

  const effectiveAds = state.isADS && !blockedByAction;

  const sightMode = resolveActiveSightMode({
    isPlaying: state.isPlaying && !state.isDead && !state.isMatchOver,
    isSpectating: state.isSpectating,
    isADS: effectiveAds,
    weaponId: state.weaponId,
    isMelee: state.isMelee,
    userCrosshairVisible:
      state.userCrosshairVisible && !state.isEmoting && !state.isDead && !state.isMatchOver,
    hasEclipseShotgunSkin: state.hasEclipseShotgunSkin,
    hasTempestLmgSkin: state.hasTempestLmgSkin,
    isOgMode: state.isOgMode,
  });

  // Never let weapon vanish during emote or after exiting ADS!
  const showWeaponPivot = state.isPlaying && !state.isSpectating && !state.isDead;
  const showWeaponModel = showWeaponPivot && !sightMode.hideFirstPersonWeapon3D;
  const forceNeutralFov =
    Boolean(state.isMatchOver) ||
    state.isEmoting ||
    state.isDead ||
    state.isSwitchingWeapon ||
    !effectiveAds;

  return {
    effectiveAds,
    sightMode,
    showWeaponPivot,
    showWeaponModel,
    forceNeutralFov,
  };
}

/**
 * Computes the target camera FOV from the unified view state.
 * Emote, death, or weapon switch ALWAYS pulls FOV smoothly back to normal `baseFov`.
 */
export function computeTargetFovForView(params: {
  baseFov: number;
  adsFovDelta: number;
  isSpectating: boolean;
  isDead: boolean;
  isEmoting: boolean;
  isSwitchingWeapon: boolean;
  effectiveAds: boolean;
  isSliding: boolean;
  isSprinting: boolean;
}): number {
  if (params.isSpectating) return params.baseFov + 4;
  if (params.isDead || params.isEmoting || params.isSwitchingWeapon) return params.baseFov;
  if (params.effectiveAds) return params.baseFov + params.adsFovDelta;
  if (params.isSliding) return params.baseFov + 6;
  if (params.isSprinting) return params.baseFov + 4;
  return params.baseFov;
}

/**
 * Starting an emote automatically exits ADS, clears any active reticle/scope,
 * and signals FOV reset + sight sync so weapon/camera never vanish.
 */
export function beginEmoteTransition(emoteId: string): EmoteTransitionResult {
  return {
    isADS: false,
    isEmoting: true,
    emoteId,
    shouldSyncSight: true,
    shouldResetFov: true,
    shouldClearAdsButton: true,
  };
}

/**
 * Ending or cancelling an emote (natural finish, move, fire, damage, weapon switch, death)
 * cleanly restores normal hipfire state and triggers sight/weapon resync.
 */
export function cancelEmoteTransition(): EmoteTransitionResult {
  return {
    isADS: false,
    isEmoting: false,
    emoteId: null,
    shouldSyncSight: true,
    shouldResetFov: true,
    shouldClearAdsButton: false,
  };
}

/**
 * Switching weapons mid-ADS or mid-emote ALWAYS clears ADS, cancels emote,
 * hides custom scopes, and resets FOV cleanly.
 */
export function resetViewOnWeaponSwitch(): {
  isADS: false;
  isEmoting: false;
  emoteId: null;
  shouldSyncSight: true;
  shouldClearAdsButton: true;
} {
  return {
    isADS: false,
    isEmoting: false,
    emoteId: null,
    shouldSyncSight: true,
    shouldClearAdsButton: true,
  };
}

/**
 * Dying mid-ADS or mid-emote ALWAYS clears ADS, cancels emote/reload,
 * hides all custom scopes/reticles, and resets FOV cleanly.
 */
export function resetViewOnDeath(): {
  isADS: false;
  isEmoting: false;
  emoteId: null;
  isReloading: false;
  shouldSyncSight: true;
  shouldClearAdsButton: true;
} {
  return {
    isADS: false,
    isEmoting: false,
    emoteId: null,
    isReloading: false,
    shouldSyncSight: true,
    shouldClearAdsButton: true,
  };
}

/**
 * Ending a match ALWAYS forces ADS off, hides all scopes/reticles (Sniper/Void/Tempest/Eclipse),
 * and signals immediate camera FOV reset back to baseFov so no optic lingers over post-match stats.
 */
export function resetViewOnMatchOver(): {
  isADS: false;
  isFiringInput: false;
  shouldSyncSight: true;
  shouldResetFov: true;
  shouldClearAdsButton: true;
} {
  return {
    isADS: false,
    isFiringInput: false,
    shouldSyncSight: true,
    shouldResetFov: true,
    shouldClearAdsButton: true,
  };
}

/**
 * Validates remote player emote state over online PeerJS sync.
 * Remote players only display an emote when alive, not dying, and carrying a valid emoteId.
 */
export function resolveRemoteEmoteDisplay(params: {
  alive: boolean;
  isDying: boolean;
  emoteId: string | null;
}): RemoteEmoteDisplayState {
  if (!params.alive || params.isDying || !params.emoteId) {
    return { active: false, emoteId: null, actionState: 'idle' };
  }
  return {
    active: true,
    emoteId: params.emoteId,
    actionState: 'emote',
  };
}
