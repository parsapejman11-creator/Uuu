import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  STANDARD_CHARACTER_HEIGHT,
  TPS_CAMERA_SPEC,
  createTpsCameraState,
  measureCharacterScreenFraming,
  updateThirdPersonCamera,
} from './tpsCamera';
import { createTpsWeaponRig } from './tpsWeapons';
import {
  buildStandardizedDefaultSoldier,
  createTpsCharacterAnimator,
  type TpsAnimationInput,
} from './tpsAnimator';

function makeBaseAnimInput(overrides: Partial<TpsAnimationInput> = {}): TpsAnimationInput {
  return {
    velX: 0,
    velY: 0,
    velZ: 0,
    charYaw: 0,
    aimPitchRad: 0,
    aimWorldPoint: new THREE.Vector3(0, 1.34, 25),
    onGround: true,
    isSprinting: false,
    isCrouching: false,
    isSliding: false,
    slideProgress01: 0,
    isADS: false,
    recoil01: 0,
    isReloading: false,
    reloadProgress01: 0,
    switchDraw01: 0,
    hitFlinch01: 0,
    isDead: false,
    deathElapsedSec: 0,
    weaponKind: 'rifle',
    ...overrides,
  };
}

test('StandardizedDefaultSoldier normalizes to exact 1.75m Box3 height, feet at y=0, and slim <=0.54m shoulder width', () => {
  const soldier = buildStandardizedDefaultSoldier('rifle');
  assert.ok(
    Math.abs(soldier.metrics.height - STANDARD_CHARACTER_HEIGHT) < 0.01,
    `Expected height ~${STANDARD_CHARACTER_HEIGHT}m, got ${soldier.metrics.height.toFixed(4)}m`
  );
  assert.ok(
    Math.abs(soldier.metrics.minY) < 0.01,
    `Expected minY ~0, got ${soldier.metrics.minY.toFixed(4)}m`
  );
  assert.ok(
    soldier.metrics.width <= 0.54,
    `Expected slim shoulder width <= 0.54m, got ${soldier.metrics.width.toFixed(4)}m`
  );
  assert.equal(soldier.animator.hasUsableRig, true);
  assert.ok(soldier.animator.bones.rightHand, 'Default soldier must expose rightHand bone');
  assert.ok(soldier.animator.bones.leftHand, 'Default soldier must expose leftHand bone');
  assert.ok(soldier.animator.holsteredWeapon, 'Default soldier must mount holstered back weapon');
  soldier.dispose();
});

test('3P Hip-Fire camera places character in left-third (headNdcX in [-0.45,-0.18]) and feet clearly above bottom HUD (feetNdcY > -0.68)', () => {
  for (const aspect of [16 / 9, 20 / 9, 19.5 / 9]) {
    const cam = new THREE.PerspectiveCamera(62, aspect, 0.1, 200);
    const state = createTpsCameraState();

    // Run enough steps to settle cleanly at hip-fire
    for (let i = 0; i < 40; i++) {
      updateThirdPersonCamera({
        camera: cam,
        state,
        dt: 0.016,
        playerX: 0,
        playerY: 0,
        playerZ: 0,
        yaw: 0,
        pitch: 0,
        isADS: false,
        isSniperScoped: false,
        isSliding: false,
        isCrouching: false,
        isSprinting: false,
        staticWallMeshes: [],
        aimRaycastTargets: [],
      });
    }

    const framing = measureCharacterScreenFraming(0, 0, 0, cam);
    assert.ok(
      framing.headNdcX >= -0.45 && framing.headNdcX <= -0.18,
      `aspect=${aspect.toFixed(2)}: expected headNdcX in [-0.45, -0.18], got ${framing.headNdcX.toFixed(3)}`
    );
    assert.ok(
      framing.feetNdcY > -0.68,
      `aspect=${aspect.toFixed(2)}: expected feetNdcY > -0.68, got ${framing.feetNdcY.toFixed(3)}`
    );
    assert.equal(framing.inLeftThird, true);
    assert.equal(framing.feetAboveHud, true);
    assert.ok(Math.abs(cam.fov - TPS_CAMERA_SPEC.hipFov) < 0.2);
  }
});

