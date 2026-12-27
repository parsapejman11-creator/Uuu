import * as THREE from 'three';

/**
 * Lazy-loaded Three.js GLB loader, cached template instancer (`SkeletonUtils.clone`),
 * PBR material normalizer, and hybrid `AnimationMixer` + procedural bone animation rig
 * for the secret redeem-only character (`public/models/secret_char_1111.glb`).
 *
 * Performance & safety guarantees:
 * - Dynamically imports `GLTFLoader` + `SkeletonUtils` ONLY when explicitly requested
 *   after code `1111` unlock & equip/preview/offline enemy toggle.
 * - Loads `secret_char_1111.glb` ONCE into a cached template and instantiates clones via
 *   `SkeletonUtils.clone(templateScene)` sharing geometries & textures across instances.
 * - Normalizes materials once on template load so the model never appears blown-out white
 *   or flat under dark neon arena lighting.
 * - Uses `THREE.AnimationMixer` with idle/walk/run cross-fades when embedded clips exist,
 *   or automatically falls back to a procedural bone rig (arms lowered ~70° out of T-pose,
 *   ~20° elbow bend, idle breathing, and smooth opposite arm+leg walk/run swing).
 * - Zero per-frame allocations inside `update(dt, moveSpeed01)`.
 */

export const SECRET_CHARACTER_MODEL_REL_PATH = 'models/secret_char_1111.glb';
export const SECRET_CHARACTER_DEFAULT_HEIGHT = 1.72;

// Module-level scratch objects to keep per-frame bone animation allocation-free
const _qTmpA = new THREE.Quaternion();
const _qTmpB = new THREE.Quaternion();
const _qTmpC = new THREE.Quaternion();
const _vWorldPos = new THREE.Vector3();
const _qParentWorld = new THREE.Quaternion();
const _qParentInv = new THREE.Quaternion();
const _worldX = new THREE.Vector3(1, 0, 0);
const _worldY = new THREE.Vector3(0, 1, 0);
const _worldZ = new THREE.Vector3(0, 0, 1);

const THIN_CUTOUT_NAME_RE = /hair|lash|brow|strap|lace|ribbon|fringe|petal|veil|bang/i;

