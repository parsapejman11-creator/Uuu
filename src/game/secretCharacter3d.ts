import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  DEFAULT_SECRET_SKIN_ID,
  SECRET_SKIN_BY_ID,
  isValidSecretSkinId,
  type SecretSkinId,
} from './cosmetics';
import { STANDARD_CHARACTER_HEIGHT } from './tpsCamera';
import {
  createTpsCharacterAnimator,
  detectTpsRigBones,
  type TpsAnimationInput,
  type TpsCharacterAnimator,
} from './tpsAnimator';
import {
  createHolsteredBackWeapon,
  createTpsWeaponRig,
} from './tpsWeapons';
import { quantizeStaticGeometry } from './webGlOptimizations';

/**
 * High-performance Three.js GLB loader, morph-preserving SkinnedMesh draw-call merger,
 * per-skin lazy-loaded template cache (`SkeletonUtils.clone`), PBR material normalizer,
 * full 5-clip `THREE.AnimationMixer` controller (`Walk`, `Gun_Hold_Idle`, `Tactical_Slide`,
 * `Jump`, `Weapon_Swap` + baked Morph Target secondary motion), and procedural/static fallback
 * for all 5 secret character models (`public/models/secret_*.glb`).
 */

export const SECRET_CHARACTER_MODEL_REL_PATH =
  SECRET_SKIN_BY_ID.get(DEFAULT_SECRET_SKIN_ID)?.modelRelPath ?? 'models/secret_hinata.glb';
export const SECRET_CHARACTER_DEFAULT_HEIGHT = STANDARD_CHARACTER_HEIGHT;

export type SecretCharWeaponKind = 'none' | 'rifle' | 'sniper' | 'pistol' | 'melee';

export interface CharacterPoseInput {
  moveSpeed01?: number;
  isAirborne?: boolean;
  isSliding?: boolean;
  slideProgress01?: number;
  isADS?: boolean;
  aimPitchRad?: number;
  recoil01?: number;
  isReloading?: boolean;
  reloadProgress01?: number;
  weaponKind?: SecretCharWeaponKind;
}

// Module-level scratch objects to keep per-frame animation 100% allocation-free
const _qTmpA = new THREE.Quaternion();
const _qTmpB = new THREE.Quaternion();
const _vWorldPos = new THREE.Vector3();
const _qParentWorld = new THREE.Quaternion();
const _qParentInv = new THREE.Quaternion();
const _worldX = new THREE.Vector3(1, 0, 0);
const _worldY = new THREE.Vector3(0, 1, 0);
const _worldZ = new THREE.Vector3(0, 0, 1);
const _vHandW = new THREE.Vector3();
const _vLeftHandW = new THREE.Vector3();
const _vAimDir = new THREE.Vector3();
const _vLookPos = new THREE.Vector3();
const _qRootW = new THREE.Quaternion();
const _qRootInv = new THREE.Quaternion();
const _qAimW = new THREE.Quaternion();
const _mLookW = new THREE.Matrix4();
const _eulerW = new THREE.Euler(0, 0, 0, 'YXZ');

const THIN_CUTOUT_NAME_RE = /lash|brow|strap|lace|ribbon|fringe|petal|veil|bang/i;
const MICRO_SUBMESH_DROP_RE = /tongue|teethu|teethl|tnails/i;
const PLACEHOLDER_GUN_HIDE_RE = /placeholder|dummy_?gun|temp_?gun|gun_?prop|rifle_?placeholder|weapon_?placeholder/i;

export function getSecretCharacterModelUrl(
  skinIdOrBaseUrl?: SecretSkinId | string,
  baseUrl?: string
): string {
  let skinId: SecretSkinId = DEFAULT_SECRET_SKIN_ID;
  let explicitBase: string | undefined = baseUrl;
  if (isValidSecretSkinId(skinIdOrBaseUrl)) {
    skinId = skinIdOrBaseUrl;
  } else if (typeof skinIdOrBaseUrl === 'string' && explicitBase === undefined) {
    explicitBase = skinIdOrBaseUrl;
  }

  const relPath =
    SECRET_SKIN_BY_ID.get(skinId)?.modelRelPath ?? SECRET_CHARACTER_MODEL_REL_PATH;

  const rawBase =
    typeof explicitBase === 'string'
      ? explicitBase
      : typeof import.meta !== 'undefined' &&
          (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL
        ? (import.meta as unknown as { env?: { BASE_URL?: string } }).env!.BASE_URL!
        : './';
  const normalizedBase = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  return `${normalizedBase}${relPath}`;
}

export interface CharacterNormalizationMetrics {
  scale: number;
  height: number;
  width: number;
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
  leftHand: THREE.Object3D | null;
  rightHand: THREE.Object3D | null;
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
  restPos: THREE.Vector3;
  axisX: THREE.Vector3;
  axisY: THREE.Vector3;
  axisZ: THREE.Vector3;
}

export interface ProceduralRigController {
  bones: DetectedCharacterBones;
  hasUsableRig: boolean;
  weaponMountBone: THREE.Object3D | null;
  weaponSocket: THREE.Group;
  setWeaponKind: (kind: SecretCharWeaponKind) => void;
  update: (dt: number, pose?: CharacterPoseInput) => void;
  resetToRelaxedPose: () => void;
}

// ============================================================================
// SHARED CACHED 3P WEAPON MESH GEOMETRIES & MATERIALS (ZERO DUPLICATION)
// ============================================================================

interface Cached3PWeaponAssets {
  rifleGeo: THREE.BufferGeometry;
  sniperGeo: THREE.BufferGeometry;
  pistolGeo: THREE.BufferGeometry;
  meleeGeo: THREE.BufferGeometry;
  darkGunMat: THREE.MeshStandardMaterial;
  sniperMat: THREE.MeshStandardMaterial;
  bladeMat: THREE.MeshStandardMaterial;
}

let cached3PWeapons: Cached3PWeaponAssets | null = null;

function makeBoxPart(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  rx = 0
): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx !== 0) g.rotateX(rx);
  g.translate(x, y, z);
  return g;
}

function getShared3PWeaponAssets(): Cached3PWeaponAssets {
  if (cached3PWeapons) return cached3PWeapons;

  // All 3P weapons face +Z (matching character forward), grip centered near origin (0, 0, 0)
  const rifleParts = [
    makeBoxPart(0.055, 0.085, 0.34, 0, 0.03, 0.14), // receiver
    makeBoxPart(0.032, 0.032, 0.42, 0, 0.045, 0.46), // barrel
    makeBoxPart(0.058, 0.068, 0.24, 0, 0.025, 0.38), // handguard
    makeBoxPart(0.038, 0.16, 0.065, 0, -0.075, 0.24, 0.22), // curved magazine
    makeBoxPart(0.042, 0.085, 0.22, 0, 0.01, -0.11), // tactical stock
    makeBoxPart(0.036, 0.095, 0.048, 0, -0.055, 0.02, -0.22), // pistol grip
    makeBoxPart(0.034, 0.032, 0.09, 0, 0.088, 0.12), // top optic
  ];
  const rifleGeo = mergeGeometries(rifleParts, false) || new THREE.BoxGeometry(0.06, 0.08, 0.72);
  rifleParts.forEach((p) => p.dispose());

  const sniperParts = [
    makeBoxPart(0.058, 0.082, 0.42, 0, 0.03, 0.18), // precision chassis
    makeBoxPart(0.028, 0.028, 0.62, 0, 0.052, 0.64), // fluted long barrel
    makeBoxPart(0.046, 0.046, 0.08, 0, 0.052, 0.96), // muzzle brake
    makeBoxPart(0.042, 0.09, 0.28, 0, 0.01, -0.15), // cheek-riser stock
    makeBoxPart(0.042, 0.046, 0.3, 0, 0.105, 0.2), // elevated scope tube
    makeBoxPart(0.036, 0.1, 0.048, 0, -0.055, 0.02, -0.18), // grip
    makeBoxPart(0.042, 0.11, 0.075, 0, -0.05, 0.22), // .338 mag
  ];
  const sniperGeo = mergeGeometries(sniperParts, false) || new THREE.BoxGeometry(0.06, 0.09, 1.05);
  sniperParts.forEach((p) => p.dispose());

  const pistolParts = [
    makeBoxPart(0.036, 0.052, 0.22, 0, 0.035, 0.08), // slide
    makeBoxPart(0.032, 0.095, 0.048, 0, -0.035, 0.0, -0.22), // grip
  ];
  const pistolGeo = mergeGeometries(pistolParts, false) || new THREE.BoxGeometry(0.04, 0.11, 0.22);
  pistolParts.forEach((p) => p.dispose());

  const meleeParts = [
    makeBoxPart(0.026, 0.026, 0.22, 0, 0, -0.04), // tsuka hilt
    makeBoxPart(0.065, 0.065, 0.014, 0, 0, 0.075), // tsuba guard
    makeBoxPart(0.014, 0.034, 0.72, 0, 0.004, 0.44), // blade
  ];
  const meleeGeo = mergeGeometries(meleeParts, false) || new THREE.BoxGeometry(0.02, 0.04, 0.9);
  meleeParts.forEach((p) => p.dispose());

  const darkGunMat = new THREE.MeshStandardMaterial({
    color: 0x242a34,
    roughness: 0.56,
    metalness: 0.45,
    envMapIntensity: 0.28,
  });
  const sniperMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.48,
    metalness: 0.52,
    envMapIntensity: 0.32,
  });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.34,
    metalness: 0.72,
    envMapIntensity: 0.35,
  });

  cached3PWeapons = {
    rifleGeo,
    sniperGeo,
    pistolGeo,
    meleeGeo,
    darkGunMat,
    sniperMat,
    bladeMat,
  };
  return cached3PWeapons;
}

/**
 * Normalizes materials on the secret character template ONCE on load:
 * - Converts any unlit `MeshBasicMaterial` to `MeshStandardMaterial` preserving `map`/color/alpha.
 * - Forces `map.colorSpace = THREE.SRGBColorSpace` and `anisotropy = 1` on mobile GPUs.
 * - Zeroes accidental `emissive`/`emissiveIntensity`, sets `toneMapped = true`, and drops
 *   `envMapIntensity` to `0.18` (strictly in `0.15..0.25`).
 * - Sets matte PBR (`metalness = 0.0`, `roughness = 0.85`) and darkens bright pure-white
 *   albedo multipliers (`~0.74`) specifically on this template so skin/face/eyes match the
 *   dark neon arena without clipping white (leaving arena walls completely untouched).
 * - Disables `castShadow` and `receiveShadow` on all `SkinnedMesh`es.
 */
// [OPT #8 - Mesh Quantization] & Mobile Character Skin Texture/Shader Optimization
const MOBILE_MAX_CHAR_TEX_SIZE = 512;
const downscaledCharTexCache = new WeakMap<THREE.Texture, THREE.Texture>();

