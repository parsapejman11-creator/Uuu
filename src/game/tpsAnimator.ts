import * as THREE from 'three';
import { STANDARD_CHARACTER_HEIGHT } from './tpsCamera';
import {
  createHolsteredBackWeapon,
  createTpsWeaponRig,
  type TpsWeaponKind,
  type TpsWeaponRig,
} from './tpsWeapons';

/**
 * Vector-Space Bone Solver, Analytical 2-Bone Arm IK, Full 3P Animation State Machine,
 * and Standardized Slim Default Soldier (`1.75m` Box3 height, `~0.48m` shoulder width).
 *
 * Key architectural rules:
 * - ZERO hardcoded blind Euler angles for limb orientation: every bone's actual rest
 *   direction vector (`bone -> child`) is computed once at rig bind time, and animated
 *   purely via `THREE.Quaternion.setFromUnitVectors` + analytical Law-of-Cosines 2-bone IK.
 * - ZERO `.traverse()`, `getObjectByName()`, regex, or heap allocations inside `update()`.
 * - Works identically on `secret_char_1111.glb` (`hips_03`, `2_014`/`elbow_016`/`wrist_018`,
 *   `2_2_035`/`elbow_2_037`/`wrist_2_039`, `thigh_0136`/`knee_0137`, `thigh_2_0141`/`knee_2_0142`),
 *   Mixamo/Unity rigs, and the procedural Standardized Default Soldier.
 */

export interface TpsRigBones {
  hips: THREE.Object3D | null;
  spine: THREE.Object3D | null;
  chest: THREE.Object3D | null;
  head: THREE.Object3D | null;
  leftUpperArm: THREE.Object3D | null;
  rightUpperArm: THREE.Object3D | null;
  leftForeArm: THREE.Object3D | null;
  rightForeArm: THREE.Object3D | null;
  leftHand: THREE.Object3D | null;
  rightHand: THREE.Object3D | null;
  leftThigh: THREE.Object3D | null;
  rightThigh: THREE.Object3D | null;
  leftCalf: THREE.Object3D | null;
  rightCalf: THREE.Object3D | null;
  leftFoot: THREE.Object3D | null;
  rightFoot: THREE.Object3D | null;
  totalBones: number;
  skinnedMeshCount: number;
}

export interface TpsAnimationInput {
  velX: number;
  velY: number;
  velZ: number;
  /** Character facing yaw in radians (model +Z points toward (sin(charYaw), 0, cos(charYaw))) */
  charYaw: number;
  /** Camera aim pitch in radians (+ = looking up, - = looking down) */
  aimPitchRad: number;
  /** Exact world-space crosshair target point that the weapon barrel aims toward */
  aimWorldPoint?: THREE.Vector3 | null;
  onGround: boolean;
  isSprinting: boolean;
  isCrouching: boolean;
  isSliding: boolean;
  slideProgress01: number;
  isADS: boolean;
  recoil01: number;
  isReloading: boolean;
  reloadProgress01: number;
  switchDraw01: number;
  hitFlinch01: number;
  isDead?: boolean;
  deathElapsedSec?: number;
  weaponKind: TpsWeaponKind;
  /** Optional monotonically increasing counter incremented on weapon slot swap (1/2/3) */
  weaponSwapNonce?: number;
}

interface CapturedBone {
  bone: THREE.Object3D;
  restQuat: THREE.Quaternion;
  restPos: THREE.Vector3;
  /** Actual local unit vector pointing from this bone to its child limb bone */
  restLocalDir: THREE.Vector3;
  /** Rest world-space length to child bone (meters) */
  boneLengthM: number;
  /** Model-space basis axes expressed in bone.parent local space (for torso/spine twists & tilts) */
  axisX: THREE.Vector3;
  axisY: THREE.Vector3;
  axisZ: THREE.Vector3;
}

export interface TpsCharacterAnimator {
  bones: TpsRigBones;
  hasUsableRig: boolean;
  weaponRig: TpsWeaponRig;
  holsteredWeapon: THREE.Group | null;
  setWeaponKind: (kind: TpsWeaponKind) => void;
  triggerMuzzleFlash: (durationSec?: number) => void;
  getMuzzleWorldPos: (out: THREE.Vector3) => THREE.Vector3;
  getForegripWorldPos: (out: THREE.Vector3) => THREE.Vector3;
  update: (dt: number, input: TpsAnimationInput) => void;
  resetToRelaxedPose: () => void;
  dispose: () => void;
}

// ============================================================================
// MODULE-LEVEL SCRATCH MATH (ZERO PER-FRAME ALLOCATIONS)
// ============================================================================
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vD = new THREE.Vector3();
const _vE = new THREE.Vector3();
const _vShoulder = new THREE.Vector3();
const _vElbow = new THREE.Vector3();
const _vTarget = new THREE.Vector3();
const _vPole = new THREE.Vector3();
const _vDir = new THREE.Vector3();
const _vBend = new THREE.Vector3();
const _vForegripW = new THREE.Vector3();
const _vGripW = new THREE.Vector3();
const _vCharFwd = new THREE.Vector3();
const _vCharRight = new THREE.Vector3();
const _vCharUp = new THREE.Vector3(0, 1, 0);
const _vAimDir = new THREE.Vector3();
const _vWeaponPos = new THREE.Vector3();
const _vLookPos = new THREE.Vector3();
const _qA = new THREE.Quaternion();
const _qB = new THREE.Quaternion();
const _qParentW = new THREE.Quaternion();
const _qParentInv = new THREE.Quaternion();
const _qRestW = new THREE.Quaternion();
const _qModelW = new THREE.Quaternion();
const _qModelInv = new THREE.Quaternion();
const _mLook = new THREE.Matrix4();
const _eulerTmp = new THREE.Euler(0, 0, 0, 'YXZ');
const _worldX = new THREE.Vector3(1, 0, 0);
const _worldY = new THREE.Vector3(0, 1, 0);
const _worldZ = new THREE.Vector3(0, 0, 1);

function collectBones(root: THREE.Object3D): { bones: THREE.Object3D[]; skinnedMeshCount: number } {
  const boneSet = new Set<THREE.Object3D>();
  let skinnedMeshCount = 0;
  root.traverse((obj) => {
    const sk = obj as THREE.SkinnedMesh;
    if (sk.isSkinnedMesh) {
      skinnedMeshCount++;
      if (sk.skeleton && Array.isArray(sk.skeleton.bones)) {
        for (let i = 0; i < sk.skeleton.bones.length; i++) {
          if (sk.skeleton.bones[i]) boneSet.add(sk.skeleton.bones[i]);
        }
      }
    }
    if ((obj as THREE.Bone).isBone) {
      boneSet.add(obj);
    }
  });
  if (boneSet.size === 0) {
    root.traverse((obj) => {
      if (obj !== root && obj.name) boneSet.add(obj);
    });
  }
  return { bones: Array.from(boneSet), skinnedMeshCount };
}

function hasLeftTag(name: string): boolean {
  return /(^|[\W_])(l|left)([\W_]|$)|left|mixamorigl|(hand|farm|uarm|clav|thigh|calf|foot|toe)l$/i.test(name);
}

function hasRightTag(name: string): boolean {
  return /(^|[\W_])(r|right)([\W_]|$)|right|mixamorigr|(hand|farm|uarm|clav|thigh|calf|foot|toe)r$/i.test(name);
}

/**
 * Detects all humanoid bones case-insensitively across Mixamo/Unity/Blender rigs,
 * our Standardized Default Soldier, AND `secret_char_1111.glb`'s custom bone hierarchy.
 */