export function getSecretCharacterModelUrl(baseUrl?: string): string {
  const rawBase =
    typeof baseUrl === 'string'
      ? baseUrl
      : typeof import.meta !== 'undefined' &&
          (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL
        ? (import.meta as unknown as { env?: { BASE_URL?: string } }).env!.BASE_URL!
        : './';
  const normalizedBase = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  return `${normalizedBase}${SECRET_CHARACTER_MODEL_REL_PATH}`;
}

export interface CharacterNormalizationMetrics {
  scale: number;
  height: number;
  minYAfter: number;
}

export interface DetectedCharacterBones {
  hips: THREE.Object3D | null;
  spine: THREE.Object3D | null;
  chest: THREE.Object3D | null;
  head: THREE.Object3D | null;
  leftUpperArm: THREE.Object3D | null;
  rightUpperArm: THREE.Object3D | null;
  leftForeArm: THREE.Object3D | null;
  rightForeArm: THREE.Object3D | null;
  leftThigh: THREE.Object3D | null;
  rightThigh: THREE.Object3D | null;
  leftCalf: THREE.Object3D | null;
  rightCalf: THREE.Object3D | null;
  totalBones: number;
  skinnedMeshCount: number;
}

interface BoneAxisBasis {
  bone: THREE.Object3D;
  restQuat: THREE.Quaternion;
  axisX: THREE.Vector3;
  axisY: THREE.Vector3;
  axisZ: THREE.Vector3;
}

export interface ProceduralRigController {
  bones: DetectedCharacterBones;
  hasUsableRig: boolean;
  update: (dt: number, moveSpeed01: number, isAirborne?: boolean) => void;
  resetToRelaxedPose: () => void;
}

/**
 * Normalizes materials on the secret character template ONCE on load:
 * - Converts any unlit `MeshBasicMaterial` to `MeshStandardMaterial` preserving `map`/color/alpha.
 * - Sets `map.colorSpace = THREE.SRGBColorSpace` and caps anisotropy for mobile GPUs.
 * - Zeroes accidental `emissive`/`emissiveIntensity` and clamps `envMapIntensity` to `0.28`.
 * - Sets matte PBR response (`metalness = 0.0`, `roughness = 0.84`) and damps overly bright
 *   pure-white albedo multipliers so skin/facial features stay crisp in dark neon arenas.
 * - Enables `THREE.DoubleSide` + `alphaTest` ONLY on thin alpha-cutout/hair meshes; solid body
 *   uses `THREE.FrontSide`.
 */
export function normalizeSecretCharacterMaterials(
  root: THREE.Object3D,
  maxAnisotropy = 2
): void {
  const safeAniso = Math.min(2, Math.max(1, Math.floor(maxAnisotropy || 1)));
  const convertedMap = new Map<THREE.Material, THREE.MeshStandardMaterial>();
  const normalizedSet = new Set<THREE.Material>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    // Prevent skinned mesh parts from popping out when procedurally posed away from T-pose bind box
    mesh.frustumCulled = !(mesh as THREE.SkinnedMesh).isSkinnedMesh;

    const rawMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    let replacedAny = false;
    const nextMats: THREE.Material[] = rawMats.map((rawMat) => {
      if (!rawMat) return rawMat;

      let mat: THREE.Material = rawMat;
      if (rawMat instanceof THREE.MeshBasicMaterial) {
        const cached = convertedMap.get(rawMat);
        if (cached) {
          replacedAny = true;
          return cached;
        }
        const std = new THREE.MeshStandardMaterial({
          name: rawMat.name,
          color: rawMat.color ? rawMat.color.clone() : new THREE.Color(0xffffff),
          map: rawMat.map ?? null,
          alphaMap: rawMat.alphaMap ?? null,
          transparent: rawMat.transparent,
          opacity: rawMat.opacity,
          alphaTest: rawMat.alphaTest,
          side: rawMat.side,
          metalness: 0.0,
          roughness: 0.84,
        });
        convertedMap.set(rawMat, std);
        try {
          rawMat.dispose();
        } catch {
          // ignore
        }
        mat = std;
        replacedAny = true;
      }

      if (
        !normalizedSet.has(mat) &&
        (mat instanceof THREE.MeshStandardMaterial || mat instanceof THREE.MeshPhysicalMaterial)
      ) {
        normalizedSet.add(mat);
        const label = `${mat.name || ''} ${mesh.name || ''}`;
        const isThinCutout =
          THIN_CUTOUT_NAME_RE.test(label) || mat.transparent || mat.alphaMap !== null;

        // Matte PBR surface response so skin & fabric do not blow out under arena lights
        mat.metalness = 0.0;
        mat.roughness = Math.min(0.88, Math.max(0.78, mat.roughness < 0.78 ? 0.84 : mat.roughness));
        mat.envMapIntensity = 0.28;

        // Clear accidental emissive self-glow unless an explicit emissiveMap is authored
        if (!mat.emissiveMap) {
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
        } else {
          mat.emissiveIntensity = Math.min(mat.emissiveIntensity, 0.25);
          mat.emissiveMap.colorSpace = THREE.SRGBColorSpace;
          mat.emissiveMap.anisotropy = safeAniso;
        }

        // Slightly damp pure-white albedo multipliers so bright anime skin/fabric retains facial contrast
        if (mat.color && mat.color.r > 0.92 && mat.color.g > 0.92 && mat.color.b > 0.92) {
          mat.color.setRGB(
            mat.color.r * 0.84,
            mat.color.g * 0.84,
            mat.color.b * 0.84
          );
        }

        if (mat.map) {
          mat.map.colorSpace = THREE.SRGBColorSpace;
          mat.map.anisotropy = safeAniso;
          mat.map.needsUpdate = true;
        }
        if (mat.normalMap) mat.normalMap.anisotropy = safeAniso;
        if (mat.roughnessMap) mat.roughnessMap.anisotropy = safeAniso;
        if (mat.alphaMap) mat.alphaMap.anisotropy = safeAniso;

        if (isThinCutout) {
          mat.side = THREE.DoubleSide;
          if (mat.transparent || mat.alphaMap) {
            mat.alphaTest = Math.max(mat.alphaTest || 0, 0.35);
          }
        } else {
          mat.side = THREE.FrontSide;
        }

        mat.needsUpdate = true;
      }

      return mat;
    });

    if (replacedAny) {
      mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];
    }
  });
}

function collectCandidateBones(root: THREE.Object3D): {
  bones: THREE.Object3D[];
  skinnedMeshCount: number;
} {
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

  // Fallback for synthetic test rigs that use plain Groups/Object3Ds with bone names
  if (boneSet.size === 0) {
    root.traverse((obj) => {
      if (obj !== root && obj.name) {
        boneSet.add(obj);
      }
    });
  }

  return { bones: Array.from(boneSet), skinnedMeshCount };
}

function getWorldXRelativeToRoot(obj: THREE.Object3D, rootWorldX: number): number {
  obj.getWorldPosition(_vWorldPos);
  return _vWorldPos.x - rootWorldX;
}

function hasLeftTag(name: string): boolean {
  return /(^|[\W_])(l|left)([\W_]|$)|left|mixamorigl/i.test(name);
}

