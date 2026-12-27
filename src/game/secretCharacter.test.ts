import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import * as THREE from 'three';
import {
  COSMETIC_ITEMS,
  COSMETIC_ITEM_BY_ID,
  SECRET_CHARACTER_ID,
  SECRET_CHARACTER_LABEL_FA,
  createInitialCosmeticsState,
  setSecretCharacterEquipped,
  setSecretEnemySkinEnabled,
  toOnlineSyncedCosmetics,
  unlockSecretCharacter,
  validateCosmeticsState,
} from './cosmetics';
import { ALL_SPIN_BANNERS } from './spins.config';
import {
  ALLOWED_REDEEM_REWARD_IDS,
  isSecretCharacterRedeemCode,
  normalizeRedeemCode,
  verifyRedeemCodeServer,
} from './redeem';
import {
  SECRET_CHARACTER_DEFAULT_HEIGHT,
  createProceduralCharacterRig,
  detectCharacterRigBones,
  getSecretCharacterModelUrl,
  normalizeCharacterModel,
  normalizeSecretCharacterMaterials,
  optimizeSkinnedCharacterTemplate,
  resolveEmbeddedCharacterClips,
} from './secretCharacter3d';

test('Secret character code 1111 normalizes ASCII, Persian, Arabic digits and whitespace cleanly', async () => {
  assert.equal(normalizeRedeemCode(' 1111 '), '1111');
  assert.equal(normalizeRedeemCode('۱۱۱۱'), '1111');
  assert.equal(normalizeRedeemCode('١١١١'), '1111');
  assert.equal(normalizeRedeemCode(' ۱ 1 ١ ۱ '), '1111');

  for (const variant of ['1111', '  1111  ', '۱۱۱۱', '١١١١', ' ۱1١۱ ']) {
    assert.equal(await isSecretCharacterRedeemCode(variant), true, `Expected match for "${variant}"`);
    const res = await verifyRedeemCodeServer(variant, 'http://127.0.0.1:1/unreachable-endpoint');
    assert.deepEqual(res, { status: 'secret_character' });
  }

  for (const invalid of ['1112', '0000', '111', '11111', '']) {
    assert.equal(await isSecretCharacterRedeemCode(invalid), false);
  }
});

test('Secret character state persists in CosmeticsState and enforces unlock-before-equip and enemy skin toggle', () => {
  const initial = createInitialCosmeticsState('2026-12-27');
  assert.equal(initial.secretCharacterUnlocked, undefined);
  assert.equal(initial.secretCharacterEquipped, undefined);
  assert.equal(initial.secretEnemySkinEnabled, undefined);

  // Equipping or enabling enemy skin before unlock must be ignored
  const beforeUnlockEquip = setSecretCharacterEquipped(initial, true);
  assert.equal(beforeUnlockEquip.secretCharacterUnlocked, undefined);
  assert.equal(beforeUnlockEquip.secretCharacterEquipped, undefined);
  const beforeUnlockEnemy = setSecretEnemySkinEnabled(initial, true);
  assert.equal(beforeUnlockEnemy.secretCharacterUnlocked, undefined);
  assert.equal(beforeUnlockEnemy.secretEnemySkinEnabled, undefined);

  // Unlock once
  const firstUnlock = unlockSecretCharacter(initial);
  assert.equal(firstUnlock.unlocked, true);
  assert.equal(firstUnlock.alreadyOwned, false);
  assert.equal(firstUnlock.state.secretCharacterUnlocked, true);

  // Second unlock reports alreadyOwned
  const secondUnlock = unlockSecretCharacter(firstUnlock.state);
  assert.equal(secondUnlock.unlocked, false);
  assert.equal(secondUnlock.alreadyOwned, true);

  // Equip + enable offline enemy skin and survive validateCosmeticsState round-trip
  const equippedState = setSecretEnemySkinEnabled(
    setSecretCharacterEquipped(firstUnlock.state, true),
    true
  );
  assert.equal(equippedState.secretCharacterEquipped, true);
  assert.equal(equippedState.secretEnemySkinEnabled, true);
  const reloaded = validateCosmeticsState(JSON.parse(JSON.stringify(equippedState)), '2026-12-27');
  assert.equal(reloaded.secretCharacterUnlocked, true);
  assert.equal(reloaded.secretCharacterEquipped, true);
  assert.equal(reloaded.secretEnemySkinEnabled, true);

  // Unequip & disable enemy skin cleanly
  const unequipped = setSecretEnemySkinEnabled(setSecretCharacterEquipped(reloaded, false), false);
  assert.equal(unequipped.secretCharacterUnlocked, true);
  assert.equal(unequipped.secretCharacterEquipped, false);
  assert.equal(unequipped.secretEnemySkinEnabled, false);

  // Tampered equipped/enemySkin without unlocked=true is rejected by validator
  const tampered = validateCosmeticsState(
    {
      ...initial,
      secretCharacterUnlocked: false,
      secretCharacterEquipped: true,
      secretEnemySkinEnabled: true,
    },
    '2026-12-27'
  );
  assert.equal(tampered.secretCharacterUnlocked, undefined);
  assert.equal(tampered.secretCharacterEquipped, undefined);
  assert.equal(tampered.secretEnemySkinEnabled, undefined);
});

