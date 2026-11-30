import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  FROSTBITE_FREEZE_PHASE_SEC,
  FROSTBITE_MAX_POOLED_PARTICLES,
  FROSTBITE_MAX_POOLED_TRACERS,
  FROSTBITE_MUZZLE_POS,
  FROSTBITE_OPTIC_CENTER_Y,
  FrostbiteAwmVfxPool,
  buildFrostbiteSovereignAWM,
} from './frostbiteAwm3d';
import {
  ALLOWED_COSMETIC_IDS_BY_CATEGORY,
  COSMETIC_ITEM_BY_ID,
  LEGENDARY_SNIPER_CHRISTMAS_ID,
  isFrostbiteSovereignKill,
  resolveChristmasKillFeedDecor,
  resolveEffectiveMuzzleFlashColorInt,
  resolveEffectiveTracerColorInt,
  resolveRemoteWeaponSkinAccentHex,
  sanitizeOnlineCosmetics,
} from './cosmetics';
import {
  CHRISTMAS_SNIPER_SPIN_BANNER,
  CHRISTMAS_SNIPER_SPIN_BANNER_ID,
  getVisibleSpinBanners,
} from './spins.config';
import { shouldShowChristmasLuckyDraw } from './luckyDrawUi';

test('AWM: Frostbite Sovereign is registered in catalog with icy FX resolvers & online sync', () => {
  const item = COSMETIC_ITEM_BY_ID.get(LEGENDARY_SNIPER_CHRISTMAS_ID);
  assert.ok(item, 'AWM: Frostbite Sovereign must exist in COSMETIC_ITEM_BY_ID');
  assert.equal(item.category, 'sniper_skin');
  assert.equal(item.rarity, 'legendary');
  assert.equal(item.nameEn, 'AWM: Frostbite Sovereign');
  assert.ok(ALLOWED_COSMETIC_IDS_BY_CATEGORY.sniper_skin.has(LEGENDARY_SNIPER_CHRISTMAS_ID));

  const cos = { sn: LEGENDARY_SNIPER_CHRISTMAS_ID };
  assert.equal(isFrostbiteSovereignKill('sniper', cos), true);
  assert.equal(isFrostbiteSovereignKill('ak47', cos), false);

  const kfDecor = resolveChristmasKillFeedDecor('sniper', cos);
  assert.ok(kfDecor);
  assert.equal(kfDecor.variant, 'frostbite');
  assert.equal(kfDecor.rowClassName, 'frostbite-legendary');
  assert.equal(kfDecor.weaponIconKind, 'awm');
  assert.ok(kfDecor.leftBracket.includes('❄️') && kfDecor.rightBracket.includes('❄️'));

  assert.equal(resolveEffectiveTracerColorInt('sniper', cos), 0xe0f2fe);
  assert.equal(resolveEffectiveMuzzleFlashColorInt('sniper', cos), 0x7dd3fc);
  assert.equal(resolveRemoteWeaponSkinAccentHex('sniper', cos), 0x38bdf8);
  assert.deepEqual(sanitizeOnlineCosmetics(cos), cos);

  // Secrecy gate: Frostbite draw is strictly hidden when theme-christmas is inactive
  assert.equal(shouldShowChristmasLuckyDraw({ unlocked: false, theme: 'default' }), false);
  assert.equal(
    getVisibleSpinBanners(false).some((b) => b.id === CHRISTMAS_SNIPER_SPIN_BANNER_ID),
    false
  );
  assert.equal(
    getVisibleSpinBanners(true).some((b) => b.id === CHRISTMAS_SNIPER_SPIN_BANNER_ID),
    true
  );
  assert.equal(CHRISTMAS_SNIPER_SPIN_BANNER.featuredItemId, LEGENDARY_SNIPER_CHRISTMAS_ID);
});

test('buildFrostbiteSovereignAWM enforces 0 PointLights, titanium metalness 0.85, protruding ice shards, open chip optic & swaying snowflake charm', () => {
  const prevDoc = (globalThis as { document?: unknown }).document;
  const noop = () => undefined;
  const mockGrad = { addColorStop: noop };
  const mockCtx = new Proxy(
    {
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      lineCap: 'butt',
      createLinearGradient: () => mockGrad,
      createRadialGradient: () => mockGrad,
    } as Record<string, unknown>,
    {
      get(target, prop: string) {
        if (prop in target) return target[prop];
        return noop;
      },
    }
  );
  (globalThis as { document?: unknown }).document = {
    createElement: () => ({
      width: 256,
      height: 256,
      getContext: () => mockCtx,
    }),
  };

  const sniper = buildFrostbiteSovereignAWM({ includeHands: false });

  try {
    assert.equal(FROSTBITE_OPTIC_CENTER_Y, 0.098);
    assert.deepEqual(
      [sniper.muzzlePos.x, sniper.muzzlePos.y, sniper.muzzlePos.z],
      [...FROSTBITE_MUZZLE_POS]
    );
    assert.ok(sniper.iceShardCount >= 9, 'Must protrude low-poly 3D ice crystal shards');
    assert.ok(sniper.charmPivot, 'Must mount swaying icy snowflake weapon charm');
    assert.ok(sniper.opticGroup, 'Must mount compact titanium open chip holographic optic');

    let lightCount = 0;
    let silverTitaniumFound = false;
    let toneMappedFalseCount = 0;

    sniper.group.traverse((obj) => {
      if ((obj as THREE.Light).isLight) lightCount += 1;
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh && mesh.material) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const mat of mats) {
          if (
            mat instanceof THREE.MeshStandardMaterial &&
            Math.abs(mat.metalness - 0.85) < 0.01 &&
            Math.abs(mat.roughness - 0.2) < 0.01
          ) {
            silverTitaniumFound = true;
          }
          if (mat.toneMapped === false) {
            toneMappedFalseCount += 1;
          }
        }
      }
    });

    assert.equal(lightCount, 0, 'Frostbite AWM must create ZERO PointLights/dynamic lights');
    assert.equal(silverTitaniumFound, true, 'Must include silver-titanium finish (metalness 0.85, roughness 0.2)');
    assert.ok(toneMappedFalseCount >= 3, 'Icy core, veins & holographic chip reticle must use toneMapped: false');

    // Toggle optic visibility safely
    sniper.setOpticVisible(false);
    assert.equal(sniper.opticGroup.visible, false);
    sniper.setOpticVisible(true);
    assert.equal(sniper.opticGroup.visible, true);

    // Animation sways snowflake charm and updates emissive pulse cleanly
    const initCharmZ = sniper.charmPivot.rotation.z;
    const initCoreEmissive = sniper.emissiveMats[0].emissiveIntensity;
    sniper.triggerShotPulse();
    sniper.updateAnimation(0.016, 0.8, true, 0.45, 0.2);
    sniper.updateAnimation(0.016, 0.816, true, 0.45, 0.2);
    assert.notEqual(sniper.charmPivot.rotation.z, initCharmZ);
    assert.notEqual(sniper.emissiveMats[0].emissiveIntensity, initCoreEmissive);
  } finally {
    sniper.dispose();
    if (prevDoc === undefined) {
      delete (globalThis as { document?: unknown }).document;
    } else {
      (globalThis as { document?: unknown }).document = prevDoc;
    }
  }
});