function hasRightTag(name: string): boolean {
  return /(^|[\W_])(r|right)([\W_]|$)|right|mixamorigr/i.test(name);
}

/**
 * Detects humanoid bones case-insensitively across BOTH standard Mixamo/Unity/Blender rigs
 * AND custom-named rigs like `secret_char_1111.glb` (`2_014`/`2_2_035` upper arms as direct
 * parents of `elbow_016`/`elbow_2_037`, `thigh_0136`/`thigh_2_0141`, `knee_0137`/`knee_2_0142`,
 * `upper_06`, `lower_04`, `neck1_0132`), resolving Left (`+X`) vs Right (`-X`) by world position
 * when explicit L/R name prefixes are absent.
 */
export function detectCharacterRigBones(root: THREE.Object3D): DetectedCharacterBones {
  root.updateMatrixWorld(true);
  const rootPos = new THREE.Vector3();
  root.getWorldPosition(rootPos);
  const { bones, skinnedMeshCount } = collectCandidateBones(root);

  const result: DetectedCharacterBones = {
    hips: null,
    spine: null,
    chest: null,
    head: null,
    leftUpperArm: null,
    rightUpperArm: null,
    leftForeArm: null,
    rightForeArm: null,
    leftThigh: null,
    rightThigh: null,
    leftCalf: null,
    rightCalf: null,
    totalBones: bones.length,
    skinnedMeshCount,
  };

  const unlabeledForeArms: THREE.Object3D[] = [];
  const unlabeledUpperArms: THREE.Object3D[] = [];
  const unlabeledThighs: THREE.Object3D[] = [];
  const unlabeledCalves: THREE.Object3D[] = [];

  for (let i = 0; i < bones.length; i++) {
    const b = bones[i];
    const n = (b.name || '').toLowerCase();
    if (!n || /twist|roll|helper|ik|pole|target/i.test(n)) continue;

    // Spine / Hips / Chest / Head
    if (!result.hips && /(^|[\W_])(hips?|pelvis)([\W_\d]|$)/i.test(n)) {
      result.hips = b;
      continue;
    }
    if (!result.chest && /(chest|upperchest|spine2|upper_0|upperbody)/i.test(n) && !/arm|leg|thigh/i.test(n)) {
      result.chest = b;
      continue;
    }
    if (!result.spine && /(spine1?|middle_0|lower_0|torso)/i.test(n) && !/lower_2|arm|leg/i.test(n)) {
      result.spine = b;
      continue;
    }
    if (!result.head && /(^|[\W_])(head|neck1?)([\W_\d]|$)/i.test(n) && !/hair|ribbon/i.test(n)) {
      // Prefer explicit `head` over `neck` if both exist
      result.head = b;
      continue;
    }
    if (result.head && /neck/i.test(result.head.name) && /(^|[\W_])head([\W_\d]|$)/i.test(n)) {
      result.head = b;
      continue;
    }

    // Forearms / Elbows
    if (/(forearm|lowerarm|lower_arm|elbow)/i.test(n)) {
      if (hasLeftTag(n) && !result.leftForeArm) result.leftForeArm = b;
      else if (hasRightTag(n) && !result.rightForeArm) result.rightForeArm = b;
      else unlabeledForeArms.push(b);
      continue;
    }

    // Upper arms
    if (/(upperarm|upper_arm|(^|[\W_])arm([\W_\d]|$)|shoulder)/i.test(n) && !/forearm|lowerarm|clavicle/i.test(n)) {
      if (hasLeftTag(n) && !result.leftUpperArm) result.leftUpperArm = b;
      else if (hasRightTag(n) && !result.rightUpperArm) result.rightUpperArm = b;
      else unlabeledUpperArms.push(b);
      continue;
    }

    // Thighs / Upper legs
    if (/(thigh|upleg|up_leg|upperleg|upper_leg)/i.test(n)) {
      if (hasLeftTag(n) && !result.leftThigh) result.leftThigh = b;
      else if (hasRightTag(n) && !result.rightThigh) result.rightThigh = b;
      else unlabeledThighs.push(b);
      continue;
    }

    // Calves / Shins / Knees
    if (/(calf|shin|lowerleg|lower_leg|knee|(^|[\W_])leg([\W_\d]|$))/i.test(n) && !/upleg|upperleg/i.test(n)) {
      if (hasLeftTag(n) && !result.leftCalf) result.leftCalf = b;
      else if (hasRightTag(n) && !result.rightCalf) result.rightCalf = b;
      else unlabeledCalves.push(b);
      continue;
    }
  }

  // Assign unlabeled bilateral pairs by world X sign (+X = character left when facing +Z, -X = character right)
  const assignPairByWorldX = (
    list: THREE.Object3D[],
    curLeft: THREE.Object3D | null,
    curRight: THREE.Object3D | null
  ): [THREE.Object3D | null, THREE.Object3D | null] => {
    let left = curLeft;
    let right = curRight;
    if (list.length === 0) return [left, right];
    const sorted = list
      .map((b) => ({ b, wx: getWorldXRelativeToRoot(b, rootPos.x) }))
      .sort((a, b) => b.wx - a.wx);
    for (let i = 0; i < sorted.length; i++) {
      const item = sorted[i];
      if (item.wx >= 0 && !left) left = item.b;
      else if (item.wx < 0 && !right) right = item.b;
    }
    return [left, right];
  };

  [result.leftForeArm, result.rightForeArm] = assignPairByWorldX(
    unlabeledForeArms,
    result.leftForeArm,
    result.rightForeArm
  );
  [result.leftUpperArm, result.rightUpperArm] = assignPairByWorldX(
    unlabeledUpperArms,
    result.leftUpperArm,
    result.rightUpperArm
  );
  [result.leftThigh, result.rightThigh] = assignPairByWorldX(
    unlabeledThighs,
    result.leftThigh,
    result.rightThigh
  );
  [result.leftCalf, result.rightCalf] = assignPairByWorldX(
    unlabeledCalves,
    result.leftCalf,
    result.rightCalf
  );

  // Structural fallback: if elbows were found without named upper arms (e.g. `2_014` -> `elbow_016`),
  // promote each elbow's direct parent bone to upperArm!
  if (!result.leftUpperArm && result.leftForeArm?.parent && result.leftForeArm.parent !== root) {
    result.leftUpperArm = result.leftForeArm.parent;
  }
  if (!result.rightUpperArm && result.rightForeArm?.parent && result.rightForeArm.parent !== root) {
    result.rightUpperArm = result.rightForeArm.parent;
  }

  // Structural fallback for calves if thighs exist without explicit knee names
  if (!result.leftCalf && result.leftThigh && result.leftThigh.children.length > 0) {
    result.leftCalf = result.leftThigh.children[0];
  }
  if (!result.rightCalf && result.rightThigh && result.rightThigh.children.length > 0) {
    result.rightCalf = result.rightThigh.children[0];
  }

  return result;
}