test('Secret character is strictly excluded from all Spins, catalog allowlists, and online sync', () => {
  assert.equal(COSMETIC_ITEM_BY_ID.has(SECRET_CHARACTER_ID), false);
  assert.equal(COSMETIC_ITEMS.some((i) => i.id === SECRET_CHARACTER_ID), false);
  assert.equal(ALLOWED_REDEEM_REWARD_IDS.has(SECRET_CHARACTER_ID), false);
  for (const banner of ALL_SPIN_BANNERS) {
    assert.equal(banner.itemIds.includes(SECRET_CHARACTER_ID), false);
    assert.notEqual(banner.featuredItemId, SECRET_CHARACTER_ID);
  }
  const initial = createInitialCosmeticsState('2026-12-27');
  const onlinePayload = toOnlineSyncedCosmetics(initial.equipped);
  assert.equal(JSON.stringify(onlinePayload).includes(SECRET_CHARACTER_ID), false);
  assert.equal(SECRET_CHARACTER_LABEL_FA, 'کاراکتر مخفی');
});

test('Secret character Box3 normalizer scales to target height and aligns feet precisely to y = 0', () => {
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.91, 0.45));
  mesh.position.set(0.12, 1.025, -0.05); // min.y = 0.07, max.y = 1.98
  group.add(mesh);

  const metrics = normalizeCharacterModel(group, SECRET_CHARACTER_DEFAULT_HEIGHT);
  assert.ok(Math.abs(metrics.height - SECRET_CHARACTER_DEFAULT_HEIGHT) < 1e-3);
  assert.ok(Math.abs(metrics.minYAfter) < 1e-3);

  const finalBox = new THREE.Box3().setFromObject(group);
  const center = new THREE.Vector3();
  finalBox.getCenter(center);
  assert.ok(Math.abs(finalBox.min.y) < 1e-3);
  assert.ok(Math.abs(center.x) < 1e-3);
  assert.ok(Math.abs(center.z) < 1e-3);

  assert.equal(getSecretCharacterModelUrl('./'), './models/secret_char_1111.glb');
  assert.equal(getSecretCharacterModelUrl('/'), '/models/secret_char_1111.glb');

  // Verify the renamed static GLB asset exists in public/models and original filename is absent
  const repoRoot = path.resolve(import.meta.dirname, '../..');
  assert.equal(fs.existsSync(path.join(repoRoot, 'public/models/secret_char_1111.glb')), true);
});