function isMobileRuntime(): boolean {
  if (typeof navigator === 'undefined') return false;
  return (
    /Android|iPhone|iPad|iPod|Mobile|Opera Mini|IEMobile/i.test(navigator.userAgent) ||
    ((navigator.maxTouchPoints || 0) > 0 &&
      typeof window !== 'undefined' &&
      window.innerWidth <= 1024)
  );
}

function yieldToMainThread(): Promise<void> {
  if (typeof requestAnimationFrame === 'function') {
    return new Promise((resolve) => requestAnimationFrame(() => resolve()));
  }
  return Promise.resolve();
}

/**
 * Caps oversized GLB character textures (1024px–2048px) down to 512px max on mobile GPUs
 * with generateMipmaps=true and anisotropy=1 so equipping character skins never stalls VRAM.
 */
function downscaleCharacterTextureForMobile(
  tex: THREE.Texture | null | undefined,
  maxSize = MOBILE_MAX_CHAR_TEX_SIZE
): THREE.Texture | null {
  if (!tex) return null;
  const cached = downscaledCharTexCache.get(tex);
  if (cached) return cached;

  if (typeof document === 'undefined') {
    tex.anisotropy = 1;
    tex.generateMipmaps = true;
    return tex;
  }

  const img = tex.image as
    | (CanvasImageSource & { width?: number; height?: number; naturalWidth?: number; naturalHeight?: number })
    | undefined;
  const srcW = img?.naturalWidth || img?.width || 0;
  const srcH = img?.naturalHeight || img?.height || 0;

  if (!img || srcW <= maxSize && srcH <= maxSize) {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = true;
    tex.anisotropy = 1;
    downscaledCharTexCache.set(tex, tex);
    return tex;
  }

  try {
    const scale = Math.min(maxSize / srcW, maxSize / srcH);
    const dstW = Math.max(64, Math.round(srcW * scale));
    const dstH = Math.max(64, Math.round(srcH * scale));
    const canvas = document.createElement('canvas');
    canvas.width = dstW;
    canvas.height = dstH;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(img, 0, 0, dstW, dstH);
      const resized = new THREE.CanvasTexture(canvas);
      resized.colorSpace = THREE.SRGBColorSpace;
      resized.flipY = tex.flipY;
      resized.wrapS = tex.wrapS;
      resized.wrapT = tex.wrapT;
      resized.generateMipmaps = true;
      resized.minFilter = THREE.LinearMipmapLinearFilter;
      resized.magFilter = THREE.LinearFilter;
      resized.anisotropy = 1;
      resized.needsUpdate = true;
      downscaledCharTexCache.set(tex, resized);
      try {
        tex.dispose();
      } catch {
        // ignore
      }
      return resized;
    }
  } catch {
    // Non-fatal fallback to original texture
  }

  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.anisotropy = 1;
  downscaledCharTexCache.set(tex, tex);
  return tex;
}

export function normalizeSecretCharacterMaterials(
  root: THREE.Object3D,
  maxAnisotropy = 1
): void {
  const mobile = isMobileRuntime();
  const safeAniso = mobile ? 1 : Math.min(2, Math.max(1, Math.floor(maxAnisotropy || 1)));
  const convertedMap = new Map<THREE.Material, THREE.Material>();
  const normalizedSet = new Set<THREE.Material>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = false;
    mesh.receiveShadow = false;

    // Hide any temporary placeholder gun mesh embedded in a GLB export so only the game's real 3D weapons show
    if (PLACEHOLDER_GUN_HIDE_RE.test(mesh.name || '')) {
      mesh.visible = false;
      return;
    }

    const rawMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    let replacedAny = false;
    const nextMats: THREE.Material[] = rawMats.map((rawMat) => {
      if (!rawMat) return rawMat;

      const label = `${rawMat.name || ''} ${mesh.name || ''}`;
      const isHairOrCutout =
        THIN_CUTOUT_NAME_RE.test(label) ||
        /hair_1_0_0_001|cloak|cape|glass|skirt/i.test(rawMat.name || '') ||
        rawMat.transparent ||
        ((rawMat as THREE.MeshStandardMaterial).alphaMap ?? null) !== null;
      if (/glass/i.test(rawMat.name || '')) {
        mesh.renderOrder = 3;
      }

      // On mobile GPUs, convert all character materials to lightweight shared MeshLambertMaterial
      // (zero heavy PBR/PMREM shader compilation stalls, ~5x faster shader compile & mobile fillrate)
      if (mobile) {
        const cachedLambert = convertedMap.get(rawMat);
        if (cachedLambert) {
          replacedAny = true;
          return cachedLambert;
        }
        const src = rawMat as THREE.MeshStandardMaterial;
        const baseColor = src.color ? src.color.clone() : new THREE.Color(0xffffff);
        if (baseColor.r > 0.85 && baseColor.g > 0.85 && baseColor.b > 0.85) {
          if (isHairOrCutout) {
            baseColor.setRGB(baseColor.r * 0.82, baseColor.g * 0.81, baseColor.b * 0.82);
          } else {
            baseColor.setRGB(baseColor.r * 0.82, baseColor.g * 0.79, baseColor.b * 0.78);
          }
        }
        const mobileMap = downscaleCharacterTextureForMobile(src.map, MOBILE_MAX_CHAR_TEX_SIZE);
        const mobileAlpha = downscaleCharacterTextureForMobile(src.alphaMap, MOBILE_MAX_CHAR_TEX_SIZE);
        const lambert = new THREE.MeshLambertMaterial({
          name: rawMat.name,
          color: baseColor,
          map: mobileMap,
          alphaMap: mobileAlpha,
          transparent: rawMat.transparent,
          opacity: rawMat.opacity,
          alphaTest: isHairOrCutout && (rawMat.transparent || mobileAlpha)
            ? Math.max(rawMat.alphaTest || 0, 0.35)
            : rawMat.alphaTest,
          side: isHairOrCutout ? THREE.DoubleSide : THREE.FrontSide,
        });
        lambert.toneMapped = true;
        convertedMap.set(rawMat, lambert);
        if (rawMat !== lambert) {
          try {
            // Dispose unused heavy PBR maps (normal/roughness/metalness) on mobile to free VRAM
            src.normalMap?.dispose();
            src.roughnessMap?.dispose();
            src.metalnessMap?.dispose();
            rawMat.dispose();
          } catch {
            // ignore
          }
        }
        replacedAny = true;
        return lambert;
      }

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
          roughness: 0.8,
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

        mat.toneMapped = true;
        mat.metalness = 0.0;
        mat.roughness = 0.8;
        mat.envMapIntensity = 0.18;

        if (!mat.emissiveMap) {
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
        } else {
          mat.emissiveIntensity = Math.min(mat.emissiveIntensity, 0.16);
          mat.emissiveMap.colorSpace = THREE.SRGBColorSpace;
          mat.emissiveMap.anisotropy = safeAniso;
        }

        // Natural warm skin/hair shading tuned for dark neon arena without flat white wash
        if (mat.color && mat.color.r > 0.85 && mat.color.g > 0.85 && mat.color.b > 0.85) {
          if (isHairOrCutout) {
            mat.color.setRGB(mat.color.r * 0.8, mat.color.g * 0.79, mat.color.b * 0.8);
          } else {
            mat.color.setRGB(mat.color.r * 0.8, mat.color.g * 0.77, mat.color.b * 0.76);
          }
        }

        if (mat.map) {
          mat.map.colorSpace = THREE.SRGBColorSpace;
          mat.map.anisotropy = safeAniso;
          mat.map.needsUpdate = true;
        }
        if (mat.normalMap) mat.normalMap.anisotropy = safeAniso;
        if (mat.roughnessMap) mat.roughnessMap.anisotropy = safeAniso;
        if (mat.alphaMap) mat.alphaMap.anisotropy = safeAniso;

        if (isHairOrCutout) {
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

/**
 * Optimizes a loaded GLB scene ONCE on template load by:
 * 1. Dropping microscopic interior mouth/toenail submeshes (tongue/teeth/tnails).
 * 2. Merging non-morph SkinnedMeshes that share the exact same material, parent, and skeleton
 *    while STRICTLY PRESERVING every SkinnedMesh that carries Morph Targets (`morphTargetDictionary`
 *    / `morphTargetInfluences`, e.g. `Object_35` with `UpperSoft_L/R`, `LowerSoft_L/R`) so
 *    `THREE.AnimationMixer` morph tracks animate cleanly at 60 FPS!
 * 3. Computing safe expanded boundingSpheres so `frustumCulled = true` works without clipping.
 */
export function optimizeSkinnedCharacterTemplate(root: THREE.Object3D): {
  meshesBefore: number;
  meshesAfter: number;
  trisBefore: number;
  trisAfter: number;
  maxTextureSize: number;
  textureCount: number;
  morphTargetNames: string[];
} {
  root.updateMatrixWorld(true);
  const skinnedList: THREE.SkinnedMesh[] = [];
  const textures = new Set<THREE.Texture>();
  const morphTargetSet = new Set<string>();
  let trisBefore = 0;

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.morphTargetDictionary) {
      for (const k of Object.keys(mesh.morphTargetDictionary)) {
        morphTargetSet.add(k);
      }
    }
    const geo = mesh.geometry;
    if (geo) {
      const tris = geo.index
        ? Math.round(geo.index.count / 3)
        : Math.round((geo.attributes.position?.count || 0) / 3);
      trisBefore += tris;
    }
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      const std = m as THREE.MeshStandardMaterial;
      if (std?.map) textures.add(std.map);
    }
    if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
      skinnedList.push(mesh as THREE.SkinnedMesh);
    }
  });

  let maxTextureSize = 0;
  textures.forEach((t) => {
    const img = t.image as { width?: number; height?: number } | undefined;
    if (img) {
      maxTextureSize = Math.max(maxTextureSize, img.width || 0, img.height || 0);
    }
  });

  const meshesBefore = skinnedList.length;

  // Group compatible non-morph SkinnedMeshes by (parent, skeleton, single material)
  const groups = new Map<string, THREE.SkinnedMesh[]>();
  const toRemove: THREE.SkinnedMesh[] = [];

  for (let i = 0; i < skinnedList.length; i++) {
    const sm = skinnedList[i];
    if (MICRO_SUBMESH_DROP_RE.test(sm.name || '')) {
      toRemove.push(sm);
      continue;
    }
    if (PLACEHOLDER_GUN_HIDE_RE.test(sm.name || '')) {
      sm.visible = false;
      continue;
    }
    // CRITICAL: Never merge any SkinnedMesh carrying Morph Targets (Shape Keys) so node name,
    // `morphTargetDictionary`, and `morphTargetInfluences` stay 100% bound to AnimationMixer!
    const hasMorphTargets =
      (Array.isArray(sm.morphTargetInfluences) && sm.morphTargetInfluences.length > 0) ||
      (sm.geometry?.morphAttributes && Object.keys(sm.geometry.morphAttributes).length > 0);
    if (hasMorphTargets) {
      continue;
    }
    if (Array.isArray(sm.material) || !sm.parent || !sm.skeleton || !sm.geometry) continue;
    const key = `${sm.parent.uuid}|${sm.skeleton.uuid}|${sm.material.uuid}`;
    const arr = groups.get(key);
    if (arr) arr.push(sm);
    else groups.set(key, [sm]);
  }

  for (const drop of toRemove) {
    drop.parent?.remove(drop);
    drop.geometry?.dispose();
  }

  groups.forEach((bucket) => {
    if (bucket.length <= 1) return;
    const first = bucket[0];
    const reqAttrs = ['position', 'normal', 'uv', 'skinIndex', 'skinWeight'];
    const canMerge = bucket.every((sm) =>
      reqAttrs.every((attr) => Boolean(sm.geometry.attributes[attr]))
    );
    if (!canMerge) return;

    const prepared: THREE.BufferGeometry[] = [];
    for (let i = 0; i < bucket.length; i++) {
      const sm = bucket[i];
      const src = sm.geometry.index ? sm.geometry.toNonIndexed() : sm.geometry.clone();
      // Keep only common attributes so mergeGeometries never fails on optional tangent/color mismatch
      const keep = new Set(reqAttrs);
      for (const attrName of Object.keys(src.attributes)) {
        if (!keep.has(attrName)) {
          src.deleteAttribute(attrName);
        }
      }
      prepared.push(src);
    }

    const mergedGeo = mergeGeometries(prepared, false);
    prepared.forEach((g) => g.dispose());
    if (!mergedGeo) return;
    // [OPT #8 - Mesh Quantization] Compress merged character normals (Int8Array) & indices (Uint16Array) to cut mobile GPU bandwidth
    quantizeStaticGeometry(mergedGeo);

    const mergedSkinned = new THREE.SkinnedMesh(mergedGeo, first.material);
    mergedSkinned.name = `merged_${(first.material as THREE.Material).name || 'skinned'}`;
    mergedSkinned.position.copy(first.position);
    mergedSkinned.quaternion.copy(first.quaternion);
    mergedSkinned.scale.copy(first.scale);
    mergedSkinned.castShadow = false;
    mergedSkinned.receiveShadow = false;
    mergedSkinned.bind(first.skeleton, first.bindMatrix.clone());

    const parent = first.parent!;
    parent.add(mergedSkinned);
    for (const old of bucket) {
      parent.remove(old);
      old.geometry?.dispose();
    }
  });

  // Compute post-optimization stats & safe expanded bounding spheres for frustum culling
  let meshesAfter = 0;
  let trisAfter = 0;
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    meshesAfter++;
    const geo = mesh.geometry;
    if (geo) {
      const tris = geo.index
        ? Math.round(geo.index.count / 3)
        : Math.round((geo.attributes.position?.count || 0) / 3);
      trisAfter += tris;
      geo.computeBoundingSphere();
      if (geo.boundingSphere) {
        // Expand bounding sphere by 1.85x so walking, weapon holding & sliding never trigger false frustum culls
        geo.boundingSphere.radius = Math.max(geo.boundingSphere.radius * 1.85, 1.5);
      }
    }
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.frustumCulled = !(mesh as THREE.SkinnedMesh).isSkinnedMesh;
  });

  return {
    meshesBefore,
    meshesAfter,
    trisBefore,
    trisAfter,
    maxTextureSize,
    textureCount: textures.size,
    morphTargetNames: Array.from(morphTargetSet),
  };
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
  return /(^|[\W_])(l|left)([\W_]|$)|left|mixamorigl|(hand|farm|uarm|clav|thigh|calf|foot|toe)l$/i.test(name);
}