test('3P ADS stays outside right shoulder (NEVER zooms into back of helmet) with 44 deg FOV', () => {
  const cam = new THREE.PerspectiveCamera(62, 20 / 9, 0.1, 200);
  const state = createTpsCameraState();

  for (let i = 0; i < 60; i++) {
    updateThirdPersonCamera({
      camera: cam,
      state,
      dt: 0.016,
      playerX: 0,
      playerY: 0,
      playerZ: 0,
      yaw: 0,
      pitch: 0,
      isADS: true,
      isSniperScoped: false,
      isSliding: false,
      isCrouching: false,
      isSprinting: false,
      staticWallMeshes: [],
      aimRaycastTargets: [],
    });
  }

  const framing = measureCharacterScreenFraming(0, 0, 0, cam);
  assert.ok(Math.abs(cam.fov - TPS_CAMERA_SPEC.adsFov) < 0.3, `Expected ADS FOV ~44, got ${cam.fov}`);
  assert.ok(
    framing.headNdcX <= -0.32,
    `ADS head must stay cleanly left of center crosshair (<= -0.32), got ${framing.headNdcX.toFixed(3)}`
  );
  assert.ok(
    state.currentRight >= 0.5,
    `ADS rightOffset must NEVER drop to 0, got ${state.currentRight}`
  );
});

test('Anti-helmet-clip guard pulls camera forward from walls, fades avatar < 1.10m, and hides < 0.85m', () => {
  const cam = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 200);
  const state = createTpsCameraState();
  // Place a solid static wall directly behind the player at z = +0.72 (camera wants z = +2.85)
  const wall = new THREE.Mesh(new THREE.BoxGeometry(8, 4, 0.2), new THREE.MeshBasicMaterial());
  wall.position.set(0, 1.5, 0.72);
  wall.updateMatrixWorld(true);

  for (let i = 0; i < 40; i++) {
    updateThirdPersonCamera({
      camera: cam,
      state,
      dt: 0.016,
      playerX: 0,
      playerY: 0,
      playerZ: 0,
      yaw: 0,
      pitch: 0,
      isADS: false,
      isSniperScoped: false,
      isSliding: false,
      isCrouching: false,
      isSprinting: false,
      staticWallMeshes: [wall],
      aimRaycastTargets: [wall],
    });
  }

  assert.equal(state.hitWall, true);
  assert.ok(cam.position.z < 0.72, `Camera must stay in front of wall z=0.72, got ${cam.position.z}`);
  assert.ok(
    state.camToHeadDist < 1.1,
    `Expected camToHeadDist < 1.10m against close wall, got ${state.camToHeadDist.toFixed(3)}`
  );
  assert.ok(
    state.avatarOpacity < 1 || !state.avatarVisible,
    `Expected avatar fade or hide when pinned against wall (dist=${state.camToHeadDist.toFixed(3)})`
  );
  wall.geometry.dispose();
  (wall.material as THREE.Material).dispose();
});

test('3P Weapons expose realistic lengths and explicit gripSocket, foregripSocket, and muzzleSocket', () => {
  const rig = createTpsWeaponRig('rifle');
  const grip = new THREE.Vector3();
  const foregrip = new THREE.Vector3();
  const muzzle = new THREE.Vector3();

  const expectedRanges: Record<'rifle' | 'sniper' | 'pistol', [number, number]> = {
    rifle: [0.78, 0.96],
    sniper: [1.05, 1.28],
    pistol: [0.18, 0.3],
  };

  for (const kind of ['rifle', 'sniper', 'pistol'] as const) {
    rig.setKind(kind);
    rig.root.updateMatrixWorld(true);
    rig.gripSocket.getWorldPosition(grip);
    rig.foregripSocket.getWorldPosition(foregrip);
    rig.getMuzzleWorldPos(muzzle);

    assert.ok(muzzle.z > grip.z, `${kind}: muzzle must be forward (+Z) of grip`);
    assert.ok(foregrip.z >= grip.z, `${kind}: foregrip must be at or forward of grip`);

    // Measure only visible meshes (THREE.Box3.setFromObject includes hidden siblings)
    const box = new THREE.Box3();
    rig.root.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh && m.visible && m.parent?.visible) {
        box.expandByObject(m);
      }
    });
    const size = new THREE.Vector3();
    box.getSize(size);
    const [minLen, maxLen] = expectedRanges[kind];
    assert.ok(
      size.z >= minLen && size.z <= maxLen,
      `${kind}: expected length in [${minLen}, ${maxLen}]m, got ${size.z.toFixed(3)}m`
    );
  }
});