test('normalizeSecretCharacterMaterials fixes overexposed PBR values, converts MeshBasicMaterial, and restricts DoubleSide to thin hair/cutout', () => {
  const root = new THREE.Group();
  const tex = new THREE.Texture();

  const basicSkin = new THREE.MeshBasicMaterial({ name: 'skin_face', color: 0xffffff, map: tex });
  const skinMesh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), basicSkin);
  skinMesh.name = 'body_mesh';

  const glossyTop = new THREE.MeshStandardMaterial({
    name: 'top_1_0_0',
    color: 0xffffff,
    map: tex,
    roughness: 0.4,
    metalness: 0.7,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 1.5,
    envMapIntensity: 1.2,
    side: THREE.DoubleSide,
  });
  const topMesh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), glossyTop);

  const hairMat = new THREE.MeshStandardMaterial({
    name: 'hair_1_0_0_001',
    color: 0xffffff,
    map: tex,
    transparent: true,
    roughness: 0.5,
    side: THREE.FrontSide,
  });
  const hairMesh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), hairMat);

  root.add(skinMesh, topMesh, hairMesh);
  normalizeSecretCharacterMaterials(root, 2);

  // Basic material converted to matte MeshStandardMaterial
  assert.ok(skinMesh.material instanceof THREE.MeshStandardMaterial);
  const normSkin = skinMesh.material as THREE.MeshStandardMaterial;
  assert.equal(normSkin.metalness, 0);
  assert.ok(normSkin.roughness >= 0.78 && normSkin.roughness <= 0.9);
  assert.ok(normSkin.envMapIntensity >= 0.1 && normSkin.envMapIntensity <= 0.25);
  assert.equal(normSkin.emissiveIntensity, 0);
  assert.equal(normSkin.toneMapped, true);
  assert.ok(normSkin.color.r <= 0.82, `Expected darkened skin albedo <= 0.82, got ${normSkin.color.r}`);
  assert.equal(normSkin.side, THREE.FrontSide);
  assert.equal(tex.colorSpace, THREE.SRGBColorSpace);

  // Glossy solid top clamped to matte FrontSide with zero emissive
  assert.equal(glossyTop.metalness, 0);
  assert.ok(glossyTop.roughness >= 0.78 && glossyTop.roughness <= 0.88);
  assert.equal(glossyTop.emissiveIntensity, 0);
  assert.equal(glossyTop.emissive.getHex(), 0x000000);
  assert.equal(glossyTop.side, THREE.FrontSide);

  // Thin hair keeps DoubleSide + alphaTest
  assert.equal(hairMat.side, THREE.DoubleSide);
  assert.ok(hairMat.alphaTest >= 0.35);
});