function hasRightTag(name: string): boolean {
  return /(^|[\W_])(r|right)([\W_]|$)|right|mixamorigr|(hand|farm|uarm|clav|thigh|calf|foot|toe)r$/i.test(name);
}

/**
 * Detects humanoid bones case-insensitively across BOTH standard Mixamo/Unity/Blender rigs
 * AND custom-named rigs like `secret_char_1111.glb`:
 * - Spine: `hips_03`, `lower_04`, `upper_06`, `neck1_0132`
 * - Arms: `2_014` → `elbow_016` → `wrist_018` (right `-X`), `2_2_035` → `elbow_2_037` → `wrist_2_039` (left `+X`)
 * - Legs: `thigh_0136` → `knee_0137` (left `+X`), `thigh_2_0141` → `knee_2_0142` (right `-X`)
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
    leftHand: null,
    rightHand: null,
    leftThigh: null,
    rightThigh: null,
    leftCalf: null,
    rightCalf: null,
    totalBones: bones.length,
    skinnedMeshCount,
  };

  const unlabeledForeArms: THREE.Object3D[] = [];
  const unlabeledUpperArms: THREE.Object3D[] = [];
  const unlabeledHands: THREE.Object3D[] = [];
  const unlabeledThighs: THREE.Object3D[] = [];
  const unlabeledCalves: THREE.Object3D[] = [];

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

    // Hands / Wrists
    if (/(hand|wrist|palm)/i.test(n) && !/finger|thumb|index|middle|ring|pinky/i.test(n)) {
      if (hasLeftTag(n) && !result.leftHand) result.leftHand = b;
      else if (hasRightTag(n) && !result.rightHand) result.rightHand = b;
      else unlabeledHands.push(b);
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

  [result.leftHand, result.rightHand] = assignPairByWorldX(
    unlabeledHands,
    result.leftHand,
    result.rightHand
  );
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

  // Structural fallbacks for non-Mixamo rigs (`2_014` -> `elbow_016` -> `wrist_018`)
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
    restPos: bone.position.clone(),
    axisX: _worldX.clone().applyQuaternion(_qParentInv).normalize(),
    axisY: _worldY.clone().applyQuaternion(_qParentInv).normalize(),
    axisZ: _worldZ.clone().applyQuaternion(_qParentInv).normalize(),
  };
}

/**
 * Non-accumulating bone rotation strictly relative to cached `restQuat`:
 * `q = qX * qY * qZ * restQuat` (ZERO `+=` drift across frames!).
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
 * Creates a zero-allocation procedural bone pose & 3P weapon-holding controller.
 * Supports:
 * - Unarmed relaxed pose (arms lowered ~70° out of T-pose, ~20° elbow bend, idle breathing)
 * - Tactical Rifle / Sniper / Pistol / Melee combat stances with active weapon mesh attached to right hand
 * - ADS aim-pitch tilt, firing recoil kick, reload left-hand magazine motion
 * - Run/walk stride, jump tuck, and full 3P tactical slide (pelvis drop, torso lean-back, lead leg extended, rear leg tucked)
 */
