import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  LEGENDARY_AK47_CHRISTMAS_ID,
  LEGENDARY_KATANA_CHRISTMAS_ID,
  LEGENDARY_SNIPER_CHRISTMAS_ID,
  getCosmeticItem,
  isFrostbiteKatanaKill,
  resolveChristmasKillFeedDecor,
  resolveRemoteWeaponSkinAccentHex,
  toOnlineSyncedCosmetics,
} from './cosmetics';
import {
  CHRISTMAS_KATANA_SPIN_BANNER,
  CHRISTMAS_KATANA_SPIN_BANNER_ID,
  getVisibleSpinBanners,
} from './spins.config';
import {
  getWeaponSliderMeta,
  isChristmasLegendaryWin,
  weaponHasAdsSlide,
} from './luckyDrawUi';
import {
  FROSTBITE_KATANA_FREEZE_PHASE_SEC,
  FROSTBITE_KATANA_MAX_POOLED_PARTICLES,
  FrostbiteKatanaVfxPool,
  buildFrostbiteKatana3D,
} from './frostbiteKatana3d';

function withMockCanvasDocument<T>(fn: () => T): T {
  const prevDoc = (globalThis as unknown as { document?: unknown }).document;
  const noop = () => {};
  const fakeGrad = { addColorStop: noop };
  const fakeCtx = {
    createLinearGradient: () => fakeGrad,
    createRadialGradient: () => fakeGrad,
    fillRect: noop,
    beginPath: noop,
    moveTo: noop,
    lineTo: noop,
    closePath: noop,
    fill: noop,
    stroke: noop,
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    arc: noop,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'round',
  };
  (globalThis as unknown as { document: unknown }).document = {
    createElement: () => ({
      width: 512,
      height: 128,
      getContext: () => fakeCtx,
    }),
  };
  try {
    return fn();
  } finally {
    if (prevDoc === undefined) {
      delete (globalThis as unknown as { document?: unknown }).document;
    } else {
      (globalThis as unknown as { document?: unknown }).document = prevDoc;
    }
  }
}

test('Katana: Frostbite Sovereign is registered as a Legendary katana skin', () => {
  const item = getCosmeticItem(LEGENDARY_KATANA_CHRISTMAS_ID);
  assert.ok(item, 'Expected Katana: Frostbite Sovereign in COSMETIC_CATALOG');
  assert.equal(item.id, 'katana_frostbite_sovereign');
  assert.equal(item.category, 'katana_skin');
  assert.equal(item.rarity, 'legendary');
  assert.equal(
    resolveRemoteWeaponSkinAccentHex('katana', { kt: LEGENDARY_KATANA_CHRISTMAS_ID }),
    0x38bdf8
  );
});

test('Katana: Frostbite Sovereign spin banner is strictly hidden unless Christmas theme is active', () => {
  const normalBanners = getVisibleSpinBanners(false);
  assert.equal(
    normalBanners.some((b) => b.id === CHRISTMAS_KATANA_SPIN_BANNER_ID),
    false,
    'Normal users must not see the Christmas Katana banner'
  );

  const christmasBanners = getVisibleSpinBanners(true);
  const katanaBanner = christmasBanners.find((b) => b.id === CHRISTMAS_KATANA_SPIN_BANNER_ID);
  assert.ok(katanaBanner, 'Christmas theme must expose the Christmas Katana banner');
  assert.equal(katanaBanner.featuredItemId, LEGENDARY_KATANA_CHRISTMAS_ID);
  assert.equal(CHRISTMAS_KATANA_SPIN_BANNER.featuredItemId, LEGENDARY_KATANA_CHRISTMAS_ID);
  assert.equal(
    isChristmasLegendaryWin(CHRISTMAS_KATANA_SPIN_BANNER_ID, {
      id: LEGENDARY_KATANA_CHRISTMAS_ID,
      rarity: 'legendary',
    }),
    true
  );
});

test('Katana: Frostbite Sovereign enforces the strict 6-slide rule (NO 7th ADS scope slide)', () => {
  assert.equal(weaponHasAdsSlide(LEGENDARY_KATANA_CHRISTMAS_ID), false);
  const slides = getWeaponSliderMeta(LEGENDARY_KATANA_CHRISTMAS_ID);
  assert.equal(slides.length, 6, 'Katana slider must have exactly 6 slides');
  assert.equal(
    slides.some((s) => s.id === 'ads_view'),
    false,
    'Katana must never include an ads_view slide'
  );
  assert.equal(slides[0].badgeFa, '۱/۶');
  assert.equal(slides[5].badgeFa, '۶/۶');
});