export function detectTpsRigBones(root: THREE.Object3D): TpsRigBones {
  root.updateMatrixWorld(true);
  const rootWorldPos = new THREE.Vector3();
  root.getWorldPosition(rootWorldPos);
  const { bones, skinnedMeshCount } = collectBones(root);

  const result: TpsRigBones = {
    hips: null,
    spine: null,
    chest: null,
    head: null,
    leftUpperArm: null,
    rightUpperArm: null,
    leftForeArm: null,
    rightForeArm: null,
    leftHand: null,
    rightHand: null,
    leftThigh: null,
    rightThigh: null,
    leftCalf: null,
    rightCalf: null,
    leftFoot: null,
    rightFoot: null,
    totalBones: bones.length,
    skinnedMeshCount,
  };

  const unlabeledHands: THREE.Object3D[] = [];
  const unlabeledForeArms: THREE.Object3D[] = [];
  const unlabeledUpperArms: THREE.Object3D[] = [];
  const unlabeledThighs: THREE.Object3D[] = [];
  const unlabeledCalves: THREE.Object3D[] = [];
  const unlabeledFeet: THREE.Object3D[] = [];

  for (let i = 0; i < bones.length; i++) {
    const b = bones[i];
    const n = (b.name || '').toLowerCase();
    if (!n || /twist|roll|helper|ik|pole|target|_0$/i.test(n)) continue;

    if (!result.hips && /(^|[\W_])(hips?|pelvis)([\W_\d]|$)/i.test(n)) {
      result.hips = b;
      continue;
    }
    if (
      !result.chest &&
      /(chest|upperchest|spine2|upper_0|upperbody)/i.test(n) &&
      !/arm|leg|thigh|bone\s*chest|breast/i.test(n)
    ) {
      result.chest = b;
      continue;
    }
    if (!result.spine && /(spine1?|middle_0|lower_0|torso)/i.test(n) && !/lower_2|arm|leg/i.test(n)) {
      result.spine = b;
      continue;
    }
    if (!result.head && /(^|[\W_])(head|neck1?)([\W_\d]|$)/i.test(n) && !/hair|ribbon/i.test(n)) {
      result.head = b;
      continue;
    }
    if (result.head && /neck/i.test(result.head.name) && /(^|[\W_])head([\W_\d]|$)/i.test(n)) {
      result.head = b;
      continue;
    }

    if (/(hand|wrist|palm)/i.test(n) && !/finger|thumb|index|middle|ring|pinky/i.test(n)) {
      if (hasLeftTag(n) && !result.leftHand) result.leftHand = b;
      else if (hasRightTag(n) && !result.rightHand) result.rightHand = b;
      else unlabeledHands.push(b);
      continue;
    }

    if (/(forearm|lowerarm|lower_arm|elbow)/i.test(n)) {
      if (hasLeftTag(n) && !result.leftForeArm) result.leftForeArm = b;
      else if (hasRightTag(n) && !result.rightForeArm) result.rightForeArm = b;
      else unlabeledForeArms.push(b);
      continue;
    }

    if (/(upperarm|upper_arm|(^|[\W_])arm([\W_\d]|$)|shoulder)/i.test(n) && !/forearm|lowerarm|clavicle/i.test(n)) {
      if (hasLeftTag(n) && !result.leftUpperArm) result.leftUpperArm = b;
      else if (hasRightTag(n) && !result.rightUpperArm) result.rightUpperArm = b;
      else unlabeledUpperArms.push(b);
      continue;
    }

    if (/(thigh|upleg|up_leg|upperleg|upper_leg)/i.test(n)) {
      if (hasLeftTag(n) && !result.leftThigh) result.leftThigh = b;
      else if (hasRightTag(n) && !result.rightThigh) result.rightThigh = b;
      else unlabeledThighs.push(b);
      continue;
    }

    if (/(calf|shin|lowerleg|lower_leg|knee|(^|[\W_])leg([\W_\d]|$))/i.test(n) && !/upleg|upperleg/i.test(n)) {
      if (hasLeftTag(n) && !result.leftCalf) result.leftCalf = b;
      else if (hasRightTag(n) && !result.rightCalf) result.rightCalf = b;
      else unlabeledCalves.push(b);
      continue;
    }

    if (/(foot|ankle)/i.test(n) && !/toe/i.test(n)) {
      if (hasLeftTag(n) && !result.leftFoot) result.leftFoot = b;
      else if (hasRightTag(n) && !result.rightFoot) result.rightFoot = b;
      else unlabeledFeet.push(b);
      continue;
    }
  }

  const assignByX = (
    list: THREE.Object3D[],
    curLeft: THREE.Object3D | null,
    curRight: THREE.Object3D | null
  ): [THREE.Object3D | null, THREE.Object3D | null] => {
    let left = curLeft;
    let right = curRight;
    if (list.length === 0) return [left, right];
    const tmp = new THREE.Vector3();
    const sorted = list
      .map((b) => {
        b.getWorldPosition(tmp);
        return { b, wx: tmp.x - rootWorldPos.x };
      })
      .sort((a, b) => b.wx - a.wx);
    for (let i = 0; i < sorted.length; i++) {
      if (sorted[i].wx >= 0 && !left) left = sorted[i].b;
      else if (sorted[i].wx < 0 && !right) right = sorted[i].b;
    }
    return [left, right];
  };

  [result.leftHand, result.rightHand] = assignByX(unlabeledHands, result.leftHand, result.rightHand);
  [result.leftForeArm, result.rightForeArm] = assignByX(unlabeledForeArms, result.leftForeArm, result.rightForeArm);
  [result.leftUpperArm, result.rightUpperArm] = assignByX(unlabeledUpperArms, result.leftUpperArm, result.rightUpperArm);
  [result.leftThigh, result.rightThigh] = assignByX(unlabeledThighs, result.leftThigh, result.rightThigh);
  [result.leftCalf, result.rightCalf] = assignByX(unlabeledCalves, result.leftCalf, result.rightCalf);
  [result.leftFoot, result.rightFoot] = assignByX(unlabeledFeet, result.leftFoot, result.rightFoot);

  // Structural fallbacks (`2_014` -> `elbow_016` -> `wrist_018`)
  if (!result.leftUpperArm && result.leftForeArm?.parent && result.leftForeArm.parent !== root) {
    result.leftUpperArm = result.leftForeArm.parent;
  }
  if (!result.rightUpperArm && result.rightForeArm?.parent && result.rightForeArm.parent !== root) {
    result.rightUpperArm = result.rightForeArm.parent;
  }
  if (!result.leftCalf && result.leftThigh && result.leftThigh.children.length > 0) {
    result.leftCalf = result.leftThigh.children[0];
  }
  if (!result.rightCalf && result.rightThigh && result.rightThigh.children.length > 0) {
    result.rightCalf = result.rightThigh.children[0];
  }
  if (!result.leftFoot && result.leftCalf && result.leftCalf.children.length > 0) {
    result.leftFoot = result.leftCalf.children[0];
  }
  if (!result.rightFoot && result.rightCalf && result.rightCalf.children.length > 0) {
    result.rightFoot = result.rightCalf.children[0];
  }

  return result;
}

