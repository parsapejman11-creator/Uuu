import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  CANDY_CANE_OPTIC_CENTER_Y,
  CandyCaneVfxPool,
  buildCandyCaneSovereignAK47,
} from './candyCaneAk3d';
import {
  ALLOWED_COSMETIC_IDS_BY_CATEGORY,
  COSMETIC_ITEM_BY_ID,
  LEGENDARY_AK47_CHRISTMAS_ID,
  isCandyCaneSovereignAk,
  isCandyCaneSovereignKill,
  resolveChristmasKillFeedDecor,
  resolveEffectiveMuzzleFlashColorInt,
  resolveEffectiveTracerColorInt,
  resolveRemoteWeaponSkinAccentHex,
  sanitizeOnlineCosmetics,
} from './cosmetics';

test('Candy Cane Sovereign AK-47 is registered in cosmetics catalog with icy-blue/gold FX resolvers', () => {
  const item = COSMETIC_ITEM_BY_ID.get(LEGENDARY_AK47_CHRISTMAS_ID);
  assert.ok(item, 'Candy Cane Sovereign must exist in COSMETIC_ITEM_BY_ID');
  assert.equal(item.category, 'ak47_skin');
  assert.equal(item.rarity, 'legendary');
  assert.equal(item.nameEn, 'AK-47: Candy Cane Sovereign');
  assert.ok(ALLOWED_COSMETIC_IDS_BY_CATEGORY.ak47_skin.has(LEGENDARY_AK47_CHRISTMAS_ID));

  const cos = { ak: LEGENDARY_AK47_CHRISTMAS_ID };
  assert.equal(isCandyCaneSovereignAk('ak47', cos), true);
  assert.equal(isCandyCaneSovereignKill('ak47', cos), true);
  assert.equal(isCandyCaneSovereignKill('m4a1', cos), false);

  const kfDecor = resolveChristmasKillFeedDecor('ak47', cos);
  assert.ok(kfDecor);
  assert.equal(kfDecor.variant, 'candy_cane');
  assert.equal(kfDecor.rowClassName, 'candy-cane-legendary');
  assert.equal(kfDecor.weaponIconKind, 'ak47');
  assert.ok(kfDecor.leftBracket.includes('🎄') && kfDecor.rightBracket.includes('🎄'));

  // Alternating icy-blue (0x7dd3fc) & frost-gold (0xfde047) tracers
  assert.equal(resolveEffectiveTracerColorInt('ak47', cos, 0), 0x7dd3fc);
  assert.equal(resolveEffectiveTracerColorInt('ak47', cos, 1), 0xfde047);
  assert.equal(resolveEffectiveTracerColorInt('ak47', cos, 2), 0x7dd3fc);

  // Icy-blue muzzle flash tint
  assert.equal(resolveEffectiveMuzzleFlashColorInt('ak47', cos), 0x93e6ff);

  // Remote weapon accent & allowlist sanitization
  assert.equal(resolveRemoteWeaponSkinAccentHex('ak47', cos), 0x38bdf8);
  assert.deepEqual(sanitizeOnlineCosmetics(cos), cos);
});