test('Vector-space 2-bone IK converges BOTH hands to gripSocket and foregripSocket on secret_char_1111 bone hierarchy and animates Power Slide', () => {
  const container = new THREE.Group();
  const model = new THREE.Group();
  container.add(model);

  const hips = new THREE.Bone();
  hips.name = 'hips_03';
  hips.position.set(0, 0.96, 0);
  model.add(hips);
  const lower = new THREE.Bone();
  lower.name = 'lower_04';
  lower.position.set(0, 0.14, 0);
  hips.add(lower);
  const upper = new THREE.Bone();
  upper.name = 'upper_06';
  upper.position.set(0, 0.24, 0);
  lower.add(upper);
  const neck = new THREE.Bone();
  neck.name = 'neck1_0132';
  neck.position.set(0, 0.22, 0);
  upper.add(neck);

  const rArm = new THREE.Bone();
  rArm.name = '2_014';
  rArm.position.set(-0.18, 0.16, 0);
  const rElbow = new THREE.Bone();
  rElbow.name = 'elbow_016';
  rElbow.position.set(-0.28, 0, 0);
  const rWrist = new THREE.Bone();
  rWrist.name = 'wrist_018';
  rWrist.position.set(-0.26, 0, 0);
  rElbow.add(rWrist);
  rArm.add(rElbow);
  upper.add(rArm);

  const lArm = new THREE.Bone();
  lArm.name = '2_2_035';
  lArm.position.set(0.18, 0.16, 0);
  const lElbow = new THREE.Bone();
  lElbow.name = 'elbow_2_037';
  lElbow.position.set(0.28, 0, 0);
  const lWrist = new THREE.Bone();
  lWrist.name = 'wrist_2_039';
  lWrist.position.set(0.26, 0, 0);
  lElbow.add(lWrist);
  lArm.add(lElbow);
  upper.add(lArm);

  const lThigh = new THREE.Bone();
  lThigh.name = 'thigh_0136';
  lThigh.position.set(0.09, -0.05, 0);
  const lKnee = new THREE.Bone();
  lKnee.name = 'knee_0137';
  lKnee.position.set(0, -0.43, 0);
  const lAnkle = new THREE.Bone();
  lAnkle.name = 'ankle_0138';
  lAnkle.position.set(0, -0.42, 0);
  lKnee.add(lAnkle);
  lThigh.add(lKnee);
  hips.add(lThigh);

  const rThigh = new THREE.Bone();
  rThigh.name = 'thigh_2_0141';
  rThigh.position.set(-0.09, -0.05, 0);
  const rKnee = new THREE.Bone();
  rKnee.name = 'knee_2_0142';
  rKnee.position.set(0, -0.43, 0);
  const rAnkle = new THREE.Bone();
  rAnkle.name = 'ankle_2_0143';
  rAnkle.position.set(0, -0.42, 0);
  rKnee.add(rAnkle);
  rThigh.add(rKnee);
  hips.add(rThigh);

  const animator = createTpsCharacterAnimator(container, model, {
    initialWeaponKind: 'rifle',
    showHolsteredWeapon: true,
  });

  animator.update(0.016, makeBaseAnimInput({ weaponKind: 'rifle' }));
  container.updateMatrixWorld(true);

  const rHandW = new THREE.Vector3();
  const lHandW = new THREE.Vector3();
  const gripW = new THREE.Vector3();
  const foregripW = new THREE.Vector3();
  rWrist.getWorldPosition(rHandW);
  lWrist.getWorldPosition(lHandW);
  animator.weaponRig.gripSocket.getWorldPosition(gripW);
  animator.weaponRig.foregripSocket.getWorldPosition(foregripW);

  const rightErr = rHandW.distanceTo(gripW);
  const leftErr = lHandW.distanceTo(foregripW);
  assert.ok(rightErr < 0.08, `Right hand IK should converge onto gripSocket (<0.08m), got ${rightErr.toFixed(4)}m`);
  assert.ok(leftErr < 0.08, `Left hand IK should converge onto foregripSocket (<0.08m), got ${leftErr.toFixed(4)}m`);

  // Verify Power Slide drops pelvis smoothly and kicks lead leg forward (+Z)
  for (let i = 0; i < 20; i++) {
    animator.update(0.016, makeBaseAnimInput({ isSliding: true, slideProgress01: i / 20, velZ: 9.0 }));
  }
  container.updateMatrixWorld(true);
  assert.ok(model.position.y < -0.5, `Expected pelvis drop during slide, got y=${model.position.y.toFixed(3)}`);
  const lAnkleSlide = new THREE.Vector3();
  const rAnkleSlide = new THREE.Vector3();
  lAnkle.getWorldPosition(lAnkleSlide);
  rAnkle.getWorldPosition(rAnkleSlide);
  assert.ok(
    lAnkleSlide.z > rAnkleSlide.z + 0.35,
    `Lead left leg should kick forward ahead of tucked rear leg (L.z=${lAnkleSlide.z.toFixed(2)}, R.z=${rAnkleSlide.z.toFixed(2)})`
  );
  animator.dispose();
});