test('isFrostbiteKatanaKill & resolveChristmasKillFeedDecor produce a distinct Katana Kill Feed banner', () => {
  const synced = toOnlineSyncedCosmetics({
    ak47_skin: null,
    sniper_skin: null,
    m249_skin: null,
    shotgun_skin: null,
    katana_skin: LEGENDARY_KATANA_CHRISTMAS_ID,
    rpg_skin: null,
    kill_icon: null,
    muzzle_flash: null,
    tracer_color: null,
    name_badge: null,
    crosshair_color: null,
    name_frame: null,
  });

  assert.equal(isFrostbiteKatanaKill('katana', synced), true);
  assert.equal(isFrostbiteKatanaKill('ak47', synced), false);
  assert.equal(isFrostbiteKatanaKill('sniper', synced), false);

  const katanaDecor = resolveChristmasKillFeedDecor('katana', synced);
  const akDecor = resolveChristmasKillFeedDecor('ak47', { ak: LEGENDARY_AK47_CHRISTMAS_ID });
  const awmDecor = resolveChristmasKillFeedDecor('sniper', { sn: LEGENDARY_SNIPER_CHRISTMAS_ID });

  assert.ok(katanaDecor);
  assert.equal(katanaDecor.variant, 'frostbite_katana');
  assert.equal(katanaDecor.rowClassName, 'frostbite-katana-legendary');
  assert.equal(katanaDecor.weaponIconKind, 'katana');
  assert.equal(katanaDecor.leftBracket, '⟪❄️ ⚔️');
  assert.equal(katanaDecor.rightBracket, '⚔️ ❄️⟫');
  assert.notEqual(katanaDecor.rowClassName, akDecor?.rowClassName);
  assert.notEqual(katanaDecor.rowClassName, awmDecor?.rowClassName);
  assert.notEqual(katanaDecor.leftBracket, akDecor?.leftBracket);
  assert.notEqual(katanaDecor.leftBracket, awmDecor?.leftBracket);
});

test('buildFrostbiteKatana3D builds cleanly with 0 PointLights and animates bell sway', () => {
  withMockCanvasDocument(() => {
    const model = buildFrostbiteKatana3D({ includeHands: false, maxAnisotropy: 1 });
    let pointLightCount = 0;
    let meshCount = 0;
    model.group.traverse((obj) => {
      if (obj instanceof THREE.PointLight) pointLightCount++;
      if (obj instanceof THREE.Mesh) meshCount++;
    });
    assert.equal(pointLightCount, 0, 'Must never add any PointLight on the weapon');
    assert.ok(meshCount >= 18, `Expected rich sculpted meshes, got ${meshCount}`);

    model.triggerSlash();
    model.updateAnimation(0.016, 1.2, true, 0.25, -0.15);
    assert.ok(
      Math.abs(model.bellPivot.rotation.z) > 0.001 || Math.abs(model.bellPivot.rotation.x) > 0.001,
      'Golden bell charm should swing when animated after slash'
    );
    model.dispose();
  });
});

test('FrostbiteKatanaVfxPool uses object pooling with 0 PointLights and spawns slash & shatter VFX', () => {
  const scene = new THREE.Scene();
  const pool = new FrostbiteKatanaVfxPool(scene, FROSTBITE_KATANA_MAX_POOLED_PARTICLES);

  let pointLights = 0;
  scene.traverse((obj) => {
    if (obj instanceof THREE.PointLight) pointLights++;
  });
  assert.equal(pointLights, 0, 'VFX pool must contain 0 PointLights');

  // Spawn slash arc + snow specks
  pool.spawnFrostSlashArc(
    new THREE.Vector3(0, 1.6, 0),
    new THREE.Vector3(0, 0, -1),
    new THREE.Quaternion(),
    1,
    1,
    false
  );
  assert.ok(pool.getActiveParticleCount() > 0, 'Slash should activate pooled snow/ice specks');

  // Spawn Frost Shatter Kill -> Phase 1 freeze flash -> Phase 2 crystal shard burst
  pool.clear();
  assert.equal(pool.getActiveParticleCount(), 0);
  pool.spawnFrostShatterKill(new THREE.Vector3(2, 1.15, -3), true, 1, false, 0);
  // Step past the brief freeze phase (update clamps dt <= 0.05s per frame)
  const stepsToDetonate = Math.ceil((FROSTBITE_KATANA_FREEZE_PHASE_SEC + 0.04) / 0.04);
  for (let i = 0; i < stepsToDetonate; i++) {
    pool.update(0.04);
  }
  const shatterCount = pool.getActiveParticleCount();
  assert.ok(
    shatterCount >= 14 && shatterCount <= FROSTBITE_KATANA_MAX_POOLED_PARTICLES,
    `Expected 14+ pooled shatter particles within cap, got ${shatterCount}`
  );

  // Let all particles expire naturally
  for (let i = 0; i < 40; i++) {
    pool.update(0.05);
  }
  assert.equal(pool.getActiveParticleCount(), 0, 'Pooled particles must cleanly deactivate after life');
  pool.dispose();
});