function captureBone(
  bone: THREE.Object3D | null,
  childRef: THREE.Object3D | null,
  fallbackWorldDir: THREE.Vector3
): CapturedBone | null {
  if (!bone) return null;
  bone.updateWorldMatrix(true, false);

  const pPos = new THREE.Vector3();
  const cPos = new THREE.Vector3();
  bone.getWorldPosition(pPos);

  const boneWorldQ = new THREE.Quaternion();
  bone.getWorldQuaternion(boneWorldQ);
  const boneWorldInv = boneWorldQ.clone().invert();

  let boneLengthM = 0.28;
  const worldDir = fallbackWorldDir.clone().normalize();
  if (childRef) {
    childRef.updateWorldMatrix(true, false);
    childRef.getWorldPosition(cPos);
    const diff = cPos.clone().sub(pPos);
    const len = diff.length();
    if (len > 0.005) {
      boneLengthM = len;
      worldDir.copy(diff).divideScalar(len);
    }
  }
  const restLocalDir = worldDir.clone().applyQuaternion(boneWorldInv).normalize();

  if (bone.parent) {
    bone.parent.updateWorldMatrix(true, false);
    bone.parent.getWorldQuaternion(_qParentW);
    _qParentInv.copy(_qParentW).invert();
  } else {
    _qParentInv.identity();
  }

  return {
    bone,
    restQuat: bone.quaternion.clone(),
    restPos: bone.position.clone(),
    restLocalDir,
    boneLengthM,
    axisX: _worldX.clone().applyQuaternion(_qParentInv).normalize(),
    axisY: _worldY.clone().applyQuaternion(_qParentInv).normalize(),
    axisZ: _worldZ.clone().applyQuaternion(_qParentInv).normalize(),
  };
}

/**
 * Reusable vector-space bone orienter using `THREE.Quaternion.setFromUnitVectors`.
 * Resets to `restQuat` first (zero accumulating drift!), computes the bone's true
 * current world direction from `restLocalDir`, rotates to align with `targetWorldDir`,
 * and smoothly slerps by `weight`.
 */
export function aimBoneAlongWorldDir(
  bone: THREE.Object3D,
  restQuat: THREE.Quaternion,
  restLocalDir: THREE.Vector3,
  targetWorldDir: THREE.Vector3,
  weight = 1.0
): void {
  if (weight <= 0.0001) return;
  const tLenSq = targetWorldDir.lengthSq();
  if (tLenSq < 1e-8) return;

  _vD.copy(targetWorldDir).divideScalar(Math.sqrt(tLenSq));

  if (bone.parent) {
    bone.parent.updateWorldMatrix(true, false);
    bone.parent.getWorldQuaternion(_qParentW);
    _qParentInv.copy(_qParentW).invert();
  } else {
    _qParentW.identity();
    _qParentInv.identity();
  }

  // Bone's rest world orientation & direction
  _qRestW.copy(_qParentW).multiply(restQuat);
  _vC.copy(restLocalDir).applyQuaternion(_qRestW).normalize();

  const dot = _vC.dot(_vD);
  if (dot < -0.9995) {
    // Anti-parallel safe 180-deg flip around orthogonal axis
    _vE.set(0, 1, 0);
    if (Math.abs(_vC.y) > 0.9) _vE.set(1, 0, 0);
    _vE.crossVectors(_vC, _vE).normalize();
    _qA.setFromAxisAngle(_vE, Math.PI);
  } else {
    _qA.setFromUnitVectors(_vC, _vD);
  }

  // Convert world delta quaternion to bone.parent local space: qLocal = qParentInv * qDeltaW * qRestW
  _qB.copy(_qParentInv).multiply(_qA).multiply(_qRestW);

  if (weight >= 0.999) {
    bone.quaternion.copy(_qB);
  } else {
    bone.quaternion.copy(restQuat).slerp(_qB, weight);
  }
}

/**
 * Analytical 2-Bone IK solver (Law of Cosines) using `aimBoneAlongWorldDir`.
 * Solves exact shoulder -> elbow -> wrist directions so both hands physically grab
 * the weapon grip and foregrip sockets regardless of GLB bone local axes!
 */
export function solveTwoBoneArmIK(
  upper: CapturedBone | null,
  lower: CapturedBone | null,
  targetWorldPos: THREE.Vector3,
  poleWorldDir: THREE.Vector3,
  weight = 1.0
): void {
  if (!upper || !lower || weight <= 0.001) return;

  upper.bone.updateWorldMatrix(true, false);
  upper.bone.getWorldPosition(_vShoulder);

  const L1 = Math.max(0.08, upper.boneLengthM);
  const L2 = Math.max(0.08, lower.boneLengthM);

  _vDir.subVectors(targetWorldPos, _vShoulder);
  const rawDist = _vDir.length();
  if (rawDist < 1e-4) return;
  _vDir.divideScalar(rawDist);

  const minReach = Math.abs(L1 - L2) + 0.015;
  const maxReach = L1 + L2 - 0.008;
  const d = Math.max(minReach, Math.min(maxReach, rawDist));

  const cosAlpha = Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)));
  const sinAlpha = Math.sqrt(Math.max(0, 1 - cosAlpha * cosAlpha));

  // Project pole vector perpendicular to shoulder->target axis so elbow bends cleanly outward/downward
  const poleDot = poleWorldDir.dot(_vDir);
  _vBend.copy(poleWorldDir).addScaledVector(_vDir, -poleDot);
  if (_vBend.lengthSq() < 1e-6) {
    _vBend.set(0, -1, 0).addScaledVector(_vDir, _vDir.y);
  }
  _vBend.normalize();

  // Exact world elbow position
  _vElbow
    .copy(_vShoulder)
    .addScaledVector(_vDir, L1 * cosAlpha)
    .addScaledVector(_vBend, L1 * sinAlpha);

  // 1. Aim upper arm along shoulder -> elbow
  _vA.subVectors(_vElbow, _vShoulder).normalize();
  aimBoneAlongWorldDir(upper.bone, upper.restQuat, upper.restLocalDir, _vA, weight);
  upper.bone.updateWorldMatrix(false, true);

  // 2. Aim forearm along elbow -> target (using actual updated elbow world pos for exact convergence)
  lower.bone.getWorldPosition(_vElbow);
  _vB.subVectors(targetWorldPos, _vElbow);
  if (_vB.lengthSq() > 1e-6) {
    _vB.normalize();
    aimBoneAlongWorldDir(lower.bone, lower.restQuat, lower.restLocalDir, _vB, weight);
    lower.bone.updateWorldMatrix(false, true);
  }
}

function applyTorsoDelta(
  captured: CapturedBone | null,
  rx: number,
  ry: number,
  rz: number
): void {
  if (!captured) return;
  _qA.copy(captured.restQuat);
  if (Math.abs(rz) > 1e-5) {
    _qB.setFromAxisAngle(captured.axisZ, rz);
    _qA.premultiply(_qB);
  }
  if (Math.abs(ry) > 1e-5) {
    _qB.setFromAxisAngle(captured.axisY, ry);
    _qA.premultiply(_qB);
  }
  if (Math.abs(rx) > 1e-5) {
    _qB.setFromAxisAngle(captured.axisX, rx);
    _qA.premultiply(_qB);
  }
  captured.bone.quaternion.copy(_qA);
}

/**
 * Creates a full vector-space 3P TPS character animator with 2-bone arm IK,
 * split upper/lower body 8-way locomotion, crouch, power slide, jump/land,
 * aim pitch, recoil, reload, draw, hit flinch, death collapse, and 3P socketed weapons.
 */
