import test from 'node:test';
import assert from 'node:assert/strict';
import {
  beginEmoteTransition,
  cancelEmoteTransition,
  canEnterAds,
  computeTargetFovForView,
  resetViewOnDeath,
  resetViewOnMatchOver,
  resetViewOnWeaponSwitch,
  resolvePlayerView,
  resolveRemoteEmoteDisplay,
  type PlayerViewState,
} from './viewState';

function makeBaseState(overrides: Partial<PlayerViewState> = {}): PlayerViewState {
  return {
    isPlaying: true,
    isSpectating: false,
    isDead: false,
    isADS: false,
    isEmoting: false,
    emoteId: null,
    isReloading: false,
    isSwitchingWeapon: false,
    weaponId: 'sniper',
    isMelee: false,
    userCrosshairVisible: true,
    hasEclipseShotgunSkin: false,
    hasTempestLmgSkin: false,
    isOgMode: false,
    ...overrides,
  };
}

test('ADS -> Emote -> End: hides sniper scope, restores weapon model & normal FOV, then cleanly returns to hipfire', () => {
  // 1. In Sniper ADS: 2D scope visible, 3D weapon hidden, zoomed FOV
  const adsView = resolvePlayerView(makeBaseState({ weaponId: 'sniper', isADS: true }));
  assert.equal(adsView.effectiveAds, true);
  assert.equal(adsView.sightMode.showSniperScope2D, true);
  assert.equal(adsView.showWeaponModel, false);
  assert.equal(
    computeTargetFovForView({
      baseFov: 80,
      adsFovDelta: -50,
      isSpectating: false,
      isDead: false,
      isEmoting: false,
      isSwitchingWeapon: false,
      effectiveAds: adsView.effectiveAds,
      isSliding: false,
      isSprinting: false,
    }),
    30
  );

  // 2. Start Emote: auto-exits ADS, hides sniper scope, weapon model becomes visible again, FOV returns to 80
  const emStart = beginEmoteTransition('tempest_aegis_emote');
  assert.equal(emStart.isADS, false);
  assert.equal(emStart.isEmoting, true);
  assert.equal(emStart.shouldSyncSight, true);
  assert.equal(emStart.shouldResetFov, true);

  const emoteView = resolvePlayerView(
    makeBaseState({
      weaponId: 'sniper',
      isADS: emStart.isADS,
      isEmoting: emStart.isEmoting,
      emoteId: emStart.emoteId,
    })
  );
  assert.equal(emoteView.effectiveAds, false);
  assert.equal(emoteView.sightMode.showSniperScope2D, false);
  assert.equal(emoteView.sightMode.showCrosshair, false);
  assert.equal(emoteView.showWeaponPivot, true);
  assert.equal(emoteView.showWeaponModel, true);
  assert.equal(
    computeTargetFovForView({
      baseFov: 80,
      adsFovDelta: -50,
      isSpectating: false,
      isDead: false,
      isEmoting: true,
      isSwitchingWeapon: false,
      effectiveAds: emoteView.effectiveAds,
      isSliding: false,
      isSprinting: false,
    }),
    80
  );

  // 3. End / Cancel Emote: hipfire crosshair & weapon cleanly restored, no scope stuck
  const emEnd = cancelEmoteTransition();
  const afterView = resolvePlayerView(
    makeBaseState({
      weaponId: 'sniper',
      isADS: emEnd.isADS,
      isEmoting: emEnd.isEmoting,
      emoteId: emEnd.emoteId,
    })
  );
  assert.equal(afterView.effectiveAds, false);
  assert.equal(afterView.sightMode.showSniperScope2D, false);
  assert.equal(afterView.sightMode.showCrosshair, true);
  assert.equal(afterView.showWeaponModel, true);
});

test('ADS -> Emote works identically for Mythic M249 (Tempest Aegis) and Mythic Shotgun (Eclipse Breacher)', () => {
  // Mythic M249 Tempest Aegis
  const tempestAds = resolvePlayerView(
    makeBaseState({ weaponId: 'lmg', isADS: true, hasTempestLmgSkin: true })
  );
  assert.equal(tempestAds.sightMode.showTempestSight2D, true);
  assert.equal(tempestAds.sightMode.hideTempestRailOptic3D, true);

  // Even if isADS were somehow true while emoting, single source of truth suppresses custom optic
  const tempestEmote = resolvePlayerView(
    makeBaseState({
      weaponId: 'lmg',
      isADS: true,
      isEmoting: true,
      emoteId: 'tempest_aegis_emote',
      hasTempestLmgSkin: true,
    })
  );
  assert.equal(tempestEmote.effectiveAds, false);
  assert.equal(tempestEmote.sightMode.showTempestSight2D, false);
  assert.equal(tempestEmote.sightMode.hideTempestRailOptic3D, false);
  assert.equal(tempestEmote.showWeaponModel, true);

  // Mythic SPAS-12 Eclipse Breacher
  const eclipseAds = resolvePlayerView(
    makeBaseState({ weaponId: 'shotgun', isADS: true, hasEclipseShotgunSkin: true })
  );
  assert.equal(eclipseAds.sightMode.showEclipseSight2D, true);
  assert.equal(eclipseAds.sightMode.hideEclipseRailOptic3D, true);

  const eclipseEmote = resolvePlayerView(
    makeBaseState({
      weaponId: 'shotgun',
      isADS: true,
      isEmoting: true,
      emoteId: 'eclipse_breacher_emote',
      hasEclipseShotgunSkin: true,
    })
  );
  assert.equal(eclipseEmote.effectiveAds, false);
  assert.equal(eclipseEmote.sightMode.showEclipseSight2D, false);
  assert.equal(eclipseEmote.sightMode.hideEclipseRailOptic3D, false);
  assert.equal(eclipseEmote.showWeaponModel, true);
});