function captureBoneAxisBasis(bone: THREE.Object3D | null): BoneAxisBasis | null {
  if (!bone) return null;
  if (bone.parent) {
    bone.parent.updateMatrixWorld(true);
    bone.parent.getWorldQuaternion(_qParentWorld);
    _qParentInv.copy(_qParentWorld).invert();
  } else {
    _qParentInv.identity();
  }
  return {
    bone,
    restQuat: bone.quaternion.clone(),
    axisX: _worldX.clone().applyQuaternion(_qParentInv).normalize(),
    axisY: _worldY.clone().applyQuaternion(_qParentInv).normalize(),
    axisZ: _worldZ.clone().applyQuaternion(_qParentInv).normalize(),
  };
}

/**
 * Applies model-space Euler-like delta rotations `(rx, ry, rz)` around the bone's captured
 * model-space axes in bone-parent local space: `q = qX * qY * qZ * restQuat`.
 */
function applyBoneModelDelta(
  basis: BoneAxisBasis | null,
  rx: number,
  ry: number,
  rz: number
): void {
  if (!basis) return;
  _qTmpA.copy(basis.restQuat);
  if (Math.abs(rz) > 1e-5) {
    _qTmpB.setFromAxisAngle(basis.axisZ, rz);
    _qTmpA.premultiply(_qTmpB);
  }
  if (Math.abs(ry) > 1e-5) {
    _qTmpB.setFromAxisAngle(basis.axisY, ry);
    _qTmpA.premultiply(_qTmpB);
  }
  if (Math.abs(rx) > 1e-5) {
    _qTmpB.setFromAxisAngle(basis.axisX, rx);
    _qTmpA.premultiply(_qTmpB);
  }
  basis.bone.quaternion.copy(_qTmpA);
}

/**
 * Creates a zero-allocation procedural bone pose & walk animator for static T-pose GLBs.
 * - Lowers both upper arms ~70° (1.22 rad) downward out of T-pose.
 * - Adds a natural ~20° (0.35 rad) forward elbow bend.
 * - Adds subtle idle chest/shoulder breathing bob and smooth opposite arm+leg swing when moving.
 */