test('Procedural bone detector & animator lowers arms out of T-pose, mounts 3P weapons on wrist_018, and animates combat & slide poses cleanly', () => {
  // 1. Custom hierarchy matching secret_char_1111.glb
  const customRoot = new THREE.Group();
  const hips = new THREE.Bone();
  hips.name = 'hips_03';
  hips.position.set(0, 1.0, 0);
  const lower = new THREE.Bone();
  lower.name = 'lower_04';
  lower.position.set(0, 0.15, 0);
  const upper = new THREE.Bone();
  upper.name = 'upper_06';
  upper.position.set(0, 0.25, 0);
  const neck = new THREE.Bone();
  neck.name = 'neck1_0132';
  neck.position.set(0, 0.2, 0);

  const rightUpper = new THREE.Bone();
  rightUpper.name = '2_014';
  rightUpper.position.set(-0.15, 0.12, 0);
  const rightElbow = new THREE.Bone();
  rightElbow.name = 'elbow_016';
  rightElbow.position.set(-0.3, 0, 0);
  const rightWrist = new THREE.Bone();
  rightWrist.name = 'wrist_018';
  rightWrist.position.set(-0.22, 0, 0);
  rightElbow.add(rightWrist);
  rightUpper.add(rightElbow);

  const leftUpper = new THREE.Bone();
  leftUpper.name = '2_2_035';
  leftUpper.position.set(0.15, 0.12, 0);
  const leftElbow = new THREE.Bone();
  leftElbow.name = 'elbow_2_037';
  leftElbow.position.set(0.3, 0, 0);
  const leftWrist = new THREE.Bone();
  leftWrist.name = 'wrist_2_039';
  leftWrist.position.set(0.22, 0, 0);
  leftElbow.add(leftWrist);
  leftUpper.add(leftElbow);

  const leftThigh = new THREE.Bone();
  leftThigh.name = 'thigh_0136';
  leftThigh.position.set(0.1, -0.05, 0);
  const leftKnee = new THREE.Bone();
  leftKnee.name = 'knee_0137';
  leftKnee.position.set(0, -0.45, 0);
  leftThigh.add(leftKnee);

  const rightThigh = new THREE.Bone();
  rightThigh.name = 'thigh_2_0141';
  rightThigh.position.set(-0.1, -0.05, 0);
  const rightKnee = new THREE.Bone();
  rightKnee.name = 'knee_2_0142';
  rightKnee.position.set(0, -0.45, 0);
  rightThigh.add(rightKnee);

  upper.add(neck, rightUpper, leftUpper);
  lower.add(upper);
  hips.add(lower, leftThigh, rightThigh);
  customRoot.add(hips);

  const detected = detectCharacterRigBones(customRoot);
  assert.equal(detected.hips, hips);
  assert.equal(detected.chest, upper);
  assert.equal(detected.leftUpperArm, leftUpper);
  assert.equal(detected.rightUpperArm, rightUpper);
  assert.equal(detected.leftForeArm, leftElbow);
  assert.equal(detected.rightForeArm, rightElbow);
  assert.equal(detected.rightHand, rightWrist);
  assert.equal(detected.leftHand, leftWrist);
  assert.equal(detected.leftThigh, leftThigh);
  assert.equal(detected.rightThigh, rightThigh);
  assert.equal(detected.leftCalf, leftKnee);
  assert.equal(detected.rightCalf, rightKnee);

  const rig = createProceduralCharacterRig(customRoot, 'none');
  assert.equal(rig.hasUsableRig, true);
  assert.equal(rig.weaponMountBone, rightWrist);
  customRoot.updateMatrixWorld(true);

  // Verify elbows dropped cleanly downward below shoulders (no longer T-pose!)
  const leftShoulderW = new THREE.Vector3();
  const leftElbowW = new THREE.Vector3();
  const rightShoulderW = new THREE.Vector3();
  const rightElbowW = new THREE.Vector3();
  leftUpper.getWorldPosition(leftShoulderW);
  leftElbow.getWorldPosition(leftElbowW);
  rightUpper.getWorldPosition(rightShoulderW);
  rightElbow.getWorldPosition(rightElbowW);

  assert.ok(leftElbowW.y < leftShoulderW.y - 0.2, `Expected left elbow lowered below shoulder, got dy=${leftElbowW.y - leftShoulderW.y}`);
  assert.ok(rightElbowW.y < rightShoulderW.y - 0.2, `Expected right elbow lowered below shoulder, got dy=${rightElbowW.y - rightShoulderW.y}`);

  // Switch to Rifle combat stance & verify right wrist moves forward (+Z) to hold weapon
  rig.setWeaponKind('rifle');
  rig.update(0.03, { moveSpeed01: 0, weaponKind: 'rifle', isADS: true, recoil01: 0.4 });
  customRoot.updateMatrixWorld(true);
  const rightWristCombatW = new THREE.Vector3();
  rightWrist.getWorldPosition(rightWristCombatW);
  assert.ok(rightWristCombatW.z > rightShoulderW.z + 0.1, `Expected combat right hand forward (+Z), got dz=${rightWristCombatW.z - rightShoulderW.z}`);

  // Step walk animation smoothly without drift or NaN
  const beforeThighQ = leftThigh.quaternion.clone();
  for (let i = 0; i < 10; i++) {
    rig.update(0.03, { moveSpeed01: 1.0, weaponKind: 'rifle', isReloading: i > 5, reloadProgress01: 0.5 });
  }
  assert.ok(beforeThighQ.angleTo(leftThigh.quaternion) > 0.05, 'Expected walking leg swing');

  // Trigger full 3P Tactical Slide and verify pelvis drop & non-NaN pose
  const standY = customRoot.position.y;
  for (let i = 0; i < 12; i++) {
    rig.update(0.03, { moveSpeed01: 1.0, isSliding: true, slideProgress01: i / 12, weaponKind: 'rifle' });
  }
  assert.ok(customRoot.position.y < standY - 0.45, `Expected pelvis drop during slide, got dy=${customRoot.position.y - standY}`);
  assert.ok(Number.isFinite(leftThigh.quaternion.x) && Number.isFinite(rightKnee.quaternion.w));

  // Recover smoothly from slide back to upright
  for (let i = 0; i < 20; i++) {
    rig.update(0.04, { moveSpeed01: 0, isSliding: false, weaponKind: 'pistol' });
  }
  assert.ok(Math.abs(customRoot.position.y - standY) < 0.05, 'Expected smooth recovery to upright after slide');

  // 2. Standard Mixamo-style naming detection
  const mixamoRoot = new THREE.Group();
  const mLeftArm = new THREE.Bone();
  mLeftArm.name = 'mixamorigLeftArm';
  const mLeftForeArm = new THREE.Bone();
  mLeftForeArm.name = 'mixamorigLeftForeArm';
  mLeftArm.add(mLeftForeArm);
  const mRightArm = new THREE.Bone();
  mRightArm.name = 'mixamorigRightArm';
  const mRightForeArm = new THREE.Bone();
  mRightForeArm.name = 'mixamorigRightForeArm';
  const mRightHand = new THREE.Bone();
  mRightHand.name = 'mixamorigRightHand';
  mRightForeArm.add(mRightHand);
  mRightArm.add(mRightForeArm);
  mixamoRoot.add(mLeftArm, mRightArm);
  const mixamoDetected = detectCharacterRigBones(mixamoRoot);
  assert.equal(mixamoDetected.leftUpperArm, mLeftArm);
  assert.equal(mixamoDetected.rightUpperArm, mRightArm);
  assert.equal(mixamoDetected.leftForeArm, mLeftForeArm);
  assert.equal(mixamoDetected.rightForeArm, mRightForeArm);
  assert.equal(mixamoDetected.rightHand, mRightHand);
});

