import * as THREE from 'three';

/**
 * Lazy-loaded Three.js GLB loader & safe normalizer for the secret redeem-only character.
 *
 * Performance & safety guarantees:
 * - Dynamically imports GLTFLoader ONLY when explicitly requested after unlock & equip/preview.
 * - Normalizes height via THREE.Box3, aligns feet precisely to y = 0, centers X/Z, faces +Z.
 * - Mobile-safe materials (no extra shadow casters, bounded envMapIntensity, capped anisotropy).
 * - Hooks up THREE.AnimationMixer automatically if embedded AnimationClips exist; safe if static.
 * - Full geometry/material/texture/mixer disposal on switch or unmount; never throws to crash render.
 */

export const SECRET_CHARACTER_MODEL_REL_PATH = 'models/secret_char_1111.glb';
export const SECRET_CHARACTER_DEFAULT_HEIGHT = 1.72;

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

  const initialBox = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  initialBox.getSize(size);

  const safeTarget = Number.isFinite(targetHeight) && targetHeight > 0.1 ? targetHeight : SECRET_CHARACTER_DEFAULT_HEIGHT;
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

function tuneMobileFriendlyMaterials(root: THREE.Object3D, maxAnisotropy: number): void {
  const safeAniso = Math.min(2, Math.max(1, Math.floor(maxAnisotropy || 1)));
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.frustumCulled = true;

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (let i = 0; i < mats.length; i++) {
      const mat = mats[i];
      if (!mat) continue;
      if (mat instanceof THREE.MeshStandardMaterial || mat instanceof THREE.MeshPhysicalMaterial) {
        mat.envMapIntensity = Math.min(mat.envMapIntensity ?? 1, 0.58);
        if (mat.roughness < 0.32) mat.roughness = 0.42;
        if (mat.metalness > 0.35) mat.metalness = 0.25;
        if (mat.map) {
          mat.map.colorSpace = THREE.SRGBColorSpace;
          mat.map.anisotropy = safeAniso;
        }
        if (mat.emissiveMap) {
          mat.emissiveMap.colorSpace = THREE.SRGBColorSpace;
          mat.emissiveMap.anisotropy = safeAniso;
        }
        if (mat.normalMap) mat.normalMap.anisotropy = safeAniso;
        if (mat.roughnessMap) mat.roughnessMap.anisotropy = safeAniso;
        mat.needsUpdate = true;
      }
    }
  });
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

export interface LoadedSecretCharacter {
  root: THREE.Group;
  model: THREE.Object3D;
  mixer: THREE.AnimationMixer | null;
  hasAnimations: boolean;
  metrics: CharacterNormalizationMetrics;
  update: (dt: number) => void;
  dispose: () => void;
}

export interface LoadSecretCharacterOptions {
  targetHeight?: number;
  maxAnisotropy?: number;
  signal?: AbortSignal;
}

/**
 * Lazily loads `public/models/secret_char_1111.glb` via dynamic `GLTFLoader`.
 * Returns `null` cleanly on abort or error (never throws unhandled errors to break rendering).
 */
export async function loadSecretCharacterModel(
  options: LoadSecretCharacterOptions = {}
): Promise<LoadedSecretCharacter | null> {
  const { targetHeight = SECRET_CHARACTER_DEFAULT_HEIGHT, maxAnisotropy = 2, signal } = options;
  if (signal?.aborted) return null;

  try {
    const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
    if (signal?.aborted) return null;

    const loader = new GLTFLoader();
    const url = getSecretCharacterModelUrl();
    const gltf = await loader.loadAsync(url);

    if (signal?.aborted) {
      disposeCharacterObject3D(gltf.scene);
      return null;
    }

    const model = gltf.scene;
    const metrics = normalizeCharacterModel(model, targetHeight);
    tuneMobileFriendlyMaterials(model, maxAnisotropy);

    const root = new THREE.Group();
    root.name = 'secret_char_1111_root';
    root.add(model);

    let mixer: THREE.AnimationMixer | null = null;
    const clips = Array.isArray(gltf.animations) ? gltf.animations : [];
    const hasAnimations = clips.length > 0;
    if (hasAnimations) {
      mixer = new THREE.AnimationMixer(model);
      const preferredClip = clips.find((c) => /idle/i.test(c.name || '')) ?? clips[0];
      if (preferredClip) {
        mixer.clipAction(preferredClip).play();
      }
    }

    let disposed = false;
    return {
      root,
      model,
      mixer,
      hasAnimations,
      metrics,
      update: (dt: number) => {
        if (disposed || !mixer) return;
        const safeDt = Math.min(0.05, Math.max(0, dt));
        if (safeDt > 0) mixer.update(safeDt);
      },
      dispose: () => {
        if (disposed) return;
        disposed = true;
        if (mixer) {
          try {
            mixer.stopAllAction();
            mixer.uncacheRoot(model);
          } catch {
            // ignore
          }
          mixer = null;
        }
        disposeCharacterObject3D(root);
      },
    };
  } catch (err) {
    console.warn('[Bodycam] Secret character model failed to load; falling back safely:', err);
    return null;
  }
}