export function createProceduralCharacterRig(root: THREE.Object3D): ProceduralRigController {
  root.updateMatrixWorld(true);
  const bones = detectCharacterRigBones(root);

  // Capture torso, upper arms, and legs in bind pose first
  const spineBasis = captureBoneAxisBasis(bones.spine);
  const chestBasis = captureBoneAxisBasis(bones.chest);
  const headBasis = captureBoneAxisBasis(bones.head);
  const leftUpperArmBasis = captureBoneAxisBasis(bones.leftUpperArm);
  const rightUpperArmBasis = captureBoneAxisBasis(bones.rightUpperArm);
  const leftThighBasis = captureBoneAxisBasis(bones.leftThigh);
  const rightThighBasis = captureBoneAxisBasis(bones.rightThigh);
  const leftCalfBasis = captureBoneAxisBasis(bones.leftCalf);
  const rightCalfBasis = captureBoneAxisBasis(bones.rightCalf);

  // Lower upper arms ~70° (1.22 rad) out of T-pose BEFORE capturing elbow axes so elbow bend
  // aligns cleanly forward (+Z) relative to the lowered arm!
  const ARM_DROP_RAD = 1.22; // ~70 deg downward
  const ARM_RELAX_PITCH_RAD = -0.07; // slight natural forward hang
  const ELBOW_BASE_BEND_RAD = -0.35; // ~20 deg natural forward bend

  applyBoneModelDelta(leftUpperArmBasis, ARM_RELAX_PITCH_RAD, 0, -ARM_DROP_RAD);
  applyBoneModelDelta(rightUpperArmBasis, ARM_RELAX_PITCH_RAD, 0, ARM_DROP_RAD);
  root.updateMatrixWorld(true);

  const leftForeArmBasis = captureBoneAxisBasis(bones.leftForeArm);
  const rightForeArmBasis = captureBoneAxisBasis(bones.rightForeArm);

  const hasUsableRig = Boolean(
    leftUpperArmBasis ||
      rightUpperArmBasis ||
      leftThighBasis ||
      rightThighBasis ||
      chestBasis ||
      spineBasis
  );

  let idleTime = Math.random() * Math.PI * 2;
  let walkPhase = Math.random() * Math.PI * 2;
  let smoothedSpeed = 0;

  const applyPose = (speed01: number, isAirborne: boolean) => {
    if (!hasUsableRig) return;

    const breath = Math.sin(idleTime * 2.15);
    const breathShoulder = breath * 0.028;
    const walkWeight = Math.min(1, Math.max(0, speed01));
    const airFactor = isAirborne ? 0.35 : 1.0;

    // Subtle chest/spine breathing + gentle counter-twist during walk
    const walkTwist = Math.sin(walkPhase) * 0.08 * walkWeight;
    const walkLeanForward = 0.05 * walkWeight;
    applyBoneModelDelta(spineBasis, walkLeanForward + breath * 0.015, walkTwist * 0.5, 0);
    applyBoneModelDelta(chestBasis, breath * 0.022, walkTwist * 0.65, 0);
    applyBoneModelDelta(headBasis, -breath * 0.018 - walkLeanForward * 0.5, -walkTwist * 0.75, 0);

    // Opposite arm swing (left arm swings forward when right leg swings forward)
    const armSwing = Math.sin(walkPhase) * 0.48 * walkWeight * airFactor;
    const leftArmPitch = ARM_RELAX_PITCH_RAD + armSwing;
    const rightArmPitch = ARM_RELAX_PITCH_RAD - armSwing;

    applyBoneModelDelta(
      leftUpperArmBasis,
      leftArmPitch,
      0,
      -(ARM_DROP_RAD - breathShoulder)
    );
    applyBoneModelDelta(
      rightUpperArmBasis,
      rightArmPitch,
      0,
      ARM_DROP_RAD - breathShoulder
    );

    // Elbows stay naturally bent ~20° at idle and flex slightly more on forward swing
    const leftElbowBend = ELBOW_BASE_BEND_RAD - Math.max(0, -armSwing) * 0.42;
    const rightElbowBend = ELBOW_BASE_BEND_RAD - Math.max(0, armSwing) * 0.42;
    applyBoneModelDelta(leftForeArmBasis, leftElbowBend, 0, 0);
    applyBoneModelDelta(rightForeArmBasis, rightElbowBend, 0, 0);

    // Legs: opposite phase to arms; negative rx swings thigh forward (+Z), positive rx bends knee back (-Z)
    const legSwing = Math.sin(walkPhase) * 0.56 * walkWeight * airFactor;
    const airLegTuck = isAirborne ? -0.24 : 0;
    const airKneeTuck = isAirborne ? 0.48 : 0;

    const leftThighRx = -legSwing + airLegTuck;
    const rightThighRx = legSwing + airLegTuck;
    applyBoneModelDelta(leftThighBasis, leftThighRx, 0, 0);
    applyBoneModelDelta(rightThighBasis, rightThighRx, 0, 0);

    // Knee bends only backward (positive rx) on the trailing/lifting part of the stride
    const leftKneeRx = Math.max(0.03, Math.sin(walkPhase - 0.65) * 0.55 * walkWeight) + airKneeTuck;
    const rightKneeRx = Math.max(0.03, Math.sin(walkPhase + Math.PI - 0.65) * 0.55 * walkWeight) + airKneeTuck;
    applyBoneModelDelta(leftCalfBasis, leftKneeRx, 0, 0);
    applyBoneModelDelta(rightCalfBasis, rightKneeRx, 0, 0);
  };

  // Apply relaxed pose immediately so frame 0 is never in T-pose
  applyPose(0, false);

  return {
    bones,
    hasUsableRig,
    resetToRelaxedPose: () => {
      smoothedSpeed = 0;
      applyPose(0, false);
    },
    update: (dt: number, moveSpeed01: number, isAirborne = false) => {
      if (!hasUsableRig) return;
      const safeDt = Math.min(0.05, Math.max(0, dt));
      if (safeDt <= 0) return;

      const targetSpeed = Math.min(1.2, Math.max(0, moveSpeed01));
      const blendAlpha = 1 - Math.exp(-12 * safeDt);
      smoothedSpeed += (targetSpeed - smoothedSpeed) * blendAlpha;
      idleTime += safeDt;

      if (smoothedSpeed > 0.04) {
        walkPhase += safeDt * (5.2 + smoothedSpeed * 5.6);
      } else {
        // Gently settle walkPhase toward 0 when stopping so legs return smoothly to neutral stance
        const mod = ((walkPhase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const nearestZero = mod > Math.PI ? mod - Math.PI * 2 : mod;
        walkPhase -= nearestZero * Math.min(1, safeDt * 6);
      }

      applyPose(smoothedSpeed, isAirborne);
    },
  };
}

/**
 * Scales a loaded character model uniformly to `targetHeight`, centers X/Z on the origin,
 * and aligns its lowest point (feet) precisely to `y = 0`.
 */
export function normalizeCharacterModel(
  model: THREE.Object3D,
  targetHeight = SECRET_CHARACTER_DEFAULT_HEIGHT
): CharacterNormalizationMetrics {
  model.position.set(0, 0, 0);
  model.rotation.set(0, 0, 0);
  model.scale.set(1, 1, 1);
  model.updateMatrixWorld(true);

  model.traverse((obj) => {
    const sk = obj as THREE.SkinnedMesh;
    if (sk.isSkinnedMesh && sk.skeleton) {
      sk.skeleton.update();
    }
  });

  const initialBox = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  initialBox.getSize(size);

  const safeTarget =
    Number.isFinite(targetHeight) && targetHeight > 0.1
      ? targetHeight
      : SECRET_CHARACTER_DEFAULT_HEIGHT;
  const scale = Number.isFinite(size.y) && size.y > 0.0001 ? safeTarget / size.y : 1;
  model.scale.setScalar(scale);
  model.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(model);
  const center = new THREE.Vector3();
  const finalSize = new THREE.Vector3();
  scaledBox.getCenter(center);
  scaledBox.getSize(finalSize);

  model.position.set(
    Number.isFinite(center.x) ? -center.x : 0,
    Number.isFinite(scaledBox.min.y) ? -scaledBox.min.y : 0,
    Number.isFinite(center.z) ? -center.z : 0
  );
  model.updateMatrixWorld(true);

  const verifyBox = new THREE.Box3().setFromObject(model);
  return {
    scale,
    height: Number.isFinite(finalSize.y) ? finalSize.y : safeTarget,
    minYAfter: Number.isFinite(verifyBox.min.y) ? verifyBox.min.y : 0,
  };
}

export function disposeCharacterObject3D(root: THREE.Object3D): void {
  const disposedGeos = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();
  const disposedTexs = new Set<THREE.Texture>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
      disposedGeos.add(mesh.geometry);
      try {
        mesh.geometry.dispose();
      } catch {
        // ignore
      }
    }
    const rawMat = mesh.material;
    if (!rawMat) return;
    const mats = Array.isArray(rawMat) ? rawMat : [rawMat];
    for (let i = 0; i < mats.length; i++) {
      const mat = mats[i];
      if (!mat || disposedMats.has(mat)) continue;
      disposedMats.add(mat);
      const std = mat as THREE.MeshStandardMaterial;
      const maps: Array<THREE.Texture | null | undefined> = [
        std.map,
        std.normalMap,
        std.roughnessMap,
        std.metalnessMap,
        std.bumpMap,
        std.emissiveMap,
        std.aoMap,
        std.alphaMap,
        std.lightMap,
      ];
      for (let t = 0; t < maps.length; t++) {
        const tex = maps[t];
        if (tex && !disposedTexs.has(tex)) {
          disposedTexs.add(tex);
          try {
            tex.dispose();
          } catch {
            // ignore
          }
        }
      }
      try {
        mat.dispose();
      } catch {
        // ignore
      }
    }
  });
}