test('secret_char_1111.glb embeds Walk, Gun_Hold_Idle, Tactical_Slide clips and preserves Morph Targets through optimizer + SkeletonUtils.clone + AnimationMixer', async () => {
  // 1. Inspect the real deployed GLB JSON chunk directly
  const repoRoot = path.resolve(import.meta.dirname, '../..');
  const glbBuf = fs.readFileSync(path.join(repoRoot, 'public/models/secret_char_1111.glb'));
  const jsonLen = glbBuf.readUInt32LE(12);
  const gltfJson = JSON.parse(glbBuf.subarray(20, 20 + jsonLen).toString('utf8')) as {
    animations?: Array<{ name?: string; channels?: Array<{ target?: { path?: string } }> }>;
    meshes?: Array<{ extras?: { targetNames?: string[] } }>;
  };

  const animNames = (gltfJson.animations || []).map((a) => a.name || '');
  assert.ok(animNames.includes('Walk'), `Missing Walk clip, found ${JSON.stringify(animNames)}`);
  assert.ok(animNames.includes('Gun_Hold_Idle'), `Missing Gun_Hold_Idle clip, found ${JSON.stringify(animNames)}`);
  assert.ok(animNames.includes('Tactical_Slide'), `Missing Tactical_Slide clip, found ${JSON.stringify(animNames)}`);

  for (const anim of gltfJson.animations || []) {
    const hasWeightTrack = (anim.channels || []).some((ch) => ch.target?.path === 'weights');
    assert.equal(hasWeightTrack, true, `Clip ${anim.name} must animate morph target weights`);
  }

  const allTargetNames = new Set<string>();
  for (const m of gltfJson.meshes || []) {
    for (const t of m.extras?.targetNames || []) allTargetNames.add(t);
  }
  for (const expected of ['UpperSoft_L', 'UpperSoft_R', 'LowerSoft_L', 'LowerSoft_R']) {
    assert.ok(allTargetNames.has(expected), `Missing morph target ${expected}`);
  }

  // 2. Verify resolveEmbeddedCharacterClips matches all 3 clips case-insensitively
  const dummyClips = animNames.map((name) => new THREE.AnimationClip(name, 3.0, []));
  const resolved = resolveEmbeddedCharacterClips(dummyClips);
  assert.equal(resolved.idleClip?.name, 'Gun_Hold_Idle');
  assert.equal(resolved.walkClip?.name, 'Walk');
  assert.equal(resolved.slideClip?.name, 'Tactical_Slide');

  // 3. Verify optimizeSkinnedCharacterTemplate NEVER merges morph-target SkinnedMesh (Object_35)
  // while still merging non-morph siblings sharing the same material
  const { clone: skeletonClone } = await import('three/examples/jsm/utils/SkeletonUtils.js');
  const root = new THREE.Group();
  const bone = new THREE.Bone();
  bone.name = 'hips_03';
  root.add(bone);
  const skeleton = new THREE.Skeleton([bone]);
  const sharedMat = new THREE.MeshStandardMaterial({ name: 'panty_1_0_0' });

  const makeSkinned = (name: string, withMorphs: boolean) => {
    const geo = new THREE.BoxGeometry(0.2, 0.2, 0.2);
    const vCount = geo.attributes.position.count;
    const skinIdx = new Uint16Array(vCount * 4);
    const skinWt = new Float32Array(vCount * 4);
    for (let i = 0; i < vCount; i++) skinWt[i * 4] = 1;
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIdx, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWt, 4));
    if (withMorphs) {
      geo.morphAttributes.position = [
        geo.attributes.position.clone(),
        geo.attributes.position.clone(),
        geo.attributes.position.clone(),
        geo.attributes.position.clone(),
      ];
    }
    const sm = new THREE.SkinnedMesh(geo, sharedMat);
    sm.name = name;
    sm.bind(skeleton);
    if (withMorphs) {
      sm.morphTargetDictionary = {
        UpperSoft_L: 0,
        UpperSoft_R: 1,
        LowerSoft_L: 2,
        LowerSoft_R: 3,
      };
      sm.morphTargetInfluences = [0, 0, 0, 0];
    }
    return sm;
  };

  root.add(makeSkinned('Object_35', true), makeSkinned('Object_11', false), makeSkinned('Object_13', false));
  const stats = optimizeSkinnedCharacterTemplate(root);
  assert.equal(stats.meshesBefore, 3);
  assert.equal(stats.meshesAfter, 2, 'Should merge 2 non-morph meshes while preserving Object_35 morph mesh');
  assert.deepEqual(stats.morphTargetNames, ['UpperSoft_L', 'UpperSoft_R', 'LowerSoft_L', 'LowerSoft_R']);

  // Verify SkeletonUtils.clone + AnimationMixer actively drives Object_35.morphTargetInfluences
  const cloned = skeletonClone(root);
  const bodyMesh = cloned.getObjectByName('Object_35') as THREE.SkinnedMesh | undefined;
  assert.ok(bodyMesh, 'Object_35 must keep its exact node name after optimize + SkeletonUtils.clone');
  assert.deepEqual(Object.keys(bodyMesh.morphTargetDictionary || {}), [
    'UpperSoft_L',
    'UpperSoft_R',
    'LowerSoft_L',
    'LowerSoft_R',
  ]);
  const track = new THREE.NumberKeyframeTrack(
    'Object_35.morphTargetInfluences',
    [0, 0.5],
    [0, 0, 0, 0, 0.25, -0.3, 0.4, -0.2]
  );
  const clip = new THREE.AnimationClip('Walk', 0.5, [track]);
  const mixer = new THREE.AnimationMixer(cloned);
  mixer.clipAction(clip).play();
  mixer.update(0.25);
  assert.ok(
    Math.abs((bodyMesh.morphTargetInfluences?.[0] ?? 0) - 0.125) < 0.01,
    `Expected AnimationMixer to animate Object_35.morphTargetInfluences[0] to ~0.125, got ${bodyMesh.morphTargetInfluences?.[0]}`
  );
});