export function createTpsCharacterAnimator(
  rootContainer: THREE.Group,
  model: THREE.Object3D,
  options: {
    initialWeaponKind?: TpsWeaponKind;
    showHolsteredWeapon?: boolean;
  } = {}
): TpsCharacterAnimator {
  const { initialWeaponKind = 'rifle', showHolsteredWeapon = true } = options;
  rootContainer.updateMatrixWorld(true);
  const bones = detectTpsRigBones(model);
  const baseModelPosY = model.position.y;

  // Capture all rest quaternions & true limb direction vectors ONCE (zero runtime traversals!)
  const hips = captureBone(bones.hips, bones.spine ?? bones.chest, new THREE.Vector3(0, 1, 0));
  const spine = captureBone(bones.spine, bones.chest ?? bones.head, new THREE.Vector3(0, 1, 0));
  const chest = captureBone(bones.chest, bones.head, new THREE.Vector3(0, 1, 0));
  const head = captureBone(bones.head, null, new THREE.Vector3(0, 1, 0));

  const leftUpperArm = captureBone(bones.leftUpperArm, bones.leftForeArm, new THREE.Vector3(1, 0, 0));
  const leftForeArm = captureBone(bones.leftForeArm, bones.leftHand, new THREE.Vector3(1, 0, 0));
  const rightUpperArm = captureBone(bones.rightUpperArm, bones.rightForeArm, new THREE.Vector3(-1, 0, 0));
  const rightForeArm = captureBone(bones.rightForeArm, bones.rightHand, new THREE.Vector3(-1, 0, 0));

  const leftThigh = captureBone(bones.leftThigh, bones.leftCalf, new THREE.Vector3(0, -1, 0));
  const leftCalf = captureBone(bones.leftCalf, bones.leftFoot, new THREE.Vector3(0, -1, 0));
  const rightThigh = captureBone(bones.rightThigh, bones.rightCalf, new THREE.Vector3(0, -1, 0));
  const rightCalf = captureBone(bones.rightCalf, bones.rightFoot, new THREE.Vector3(0, -1, 0));

  const hasUsableRig = Boolean(
    leftUpperArm && rightUpperArm && leftForeArm && rightForeArm && leftThigh && rightThigh
  );

  // Attach 3P socketed weapon rig inside `rootContainer` (real-world meter coordinates!)
  // Right hand & Left hand IK lock straight onto `weaponRig.gripSocket` & `weaponRig.foregripSocket`!
  const weaponRig = createTpsWeaponRig(initialWeaponKind);
  rootContainer.add(weaponRig.root);

  // Attach lightweight matte holstered secondary weapon diagonally across upper back
  // Calibrate against chest bind-pose world quaternion so angle stays identical on Y-up AND Z-up rigs!
  let holsteredWeapon: THREE.Group | null = null;
  if (showHolsteredWeapon && initialWeaponKind !== 'none') {
    const rawHolster = createHolsteredBackWeapon(initialWeaponKind === 'sniper' ? 'rifle' : 'sniper');
    if (bones.chest) {
      rootContainer.updateMatrixWorld(true);
      const chestWorldScale = new THREE.Vector3(1, 1, 1);
      const chestWorldQuat = new THREE.Quaternion();
      bones.chest.getWorldScale(chestWorldScale);
      bones.chest.getWorldQuaternion(chestWorldQuat);
      const invS = 1 / Math.max(0.001, Math.abs(chestWorldScale.x || 1));

      const holsterPivot = new THREE.Group();
      holsterPivot.name = 'tps_holster_upright_pivot';
      holsterPivot.quaternion.copy(chestWorldQuat).invert();
      holsterPivot.scale.setScalar(invS);
      holsterPivot.add(rawHolster);
      bones.chest.add(holsterPivot);
      holsteredWeapon = holsterPivot;
    } else {
      rawHolster.position.set(0.0, 1.24, -0.155);
      rootContainer.add(rawHolster);
      holsteredWeapon = rawHolster;
    }
  }

  let currentWeaponKind: TpsWeaponKind = initialWeaponKind;
  const syncWeaponKind = (kind: TpsWeaponKind) => {
    currentWeaponKind = kind;
    weaponRig.setKind(kind);
    if (holsteredWeapon) {
      holsteredWeapon.visible = kind !== 'none';
    }
  };

  // Smooth state machine variables
  let idleTime = Math.random() * Math.PI * 2;
  let walkPhase = Math.random() * Math.PI * 2;
  let smoothedFwd = 0;
  let smoothedStrafe = 0;
  let smoothedSpeed = 0;
  let slideBlend = 0;
  let crouchBlend = 0;
  let sprintBlend = 0;
  let adsBlend = 0;
  let airBlend = 0;
  let landCompress = 0;
  let wasAirborne = false;
  let lowerBodyYawOffset = 0;

  const updatePose = (dt: number, input: TpsAnimationInput) => {
    const safeDt = Math.min(0.05, Math.max(0, dt));
    if (input.weaponKind !== currentWeaponKind) {
      syncWeaponKind(input.weaponKind);
    }
    weaponRig.updateFlash(safeDt);

    // Handle enemy/player death collapse animation cleanly
    if (input.isDead) {
      const t = Math.min(1, (input.deathElapsedSec ?? 0) / 0.55);
      const ease = 1 - (1 - t) * (1 - t);
      model.position.y = baseModelPosY - ease * 0.72;
      model.rotation.x = -ease * (Math.PI * 0.46);
      weaponRig.root.visible = false;
      return;
    }

    weaponRig.root.visible = currentWeaponKind !== 'none';
    model.rotation.x = 0;

    // Decompose horizontal velocity into character-local forward (+Z) and right (-X)
    const sinC = Math.sin(input.charYaw);
    const cosC = Math.cos(input.charYaw);
    // Character +Z world vector is (sinC, 0, cosC); character +X (left) is (cosC, 0, -sinC)
    const localFwd = input.velX * sinC + input.velZ * cosC;
    const localLeft = input.velX * cosC - input.velZ * sinC;
    const rawSpeed = Math.hypot(localFwd, localLeft);

    const alpha = 1 - Math.exp(-14 * safeDt);
    smoothedFwd += (Math.max(-1.2, Math.min(1.2, localFwd / 5.0)) - smoothedFwd) * alpha;
    smoothedStrafe += (Math.max(-1.2, Math.min(1.2, localLeft / 5.0)) - smoothedStrafe) * alpha;
    smoothedSpeed += (Math.min(1.25, rawSpeed / 5.0) - smoothedSpeed) * alpha;

    const targetSlide = input.isSliding ? 1 : 0;
    const targetCrouch = !input.isSliding && input.isCrouching ? 1 : 0;
    const targetSprint = !input.isSliding && !input.isADS && input.isSprinting && rawSpeed > 2.2 ? 1 : 0;
    const targetAds = input.isADS && !input.isSliding ? 1 : 0;
    const targetAir = input.onGround ? 0 : 1;

    if (wasAirborne && input.onGround) {
      landCompress = 0.16;
    }
    wasAirborne = !input.onGround;
    landCompress *= Math.exp(-14 * safeDt);

    slideBlend += (targetSlide - slideBlend) * (1 - Math.exp(-18 * safeDt));
    crouchBlend += (targetCrouch - crouchBlend) * alpha;
    sprintBlend += (targetSprint - sprintBlend) * alpha;
    adsBlend += (targetAds - adsBlend) * (1 - Math.exp(-16 * safeDt));
    airBlend += (targetAir - airBlend) * (1 - Math.exp(-16 * safeDt));
    if (slideBlend < 0.002 && targetSlide === 0) slideBlend = 0;

    idleTime += safeDt;
    if (smoothedSpeed > 0.05 && slideBlend < 0.5 && airBlend < 0.5) {
      const strideRate = (6.0 + smoothedSpeed * 5.8 + sprintBlend * 2.4) * (smoothedFwd < -0.15 ? -1 : 1);
      walkPhase += safeDt * strideRate;
    } else {
      const mod = ((walkPhase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const nearestZero = mod > Math.PI ? mod - Math.PI * 2 : mod;
      walkPhase -= nearestZero * Math.min(1, safeDt * 7);
    }

    // Split upper/lower body: hips turn slightly toward 8-way movement heading while torso stays locked on aim!
    const targetLowerYaw =
      smoothedSpeed > 0.12 && slideBlend < 0.5
        ? Math.max(-0.58, Math.min(0.58, Math.atan2(smoothedStrafe, Math.abs(smoothedFwd) + 0.35) * 0.65))
        : 0;
    lowerBodyYawOffset += (targetLowerYaw - lowerBodyYawOffset) * alpha;

    const walkWeight = Math.min(1, smoothedSpeed) * (1 - slideBlend * 0.95) * (1 - airBlend * 0.7);
    const breath = Math.sin(idleTime * 2.2);
    const pelvisBob = Math.abs(Math.sin(walkPhase)) * 0.042 * walkWeight;
    const clampedPitch = Math.max(-0.85, Math.min(0.95, input.aimPitchRad));
    const safeRecoil = Math.max(0, Math.min(1, input.recoil01));
    const safeFlinch = Math.max(0, Math.min(1, input.hitFlinch01));
    const drawArc = Math.max(0, Math.min(1, input.switchDraw01));

    // Grounded pelvis/height offset (feet stay cleanly at y = 0 in idle, crouch & slide!)
    const pelvisDrop = slideBlend * 0.68 + crouchBlend * 0.34 + landCompress;
    model.position.y = baseModelPosY - pelvisDrop + pelvisBob;

    if (!hasUsableRig) {
      model.rotation.x = -slideBlend * 0.6 + sprintBlend * 0.08 + airBlend * -0.05;
      model.rotation.z = Math.sin(walkPhase) * 0.032 * walkWeight - smoothedStrafe * 0.05 * (1 - slideBlend);
      const holdingGunStatic = currentWeaponKind !== 'none';
      weaponRig.root.visible = holdingGunStatic;
      if (!holdingGunStatic) return;

      const isPistolS = currentWeaponKind === 'pistol';
      const isSniperS = currentWeaponKind === 'sniper';
      const isMeleeS = currentWeaponKind === 'melee';
      rootContainer.updateMatrixWorld(true);
      rootContainer.getWorldQuaternion(_qModelW);
      _qModelInv.copy(_qModelW).invert();

      const wx = isPistolS ? -0.14 : -0.19 + adsBlend * 0.025 + sprintBlend * 0.04;
      const wy =
        (isPistolS ? 1.28 : isSniperS ? 1.32 : 1.3) -
        pelvisDrop +
        pelvisBob * 0.6 +
        breath * 0.008 +
        adsBlend * 0.04 -
        drawArc * 0.22;
      const wz =
        (isPistolS ? 0.34 : isSniperS ? 0.22 : 0.22) +
        adsBlend * 0.03 -
        safeRecoil * 0.065 -
        slideBlend * 0.04;

      weaponRig.root.position.set(wx, wy, wz);
      weaponRig.root.updateMatrixWorld(true);
      weaponRig.root.getWorldPosition(_vWeaponPos);

      if (input.aimWorldPoint && !isMeleeS && sprintBlend < 0.7 && drawArc < 0.3) {
        _vAimDir.subVectors(input.aimWorldPoint, _vWeaponPos);
        if (_vAimDir.lengthSq() > 1.0) {
          _vAimDir.normalize();
        } else {
          _vAimDir
            .set(0, Math.sin(clampedPitch), Math.cos(clampedPitch))
            .normalize()
            .applyQuaternion(_qModelW);
        }
      } else {
        _vAimDir
          .set(0, Math.sin(clampedPitch), Math.cos(clampedPitch))
          .normalize()
          .applyQuaternion(_qModelW);
      }

      _vLookPos.copy(_vWeaponPos).sub(_vAimDir);
      _mLook.lookAt(_vWeaponPos, _vLookPos, _vCharUp);
      _qA.setFromRotationMatrix(_mLook);
      weaponRig.root.quaternion.copy(_qModelInv).multiply(_qA);

      const recoilPitchS = -safeRecoil * (isSniperS ? 0.22 : isPistolS ? 0.2 : 0.13);
      const sprintYawS = sprintBlend * 0.42 * (1 - adsBlend);
      const slideRollS = slideBlend * 0.32;
      const reloadRollS = input.isReloading ? Math.sin(Math.min(1, input.reloadProgress01) * Math.PI) * -0.38 : 0;
      const drawPitchS = drawArc * 0.58;
      _eulerTmp.set(recoilPitchS + drawPitchS, sprintYawS, slideRollS + reloadRollS, 'YXZ');
      _qB.setFromEuler(_eulerTmp);
      weaponRig.root.quaternion.multiply(_qB);
      weaponRig.root.updateMatrixWorld(true);
      return;
    }

    // -----------------------------------------------------------------------
    // 1. TORSO, SPINE, CHEST & HEAD (Aim Pitch + Split-Body Counter-Yaw + Slide Lean Back)
    // Remember: +X leans forward (+Z), -X leans backward (-Z)!
    // -----------------------------------------------------------------------
    const holdingGun = currentWeaponKind !== 'none';
    const isPistol = currentWeaponKind === 'pistol';
    const isSniper = currentWeaponKind === 'sniper';
    const isMelee = currentWeaponKind === 'melee';

    const bladedCombatYaw = holdingGun ? (isPistol ? -0.08 : -0.22) * (1 - slideBlend * 0.3) : 0;
    const slideLeanBack = -0.64 * slideBlend; // ~36.5 deg lean back during slide
    const sprintHunch = 0.16 * sprintBlend;
    const strafeBankRoll = -smoothedStrafe * 0.085 * (1 - slideBlend);
    const aimTorsoPitch = holdingGun ? -clampedPitch * 0.34 : 0;
    const flinchTilt = -safeFlinch * 0.22;

    applyTorsoDelta(hips, -0.14 * slideBlend + 0.1 * crouchBlend, lowerBodyYawOffset, strafeBankRoll * 0.35);
    applyTorsoDelta(
      spine,
      0.04 * walkWeight + sprintHunch * 0.55 + crouchBlend * 0.16 + slideLeanBack * 0.55 + aimTorsoPitch * 0.4 + flinchTilt * 0.5,
      -lowerBodyYawOffset * 0.55 + bladedCombatYaw * 0.4,
      strafeBankRoll * 0.45
    );
    applyTorsoDelta(
      chest,
      0.03 * (holdingGun ? 1 : 0) +
        breath * (isSniper ? 0.01 : 0.018) +
        sprintHunch * 0.45 +
        slideLeanBack * 0.45 +
        aimTorsoPitch * 0.6 -
        safeRecoil * 0.07 +
        flinchTilt * 0.5,
      -lowerBodyYawOffset * 0.45 + bladedCombatYaw * 0.6,
      strafeBankRoll * 0.35 + slideBlend * 0.12
    );
    applyTorsoDelta(
      head,
      -slideLeanBack * 0.52 - sprintHunch * 0.6 - clampedPitch * 0.38 - breath * 0.01,
      -bladedCombatYaw * 0.85,
      -strafeBankRoll * 0.5
    );

    // Update model world matrix so shoulder/hip positions reflect torso lean before limb vector solver
    rootContainer.updateMatrixWorld(true);
    rootContainer.getWorldQuaternion(_qModelW);
    _qModelInv.copy(_qModelW).invert();

    // Character world basis vectors (+Z forward, +X left, +Y up)
    _vCharFwd.set(0, 0, 1).applyQuaternion(_qModelW).normalize();
    _vCharRight.set(-1, 0, 0).applyQuaternion(_qModelW).normalize(); // Character's right side is -X!

    // -----------------------------------------------------------------------
    // 2. LOWER BODY VECTOR-SPACE LOCOMOTION (8-Way Walk/Run, Crouch, Jump/Fall, Full Power Slide)
    // -----------------------------------------------------------------------
    const sinW = Math.sin(walkPhase);
    const cosW = Math.cos(walkPhase);

    // Idle athletic foot stagger + subtle knee flex (never stiff poles!)
    const idleStaggerL = 0.08 * (1 - walkWeight);
    const idleStaggerR = -0.1 * (1 - walkWeight);

    // Walk/Sprint stride thigh swing & knee lift
    const strideAmp = (0.54 + sprintBlend * 0.28) * walkWeight;
    const legFwdL = sinW * strideAmp + idleStaggerL + crouchBlend * 0.55 + airBlend * (input.velY > 0.3 ? 0.52 : 0.18);
    const legFwdR = -sinW * strideAmp + idleStaggerR + crouchBlend * 0.55 + airBlend * (input.velY > 0.3 ? 0.36 : 0.05);
    const legSideL = Math.max(0, smoothedStrafe) * Math.sin(walkPhase) * 0.22 * walkWeight + 0.05;
    const legSideR = Math.max(0, -smoothedStrafe) * Math.sin(walkPhase) * 0.22 * walkWeight - 0.05;

    // Knee bend (always bends shin backward relative to thigh)
    const kneeBendL = Math.max(0.08, -cosW * 0.62 * walkWeight + crouchBlend * 0.85 + airBlend * (input.velY > 0.3 ? 0.92 : 0.35));
    const kneeBendR = Math.max(0.08, cosW * 0.62 * walkWeight + crouchBlend * 0.85 + airBlend * (input.velY > 0.3 ? 0.72 : 0.25));

    // Power Slide legs: lead leg (left) kicks straight forward (+Z), rear leg (right) tucks tightly under!
    const slideThighFwdL = 1.18;
    const slideKneeBendL = 0.08;
    const slideThighFwdR = -0.25;
    const slideKneeBendR = 1.55;

    const finalFwdL = THREE.MathUtils.lerp(legFwdL, slideThighFwdL, slideBlend);
    const finalFwdR = THREE.MathUtils.lerp(legFwdR, slideThighFwdR, slideBlend);
    const finalKneeL = THREE.MathUtils.lerp(kneeBendL, slideKneeBendL, slideBlend);
    const finalKneeR = THREE.MathUtils.lerp(kneeBendR, slideKneeBendR, slideBlend);

    // Solve Left & Right Legs via vector-space `aimBoneAlongWorldDir` (zero blind Euler axes!)
    const solveLeg = (
      thigh: CapturedBone | null,
      calf: CapturedBone | null,
      fwdAngle: number,
      sideOffset: number,
      kneeBend: number
    ) => {
      if (!thigh) return;
      // Thigh direction in character space: starts down (0, -1, 0), tilts forward (+Z) by fwdAngle
      _vA
        .set(sideOffset, -Math.cos(fwdAngle), Math.sin(fwdAngle))
        .normalize()
        .applyQuaternion(_qModelW);
      aimBoneAlongWorldDir(thigh.bone, thigh.restQuat, thigh.restLocalDir, _vA, 1.0);
      thigh.bone.updateWorldMatrix(false, true);

      if (calf) {
        // Calf tilts backward from thigh angle by kneeBend
        const shinAngle = fwdAngle - kneeBend;
        _vB
          .set(sideOffset * 0.4, -Math.cos(shinAngle), Math.sin(shinAngle))
          .normalize()
          .applyQuaternion(_qModelW);
        aimBoneAlongWorldDir(calf.bone, calf.restQuat, calf.restLocalDir, _vB, 1.0);
        calf.bone.updateWorldMatrix(false, true);
      }
    };

    solveLeg(leftThigh, leftCalf, finalFwdL, legSideL, finalKneeL);
    solveLeg(rightThigh, rightCalf, finalFwdR, legSideR, finalKneeR);

    // -----------------------------------------------------------------------
    // 3. WEAPON PLACEMENT + ANALYTICAL 2-BONE ARM IK (BOTH HANDS ON GUN!)
    // -----------------------------------------------------------------------
    if (!holdingGun) {
      // Unarmed relaxed stance (main menu showcase — arms naturally lowered beside hips with gentle elbow flex)
      const swing = sinW * 0.42 * walkWeight;
      if (rightUpperArm && rightForeArm) {
        _vA.set(-0.22, -0.95, -swing * 0.7).normalize().applyQuaternion(_qModelW);
        aimBoneAlongWorldDir(rightUpperArm.bone, rightUpperArm.restQuat, rightUpperArm.restLocalDir, _vA, 1.0);
        rightUpperArm.bone.updateWorldMatrix(false, true);
        _vB.set(-0.14, -0.9, 0.34 - swing * 0.5).normalize().applyQuaternion(_qModelW);
        aimBoneAlongWorldDir(rightForeArm.bone, rightForeArm.restQuat, rightForeArm.restLocalDir, _vB, 1.0);
      }
      if (leftUpperArm && leftForeArm) {
        _vA.set(0.22, -0.95, swing * 0.7).normalize().applyQuaternion(_qModelW);
        aimBoneAlongWorldDir(leftUpperArm.bone, leftUpperArm.restQuat, leftUpperArm.restLocalDir, _vA, 1.0);
        leftUpperArm.bone.updateWorldMatrix(false, true);
        _vB.set(0.14, -0.9, 0.34 + swing * 0.5).normalize().applyQuaternion(_qModelW);
        aimBoneAlongWorldDir(leftForeArm.bone, leftForeArm.restQuat, leftForeArm.restLocalDir, _vB, 1.0);
      }
      return;
    }

    // Position the weapon rig cleanly in character right-shoulder combat pocket (real-world meters!)
    // Tucked naturally close to right clavicle so BOTH right hand (grip) and left hand (foregrip)
    // reach comfortably with athletic bent elbows!
    const baseWeaponY =
      (isPistol ? 1.33 : isSniper ? 1.37 : 1.34) -
      pelvisDrop +
      pelvisBob * 0.6 +
      breath * 0.008 +
      adsBlend * 0.05 -
      sprintBlend * 0.08 -
      drawArc * 0.24;
    const baseWeaponX = isPistol ? -0.04 : -0.095 + adsBlend * 0.02 + sprintBlend * 0.05; // -X is character right!
    const baseWeaponZ =
      (isPistol ? 0.36 : isSniper ? 0.18 : 0.18) +
      adsBlend * 0.025 -
      safeRecoil * 0.075 -
      slideBlend * 0.04;

    weaponRig.root.position.set(baseWeaponX, baseWeaponY, baseWeaponZ);
    weaponRig.root.updateMatrixWorld(true);
    weaponRig.root.getWorldPosition(_vWeaponPos);

    // Orient weapon barrel (+Z) cleanly toward `aimWorldPoint` (or character forward + pitch)
    if (input.aimWorldPoint && !isMelee && sprintBlend < 0.7 && drawArc < 0.3) {
      _vAimDir.subVectors(input.aimWorldPoint, _vWeaponPos);
      if (_vAimDir.lengthSq() > 1.0) {
        _vAimDir.normalize();
      } else {
        _vAimDir
          .set(0, Math.sin(clampedPitch), Math.cos(clampedPitch))
          .normalize()
          .applyQuaternion(_qModelW);
      }
    } else {
      _vAimDir
        .set(0, Math.sin(clampedPitch), Math.cos(clampedPitch))
        .normalize()
        .applyQuaternion(_qModelW);
    }

    // Build weapon world rotation pointing +Z toward _vAimDir, then convert to rootContainer local space
    // (Matrix4.lookAt points -Z toward target, so pass `_vWeaponPos - _vAimDir` to point +Z toward target!)
    _vLookPos.copy(_vWeaponPos).sub(_vAimDir);
    _mLook.lookAt(_vWeaponPos, _vLookPos, _vCharUp);
    _qA.setFromRotationMatrix(_mLook);
    // Convert world quaternion to rootContainer local space
    weaponRig.root.quaternion.copy(_qModelInv).multiply(_qA);

    // Layer crisp recoil pitch kick, sprint cross-chest cant, slide cant, reload cant & draw arc
    const recoilPitchKick = -safeRecoil * (isSniper ? 0.24 : isPistol ? 0.22 : 0.14);
    const sprintYawCant = sprintBlend * 0.58 * (1 - adsBlend);
    const slideRollCant = slideBlend * 0.38;
    const reloadRollCant = input.isReloading ? Math.sin(Math.min(1, input.reloadProgress01) * Math.PI) * -0.42 : 0;
    const drawPitch = drawArc * 0.65;
    _eulerTmp.set(recoilPitchKick + drawPitch, sprintYawCant, slideRollCant + reloadRollCant, 'YXZ');
    _qB.setFromEuler(_eulerTmp);
    weaponRig.root.quaternion.multiply(_qB);
    weaponRig.root.updateMatrixWorld(true);

    // Read exact world-space `gripSocket` & `foregripSocket` for TRUE TWO-HANDED 2-BONE ARM IK!
    weaponRig.gripSocket.getWorldPosition(_vGripW);
    weaponRig.foregripSocket.getWorldPosition(_vForegripW);

    // Right arm pole vector: bend right elbow naturally outward (-X) and downward (-Y)
    _vPole.set(-0.55, -0.78, -0.3).normalize().applyQuaternion(_qModelW);
    solveTwoBoneArmIK(rightUpperArm, rightForeArm, _vGripW, _vPole, 1.0);

    // Left arm target: grips `foregripSocket` normally; dips toward hip/magwell during Reload!
    if (input.isReloading) {
      const reloadPhase = Math.sin(Math.min(1, Math.max(0, input.reloadProgress01)) * Math.PI);
      rootContainer.getWorldPosition(_vE);
      // Lower left hand toward waist/magazine well and return smoothly
      _vTarget
        .set(0.14, 0.94 - pelvisDrop, 0.18)
        .applyQuaternion(_qModelW)
        .add(_vE);
      _vForegripW.lerp(_vTarget, reloadPhase);
    } else if (isMelee) {
      rootContainer.getWorldPosition(_vE);
      // Relaxed athletic guard hand for melee
      _vForegripW
        .set(0.24, 1.18 - pelvisDrop, 0.22)
        .applyQuaternion(_qModelW)
        .add(_vE);
    }

    // Left arm pole vector: bend left elbow naturally outward (+X) and downward (-Y)
    _vPole.set(0.58, -0.78, -0.25).normalize().applyQuaternion(_qModelW);
    solveTwoBoneArmIK(leftUpperArm, leftForeArm, _vForegripW, _vPole, 1.0);
  };

  // Apply clean initial stance immediately so frame 0 is NEVER T-pose
  const initPose: TpsAnimationInput = {
    velX: 0,
    velY: 0,
    velZ: 0,
    charYaw: 0,
    aimPitchRad: 0,
    aimWorldPoint: null,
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
    weaponKind: initialWeaponKind,
  };
  updatePose(0.016, initPose);

  return {
    bones,
    hasUsableRig,
    weaponRig,
    holsteredWeapon,
    setWeaponKind: syncWeaponKind,
    triggerMuzzleFlash: (dur?: number) => weaponRig.triggerMuzzleFlash(dur),
    getMuzzleWorldPos: (out: THREE.Vector3) => weaponRig.getMuzzleWorldPos(out),
    getForegripWorldPos: (out: THREE.Vector3) => weaponRig.getForegripWorldPos(out),
    update: updatePose,
    resetToRelaxedPose: () => {
      slideBlend = 0;
      crouchBlend = 0;
      sprintBlend = 0;
      adsBlend = 0;
      airBlend = 0;
      landCompress = 0;
      lowerBodyYawOffset = 0;
      updatePose(0.016, initPose);
    },
    dispose: () => {
      if (weaponRig.root.parent) weaponRig.root.parent.remove(weaponRig.root);
      if (holsteredWeapon && holsteredWeapon.parent) {
        holsteredWeapon.parent.remove(holsteredWeapon);
      }
    },
  };
}

// ============================================================================
// STANDARDIZED SLIM DEFAULT SOLDIER (EXACT 1.75m HEIGHT, ~0.48m SHOULDERS!)
// ============================================================================

export interface StandardizedDefaultSoldier {
  root: THREE.Group;
  model: THREE.Group;
  animator: TpsCharacterAnimator;
  metrics: { height: number; width: number; minY: number };
  setOpacity: (opacity: number) => void;
  dispose: () => void;
}

/**
 * Builds a sleek, athletic tactical Default Soldier with a real articulated bone hierarchy
 * (`hips -> spine -> chest -> head`, 2-segment arms + hands, 2-segment legs + feet) so it
 * runs the EXACT SAME 2-bone IK & 3P animation state machine as `secret_char_1111.glb`.
 *
 * Strictly normalized via `THREE.Box3` to `1.75m` tall (`feet` at `y = 0`, slim `~0.48m`
 * shoulder width, low-profile matte-slate helmet — NEVER a giant blocky helmet blocking ADS!).
 */
export function buildStandardizedDefaultSoldier(
  initialWeaponKind: TpsWeaponKind = 'rifle'
): StandardizedDefaultSoldier {
  const root = new THREE.Group();
  root.name = 'standardized_default_soldier_root';

  const model = new THREE.Group();
  model.name = 'standardized_default_soldier_model';
  root.add(model);

  const suitMat = new THREE.MeshStandardMaterial({
    color: 0x2b3644,
    roughness: 0.84,
    metalness: 0.12,
    envMapIntensity: 0.2,
  });
  const vestMat = new THREE.MeshStandardMaterial({
    color: 0x1a222d,
    roughness: 0.78,
    metalness: 0.18,
    envMapIntensity: 0.22,
  });
  const helmetMat = new THREE.MeshStandardMaterial({
    color: 0x26313e,
    roughness: 0.72,
    metalness: 0.22,
    envMapIntensity: 0.22,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x14b8a6,
    roughness: 0.45,
    metalness: 0.35,
    envMapIntensity: 0.25,
  });
  const allMats = [suitMat, vestMat, helmetMat, accentMat];
  const createdGeos: THREE.BufferGeometry[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    createdGeos.push(g);
    return g;
  };

  const makeMesh = (geo: THREE.BufferGeometry, mat: THREE.Material) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = false;
    m.receiveShadow = false;
    return m;
  };

  // Real articulated bone hierarchy facing +Z, Left = +X, Right = -X (matching secret_char_1111.glb!)
  const hips = new THREE.Bone();
  hips.name = 'hips';
  hips.position.set(0, 0.94, 0);
  model.add(hips);

  const pelvisMesh = makeMesh(trackGeo(new THREE.BoxGeometry(0.28, 0.15, 0.18)), vestMat);
  hips.add(pelvisMesh);

  const spine = new THREE.Bone();
  spine.name = 'spine';
  spine.position.set(0, 0.12, 0);
  hips.add(spine);

  const waistMesh = makeMesh(trackGeo(new THREE.BoxGeometry(0.27, 0.2, 0.17)), suitMat);
  waistMesh.position.set(0, 0.1, 0);
  spine.add(waistMesh);

  const chest = new THREE.Bone();
  chest.name = 'chest';
  chest.position.set(0, 0.21, 0);
  spine.add(chest);

  // Slim athletic torso & tactical plate carrier (~0.34m chest width, ~0.48m total shoulder width)
  const chestMesh = makeMesh(trackGeo(new THREE.BoxGeometry(0.32, 0.26, 0.19)), suitMat);
  chestMesh.position.set(0, 0.12, 0);
  const plateCarrier = makeMesh(trackGeo(new THREE.BoxGeometry(0.28, 0.24, 0.22)), vestMat);
  plateCarrier.position.set(0, 0.12, 0);
  const shoulderTrim = makeMesh(trackGeo(new THREE.BoxGeometry(0.3, 0.028, 0.225)), accentMat);
  shoulderTrim.position.set(0, 0.21, 0);
  chest.add(chestMesh, plateCarrier, shoulderTrim);

  // Slim low-profile ballistic head & helmet (NO oversized blocky helmet!)
  const head = new THREE.Bone();
  head.name = 'head';
  head.position.set(0, 0.28, 0);
  chest.add(head);

  const neckMesh = makeMesh(trackGeo(new THREE.CylinderGeometry(0.052, 0.058, 0.07, 8)), suitMat);
  neckMesh.position.set(0, 0.03, 0);
  const skullMesh = makeMesh(trackGeo(new THREE.SphereGeometry(0.105, 10, 8)), vestMat);
  skullMesh.scale.set(0.92, 1.06, 0.98);
  skullMesh.position.set(0, 0.145, 0);
  const helmetShell = makeMesh(
    trackGeo(new THREE.SphereGeometry(0.114, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58)),
    helmetMat
  );
  helmetShell.position.set(0, 0.155, -0.004);
  const visorMesh = makeMesh(trackGeo(new THREE.BoxGeometry(0.14, 0.038, 0.05)), accentMat);
  visorMesh.position.set(0, 0.155, 0.088);
  head.add(neckMesh, skullMesh, helmetShell, visorMesh);

  // Articulated Left (+X) & Right (-X) Arms (2-bone IK ready!)
  const buildArm = (side: 'left' | 'right') => {
    const sign = side === 'left' ? 1 : -1;
    const upper = new THREE.Bone();
    upper.name = side === 'left' ? 'leftUpperArm' : 'rightUpperArm';
    upper.position.set(sign * 0.2, 0.21, 0);
    chest.add(upper);

    const uMesh = makeMesh(trackGeo(new THREE.CylinderGeometry(0.044, 0.038, 0.26, 8)), suitMat);
    uMesh.position.set(0, -0.13, 0);
    upper.add(uMesh);

    const fore = new THREE.Bone();
    fore.name = side === 'left' ? 'leftForeArm' : 'rightForeArm';
    fore.position.set(0, -0.26, 0);
    upper.add(fore);

    const fMesh = makeMesh(trackGeo(new THREE.CylinderGeometry(0.037, 0.031, 0.25, 8)), vestMat);
    fMesh.position.set(0, -0.125, 0);
    fore.add(fMesh);

    const hand = new THREE.Bone();
    hand.name = side === 'left' ? 'leftHand' : 'rightHand';
    hand.position.set(0, -0.25, 0);
    fore.add(hand);

    const glove = makeMesh(trackGeo(new THREE.BoxGeometry(0.055, 0.07, 0.06)), vestMat);
    glove.position.set(0, -0.03, 0);
    hand.add(glove);
  };
  buildArm('left');
  buildArm('right');

  // Articulated Left (+X) & Right (-X) Legs (feet precisely at y = 0!)
  const buildLeg = (side: 'left' | 'right') => {
    const sign = side === 'left' ? 1 : -1;
    const thigh = new THREE.Bone();
    thigh.name = side === 'left' ? 'leftThigh' : 'rightThigh';
    thigh.position.set(sign * 0.095, -0.04, 0);
    hips.add(thigh);

    const tMesh = makeMesh(trackGeo(new THREE.CylinderGeometry(0.068, 0.054, 0.43, 8)), suitMat);
    tMesh.position.set(0, -0.215, 0);
    thigh.add(tMesh);

    const calf = new THREE.Bone();
    calf.name = side === 'left' ? 'leftCalf' : 'rightCalf';
    calf.position.set(0, -0.43, 0);
    thigh.add(calf);

    const cMesh = makeMesh(trackGeo(new THREE.CylinderGeometry(0.052, 0.042, 0.4, 8)), suitMat);
    cMesh.position.set(0, -0.2, 0);
    const kneePad = makeMesh(trackGeo(new THREE.BoxGeometry(0.088, 0.085, 0.06)), vestMat);
    kneePad.position.set(0, -0.02, 0.04);
    calf.add(cMesh, kneePad);

    const foot = new THREE.Bone();
    foot.name = side === 'left' ? 'leftFoot' : 'rightFoot';
    foot.position.set(0, -0.4, 0);
    calf.add(foot);

    const boot = makeMesh(trackGeo(new THREE.BoxGeometry(0.095, 0.07, 0.2)), vestMat);
    boot.position.set(0, -0.035, 0.04);
    foot.add(boot);
  };
  buildLeg('left');
  buildLeg('right');

  // Exact Box3 auto-normalization to STANDARD_CHARACTER_HEIGHT (1.75m), feet strictly on y = 0
  model.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(model);
  const rawSize = new THREE.Vector3();
  rawBox.getSize(rawSize);
  const scale = rawSize.y > 0.01 ? STANDARD_CHARACTER_HEIGHT / rawSize.y : 1;
  model.scale.setScalar(scale);
  model.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(model);
  const center = new THREE.Vector3();
  const finalSize = new THREE.Vector3();
  scaledBox.getCenter(center);
  scaledBox.getSize(finalSize);
  model.position.set(-center.x, -scaledBox.min.y, -center.z);
  model.updateMatrixWorld(true);

  const verifyBox = new THREE.Box3().setFromObject(model);
  const metrics = {
    height: finalSize.y,
    width: finalSize.x,
    minY: verifyBox.min.y,
  };

  const animator = createTpsCharacterAnimator(root, model, {
    initialWeaponKind,
    showHolsteredWeapon: true,
  });

  return {
    root,
    model,
    animator,
    metrics,
    setOpacity: (opacity: number) => {
      const clamped = Math.max(0, Math.min(1, opacity));
      const needsTrans = clamped < 0.99;
      for (let i = 0; i < allMats.length; i++) {
        const m = allMats[i];
        if (m.transparent !== needsTrans) {
          m.transparent = needsTrans;
          m.needsUpdate = true;
        }
        m.opacity = clamped;
      }
    },
    dispose: () => {
      animator.dispose();
      createdGeos.forEach((g) => g.dispose());
      allMats.forEach((m) => m.dispose());
      if (root.parent) root.parent.remove(root);
      root.clear();
    },
  };
}