export interface SecretCharacterTemplate {
  scene: THREE.Object3D;
  animations: THREE.AnimationClip[];
  baseMetrics: CharacterNormalizationMetrics;
  rigSummary: {
    animationCount: number;
    skinnedMeshCount: number;
    boneCount: number;
    mappedLimbs: number;
  };
}

export interface LoadedSecretCharacter {
  root: THREE.Group;
  model: THREE.Object3D;
  mixer: THREE.AnimationMixer | null;
  hasAnimations: boolean;
  proceduralRig: ProceduralRigController | null;
  metrics: CharacterNormalizationMetrics;
  update: (dt: number, moveSpeed01?: number, isAirborne?: boolean) => void;
  dispose: () => void;
}

export interface LoadSecretCharacterOptions {
  targetHeight?: number;
  maxAnisotropy?: number;
  signal?: AbortSignal;
}

let cachedTemplate: SecretCharacterTemplate | null = null;
let cachedTemplatePromise: Promise<SecretCharacterTemplate | null> | null = null;
let skeletonCloneFn: ((source: THREE.Object3D) => THREE.Object3D) | null = null;
let loggedRigSummaryOnce = false;

/**
 * Loads `public/models/secret_char_1111.glb` ONCE into a shared, material-normalized template.
 * All subsequent instances clone via `SkeletonUtils.clone` while sharing geometries and textures.
 */