test('buildCandyCaneSovereignAK47 enforces zero PointLights, gold PBR spec, 4 fairy bulbs, exact ADS optic height & swaying charm', () => {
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

  const ak = buildCandyCaneSovereignAK47({ includeHands: false });

  try {
    // 1. Verify exact ADS optical alignment matches AK-47 adsPos.y (-0.0845)
    assert.equal(CANDY_CANE_OPTIC_CENTER_Y, 0.0845);
    assert.equal(ak.opticCenterY, 0.0845);

    // 2. Verify ZERO PointLights / dynamic lights anywhere inside weapon hierarchy
    let lightCount = 0;
    let goldMaterialFound = false;
    let unmappedBasicCount = 0;

    ak.group.traverse((obj) => {
      if ((obj as THREE.Light).isLight) {
        lightCount += 1;
      }
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh && mesh.material) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const mat of mats) {
          if (mat instanceof THREE.MeshStandardMaterial) {
            if (Math.abs(mat.metalness - 0.9) < 0.01 && Math.abs(mat.roughness - 0.2) < 0.01) {
              goldMaterialFound = true;
            }
          }
          if (mat instanceof THREE.MeshBasicMaterial && mat.toneMapped === false) {
            unmappedBasicCount += 1;
          }
        }
      }
    });

    assert.equal(lightCount, 0, 'Weapon must never spawn PointLights or any dynamic Light');
    assert.equal(goldMaterialFound, true, 'Must include metallic gold material (metalness 0.9, roughness 0.2)');
    assert.ok(unmappedBasicCount >= 5, 'Fairy bulbs, holographic reticle, and flash must use toneMapped: false');

    // 3. Verify 4 fairy-light bulbs, holographic reticle material, crystal snowflake emblem & swaying charm
    assert.equal(ak.fairyBulbCount, 4);
    assert.equal(ak.goldMaterial.metalness, 0.9);
    assert.equal(ak.goldMaterial.roughness, 0.2);
    assert.equal(ak.reticleMaterial.toneMapped, false, 'Holographic snowflake reticle must use toneMapped: false');
    assert.ok(ak.charmPivot, 'Miniature jingle-bell weapon charm must be mounted');
    assert.ok(ak.snowflakeMaterial, 'Raised crystal snowflake emblem material must be exposed');

    // 4. Verify animation updates charm pendulum sway and rhythmic glow without throwing
    const initialCharmZ = ak.charmPivot.rotation.z;
    const initialSnowGlow = ak.snowflakeMaterial.emissiveIntensity;
    ak.triggerShot();
    ak.updateAnimation(0.016, 1.2, true, 0.35, 0.2);
    ak.updateAnimation(0.016, 1.216, true, 0.35, 0.2);
    assert.notEqual(ak.charmPivot.rotation.z, initialCharmZ, 'Charm must sway dynamically with weapon motion/recoil');
    assert.notEqual(ak.snowflakeMaterial.emissiveIntensity, initialSnowGlow, 'Snowflake emblem glow must pulse');
  } finally {
    ak.dispose();
    if (prevDoc === undefined) {
      delete (globalThis as { document?: unknown }).document;
    } else {
      (globalThis as { document?: unknown }).document = prevDoc;
    }
  }
});

test('CandyCaneVfxPool uses single InstancedMesh Object Pool with zero PointLights, festive kill burst, ring & rising emblem', () => {
  const scene = new THREE.Scene();
  const pool = new CandyCaneVfxPool(scene, 56);

  try {
    let lightCount = 0;
    let instancedCount = 0;
    scene.traverse((obj) => {
      if ((obj as THREE.Light).isLight) lightCount += 1;
      if ((obj as THREE.InstancedMesh).isInstancedMesh) instancedCount += 1;
    });
    assert.equal(lightCount, 0, 'VFX pool must create zero dynamic lights');
    assert.equal(instancedCount, 1, 'VFX pool must batch all particles into 1 InstancedMesh');

    assert.equal(pool.getActiveParticleCount(), 0);
    pool.spawnMuzzleFrostSparks(new THREE.Vector3(0, 1.5, -1), 1.0, false);
    assert.ok(pool.getActiveParticleCount() > 0, 'Spawning muzzle sparks activates pooled particles');

    // Advance past muzzle particle lifetime
    for (let i = 0; i < 40; i++) {
      pool.update(0.02);
    }
    assert.equal(pool.getActiveParticleCount(), 0, 'Expired muzzle sparks must recycle cleanly');

    // Kill Burst: 14–18 ruby/gold/snow particles + ground ring + spinning rising golden bell/star emblem
    const killSpawned = pool.spawnCandyCaneKillBurst(new THREE.Vector3(3, 1.15, -5), false, 1.0, false, 0);
    assert.ok(killSpawned >= 14 && killSpawned <= 18, `Expected 14-18 particles, got ${killSpawned}`);
    pool.update(0.016);
    assert.ok(pool.getActiveParticleCount() >= 14);
    assert.equal(pool.getActiveRingCount(), 1);
    assert.equal(pool.getActiveEmblemCount(), 1);

    // Headshot kill spawns 18 particles + 2 golden-ruby rings + rising emblem
    const hsSpawned = pool.spawnCandyCaneKillBurst(new THREE.Vector3(-2, 1.15, -7), true, 1.0, false, 0);
    assert.equal(hsSpawned, 18);
    pool.update(0.016);
    assert.ok(pool.getActiveRingCount() >= 2);
    assert.ok(pool.getActiveEmblemCount() >= 1);

    // Advance past max emblem/particle lifetime (1.5s) to confirm clean recycle to 0
    for (let i = 0; i < 60; i++) {
      pool.update(0.03);
    }
    assert.equal(pool.getActiveParticleCount(), 0);
    assert.equal(pool.getActiveRingCount(), 0);
    assert.equal(pool.getActiveEmblemCount(), 0);
  } finally {
    pool.dispose();
  }
});