test('FrostbiteAwmVfxPool uses strict Object Pooling (0 PointLights, 14-18 shatter shards, clean recycle)', () => {
  const scene = new THREE.Scene();
  const pool = new FrostbiteAwmVfxPool(scene, FROSTBITE_MAX_POOLED_PARTICLES);

  try {
    let lightCount = 0;
    let instancedCount = 0;
    scene.traverse((obj) => {
      if ((obj as THREE.Light).isLight) lightCount += 1;
      if ((obj as THREE.InstancedMesh).isInstancedMesh) instancedCount += 1;
    });

    assert.equal(lightCount, 0, 'FrostbiteAwmVfxPool must add ZERO dynamic lights');
    assert.equal(instancedCount, 1, 'Frost shards must be batched into 1 InstancedMesh');
    assert.equal(FROSTBITE_MAX_POOLED_TRACERS, 6);
    assert.equal(FROSTBITE_MAX_POOLED_PARTICLES, 64);

    assert.equal(pool.getActiveParticleCount(), 0);

    // Shot muzzle sparks + linear icy tracer
    pool.spawnIcyShotTracerAndMuzzle(
      new THREE.Vector3(0, 1.5, 0),
      new THREE.Vector3(0, 1.5, -24),
      1.0,
      false
    );
    pool.update(0.016);
    assert.ok(pool.getActiveParticleCount() > 0 && pool.getActiveParticleCount() <= 8);

    // Clear tracer sparks before checking kill shatter shard count
    for (let i = 0; i < 30; i++) pool.update(0.03);
    assert.equal(pool.getActiveParticleCount(), 0);

    // Frost Shatter Kill: Phase 1 (0.2s icy freeze shell) -> Phase 2 (16-20 pointed shards + Frost Nova ring)
    assert.equal(FROSTBITE_FREEZE_PHASE_SEC, 0.2);
    const spawnedNormal = pool.spawnFrostShatterKill(new THREE.Vector3(2, 1.1, -6), false, 1.0, false, 0);
    assert.ok(spawnedNormal >= 20 && spawnedNormal <= 24);
    pool.update(0.05);
    assert.equal(pool.getActiveFreezeShellCount(), 1, '0.2s icy freeze shell must be active before shatter');
    assert.equal(pool.getPendingShatterCount(), 1, 'Heavy shatter explosion must wait for 0.2s freeze end');
    assert.equal(pool.getActiveFrostNovaRingCount(), 0, 'Frost Nova fires at 0.2s shatter');

    // Advance past 0.20s freeze -> shatter triggers 16-20 shards + Frost Nova ring
    for (let i = 0; i < 4; i++) pool.update(0.045);
    assert.equal(pool.getPendingShatterCount(), 0);
    assert.ok(pool.getActiveParticleCount() >= 16 && pool.getActiveParticleCount() <= 24);
    assert.equal(pool.getActiveFrostNovaRingCount(), 1, 'Frost Nova ground shockwave must expand at shatter');

    const spawnedHs = pool.spawnFrostShatterKill(new THREE.Vector3(-2, 1.1, -8), true, 1.0, false, 0);
    assert.ok(spawnedHs >= 22 && spawnedHs <= 24);

    // Stress recycle: spamming spawns never exceeds FROSTBITE_MAX_POOLED_PARTICLES
    for (let i = 0; i < 10; i++) {
      pool.spawnFrostShatterKill(new THREE.Vector3(i, 1, -5), true, 1.0, false, 0);
    }
    for (let i = 0; i < 6; i++) pool.update(0.04);
    assert.ok(pool.getActiveParticleCount() <= FROSTBITE_MAX_POOLED_PARTICLES);

    // Advance past max particle & nova lifetime to confirm clean recycle back to 0
    for (let i = 0; i < 60; i++) pool.update(0.03);
    assert.equal(pool.getActiveParticleCount(), 0);
    assert.equal(pool.getActiveFreezeShellCount(), 0);
    assert.equal(pool.getActiveFrostNovaRingCount(), 0);
  } finally {
    pool.dispose();
  }
});