export async function loadSecretCharacterTemplate(
  maxAnisotropy = 2
): Promise<SecretCharacterTemplate | null> {
  if (cachedTemplate) return cachedTemplate;
  if (cachedTemplatePromise) return cachedTemplatePromise;

  cachedTemplatePromise = (async () => {
    try {
      const [{ GLTFLoader }, skeletonUtilsMod] = await Promise.all([
        import('three/examples/jsm/loaders/GLTFLoader.js'),
        import('three/examples/jsm/utils/SkeletonUtils.js'),
      ]);
      skeletonCloneFn = skeletonUtilsMod.clone;

      const loader = new GLTFLoader();
      const url = getSecretCharacterModelUrl();
      const gltf = await loader.loadAsync(url);

      const templateScene = gltf.scene;
      normalizeSecretCharacterMaterials(templateScene, maxAnisotropy);
      const baseMetrics = normalizeCharacterModel(templateScene, SECRET_CHARACTER_DEFAULT_HEIGHT);
      const detected = detectCharacterRigBones(templateScene);
      const clips = Array.isArray(gltf.animations) ? gltf.animations : [];

      const mappedLimbs = [
        detected.leftUpperArm,
        detected.rightUpperArm,
        detected.leftForeArm,
        detected.rightForeArm,
        detected.leftThigh,
        detected.rightThigh,
        detected.leftCalf,
        detected.rightCalf,
      ].filter(Boolean).length;

      const rigSummary = {
        animationCount: clips.length,
        skinnedMeshCount: detected.skinnedMeshCount,
        boneCount: detected.totalBones,
        mappedLimbs,
      };

      if (!loggedRigSummaryOnce) {
        loggedRigSummaryOnce = true;
        console.info(
          '[Bodycam] Secret character loaded:',
          `animations=${rigSummary.animationCount}`,
          `skinnedMeshes=${rigSummary.skinnedMeshCount}`,
          `bones=${rigSummary.boneCount}`,
          `mappedLimbs=${rigSummary.mappedLimbs}/8`,
          rigSummary.animationCount > 0 ? '(AnimationMixer active)' : '(procedural bone pose fallback active)'
        );
      }

      cachedTemplate = {
        scene: templateScene,
        animations: clips,
        baseMetrics,
        rigSummary,
      };
      return cachedTemplate;
    } catch (err) {
      console.warn('[Bodycam] Secret character model failed to load; falling back safely:', err);
      cachedTemplatePromise = null;
      return null;
    }
  })();

  return cachedTemplatePromise;
}

/**
 * Instantiates a lightweight clone of the cached secret character template via `SkeletonUtils.clone`,
 * sharing GPU geometries and textures so 7+ offline enemies + player 3P run smoothly at 60–120fps.
 *
 * IMPORTANT: Calling `instance.dispose()` cleans up ONLY this instance's AnimationMixer and
 * detaches its scene graph — it NEVER disposes the shared template geometries or textures.
 */