export function createProceduralCharacterRig(
  model: THREE.Object3D,
  initialWeaponKind: SecretCharWeaponKind = 'none'
): ProceduralRigController {
  model.updateMatrixWorld(true);
  const bones = detectCharacterRigBones(model);
  const baseModelPosY = model.position.y;
  const modelScale = Math.max(0.001, Math.abs(model.scale.x || 1));

  // Capture all rest bases ONCE at bind pose (ZERO runtime traversals or allocations)
  const hipsBasis = captureBoneAxisBasis(bones.hips);
  const spineBasis = captureBoneAxisBasis(bones.spine);
  const chestBasis = captureBoneAxisBasis(bones.chest);
  const headBasis = captureBoneAxisBasis(bones.head);
  const leftUpperArmBasis = captureBoneAxisBasis(bones.leftUpperArm);
  const rightUpperArmBasis = captureBoneAxisBasis(bones.rightUpperArm);
  const leftThighBasis = captureBoneAxisBasis(bones.leftThigh);
  const rightThighBasis = captureBoneAxisBasis(bones.rightThigh);
  const leftCalfBasis = captureBoneAxisBasis(bones.leftCalf);
  const rightCalfBasis = captureBoneAxisBasis(bones.rightCalf);

  // Lower arms into relaxed reference before capturing forearm axes so elbow bends align cleanly forward (+Z)
  const ARM_DROP_RAD = 1.22; // ~70 deg downward out of T-pose
  const ARM_RELAX_PITCH_RAD = -0.07;
  const ELBOW_BASE_BEND_RAD = -0.35; // ~20 deg natural forward bend

  applyBoneModelDelta(leftUpperArmBasis, ARM_RELAX_PITCH_RAD, 0, -ARM_DROP_RAD);
  applyBoneModelDelta(rightUpperArmBasis, ARM_RELAX_PITCH_RAD, 0, ARM_DROP_RAD);
  model.updateMatrixWorld(true);

  const leftForeArmBasis = captureBoneAxisBasis(bones.leftForeArm);
  const rightForeArmBasis = captureBoneAxisBasis(bones.rightForeArm);

  // Attach right-hand 3P weapon socket (calibrated to world +Z forward at real-world meter scale)
  const weaponMountBone = bones.rightHand ?? bones.rightForeArm ?? bones.chest ?? model;
  const weaponSocket = new THREE.Group();
  weaponSocket.name = 'secret_char_3p_weapon_socket';

  // Calibrate weaponSocket local orientation in tucked shouldered rifle-hold pose so gun barrel ALWAYS points +Z forward
  const calibrateRiflePose = () => {
    applyBoneModelDelta(chestBasis, 0.04, -0.16, 0);
    applyBoneModelDelta(rightUpperArmBasis, -0.78, 0.08, 1.14);
    applyBoneModelDelta(rightForeArmBasis, -0.82, 0.28, 0);
    model.updateMatrixWorld(true);
  };
  calibrateRiflePose();

  const mountWorldQ = new THREE.Quaternion();
  const mountWorldScale = new THREE.Vector3(1, 1, 1);
  weaponMountBone.getWorldQuaternion(mountWorldQ);
  weaponMountBone.getWorldScale(mountWorldScale);
  const invScale = 1 / Math.max(0.001, Math.abs(mountWorldScale.x || modelScale));
  weaponSocket.scale.setScalar(invScale * 1.24);
  const baseSocketQuat = mountWorldQ.clone().invert();
  weaponSocket.quaternion.copy(baseSocketQuat);

  // Offset slightly forward/inward from wrist pivot so grip sits squarely inside the palm
  const palmOffset = new THREE.Vector3(-0.02, -0.02, 0.05).applyQuaternion(baseSocketQuat);
  weaponSocket.position.copy(palmOffset.multiplyScalar(invScale));
  weaponMountBone.add(weaponSocket);

  // Shared cached weapon mesh inside weaponSocket (NEVER clones/disposes shared geometries!)
  const wAssets = getShared3PWeaponAssets();
  const weaponMesh = new THREE.Mesh(wAssets.rifleGeo, wAssets.darkGunMat);
  weaponMesh.castShadow = false;
  weaponMesh.receiveShadow = false;
  weaponMesh.frustumCulled = false;
  weaponSocket.add(weaponMesh);

  let currentWeaponKind: SecretCharWeaponKind = initialWeaponKind;
  const applyWeaponKindVisual = (kind: SecretCharWeaponKind) => {
    currentWeaponKind = kind;
    if (kind === 'none') {
      weaponMesh.visible = false;
      return;
    }
    weaponMesh.visible = true;
    if (kind === 'sniper') {
      weaponMesh.geometry = wAssets.sniperGeo;
      weaponMesh.material = wAssets.sniperMat;
    } else if (kind === 'pistol') {
      weaponMesh.geometry = wAssets.pistolGeo;
      weaponMesh.material = wAssets.darkGunMat;
    } else if (kind === 'melee') {
      weaponMesh.geometry = wAssets.meleeGeo;
      weaponMesh.material = wAssets.bladeMat;
    } else {
      weaponMesh.geometry = wAssets.rifleGeo;
      weaponMesh.material = wAssets.darkGunMat;
    }
  };
  applyWeaponKindVisual(initialWeaponKind);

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
  let slideBlend = 0;
  let adsBlend = 0;

  const applyPose = (
    speed01: number,
    isAirborne: boolean,
    aimPitchRad: number,
    recoil01: number,
    isReloading: boolean,
    reloadProgress01: number
  ) => {
    const breath = Math.sin(idleTime * 2.15);
    const walkWeight = Math.min(1, Math.max(0, speed01)) * (1 - slideBlend * 0.92);
    const airFactor = isAirborne ? 0.35 : 1.0;
    const clampedPitch = Math.max(-0.75, Math.min(0.75, aimPitchRad));
    const safeRecoil = Math.max(0, Math.min(1, recoil01));
    const reloadDip = isReloading ? Math.sin(Math.min(1, Math.max(0, reloadProgress01)) * Math.PI) : 0;

    // Grounded pelvis/body drop during 3P tactical slide (keeps feet on y = 0, never sinks below floor!)
    if (!hasUsableRig) {
      model.position.y = baseModelPosY - slideBlend * 0.62;
      model.rotation.x = -slideBlend * 0.58;
      return;
    }
    model.position.y = baseModelPosY - slideBlend * 0.64;
    model.rotation.x = 0;

    const holdingGun = currentWeaponKind !== 'none';
    const isPistol = currentWeaponKind === 'pistol';
    const isSniper = currentWeaponKind === 'sniper';
    const isMelee = currentWeaponKind === 'melee';

    // Spine, chest & head (+X rot leans torso forward +Z, -X rot leans torso BACK -Z)
    const walkTwist = Math.sin(walkPhase) * 0.065 * walkWeight;
    const slideLeanBack = -0.62 * slideBlend; // ~36 deg lean back during slide
    const combatChestYaw = holdingGun ? (isPistol ? -0.05 : -0.16) * (1 - slideBlend * 0.4) : 0;
    const aimTorsoPitch = holdingGun ? -clampedPitch * 0.28 : 0;

    applyBoneModelDelta(hipsBasis, -0.16 * slideBlend, combatChestYaw * 0.35, 0);
    applyBoneModelDelta(
      spineBasis,
      0.05 * walkWeight + breath * 0.012 + slideLeanBack * 0.55 + aimTorsoPitch * 0.35,
      walkTwist * 0.45 + combatChestYaw * 0.35,
      0
    );
    applyBoneModelDelta(
      chestBasis,
      0.04 * (holdingGun ? 1 : 0) +
        breath * (isSniper ? 0.01 : 0.018) +
        slideLeanBack * 0.45 +
        aimTorsoPitch * 0.65 -
        safeRecoil * 0.06,
      walkTwist * 0.5 + combatChestYaw * 0.65,
      slideBlend * 0.14
    );
    applyBoneModelDelta(
      headBasis,
      -slideLeanBack * 0.55 - clampedPitch * 0.35 - breath * 0.012,
      -combatChestYaw * 0.85 - walkTwist * 0.65,
      0
    );

    if (!holdingGun) {
      // Unarmed relaxed stance (main menu showcase — arms lowered ~70° with ~20° elbow bend)
      const breathShoulder = breath * 0.025;
      const armSwing = Math.sin(walkPhase) * 0.46 * walkWeight * airFactor;
      applyBoneModelDelta(leftUpperArmBasis, ARM_RELAX_PITCH_RAD + armSwing, 0, -(ARM_DROP_RAD - breathShoulder));
      applyBoneModelDelta(rightUpperArmBasis, ARM_RELAX_PITCH_RAD - armSwing, 0, ARM_DROP_RAD - breathShoulder);
      applyBoneModelDelta(leftForeArmBasis, ELBOW_BASE_BEND_RAD - Math.max(0, -armSwing) * 0.4, 0, 0);
      applyBoneModelDelta(rightForeArmBasis, ELBOW_BASE_BEND_RAD - Math.max(0, armSwing) * 0.4, 0, 0);
    } else if (isMelee) {
      const armSwing = Math.sin(walkPhase) * 0.32 * walkWeight * airFactor;
      applyBoneModelDelta(leftUpperArmBasis, -0.32 + armSwing, -0.12, -1.16);
      applyBoneModelDelta(rightUpperArmBasis, -0.68 - armSwing * 0.4 - safeRecoil * 0.65, 0.14, 1.08);
      applyBoneModelDelta(leftForeArmBasis, -0.48, -0.15, 0);
      applyBoneModelDelta(rightForeArmBasis, -0.58 - safeRecoil * 0.35, 0.22, 0);
    } else if (isPistol) {
      // Two-handed isosceles pistol stance with elbows tucked naturally inward
      const aimArmPitch = -clampedPitch * 0.55 - safeRecoil * 0.22 - adsBlend * 0.06;
      const runBob = Math.sin(walkPhase * 2) * 0.028 * walkWeight;
      applyBoneModelDelta(
        rightUpperArmBasis,
        -1.08 + aimArmPitch + runBob + slideBlend * 0.32,
        0.18,
        1.12
      );
      applyBoneModelDelta(rightForeArmBasis, -0.34 - safeRecoil * 0.14, 0.2, 0);

      applyBoneModelDelta(
        leftUpperArmBasis,
        -1.06 + aimArmPitch + runBob + reloadDip * 0.55 + slideBlend * 0.28,
        -0.22,
        -1.12
      );
      applyBoneModelDelta(leftForeArmBasis, -0.36 - reloadDip * 0.35, -0.24, 0);
    } else {
      // Two-handed shouldered Rifle (AK-47) / Sniper (AWM) stance with elbows tucked close to ribs
      const aimArmPitch = -clampedPitch * 0.52 - safeRecoil * 0.18 - adsBlend * 0.07 - (isSniper ? 0.04 : 0);
      const runBob = Math.sin(walkPhase * 2) * 0.028 * walkWeight;
      const slideArmComp = slideBlend * 0.42;

      // Right arm (trigger hand): tucked close to ribs, forearm angled neatly forward gripping rifle
      applyBoneModelDelta(
        rightUpperArmBasis,
        -0.78 + aimArmPitch + runBob + slideArmComp,
        0.08 + adsBlend * 0.04,
        1.14 - adsBlend * 0.04
      );
      applyBoneModelDelta(
        rightForeArmBasis,
        -0.82 - safeRecoil * 0.16 - adsBlend * 0.06,
        0.28,
        0
      );

      // Left arm (support hand): tucked and reaching forward/across chest to support rifle handguard
      applyBoneModelDelta(
        leftUpperArmBasis,
        -0.96 + aimArmPitch + runBob + slideArmComp + reloadDip * 0.58,
        -0.28 + reloadDip * 0.12,
        -1.14
      );
      applyBoneModelDelta(
        leftForeArmBasis,
        -0.96 - reloadDip * 0.22,
        -0.56,
        0
      );
    }

    // Subtle weapon cant during slide and crisp kickback during firing
    if (holdingGun) {
      weaponMesh.position.set(0, 0, -safeRecoil * 0.065);
      weaponMesh.rotation.set(-safeRecoil * 0.14, 0, slideBlend * 0.42);
    }

    // Locomotion legs + Jump tuck + Full 3P Tactical Slide leg pose!
    const legSwing = Math.sin(walkPhase) * 0.58 * walkWeight * airFactor;
    const airLegTuck = isAirborne ? -0.26 : 0;
    const airKneeTuck = isAirborne ? 0.52 : 0;

    // Normal walk/idle leg targets
    const walkLeftThighRx = -legSwing + airLegTuck;
    const walkRightThighRx = legSwing + airLegTuck;
    const walkLeftKneeRx = Math.max(0.03, Math.sin(walkPhase - 0.65) * 0.58 * walkWeight) + airKneeTuck;
    const walkRightKneeRx =
      Math.max(0.03, Math.sin(walkPhase + Math.PI - 0.65) * 0.58 * walkWeight) + airKneeTuck;

    // Slide leg targets: lead leg (left) extended straight forward (-1.22 rad), rear leg (right) bent/tucked under (+0.28 thigh, +1.52 knee)
    const slideLeftThighRx = -1.22;
    const slideLeftKneeRx = 0.08;
    const slideRightThighRx = 0.28;
    const slideRightKneeRx = 1.52;

    const finalLeftThighRx = walkLeftThighRx + (slideLeftThighRx - walkLeftThighRx) * slideBlend;
    const finalRightThighRx = walkRightThighRx + (slideRightThighRx - walkRightThighRx) * slideBlend;
    const finalLeftKneeRx = walkLeftKneeRx + (slideLeftKneeRx - walkLeftKneeRx) * slideBlend;
    const finalRightKneeRx = walkRightKneeRx + (slideRightKneeRx - walkRightKneeRx) * slideBlend;

    applyBoneModelDelta(leftThighBasis, finalLeftThighRx, 0, -0.06 * slideBlend);
    applyBoneModelDelta(rightThighBasis, finalRightThighRx, 0, 0.14 * slideBlend);
    applyBoneModelDelta(leftCalfBasis, finalLeftKneeRx, 0, 0);
    applyBoneModelDelta(rightCalfBasis, finalRightKneeRx, 0, 0);
  };

  // Apply initial pose immediately so frame 0 is NEVER in T-pose
  applyPose(0, false, 0, 0, false, 0);

  return {
    bones,
    hasUsableRig,
    weaponMountBone,
    weaponSocket,
    setWeaponKind: (kind: SecretCharWeaponKind) => {
      if (kind !== currentWeaponKind) {
        applyWeaponKindVisual(kind);
      }
    },
    resetToRelaxedPose: () => {
      smoothedSpeed = 0;
      slideBlend = 0;
      adsBlend = 0;
      applyPose(0, false, 0, 0, false, 0);
    },
    update: (dt: number, pose?: CharacterPoseInput) => {
      const safeDt = Math.min(0.05, Math.max(0, dt));
      if (safeDt <= 0) return;

      if (pose?.weaponKind && pose.weaponKind !== currentWeaponKind) {
        applyWeaponKindVisual(pose.weaponKind);
      }

      const targetSpeed = Math.min(1.25, Math.max(0, pose?.moveSpeed01 ?? 0));
      const blendAlpha = 1 - Math.exp(-13 * safeDt);
      smoothedSpeed += (targetSpeed - smoothedSpeed) * blendAlpha;
      const targetSlide = pose?.isSliding ? 1 : 0;
      slideBlend += (targetSlide - slideBlend) * (1 - Math.exp(-18 * safeDt));
      if (slideBlend < 0.002 && targetSlide === 0) slideBlend = 0;
      const targetAds = pose?.isADS ? 1 : 0;
      adsBlend += (targetAds - adsBlend) * (1 - Math.exp(-15 * safeDt));

      idleTime += safeDt;

      if (smoothedSpeed > 0.04 && slideBlend < 0.5) {
        walkPhase += safeDt * (5.6 + smoothedSpeed * 5.8);
      } else {
        const mod = ((walkPhase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const nearestZero = mod > Math.PI ? mod - Math.PI * 2 : mod;
        walkPhase -= nearestZero * Math.min(1, safeDt * 7);
      }

      applyPose(
        smoothedSpeed,
        Boolean(pose?.isAirborne),
        pose?.aimPitchRad ?? 0,
        pose?.recoil01 ?? 0,
        Boolean(pose?.isReloading),
        pose?.reloadProgress01 ?? 0
      );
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
  const refreshSkinnedBounds = () => {
    model.updateMatrixWorld(true);
    model.traverse((obj) => {
      const sk = obj as THREE.SkinnedMesh;
      if (sk.isSkinnedMesh && sk.skeleton) {
        sk.skeleton.update();
        sk.computeBoundingBox();
      }
    });
  };
  refreshSkinnedBounds();

  const initialBox = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  initialBox.getSize(size);

  const safeTarget =
    Number.isFinite(targetHeight) && targetHeight > 0.1
      ? targetHeight
      : SECRET_CHARACTER_DEFAULT_HEIGHT;
  const scale = Number.isFinite(size.y) && size.y > 0.0001 ? safeTarget / size.y : 1;
  model.scale.setScalar(scale);
  refreshSkinnedBounds();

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
    width: Number.isFinite(finalSize.x) ? finalSize.x : 0.48,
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

export interface ResolvedEmbeddedClips {
  standingPoseClip: THREE.AnimationClip | null;
  idleClip: THREE.AnimationClip | null;
  walkClip: THREE.AnimationClip | null;
  slideClip: THREE.AnimationClip | null;
  jumpClip: THREE.AnimationClip | null;
  weaponSwapClip: THREE.AnimationClip | null;
  gunDrawClip: THREE.AnimationClip | null;
  grenadeDrawClip: THREE.AnimationClip | null;
  clipNames: string[];
}

/**
 * Matches all 8 embedded v7 GLB animation clips case-insensitively with partial-name fallback:
 * - `Standing_Pose`, `Gun_Hold_Idle`, `Walk`, `Tactical_Slide`, `Jump`, `Weapon_Swap`,
 *   `Gun_Draw`, `Grenade_Draw`
 */
export function resolveEmbeddedCharacterClips(
  clips: THREE.AnimationClip[]
): ResolvedEmbeddedClips {
  const safeClips = Array.isArray(clips) ? clips : [];
  const clipNames = safeClips.map((c) => c.name || '');

  const standingPoseClip =
    safeClips.find((c) => /^standing_?pose$/i.test(c.name || '')) ??
    safeClips.find((c) => /standing/i.test(c.name || '')) ??
    null;

  const idleClip =
    safeClips.find((c) => /^gun_?hold_?idle$/i.test(c.name || '')) ??
    safeClips.find((c) => /gun.*idle|hold.*idle/i.test(c.name || '')) ??
    safeClips.find((c) => /idle|stand|breath/i.test(c.name || '')) ??
    safeClips[0] ??
    null;

  const walkClip =
    safeClips.find((c) => /^walk$/i.test(c.name || '')) ??
    safeClips.find((c) => /walk|run|jog|move|locomotion/i.test(c.name || '')) ??
    null;

  const slideClip =
    safeClips.find((c) => /^tactical_?slide$/i.test(c.name || '')) ??
    safeClips.find((c) => /slide/i.test(c.name || '')) ??
    null;

  const jumpClip =
    safeClips.find((c) => /^jump$/i.test(c.name || '')) ??
    safeClips.find((c) => /jump|leap|hop|air/i.test(c.name || '')) ??
    null;

  const weaponSwapClip =
    safeClips.find((c) => /^weapon_?swap$/i.test(c.name || '')) ??
    safeClips.find((c) => /swap|switch|equip/i.test(c.name || '')) ??
    null;

  const gunDrawClip =
    safeClips.find((c) => /^gun_?draw$/i.test(c.name || '')) ??
    null;

  const grenadeDrawClip =
    safeClips.find((c) => /^grenade_?draw$/i.test(c.name || '')) ??
    null;

  return {
    standingPoseClip,
    idleClip,
    walkClip,
    slideClip,
    jumpClip,
    weaponSwapClip,
    gunDrawClip,
    grenadeDrawClip,
    clipNames,
  };
}

function createClipDrivenTpsAnimator(
  rootContainer: THREE.Object3D,
  model: THREE.Object3D,
  clips: THREE.AnimationClip[],
  options: {
    skinId?: SecretSkinId;
    initialWeaponKind?: SecretCharWeaponKind;
    showHolsteredWeapon?: boolean;
  } = {}
): {
  mixer: THREE.AnimationMixer;
  animator: TpsCharacterAnimator;
  resolvedClips: ResolvedEmbeddedClips;
} {
  const skinId = options.skinId ?? DEFAULT_SECRET_SKIN_ID;
  const initialWeaponKind = options.initialWeaponKind ?? 'rifle';
  const showHolsteredWeapon = options.showHolsteredWeapon ?? initialWeaponKind !== 'none';

  model.updateMatrixWorld(true);
  const bones = detectTpsRigBones(model);
  const baseModelPosY = model.position.y;
  const resolvedClips = resolveEmbeddedCharacterClips(clips);

  const mixer = new THREE.AnimationMixer(model);
  const standingAction = resolvedClips.standingPoseClip
    ? mixer.clipAction(resolvedClips.standingPoseClip)
    : null;
  const idleAction = resolvedClips.idleClip ? mixer.clipAction(resolvedClips.idleClip) : null;
  const walkAction = resolvedClips.walkClip ? mixer.clipAction(resolvedClips.walkClip) : null;
  const slideAction = resolvedClips.slideClip ? mixer.clipAction(resolvedClips.slideClip) : null;
  const jumpAction = resolvedClips.jumpClip ? mixer.clipAction(resolvedClips.jumpClip) : null;
  const swapAction = resolvedClips.weaponSwapClip
    ? mixer.clipAction(resolvedClips.weaponSwapClip)
    : null;

  if (standingAction) {
    standingAction.setLoop(THREE.LoopRepeat, Infinity);
  }
  if (idleAction) {
    idleAction.setLoop(THREE.LoopRepeat, Infinity);
  }
  const initialIdle = initialWeaponKind === 'none' && standingAction ? standingAction : idleAction;
  if (initialIdle) {
    initialIdle.play();
  }
  if (walkAction) {
    walkAction.setLoop(THREE.LoopRepeat, Infinity);
  }
  if (slideAction) {
    slideAction.setLoop(THREE.LoopOnce, 1);
    slideAction.clampWhenFinished = true;
  }
  if (jumpAction) {
    jumpAction.setLoop(THREE.LoopOnce, 1);
    jumpAction.clampWhenFinished = true;
  }
  if (swapAction) {
    swapAction.setLoop(THREE.LoopOnce, 1);
    swapAction.clampWhenFinished = false;
  }

  let activeAction: THREE.AnimationAction | null = initialIdle ?? walkAction ?? slideAction;
  let activeState: 'idle' | 'walk' | 'slide' | 'jump' | 'swap' =
    activeAction === walkAction ? 'walk' : 'idle';
  let wasSliding = false;
  let wasAirborne = false;
  let swapRemainingSec = 0;
  let lastSwapNonce: number | undefined = undefined;

  // Evaluate frame 0 of idle pose before calibrating chest holster, neck rest & spine pitch axis
  mixer.update(0.016);
  rootContainer.updateMatrixWorld(true);

  const hinataNeckBone = skinId === 'hinata' ? model.getObjectByName('lower_2_055') ?? bones.head : null;
  const hinataHeadBone = skinId === 'hinata' ? model.getObjectByName('neck1_0132') : null;
  const hinataNeckRestQ = hinataNeckBone ? hinataNeckBone.quaternion.clone() : null;
  const hinataHeadRestQ = hinataHeadBone ? hinataHeadBone.quaternion.clone() : null;

  // Capture upper-spine local X axis (pitch axis in model space) ONCE for tiny additive aim pitch
  const spinePitchBone = bones.chest ?? bones.spine;
  let spineLocalPitchAxis: THREE.Vector3 | null = null;
  if (spinePitchBone) {
    if (spinePitchBone.parent) {
      spinePitchBone.parent.updateMatrixWorld(true);
      spinePitchBone.parent.getWorldQuaternion(_qParentWorld);
      _qParentInv.copy(_qParentWorld).invert();
    } else {
      _qParentInv.identity();
    }
    spineLocalPitchAxis = _worldX.clone().applyQuaternion(_qParentInv).normalize();
  }

  // Active 3D weapon rig (Slot 1 Rifle, Slot 2 Sniper, Slot 3 Pistol, Melee) mounted in rootContainer
  // and positioned precisely onto detected Right Hand bone every frame pointing straight along aim!
  const weaponRig = createTpsWeaponRig(initialWeaponKind);
  rootContainer.add(weaponRig.root);

  // Matte-metal holstered secondary weapon slung naturally at a ~42 deg diagonal across upper back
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

  let currentWeaponKind: SecretCharWeaponKind = initialWeaponKind;
  const syncWeaponKind = (kind: SecretCharWeaponKind) => {
    currentWeaponKind = kind;
    weaponRig.setKind(kind);
    if (holsteredWeapon) {
      holsteredWeapon.visible = kind !== 'none';
    }
  };
  syncWeaponKind(initialWeaponKind);

  const rightHandMount = bones.rightHand ?? bones.rightForeArm ?? bones.chest ?? model;
  const leftHandRef = bones.leftHand ?? bones.leftForeArm;

  const crossFadeToAction = (next: THREE.AnimationAction | null, fadeSec: number, restart: boolean) => {
    if (!next) return;
    if (next === activeAction && !restart) return;
    next.enabled = true;
    if (restart) {
      next.reset();
    }
    next.setEffectiveWeight(1);
    next.play();
    if (activeAction && activeAction !== next) {
      activeAction.crossFadeTo(next, fadeSec, false);
    }
    activeAction = next;
  };

  const triggerWeaponSwapClip = () => {
    if (!swapAction) return;
    const clipDur = Math.max(0.35, resolvedClips.weaponSwapClip?.duration || 1.17);
    const desiredDur = Math.min(clipDur, 0.65);
    const scale = clipDur / desiredDur;
    swapAction.setEffectiveTimeScale(scale);
    swapRemainingSec = desiredDur;
    crossFadeToAction(swapAction, 0.1, true);
    activeState = 'swap';
  };

  const update = (dt: number, input: TpsAnimationInput) => {
    const safeDt = Math.min(0.05, Math.max(0, dt));
    const weaponKindChanged = input.weaponKind !== currentWeaponKind;
    const swapNonceChanged =
      typeof input.weaponSwapNonce === 'number' &&
      lastSwapNonce !== undefined &&
      input.weaponSwapNonce !== lastSwapNonce;
    if (typeof input.weaponSwapNonce === 'number') {
      lastSwapNonce = input.weaponSwapNonce;
    }
    if (weaponKindChanged) {
      syncWeaponKind(input.weaponKind);
    }
    weaponRig.updateFlash(safeDt);

    if (input.isDead) {
      const t = Math.min(1, (input.deathElapsedSec ?? 0) / 0.55);
      const ease = 1 - (1 - t) * (1 - t);
      model.position.y = baseModelPosY - ease * 0.72;
      model.rotation.x = -ease * (Math.PI * 0.46);
      weaponRig.root.visible = false;
      swapRemainingSec = 0;
      return;
    }

    model.position.y = baseModelPosY;
    model.rotation.x = 0;

    const horizSpeed = Math.hypot(input.velX, input.velZ);
    const holdingGun = currentWeaponKind !== 'none';
    const isSlidingNow = Boolean(input.isSliding);
    const isAirborneNow = !input.onGround;
    const safeRecoil = Math.max(0, Math.min(1, input.recoil01));

    // Weapon_Swap countdown & graceful cancellation if firing/sliding/jumping (never blocks combat or gets stuck!)
    if (swapRemainingSec > 0) {
      swapRemainingSec = Math.max(0, swapRemainingSec - safeDt);
      if (isSlidingNow || isAirborneNow || safeRecoil > 0.15) {
        swapRemainingSec = 0;
      }
    }

    if (
      (weaponKindChanged || swapNonceChanged) &&
      holdingGun &&
      !isSlidingNow &&
      !isAirborneNow &&
      safeRecoil <= 0.15 &&
      swapAction
    ) {
      triggerWeaponSwapClip();
    }

    // 1. Priority 5-clip state machine with smooth cross-fades:
    //    Tactical_Slide > Jump > Weapon_Swap > Walk > Gun_Hold_Idle
    if (isSlidingNow && slideAction) {
      swapRemainingSec = 0;
      if (!wasSliding || activeState !== 'slide') {
        const clipDur = Math.max(0.5, resolvedClips.slideClip?.duration || 3.0);
        slideAction.setEffectiveTimeScale(clipDur / 0.78);
        crossFadeToAction(slideAction, 0.12, true);
        activeState = 'slide';
      }
    } else if (isAirborneNow && jumpAction) {
      swapRemainingSec = 0;
      if (!wasAirborne || activeState !== 'jump') {
        const clipDur = Math.max(0.45, resolvedClips.jumpClip?.duration || 1.28);
        jumpAction.setEffectiveTimeScale(Math.max(1.0, clipDur / 0.85));
        crossFadeToAction(jumpAction, 0.1, true);
        activeState = 'jump';
      }
    } else if (swapRemainingSec > 0 && swapAction) {
      if (activeState !== 'swap') {
        crossFadeToAction(swapAction, 0.1, false);
        activeState = 'swap';
      }
    } else if (horizSpeed >= 0.4 && walkAction && !input.isADS) {
      const desiredTimeScale = THREE.MathUtils.clamp(
        0.72 + (horizSpeed / 5.0) * 1.1 + (input.isSprinting ? 0.25 : 0),
        0.65,
        2.15
      );
      walkAction.setEffectiveTimeScale(desiredTimeScale);
      if (activeState !== 'walk') {
        const fade = activeState === 'jump' || activeState === 'swap' ? 0.14 : 0.16;
        crossFadeToAction(walkAction, fade, false);
        activeState = 'walk';
      }
    } else if (!holdingGun && standingAction) {
      standingAction.setEffectiveTimeScale(1.0);
      if (activeState !== 'idle' || activeAction !== standingAction) {
        crossFadeToAction(standingAction, 0.25, false);
        activeState = 'idle';
      }
    } else if (idleAction) {
      idleAction.setEffectiveTimeScale(1.0);
      if (activeState !== 'idle' || activeAction !== idleAction) {
        const fade = activeState === 'jump' || activeState === 'swap' ? 0.14 : 0.25;
        crossFadeToAction(idleAction, fade, false);
        activeState = 'idle';
      }
    }

    wasSliding = isSlidingNow;
    wasAirborne = isAirborneNow;
    model.userData.activeClipState = activeState;

    // 2. Step AnimationMixer -> updates ALL skeletal bone tracks AND Morph Target secondary motion!
    mixer.update(safeDt);

    // 2b. Mandatory Hinata runtime edge-case fixes:
    // - Tactical_Slide: smooth eased +0.016m Y lift so no vertex clips below y = 0
    // - Jump: clamp neck/head rotation to <= 20 deg anatomical limit
    if (skinId === 'hinata') {
      if (isSlidingNow) {
        const sp = Math.max(0, Math.min(1, input.slideProgress01 ?? 0.5));
        const rampIn = Math.min(1, sp / 0.15);
        const rampOut = Math.min(1, (1 - sp) / 0.18);
        const ease = Math.max(0, Math.min(1, rampIn * rampOut));
        model.position.y = baseModelPosY + 0.016 * ease;
      }
      if (isAirborneNow) {
        const maxNeckRad = (20 * Math.PI) / 180;
        if (hinataNeckBone && hinataNeckRestQ) {
          const ang = hinataNeckBone.quaternion.angleTo(hinataNeckRestQ);
          if (ang > maxNeckRad * 0.65 && ang > 1e-5) {
            _qTmpB.copy(hinataNeckRestQ).slerp(hinataNeckBone.quaternion, (maxNeckRad * 0.65) / ang);
            hinataNeckBone.quaternion.copy(_qTmpB);
          }
        }
        if (hinataHeadBone && hinataHeadRestQ) {
          const ang = hinataHeadBone.quaternion.angleTo(hinataHeadRestQ);
          if (ang > maxNeckRad * 0.55 && ang > 1e-5) {
            _qTmpB.copy(hinataHeadRestQ).slerp(hinataHeadBone.quaternion, (maxNeckRad * 0.55) / ang);
            hinataHeadBone.quaternion.copy(_qTmpB);
          }
        }
      }
    }

    // 3. Lightweight subtle additive upper-spine pitch tracking ONLY when aiming up/down
    if (
      spinePitchBone &&
      spineLocalPitchAxis &&
      holdingGun &&
      !isSlidingNow &&
      Math.abs(input.aimPitchRad) > 0.02
    ) {
      const subtlePitch = THREE.MathUtils.clamp(-input.aimPitchRad * 0.26, -0.24, 0.24);
      _qTmpB.setFromAxisAngle(spineLocalPitchAxis, subtlePitch);
      spinePitchBone.quaternion.premultiply(_qTmpB);
    }

    // 4. Sync world matrices and mount active 3D weapon cleanly to Right Hand bone
    rootContainer.updateMatrixWorld(true);
    if (!holdingGun) {
      weaponRig.root.visible = false;
      return;
    }
    weaponRig.root.visible = true;

    rightHandMount.getWorldPosition(_vHandW);
    weaponRig.root.position.copy(_vHandW);
    rootContainer.worldToLocal(weaponRig.root.position);
    weaponRig.root.position.z -= safeRecoil * 0.055;
    weaponRig.root.updateMatrixWorld(true);

    // Orient weapon barrel cleanly along the aim/crosshair direction (`aimWorldPoint`)
    rootContainer.getWorldQuaternion(_qRootW);
    _qRootInv.copy(_qRootW).invert();
    const clampedPitch = Math.max(-0.85, Math.min(0.95, input.aimPitchRad));

    if (input.aimWorldPoint && currentWeaponKind !== 'melee') {
      _vAimDir.subVectors(input.aimWorldPoint, _vHandW);
      if (_vAimDir.lengthSq() > 1.0) {
        _vAimDir.normalize();
      } else {
        _vAimDir
          .set(0, Math.sin(clampedPitch), Math.cos(clampedPitch))
          .normalize()
          .applyQuaternion(_qRootW);
      }
      if (activeState === 'walk' && !input.isADS && safeRecoil < 0.02 && !isSlidingNow) {
        _vAimDir.y -= 0.14;
        _vAimDir.normalize();
      }
    } else if (leftHandRef && activeState === 'idle') {
      leftHandRef.getWorldPosition(_vLeftHandW);
      _vAimDir.subVectors(_vLeftHandW, _vHandW);
      if (_vAimDir.lengthSq() > 0.02) {
        _vAimDir.normalize();
      } else {
        _vAimDir.set(0, 0, 1).applyQuaternion(_qRootW);
      }
    } else {
      _vAimDir
        .set(0, Math.sin(clampedPitch), Math.cos(clampedPitch))
        .normalize()
        .applyQuaternion(_qRootW);
    }

    // Matrix4.lookAt points -Z at target, so look at `handPos - aimDir` to align barrel (+Z) straight along aimDir
    _vLookPos.copy(_vHandW).sub(_vAimDir);
    _mLookW.lookAt(_vHandW, _vLookPos, _worldY);
    _qAimW.setFromRotationMatrix(_mLookW);
    weaponRig.root.quaternion.copy(_qRootInv).multiply(_qAimW);

    const recoilPitch =
      -safeRecoil * (currentWeaponKind === 'sniper' ? 0.22 : currentWeaponKind === 'pistol' ? 0.2 : 0.13);
    const slideCant = isSlidingNow ? 0.28 : 0;
    const reloadCant = input.isReloading
      ? Math.sin(Math.min(1, Math.max(0, input.reloadProgress01)) * Math.PI) * -0.38
      : 0;
    // If model has native Weapon_Swap clip, avoid doubling up with heavy artificial pitch dip
    const drawPitch = swapAction
      ? Math.max(0, Math.min(1, input.switchDraw01)) * 0.16
      : Math.max(0, Math.min(1, input.switchDraw01)) * 0.55;
    _eulerW.set(recoilPitch + drawPitch, 0, slideCant + reloadCant, 'YXZ');
    _qTmpA.setFromEuler(_eulerW);
    weaponRig.root.quaternion.multiply(_qTmpA);
    weaponRig.root.updateMatrixWorld(true);
  };

  const animator: TpsCharacterAnimator = {
    bones,
    hasUsableRig: true,
    weaponRig,
    holsteredWeapon,
    setWeaponKind: syncWeaponKind,
    triggerMuzzleFlash: (dur?: number) => weaponRig.triggerMuzzleFlash(dur),
    getMuzzleWorldPos: (out: THREE.Vector3) => weaponRig.getMuzzleWorldPos(out),
    getForegripWorldPos: (out: THREE.Vector3) => weaponRig.getForegripWorldPos(out),
    update,
    resetToRelaxedPose: () => {
      wasSliding = false;
      wasAirborne = false;
      swapRemainingSec = 0;
      activeState = 'idle';
      model.userData.activeClipState = 'idle';
      if (idleAction) {
        idleAction.setEffectiveTimeScale(1.0);
        crossFadeToAction(idleAction, 0.12, true);
      }
      mixer.update(0.016);
    },
    dispose: () => {
      if (weaponRig.root.parent) weaponRig.root.parent.remove(weaponRig.root);
      if (holsteredWeapon && holsteredWeapon.parent) {
        holsteredWeapon.parent.remove(holsteredWeapon);
      }
    },
  };

  return { mixer, animator, resolvedClips };
}

export interface SecretCharacterTemplate {
  skinId: SecretSkinId;
  scene: THREE.Object3D;
  animations: THREE.AnimationClip[];
  baseMetrics: CharacterNormalizationMetrics;
  rigSummary: {
    skinId: SecretSkinId;
    animationCount: number;
    clipNames: string[];
    morphTargetNames: string[];
    skinnedMeshCount: number;
    meshesBeforeMerge: number;
    trisBeforeMerge: number;
    trisAfterMerge: number;
    maxTextureSize: number;
    textureCount: number;
    boneCount: number;
    mappedLimbs: number;
    rightHandBone: string;
    leftHandBone: string;
    boneMap: Record<string, string>;
  };
}

export interface LoadedSecretCharacter {
  skinId: SecretSkinId;
  root: THREE.Group;
  model: THREE.Object3D;
  mixer: THREE.AnimationMixer | null;
  hasAnimations: boolean;
  clipNames: string[];
  morphTargetNames: string[];
  animator: TpsCharacterAnimator;
  /** Alias kept for backward compatibility with preview & tests */
  proceduralRig: { hasUsableRig: boolean };
  metrics: CharacterNormalizationMetrics;
  setWeaponKind: (kind: SecretCharWeaponKind) => void;
  triggerMuzzleFlash: (durationSec?: number) => void;
  getMuzzleWorldPos: (out: THREE.Vector3) => THREE.Vector3;
  getForegripWorldPos: (out: THREE.Vector3) => THREE.Vector3;
  setOpacity: (opacity: number) => void;
  update: (
    dt: number,
    moveSpeedOrPose?: number | CharacterPoseInput | TpsAnimationInput,
    isAirborne?: boolean
  ) => void;
  dispose: () => void;
}

export interface LoadSecretCharacterOptions {
  skinId?: SecretSkinId;
  targetHeight?: number;
  maxAnisotropy?: number;
  initialWeaponKind?: SecretCharWeaponKind;
  showHolsteredWeapon?: boolean;
  signal?: AbortSignal;
}

const cachedTemplates = new Map<SecretSkinId, SecretCharacterTemplate>();
const cachedTemplatePromises = new Map<SecretSkinId, Promise<SecretCharacterTemplate | null>>();
const loggedRigSummaries = new Set<SecretSkinId>();
let skeletonCloneFn: ((source: THREE.Object3D) => THREE.Object3D) | null = null;

/**
 * Lazy-loads a single secret character GLB on demand into a per-skin shared, morph-preserving,
 * material-normalized template cache. NEVER fetches unselected skins!
 */
export async function loadSecretCharacterTemplate(
  skinIdOrAniso: SecretSkinId | number = DEFAULT_SECRET_SKIN_ID,
  maxAnisotropyArg = 1
): Promise<SecretCharacterTemplate | null> {
  const skinId: SecretSkinId = isValidSecretSkinId(skinIdOrAniso)
    ? skinIdOrAniso
    : DEFAULT_SECRET_SKIN_ID;
  const maxAnisotropy =
    typeof skinIdOrAniso === 'number' ? skinIdOrAniso : maxAnisotropyArg;

  const existing = cachedTemplates.get(skinId);
  if (existing) return existing;
  const pending = cachedTemplatePromises.get(skinId);
  if (pending) return pending;

  const loadPromise = (async () => {
    try {
      const [{ GLTFLoader }, skeletonUtilsMod] = await Promise.all([
        import('three/examples/jsm/loaders/GLTFLoader.js'),
        import('three/examples/jsm/utils/SkeletonUtils.js'),
      ]);
      skeletonCloneFn = skeletonUtilsMod.clone;

      const loader = new GLTFLoader();
      const url = getSecretCharacterModelUrl(skinId);
      const gltf = await loader.loadAsync(url);

      const templateScene = gltf.scene;
      const skinConfig = SECRET_SKIN_BY_ID.get(skinId);
      if (skinConfig && Math.abs(skinConfig.facingYawOffset) > 1e-4) {
        templateScene.rotation.y += skinConfig.facingYawOffset;
      }

      // Non-blocking micro-yields keep mobile UI thread responsive during heavy GLB preparation
      await yieldToMainThread();
      normalizeSecretCharacterMaterials(templateScene, maxAnisotropy);
      await yieldToMainThread();
      const optStats = optimizeSkinnedCharacterTemplate(templateScene);
      const clips = Array.isArray(gltf.animations) ? gltf.animations : [];
      const clipNames = clips.map((c) => c.name || 'unnamed');

      // CRITICAL: If the GLB has embedded clips, pose the template at frame 0 of its standing idle clip
      // (`Gun_Hold_Idle`) BEFORE running Box3 height/ground normalization so bind-pose axis mismatches
      // never mis-measure height or float the character!
      let calMixer: THREE.AnimationMixer | null = null;
      if (clips.length > 0) {
        const resolved = resolveEmbeddedCharacterClips(clips);
        const refClip = resolved.idleClip ?? clips[0];
        if (refClip) {
          calMixer = new THREE.AnimationMixer(templateScene);
          const refAction = calMixer.clipAction(refClip);
          refAction.play();
          calMixer.update(0.05);
          templateScene.updateMatrixWorld(true);
        }
      }

      const baseMetrics = normalizeCharacterModel(templateScene, SECRET_CHARACTER_DEFAULT_HEIGHT);
      const detected = detectCharacterRigBones(templateScene);

      if (calMixer) {
        calMixer.stopAllAction();
        calMixer.uncacheRoot(templateScene);
        calMixer = null;
      }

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

      const boneMap: Record<string, string> = {
        hips: detected.hips?.name || 'none',
        spine: detected.spine?.name || 'none',
        chest: detected.chest?.name || 'none',
        head: detected.head?.name || 'none',
        leftUpperArm: detected.leftUpperArm?.name || 'none',
        leftForeArm: detected.leftForeArm?.name || 'none',
        leftHand: detected.leftHand?.name || 'none',
        rightUpperArm: detected.rightUpperArm?.name || 'none',
        rightForeArm: detected.rightForeArm?.name || 'none',
        rightHand: detected.rightHand?.name || 'none',
        leftThigh: detected.leftThigh?.name || 'none',
        leftCalf: detected.leftCalf?.name || 'none',
        rightThigh: detected.rightThigh?.name || 'none',
        rightCalf: detected.rightCalf?.name || 'none',
      };

      const rigSummary = {
        skinId,
        animationCount: clips.length,
        clipNames,
        morphTargetNames: optStats.morphTargetNames,
        skinnedMeshCount: optStats.meshesAfter,
        meshesBeforeMerge: optStats.meshesBefore,
        trisBeforeMerge: optStats.trisBefore,
        trisAfterMerge: optStats.trisAfter,
        maxTextureSize: optStats.maxTextureSize,
        textureCount: optStats.textureCount,
        boneCount: detected.totalBones,
        mappedLimbs,
        rightHandBone: detected.rightHand?.name || 'chest-fallback',
        leftHandBone: detected.leftHand?.name || 'none',
        boneMap,
      };

      if (!loggedRigSummaries.has(skinId)) {
        loggedRigSummaries.add(skinId);
        console.info(
          `[Bodycam] Secret skin "${skinId}" loaded:`,
          `height=${baseMetrics.height.toFixed(3)}m`,
          `width=${baseMetrics.width.toFixed(3)}m`,
          `minY=${baseMetrics.minYAfter.toFixed(4)}m`,
          `clips=${JSON.stringify(clipNames)}`,
          `morphTargets=${JSON.stringify(optStats.morphTargetNames)}`,
          `meshes=${rigSummary.meshesBeforeMerge}->${rigSummary.skinnedMeshCount}`,
          `tris=${rigSummary.trisBeforeMerge}->${rigSummary.trisAfterMerge}`,
          `textures=${rigSummary.textureCount}(max ${rigSummary.maxTextureSize}px)`,
          `bones=${rigSummary.boneCount}`,
          `rightHand=${rigSummary.rightHandBone}`,
          `boneMap=${JSON.stringify(boneMap)}`
        );
      }

      const template: SecretCharacterTemplate = {
        skinId,
        scene: templateScene,
        animations: clips,
        baseMetrics,
        rigSummary,
      };
      cachedTemplates.set(skinId, template);
      return template;
    } catch (err) {
      console.warn(`[Bodycam] Secret skin "${skinId}" failed to load; falling back safely:`, err);
      cachedTemplatePromises.delete(skinId);
      return null;
    }
  })();

  cachedTemplatePromises.set(skinId, loadPromise);
  return loadPromise;
}

/**
 * Instantiates a lightweight clone of a cached secret skin template via `SkeletonUtils.clone`,
 * sharing GPU geometries, materials, and textures while keeping per-instance `morphTargetInfluences`
 * and `THREE.AnimationMixer` completely independent across player & offline enemy instances.
 */
export async function instantiateSecretCharacter(
  options: LoadSecretCharacterOptions = {}
): Promise<LoadedSecretCharacter | null> {
  const {
    skinId: rawSkinId = DEFAULT_SECRET_SKIN_ID,
    targetHeight = SECRET_CHARACTER_DEFAULT_HEIGHT,
    maxAnisotropy = 1,
    initialWeaponKind = 'none',
    showHolsteredWeapon = initialWeaponKind !== 'none',
    signal,
  } = options;
  const skinId: SecretSkinId = isValidSecretSkinId(rawSkinId) ? rawSkinId : DEFAULT_SECRET_SKIN_ID;
  if (signal?.aborted) return null;

  const template = await loadSecretCharacterTemplate(skinId, maxAnisotropy);
  if (!template || signal?.aborted) return null;

  try {
    if (!skeletonCloneFn) {
      const mod = await import('three/examples/jsm/utils/SkeletonUtils.js');
      skeletonCloneFn = mod.clone;
    }
    if (signal?.aborted) return null;

    const clonedModel = skeletonCloneFn(template.scene);
    const instanceMeshes: THREE.Mesh[] = [];
    // Collect source morph dictionaries by mesh name to guarantee SkeletonUtils.clone preserves them
    const templateMorphDictByName = new Map<string, Record<string, number>>();
    template.scene.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh && m.name && m.morphTargetDictionary) {
        templateMorphDictByName.set(m.name, m.morphTargetDictionary);
      }
    });

    clonedModel.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.frustumCulled = !(mesh as THREE.SkinnedMesh).isSkinnedMesh;
      if (PLACEHOLDER_GUN_HIDE_RE.test(mesh.name || '')) {
        mesh.visible = false;
      }
      // Guarantee every cloned morph-target mesh has its own independent morphTargetInfluences array
      const srcDict = mesh.name ? templateMorphDictByName.get(mesh.name) : undefined;
      if (srcDict) {
        if (!mesh.morphTargetDictionary) {
          mesh.morphTargetDictionary = { ...srcDict };
        }
        const count = Object.keys(mesh.morphTargetDictionary).length;
        if (!Array.isArray(mesh.morphTargetInfluences) || mesh.morphTargetInfluences.length !== count) {
          mesh.morphTargetInfluences = new Array(count).fill(0);
        } else {
          // Clone array reference so multiple instances never share the same morph weight buffer
          mesh.morphTargetInfluences = mesh.morphTargetInfluences.slice();
        }
      }
      instanceMeshes.push(mesh);
    });

    const heightRatio =
      Number.isFinite(targetHeight) && targetHeight > 0.1
        ? targetHeight / SECRET_CHARACTER_DEFAULT_HEIGHT
        : 1;

    const root = new THREE.Group();
    root.name = `secret_skin_${skinId}_root`;
    root.add(clonedModel);
    if (Math.abs(heightRatio - 1) > 0.001) {
      root.scale.setScalar(heightRatio);
    }

    const clips = template.animations;
    const hasAnimations = clips.length > 0;
    let mixer: THREE.AnimationMixer | null = null;
    let animator: TpsCharacterAnimator;

    if (hasAnimations) {
      // Real embedded clips (`Standing_Pose`, `Walk`, `Gun_Hold_Idle`, `Tactical_Slide`, `Jump`, `Weapon_Swap`, `Gun_Draw`, `Grenade_Draw`) + baked morphs!
      const clipDriver = createClipDrivenTpsAnimator(root, clonedModel, clips, {
        skinId,
        initialWeaponKind,
        showHolsteredWeapon,
      });
      mixer = clipDriver.mixer;
      animator = clipDriver.animator;
    } else {
      // Static / unrigged GLB fallback (e.g. secret_nami.glb) with full 3P weapon aiming & slide/walk motion
      animator = createTpsCharacterAnimator(root, clonedModel, {
        initialWeaponKind,
        showHolsteredWeapon,
      });
    }
    clonedModel.updateMatrixWorld(true);

    const metrics: CharacterNormalizationMetrics = {
      scale: template.baseMetrics.scale * heightRatio,
      height: template.baseMetrics.height * heightRatio,
      width: template.baseMetrics.width * heightRatio,
      minYAfter: template.baseMetrics.minYAfter * heightRatio,
    };

    // Lazily clone ONLY this instance's material wrappers if anti-clip opacity fade (< 0.99) is ever used
    // so shared template materials used by enemies are NEVER faded when the player backs into a wall!
    let clonedFadeMats: Array<{
      mat: THREE.MeshStandardMaterial | THREE.MeshLambertMaterial;
      baseTransparent: boolean;
    }> | null = null;
    let lastOpacity = 1;

    const setOpacity = (opacity: number) => {
      const clamped = Math.max(0, Math.min(1, opacity));
      if (Math.abs(clamped - lastOpacity) < 0.01) return;
      lastOpacity = clamped;
      if (clamped < 0.99 && !clonedFadeMats) {
        clonedFadeMats = [];
        const mapOldToNew = new Map<
          THREE.Material,
          THREE.MeshStandardMaterial | THREE.MeshLambertMaterial
        >();
        for (let i = 0; i < instanceMeshes.length; i++) {
          const mesh = instanceMeshes[i];
          const srcMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          const nextMats = srcMats.map((m) => {
            if (
              !(m instanceof THREE.MeshStandardMaterial) &&
              !(m instanceof THREE.MeshLambertMaterial)
            ) {
              return m;
            }
            let c = mapOldToNew.get(m);
            if (!c) {
              c = m.clone();
              mapOldToNew.set(m, c);
              clonedFadeMats!.push({ mat: c, baseTransparent: m.transparent });
            }
            return c;
          });
          mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];
        }
      }
      if (!clonedFadeMats) return;
      const needsTrans = clamped < 0.99;
      for (let i = 0; i < clonedFadeMats.length; i++) {
        const entry = clonedFadeMats[i];
        const targetTrans = entry.baseTransparent || needsTrans;
        if (entry.mat.transparent !== targetTrans) {
          entry.mat.transparent = targetTrans;
          entry.mat.needsUpdate = true;
        }
        entry.mat.opacity = clamped;
      }
    };

    const _tpsInputScratch: TpsAnimationInput = {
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
      isDead: false,
      deathElapsedSec: 0,
      weaponKind: initialWeaponKind,
      weaponSwapNonce: 0,
    };

    let disposed = false;

    return {
      skinId,
      root,
      model: clonedModel,
      mixer,
      hasAnimations,
      clipNames: template.rigSummary.clipNames,
      morphTargetNames: template.rigSummary.morphTargetNames,
      animator,
      proceduralRig: { hasUsableRig: animator.hasUsableRig },
      metrics,
      setWeaponKind: (kind: SecretCharWeaponKind) => {
        if (!disposed) {
          _tpsInputScratch.weaponKind = kind;
          animator.setWeaponKind(kind);
        }
      },
      triggerMuzzleFlash: (durationSec?: number) => {
        if (!disposed) animator.triggerMuzzleFlash(durationSec);
      },
      getMuzzleWorldPos: (out: THREE.Vector3) => animator.getMuzzleWorldPos(out),
      getForegripWorldPos: (out: THREE.Vector3) => animator.getForegripWorldPos(out),
      setOpacity,
      update: (
        dt: number,
        moveSpeedOrPose?: number | CharacterPoseInput | TpsAnimationInput,
        isAirborne = false
      ) => {
        if (disposed) return;
        const safeDt = Math.min(0.05, Math.max(0, dt));
        if (safeDt <= 0) return;

        let tpsInput: TpsAnimationInput;
        if (
          typeof moveSpeedOrPose === 'object' &&
          moveSpeedOrPose !== null &&
          'charYaw' in moveSpeedOrPose
        ) {
          tpsInput = moveSpeedOrPose as TpsAnimationInput;
        } else if (typeof moveSpeedOrPose === 'object' && moveSpeedOrPose !== null) {
          const p = moveSpeedOrPose as CharacterPoseInput;
          const sp = Math.max(0, p.moveSpeed01 ?? 0) * 5.0;
          _tpsInputScratch.velX = 0;
          _tpsInputScratch.velY = p.isAirborne ? 1 : 0;
          _tpsInputScratch.velZ = sp;
          _tpsInputScratch.charYaw = 0;
          _tpsInputScratch.aimPitchRad = p.aimPitchRad ?? 0;
          _tpsInputScratch.aimWorldPoint = null;
          _tpsInputScratch.onGround = !p.isAirborne;
          _tpsInputScratch.isSprinting = sp > 4.2;
          _tpsInputScratch.isCrouching = false;
          _tpsInputScratch.isSliding = Boolean(p.isSliding);
          _tpsInputScratch.slideProgress01 = p.slideProgress01 ?? 0;
          _tpsInputScratch.isADS = Boolean(p.isADS);
          _tpsInputScratch.recoil01 = p.recoil01 ?? 0;
          _tpsInputScratch.isReloading = Boolean(p.isReloading);
          _tpsInputScratch.reloadProgress01 = p.reloadProgress01 ?? 0;
          _tpsInputScratch.switchDraw01 = 0;
          _tpsInputScratch.hitFlinch01 = 0;
          _tpsInputScratch.isDead = false;
          _tpsInputScratch.deathElapsedSec = 0;
          if (p.weaponKind) _tpsInputScratch.weaponKind = p.weaponKind;
          tpsInput = _tpsInputScratch;
        } else {
          const sp = typeof moveSpeedOrPose === 'number' ? Math.max(0, moveSpeedOrPose) * 5.0 : 0;
          _tpsInputScratch.velX = 0;
          _tpsInputScratch.velY = isAirborne ? 1 : 0;
          _tpsInputScratch.velZ = sp;
          _tpsInputScratch.charYaw = 0;
          _tpsInputScratch.aimPitchRad = 0;
          _tpsInputScratch.aimWorldPoint = null;
          _tpsInputScratch.onGround = !isAirborne;
          _tpsInputScratch.isSprinting = false;
          _tpsInputScratch.isCrouching = false;
          _tpsInputScratch.isSliding = false;
          _tpsInputScratch.slideProgress01 = 0;
          _tpsInputScratch.isADS = false;
          _tpsInputScratch.recoil01 = 0;
          _tpsInputScratch.isReloading = false;
          _tpsInputScratch.reloadProgress01 = 0;
          _tpsInputScratch.switchDraw01 = 0;
          _tpsInputScratch.hitFlinch01 = 0;
          _tpsInputScratch.isDead = false;
          _tpsInputScratch.deathElapsedSec = 0;
          tpsInput = _tpsInputScratch;
        }

        // Clip-driven animator steps its own AnimationMixer + morph targets internally;
        // static fallback runs procedural/static TPS animator. Never both!
        animator.update(safeDt, tpsInput);
      },
      dispose: () => {
        if (disposed) return;
        disposed = true;
        animator.dispose();
        if (clonedFadeMats) {
          for (let i = 0; i < clonedFadeMats.length; i++) {
            try {
              clonedFadeMats[i].mat.dispose();
            } catch {
              // ignore
            }
          }
          clonedFadeMats = null;
        }
        if (mixer) {
          try {
            mixer.stopAllAction();
            mixer.uncacheRoot(clonedModel);
          } catch {
            // ignore
          }
          mixer = null;
        }
        // Detach only — NEVER dispose shared template or cached 3P weapon geometries/materials/textures!
        if (root.parent) {
          root.parent.remove(root);
        }
        root.clear();
      },
    };
  } catch (err) {
    console.warn(`[Bodycam] Failed to instantiate secret skin "${skinId}" clone:`, err);
    return null;
  }
}

export const loadSecretCharacterModel = instantiateSecretCharacter;

export function disposeSecretCharacterTemplateCache(skinId?: SecretSkinId): void {
  if (skinId) {
    const t = cachedTemplates.get(skinId);
    if (t) {
      disposeCharacterObject3D(t.scene);
      cachedTemplates.delete(skinId);
    }
    cachedTemplatePromises.delete(skinId);
    return;
  }
  cachedTemplates.forEach((t) => {
    disposeCharacterObject3D(t.scene);
  });
  cachedTemplates.clear();
  cachedTemplatePromises.clear();
}