test('Emote -> try ADS: ADS is strictly blocked while emoting', () => {
  assert.equal(
    canEnterAds({
      isPlaying: true,
      isDead: false,
      isSpectating: false,
      isEmoting: true,
      isMelee: false,
    }),
    false
  );
  assert.equal(
    canEnterAds({
      isPlaying: true,
      isDead: false,
      isSpectating: false,
      isEmoting: false,
      isMelee: false,
    }),
    true
  );
});

test('ADS -> Switch Weapon: cleanly exits ADS, hides scope/reticle, restores normal FOV', () => {
  const sw = resetViewOnWeaponSwitch();
  assert.equal(sw.isADS, false);
  assert.equal(sw.isEmoting, false);
  assert.equal(sw.shouldSyncSight, true);

  const switchingView = resolvePlayerView(
    makeBaseState({
      weaponId: 'sniper',
      isADS: true,
      isSwitchingWeapon: true,
    })
  );
  assert.equal(switchingView.effectiveAds, false);
  assert.equal(switchingView.sightMode.showSniperScope2D, false);
  assert.equal(switchingView.showWeaponModel, true);
  assert.equal(
    computeTargetFovForView({
      baseFov: 75,
      adsFovDelta: -45,
      isSpectating: false,
      isDead: false,
      isEmoting: false,
      isSwitchingWeapon: true,
      effectiveAds: switchingView.effectiveAds,
      isSliding: false,
      isSprinting: false,
    }),
    75
  );
});

test('ADS -> Death: resets ADS, emote, reload, all custom sights, and FOV cleanly', () => {
  const death = resetViewOnDeath();
  assert.equal(death.isADS, false);
  assert.equal(death.isEmoting, false);
  assert.equal(death.isReloading, false);
  assert.equal(death.shouldSyncSight, true);

  const deadView = resolvePlayerView(
    makeBaseState({
      weaponId: 'lmg',
      hasTempestLmgSkin: true,
      isADS: true,
      isDead: true,
    })
  );
  assert.equal(deadView.effectiveAds, false);
  assert.equal(deadView.sightMode.showTempestSight2D, false);
  assert.equal(deadView.sightMode.showCrosshair, false);
  assert.equal(deadView.showWeaponPivot, false);
  assert.equal(deadView.forceNeutralFov, true);
});

test('Online remote player emote display: active only when alive and not dying', () => {
  const playingEmote = resolveRemoteEmoteDisplay({
    alive: true,
    isDying: false,
    emoteId: 'tempest_aegis_emote',
  });
  assert.deepEqual(playingEmote, {
    active: true,
    emoteId: 'tempest_aegis_emote',
    actionState: 'emote',
  });

  const cancelled = resolveRemoteEmoteDisplay({
    alive: true,
    isDying: false,
    emoteId: null,
  });
  assert.deepEqual(cancelled, { active: false, emoteId: null, actionState: 'idle' });

  const deadRemote = resolveRemoteEmoteDisplay({
    alive: false,
    isDying: true,
    emoteId: 'eclipse_breacher_emote',
  });
  assert.deepEqual(deadRemote, { active: false, emoteId: null, actionState: 'idle' });
});

test('Match Over while ADS/Scoped: forces ADS off, hides Tempest/Void/Eclipse scopes, blocks re-entry, and restores neutral FOV', () => {
  const reset = resetViewOnMatchOver();
  assert.equal(reset.isADS, false);
  assert.equal(reset.shouldSyncSight, true);
  assert.equal(reset.shouldResetFov, true);

  assert.equal(
    canEnterAds({
      isPlaying: true,
      isMatchOver: true,
      isDead: false,
      isSpectating: false,
      isEmoting: false,
      isMelee: false,
    }),
    false
  );

  // Tempest Aegis M249 ADS stuck when match ends -> forced hidden
  const tempestMatchOver = resolvePlayerView(
    makeBaseState({
      weaponId: 'lmg',
      hasTempestLmgSkin: true,
      isADS: true,
      isMatchOver: true,
    })
  );
  assert.equal(tempestMatchOver.effectiveAds, false);
  assert.equal(tempestMatchOver.sightMode.showTempestSight2D, false);
  assert.equal(tempestMatchOver.sightMode.hideTempestRailOptic3D, false);
  assert.equal(tempestMatchOver.sightMode.showCrosshair, false);
  assert.equal(tempestMatchOver.forceNeutralFov, true);

  // Sniper scope stuck when match ends -> forced hidden
  const sniperMatchOver = resolvePlayerView(
    makeBaseState({
      weaponId: 'sniper',
      isADS: true,
      isMatchOver: true,
    })
  );
  assert.equal(sniperMatchOver.effectiveAds, false);
  assert.equal(sniperMatchOver.sightMode.showSniperScope2D, false);
  assert.equal(sniperMatchOver.forceNeutralFov, true);

  // Eclipse Shotgun sight stuck when match ends -> forced hidden
  const eclipseMatchOver = resolvePlayerView(
    makeBaseState({
      weaponId: 'shotgun',
      hasEclipseShotgunSkin: true,
      isADS: true,
      isMatchOver: true,
    })
  );
  assert.equal(eclipseMatchOver.effectiveAds, false);
  assert.equal(eclipseMatchOver.sightMode.showEclipseSight2D, false);
  assert.equal(eclipseMatchOver.forceNeutralFov, true);
});