export async function instantiateSecretCharacter(
  options: LoadSecretCharacterOptions = {}
): Promise<LoadedSecretCharacter | null> {
  const { targetHeight = SECRET_CHARACTER_DEFAULT_HEIGHT, maxAnisotropy = 2, signal } = options;
  if (signal?.aborted) return null;

  const template = await loadSecretCharacterTemplate(maxAnisotropy);
  if (!template || signal?.aborted) return null;

  try {
    if (!skeletonCloneFn) {
      const mod = await import('three/examples/jsm/utils/SkeletonUtils.js');
      skeletonCloneFn = mod.clone;
    }
    if (signal?.aborted) return null;

    const clonedModel = skeletonCloneFn(template.scene);
    // Keep frustumCulled false on cloned SkinnedMeshes so posed limbs never clip at screen edge
    clonedModel.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        mesh.frustumCulled = !(mesh as THREE.SkinnedMesh).isSkinnedMesh;
      }
    });

    // Apply requested height scale relative to template's normalized height (feet stay anchored at y = 0)
    const heightRatio =
      Number.isFinite(targetHeight) && targetHeight > 0.1
        ? targetHeight / SECRET_CHARACTER_DEFAULT_HEIGHT
        : 1;

    const root = new THREE.Group();
    root.name = 'secret_char_1111_root';
    root.add(clonedModel);
    if (Math.abs(heightRatio - 1) > 0.001) {
      root.scale.setScalar(heightRatio);
    }

    let mixer: THREE.AnimationMixer | null = null;
    let proceduralRig: ProceduralRigController | null = null;
    const clips = template.animations;
    const hasAnimations = clips.length > 0;

    let idleAction: THREE.AnimationAction | null = null;
    let walkAction: THREE.AnimationAction | null = null;
    let runAction: THREE.AnimationAction | null = null;
    let activeAction: THREE.AnimationAction | null = null;

    if (hasAnimations) {
      mixer = new THREE.AnimationMixer(clonedModel);
      const idleClip = clips.find((c) => /idle|stand|breath/i.test(c.name || '')) ?? clips[0];
      const walkClip = clips.find((c) => /walk|move|jog/i.test(c.name || '')) ?? null;
      const runClip = clips.find((c) => /run|sprint/i.test(c.name || '')) ?? null;
      if (idleClip) {
        idleAction = mixer.clipAction(idleClip);
        idleAction.play();
        activeAction = idleAction;
      }
      if (walkClip) walkAction = mixer.clipAction(walkClip);
      if (runClip) runAction = mixer.clipAction(runClip);
    } else {
      proceduralRig = createProceduralCharacterRig(clonedModel);
    }

    // Ensure feet sit accurately at y = 0 after initial pose
    clonedModel.updateMatrixWorld(true);
    const metrics: CharacterNormalizationMetrics = {
      scale: template.baseMetrics.scale * heightRatio,
      height: template.baseMetrics.height * heightRatio,
      minYAfter: template.baseMetrics.minYAfter * heightRatio,
    };

    let disposed = false;
    return {
      root,
      model: clonedModel,
      mixer,
      hasAnimations,
      proceduralRig,
      metrics,
      update: (dt: number, moveSpeed01 = 0, isAirborne = false) => {
        if (disposed) return;
        const safeDt = Math.min(0.05, Math.max(0, dt));
        if (safeDt <= 0) return;

        if (mixer) {
          const desiredAction =
            moveSpeed01 > 0.72 && runAction
              ? runAction
              : moveSpeed01 > 0.12 && walkAction
                ? walkAction
                : idleAction;
          if (desiredAction && desiredAction !== activeAction) {
            desiredAction.reset().play();
            if (activeAction) {
              activeAction.crossFadeTo(desiredAction, 0.2, true);
            }
            activeAction = desiredAction;
          }
          mixer.update(safeDt);
        } else if (proceduralRig) {
          proceduralRig.update(safeDt, moveSpeed01, isAirborne);
        }
      },
      dispose: () => {
        if (disposed) return;
        disposed = true;
        if (mixer) {
          try {
            mixer.stopAllAction();
            mixer.uncacheRoot(clonedModel);
          } catch {
            // ignore
          }
          mixer = null;
        }
        // Detach only — DO NOT dispose shared template geometries, materials, or textures!
        if (root.parent) {
          root.parent.remove(root);
        }
        root.clear();
      },
    };
  } catch (err) {
    console.warn('[Bodycam] Failed to instantiate secret character clone:', err);
    return null;
  }
}

/**
 * Backward-compatible alias for `instantiateSecretCharacter`.
 */
export const loadSecretCharacterModel = instantiateSecretCharacter;

/**
 * Explicitly releases the cached template GPU resources (used only on full app teardown/tests).
 */
export function disposeSecretCharacterTemplateCache(): void {
  if (cachedTemplate) {
    disposeCharacterObject3D(cachedTemplate.scene);
    cachedTemplate = null;
  }
  cachedTemplatePromise = null;
}

// Keep unused scratch quaternion referenced cleanly for potential future extensions
void _qTmpC;
