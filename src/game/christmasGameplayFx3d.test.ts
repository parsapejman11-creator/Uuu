import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  createChristmasGameplayFx3d,
  CHRISTMAS_FLYING_HAT_LIFETIME_SEC,
  CHRISTMAS_FOOTPRINT_POOL_SIZE,
  CHRISTMAS_FOOTPRINT_LIFETIME_SEC,
  CHRISTMAS_FOOTPRINT_STRIDE_DIST,
  type ChristmasBotTarget,
  type ChristmasPickupTarget,
} from './christmasGameplayFx3d';
import { SoundEngine } from './sound';

function createMockBot(x = 0, z = 0, scale = 1): ChristmasBotTarget & { root: THREE.Group } {
  const root = new THREE.Group();
  root.position.set(x, 0, z);
  root.scale.setScalar(scale);
  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), new THREE.MeshBasicMaterial());
  headMesh.position.set(0, 1.78, 0);
  root.add(headMesh);
  root.updateMatrixWorld(true);
  return { root, headMesh, alive: true, cfg: { scale } };
}

function createMockPickup(type: 'hp' | 'armor' | 'power', x: number, z: number): ChristmasPickupTarget {
  const group = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.45, 0.65), new THREE.MeshBasicMaterial());
  box.userData.isStandardPickupMesh = true;
  group.add(box);
  if (type === 'hp') {
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.36), new THREE.MeshBasicMaterial());
    cross.userData.isStandardPickupMesh = true;
    group.add(cross);
  }
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.72, 12), new THREE.MeshBasicMaterial());
  ring.userData.isRing = true;
  group.add(ring);
  group.position.set(x, 0.6, z);
  return { group, type };
}

describe('christmasGameplayFx3d — 4 Christmas-only 60fps gameplay features', () => {
  it('stays completely inactive in normal mode and creates zero PointLights', () => {
    const scene = new THREE.Scene();
    const fx = createChristmasGameplayFx3d(scene);
    const bot = createMockBot(3, -4);
    const pickup = createMockPickup('hp', -10, -10);
    scene.add(bot.root, pickup.group);

    fx.attachBot(bot);
    fx.syncPickups([pickup]);

    assert.equal(fx.isEnabled(), false);
    assert.equal(fx.popBotSantaHat(bot), false);
    assert.equal(fx.spawnIceImpact(new THREE.Vector3(1, 1, 1)), 0);

    let pointLightCount = 0;
    scene.traverse((obj) => {
      if (obj instanceof THREE.PointLight) pointLightCount++;
    });
    assert.equal(pointLightCount, 0, 'Must never add any PointLight');

    const state = fx.getRuntimeState();
    assert.equal(state.attachedBotHatCount, 0);
    assert.equal(state.swappedPickupCount, 0);
    assert.equal(state.activeIceParticleCount, 0);
    assert.equal(state.activeFootprintCount, 0);

    // Standard pickup meshes remain visible in normal mode
    const stdChildren = pickup.group.children.filter((c) => c.userData.isStandardPickupMesh);
    assert.equal(stdChildren.length, 2);
    assert.ok(stdChildren.every((c) => c.visible));

    fx.dispose();
  });

  it('attaches shared-geometry Santa hats to all bots, pops off on headshot with 2s fade-out, and cleans up on disable', () => {
    const scene = new THREE.Scene();
    const fx = createChristmasGameplayFx3d(scene);
    const botA = createMockBot(2, -5, 1.0);
    const botB = createMockBot(-4, -8, 1.25);
    scene.add(botA.root, botB.root);

    fx.setEnabled(true);
    fx.syncBots([botA, botB]);

    const s1 = fx.getRuntimeState();
    assert.equal(s1.attachedBotHatCount, 2);

    const hatA = botA.headMesh.children.find((c) => c.userData?.isChristmasBotHat) as THREE.Mesh;
    const hatB = botB.headMesh.children.find((c) => c.userData?.isChristmasBotHat) as THREE.Mesh;
    assert.ok(hatA && hatB, 'Both bots must wear Santa hats');
    assert.equal(hatA.geometry, s1.sharedSantaHatGeometry, 'Bot A hat must reuse shared geometry');
    assert.equal(hatB.geometry, s1.sharedSantaHatGeometry, 'Bot B hat must reuse shared geometry');
    assert.equal(hatA.material, s1.sharedSantaHatMaterial, 'Bot A hat must reuse shared material');
    assert.equal(hatB.material, s1.sharedSantaHatMaterial, 'Bot B hat must reuse shared material');

    // Headshot pops Bot A's hat off into the flying hat pool
    const popped = fx.popBotSantaHat(botA, new THREE.Vector3(0, 0, -1));
    assert.equal(popped, true);
    // Double headshot on same bot does not pop twice
    assert.equal(fx.popBotSantaHat(botA, new THREE.Vector3(0, 0, -1)), false);

    const s2 = fx.getRuntimeState();
    assert.equal(s2.attachedBotHatCount, 1);
    assert.equal(s2.poppedBotHatCount, 1);
    assert.equal(s2.activeFlyingHatCount, 1);
    assert.equal(botA.headMesh.children.some((c) => c.userData?.isChristmasBotHat), false);

    // Step simulation past 0.5s: flying hat still active and moving/falling
    for (let i = 0; i < 15; i++) fx.update(0.033);
    assert.equal(fx.getRuntimeState().activeFlyingHatCount, 1);

    // Step simulation past CHRISTMAS_FLYING_HAT_LIFETIME_SEC (2.0s): flying hat fades out and returns to pool
    for (let i = 0; i < 65; i++) fx.update(0.033);
    assert.ok(CHRISTMAS_FLYING_HAT_LIFETIME_SEC === 2.0);
    assert.equal(fx.getRuntimeState().activeFlyingHatCount, 0);

    // Respawning/recycling a dead bot resets popped hat state so it regrows a fresh Santa hat
    botA.alive = false;
    fx.syncBots([botA, botB]);
    botA.alive = true;
    fx.syncBots([botA, botB]);
    assert.equal(fx.getRuntimeState().attachedBotHatCount, 2);
    assert.equal(botA.headMesh.children.some((c) => c.userData?.isChristmasBotHat), true);

    // Disabling Christmas mode immediately strips both hats too
    fx.setEnabled(false);
    assert.equal(fx.getRuntimeState().attachedBotHatCount, 0);
    assert.equal(botA.headMesh.children.some((c) => c.userData?.isChristmasBotHat), false);
    assert.equal(botB.headMesh.children.some((c) => c.userData?.isChristmasBotHat), false);

    fx.dispose();
  });

  it('swaps pickup box meshes to shared Christmas Gift Boxes and restores standard boxes on disable without altering coordinates', () => {
    const scene = new THREE.Scene();
    const fx = createChristmasGameplayFx3d(scene);
    const hpPickup = createMockPickup('hp', -10, -10);
    const armorPickup = createMockPickup('armor', 10, -10);
    const powerPickupA = createMockPickup('power', 0, -20);
    const powerPickupB = createMockPickup('power', 0, 20);
    const allPickups = [hpPickup, armorPickup, powerPickupA, powerPickupB];

    fx.setEnabled(true);
    fx.syncPickups(allPickups);

    const state = fx.getRuntimeState();
    assert.equal(state.swappedPickupCount, 4);

    for (const p of allPickups) {
      const stdMeshes = p.group.children.filter((c) => c.userData.isStandardPickupMesh);
      assert.ok(stdMeshes.every((c) => !c.visible), 'Standard pickup box/cross must be hidden in Christmas mode');
      const giftMesh = p.group.children.find((c) => c.userData?.isChristmasGiftBox) as THREE.Mesh;
      assert.ok(giftMesh && giftMesh.visible, 'Christmas Gift Box mesh must be attached & visible');
      assert.equal(giftMesh.material, state.sharedGiftMaterial, 'All gift boxes must share 1 material');
      assert.ok(
        giftMesh.geometry === state.sharedGiftRedGeometry || giftMesh.geometry === state.sharedGiftGreenGeometry,
        'Gift box must reuse shared red or green geometry'
      );
      const ring = p.group.children.find((c) => c.userData.isRing);
      assert.ok(ring?.visible, 'Pickup ring remains intact');
    }

    // Coordinates remain untouched
    assert.equal(hpPickup.group.position.x, -10);
    assert.equal(hpPickup.group.position.z, -10);

    // Disabling Christmas mode restores standard pickup visuals 100%
    fx.setEnabled(false);
    assert.equal(fx.getRuntimeState().swappedPickupCount, 0);
    for (const p of allPickups) {
      const stdMeshes = p.group.children.filter((c) => c.userData.isStandardPickupMesh);
      assert.ok(stdMeshes.every((c) => c.visible), 'Standard pickup meshes must be restored on disable');
      const giftMesh = p.group.children.find((c) => c.userData?.isChristmasGiftBox);
      assert.equal(giftMesh, undefined, 'Gift box mesh must be removed on disable');
    }

    fx.dispose();
  });

  it('spawns 4-5 pooled white/icy-blue bullet impact particles and fades them out quickly', () => {
    const scene = new THREE.Scene();
    const fx = createChristmasGameplayFx3d(scene);
    fx.setEnabled(true);

    const count1 = fx.spawnIceImpact(new THREE.Vector3(2, 1.5, -3), new THREE.Vector3(0, 0, 1));
    assert.ok(count1 >= 4 && count1 <= 5, `Expected 4-5 icy particles, got ${count1}`);
    assert.equal(fx.getRuntimeState().activeIceParticleCount, count1);

    // Advance 0.5s -> all tiny icy sparks expire cleanly
    for (let i = 0; i < 16; i++) fx.update(0.035);
    assert.equal(fx.getRuntimeState().activeIceParticleCount, 0);

    fx.dispose();
  });

  it('places snowy footprints in a bounded 8-slot circular pool while walking and fades them after 2-3s', () => {
    const scene = new THREE.Scene();
    const fx = createChristmasGameplayFx3d(scene);
    fx.setEnabled(true);

    // Seed initial position
    fx.update(0.016, { x: 0, z: 0, yaw: 0, walkingOnGround: true });

    // Walk 18 meters smoothly (more than 18 strides -> must stay capped at <= 8 pooled footprints!)
    let x = 0;
    for (let step = 0; step < 90; step++) {
      x += 0.2;
      fx.update(0.02, { x, z: 0, yaw: -Math.PI / 2, walkingOnGround: true });
    }
    const midState = fx.getRuntimeState();
    assert.ok(midState.activeFootprintCount > 0, 'Walking must leave snowy footprints');
    assert.ok(
      midState.activeFootprintCount <= CHRISTMAS_FOOTPRINT_POOL_SIZE,
      `Active footprints must never exceed pool size ${CHRISTMAS_FOOTPRINT_POOL_SIZE}`
    );
    assert.equal(CHRISTMAS_FOOTPRINT_POOL_SIZE, 8);
    assert.ok(CHRISTMAS_FOOTPRINT_STRIDE_DIST > 0.5);

    // Stop walking and wait past CHRISTMAS_FOOTPRINT_LIFETIME_SEC (2.5s) -> all footprints fade out cleanly
    for (let i = 0; i < 90; i++) {
      fx.update(0.035, { x, z: 0, yaw: -Math.PI / 2, walkingOnGround: false });
    }
    assert.ok(CHRISTMAS_FOOTPRINT_LIFETIME_SEC >= 2.0 && CHRISTMAS_FOOTPRINT_LIFETIME_SEC <= 3.0);
    assert.equal(fx.getRuntimeState().activeFootprintCount, 0);

    fx.dispose();
  });

  it('plays tactical Web Audio Christmas headshot bell safely without external audio files', () => {
    const sm = new SoundEngine();
    // Safe no-op before AudioContext init
    assert.doesNotThrow(() => sm.playChristmasHeadshotBell());

    // Mock minimal Web Audio API nodes to verify bell chime synthesis
    let oscStarted = 0;
    const makeParam = () => ({
      value: 0,
      setValueAtTime: () => {},
      linearRampToValueAtTime: () => {},
      exponentialRampToValueAtTime: () => {},
    });
    const fakeCtx = {
      currentTime: 1.0,
      destination: {},
      createOscillator: () => ({
        type: 'sine',
        frequency: makeParam(),
        connect: (n: unknown) => n,
        start: () => {
          oscStarted++;
        },
        stop: () => {},
      }),
      createGain: () => ({
        gain: makeParam(),
        connect: (n: unknown) => n,
      }),
      createBiquadFilter: () => ({
        type: 'highpass',
        frequency: makeParam(),
        Q: makeParam(),
        connect: (n: unknown) => n,
      }),
      createBufferSource: () => ({
        buffer: null,
        connect: (n: unknown) => n,
        start: () => {},
        stop: () => {},
      }),
    };
    (sm as unknown as { ctx: unknown; enabled: boolean }).ctx = fakeCtx;
    (sm as unknown as { ctx: unknown; enabled: boolean }).enabled = true;

    sm.playChristmasHeadshotBell();
    assert.equal(oscStarted, 6, 'Should schedule 2 rapid 3-partial metallic sleigh-bell chimes');
  });
});
