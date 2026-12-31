// [OPT #10 - Tree Shaking] Import only the exact Three.js classes and helpers used here so unused shaders and modules are dropped by the bundler.
import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  Float32BufferAttribute,
  Frustum,
  LOD,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  Raycaster,
  RepeatWrapping,
  SRGBColorSpace,
  Sphere,
  Sprite,
  SpriteMaterial,
  Vector3,
  type Material,
  type Object3D,
  type PerspectiveCamera,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type OptMapId = 'killhouse' | 'neon_docks' | 'desert_outpost' | 'duel_arena' | string;

// ============================================================================
// [OPT #7 - Object Pooling] Pre-allocated reusable math scratch objects
// Eliminates per-frame Vector3/Matrix4/Quaternion/Raycaster heap allocations
// and reduces Garbage Collection micro-stutters on mobile CPUs.
// ============================================================================
export const SCRATCH_MATH = {
  vec3A: new Vector3(),
  vec3B: new Vector3(),
  vec3C: new Vector3(),
  mat4: new Matrix4(),
  quat: new Quaternion(),
  sphere: new Sphere(),
  box3: new Box3(),
  frustum: new Frustum(),
  projScreenMatrix: new Matrix4(),
  raycaster: new Raycaster(),
};

/**
 * [OPT #7 - Object Pooling] Lightweight generic object pool with active count tracking
 * so firefights reuse bullets, sparks, casings, and decals with zero runtime GC churn.
 */
export class ObjectPool<T> {
  private readonly items: T[] = [];
  private readonly activeSet = new Set<T>();
  private readonly factory: () => T;
  private readonly onAcquire?: (item: T) => void;
  private readonly onRelease?: (item: T) => void;

  constructor(
    initialSize: number,
    factory: () => T,
    opts?: { onAcquire?: (item: T) => void; onRelease?: (item: T) => void }
  ) {
    this.factory = factory;
    this.onAcquire = opts?.onAcquire;
    this.onRelease = opts?.onRelease;
    const count = Math.max(0, Math.floor(initialSize));
    for (let i = 0; i < count; i += 1) {
      this.items.push(factory());
    }
  }

  acquire(): T {
    const item = this.items.length > 0 ? this.items.pop()! : this.factory();
    this.activeSet.add(item);
    this.onAcquire?.(item);
    return item;
  }

  release(item: T): void {
    if (!this.activeSet.delete(item)) return;
    this.onRelease?.(item);
    this.items.push(item);
  }

  releaseAll(): void {
    for (const item of this.activeSet) {
      this.onRelease?.(item);
      this.items.push(item);
    }
    this.activeSet.clear();
  }

  get activeCount(): number {
    return this.activeSet.size;
  }

  get idleCount(): number {
    return this.items.length;
  }

  get totalCount(): number {
    return this.activeSet.size + this.items.length;
  }
}

// ============================================================================
// [OPT #1 - Frustum Culling] Proper bounds & off-screen sphere checks
// Ensures static/merged/procedural meshes never pop out prematurely and skips
// animation/matrix updates for off-screen props and bots.
// ============================================================================
export function ensureMeshFrustumCulling(root: Object3D, enable = true): number {
  let count = 0;
  root.traverse((obj) => {
    const mesh = obj as Mesh;
    if (!mesh.isMesh) return;
    mesh.frustumCulled = enable;
    if (mesh.geometry) {
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
    }
    count += 1;
  });
  return count;
}

export function updateScratchFrustum(camera: PerspectiveCamera): Frustum {
  SCRATCH_MATH.projScreenMatrix.multiplyMatrices(
    camera.projectionMatrix,
    camera.matrixWorldInverse
  );
  SCRATCH_MATH.frustum.setFromProjectionMatrix(SCRATCH_MATH.projScreenMatrix);
  return SCRATCH_MATH.frustum;
}

export function isSphereInScratchFrustum(
  x: number,
  y: number,
  z: number,
  radius: number
): boolean {
  SCRATCH_MATH.sphere.center.set(x, y, z);
  SCRATCH_MATH.sphere.radius = radius;
  return SCRATCH_MATH.frustum.intersectsSphere(SCRATCH_MATH.sphere);
}

// ============================================================================
// [OPT #2 - Occlusion Culling] Conservative static occluder check
// Skips distant props hidden completely behind opaque walls/containers while
// strictly protecting close/mid combat radius so enemies never disappear.
// ============================================================================
export interface StaticOccluderBox {
  minX: number;
  minY: number;
  minZ: number;
  maxX: number;
  maxY: number;
  maxZ: number;
}

export function isPointOccludedConservative(
  camPos: Vector3,
  targetX: number,
  targetY: number,
  targetZ: number,
  occluders: readonly StaticOccluderBox[],
  minSafeDistance = 12
): boolean {
  const dx = targetX - camPos.x;
  const dy = targetY - camPos.y;
  const dz = targetZ - camPos.z;
  const distSq = dx * dx + dy * dy + dz * dz;
  // Never occlude anything inside close/mid combat radius
  if (distSq <= minSafeDistance * minSafeDistance) return false;
  if (occluders.length === 0) return false;

  const invX = Math.abs(dx) > 1e-6 ? 1 / dx : 1e9;
  const invY = Math.abs(dy) > 1e-6 ? 1 / dy : 1e9;
  const invZ = Math.abs(dz) > 1e-6 ? 1 / dz : 1e9;

  for (let i = 0; i < occluders.length; i += 1) {
    const b = occluders[i];
    // Shrink occluder slightly as a generous safety margin against corner pop-in
    const margin = 0.25;
    const t1 = (b.minX + margin - camPos.x) * invX;
    const t2 = (b.maxX - margin - camPos.x) * invX;
    const t3 = (b.minY + margin - camPos.y) * invY;
    const t4 = (b.maxY - margin - camPos.y) * invY;
    const t5 = (b.minZ + margin - camPos.z) * invZ;
    const t6 = (b.maxZ - margin - camPos.z) * invZ;

    const tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4), Math.min(t5, t6));
    const tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4), Math.max(t5, t6));
    if (tmax >= 0 && tmin <= tmax && tmin > 0.08 && tmin < 0.92) {
      return true;
    }
  }
  return false;
}

// ============================================================================
// [OPT #3 - Draw Call Batching] Merge static geometries sharing a material
// Collapses dozens of static visual meshes into a single draw call per material
// while leaving physics/bullet colliders completely untouched.
// ============================================================================
export function batchStaticMeshesByMaterial(meshes: readonly Mesh[]): Mesh[] {
  const buckets = new Map<Material, BufferGeometry[]>();

  for (let i = 0; i < meshes.length; i += 1) {
    const m = meshes[i];
    if (!m.geometry || Array.isArray(m.material)) continue;
    m.updateWorldMatrix(true, false);
    const cloned = m.geometry.clone();
    cloned.applyMatrix4(m.matrixWorld);
    const mat = m.material;
    const list = buckets.get(mat);
    if (list) {
      list.push(cloned);
    } else {
      buckets.set(mat, [cloned]);
    }
  }

  const batched: Mesh[] = [];
  for (const [mat, geos] of buckets.entries()) {
    if (geos.length === 0) continue;
    const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    if (merged) {
      merged.computeBoundingBox();
      merged.computeBoundingSphere();
      const out = new Mesh(merged, mat);
      out.frustumCulled = true;
      out.matrixAutoUpdate = false;
      out.updateMatrix();
      batched.push(out);
    }
    if (geos.length > 1) {
      for (const g of geos) g.dispose();
    }
  }
  return batched;
}

// ============================================================================
// [OPT #4 - Level of Detail (LOD)] Distance-based geometry switching
// Renders full detail nearby, simplified mid-poly at range, and minimal proxy
// far away; tighter thresholds on Mobile/Low preset save massive vertex work.
// ============================================================================
export function createDistanceLodMesh(
  nearGeo: BufferGeometry,
  midGeo: BufferGeometry,
  farGeo: BufferGeometry,
  material: Material,
  isMobileOrLow: boolean
): LOD {
  const lod = new LOD();
  const nearMesh = new Mesh(nearGeo, material);
  const midMesh = new Mesh(midGeo, material);
  const farMesh = new Mesh(farGeo, material);
  nearMesh.frustumCulled = true;
  midMesh.frustumCulled = true;
  farMesh.frustumCulled = true;
  lod.addLevel(nearMesh, 0);
  lod.addLevel(midMesh, isMobileOrLow ? 16 : 26);
  lod.addLevel(farMesh, isMobileOrLow ? 30 : 48);
  return lod;
}

// ============================================================================
// [OPT #6 - Light Baking] Pre-baked vertex Ambient Occlusion (contact shadow)
// Encodes floor/corner contact shading directly into vertex colors at map init
// so Mobile/Low presets look rich and grounded with zero real-time shadow pass.
// ============================================================================
export function applyBakedVertexAO(
  geometry: BufferGeometry,
  groundY = 0,
  heightSpan = 3.0,
  strength = 0.42
): BufferGeometry {
  const pos = geometry.getAttribute('position');
  if (!pos) return geometry;
  const count = pos.count;
  const colors = new Float32Array(count * 3);
  const c = new Color();

  for (let i = 0; i < count; i += 1) {
    const y = pos.getY(i);
    const t = Math.max(0, Math.min(1, (y - groundY) / Math.max(0.25, heightSpan)));
    // Smooth dark contact band near ground fading upward to crisp full brightness
    const ao = 1 - strength * (1 - t) * (1 - t);
    c.setRGB(ao, ao, ao);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return geometry;
}

// ============================================================================
// [OPT #8 - Mesh Quantization] Compact typed-array vertex/index attributes
// Compresses static BufferGeometry normals to Int8Array(normalized) and indices
// to Uint16Array (when vertex count < 65,535) to cut mobile GPU bandwidth.
// ============================================================================
export function quantizeStaticGeometry(geometry: BufferGeometry): BufferGeometry {
  const pos = geometry.getAttribute('position');
  if (!pos) return geometry;

  const norm = geometry.getAttribute('normal');
  if (norm && norm.array instanceof Float32Array) {
    const qNorm = new Int8Array(norm.count * 3);
    for (let i = 0; i < norm.count * 3; i += 1) {
      qNorm[i] = Math.max(-127, Math.min(127, Math.round(norm.array[i] * 127)));
    }
    geometry.setAttribute('normal', new BufferAttribute(qNorm, 3, true));
  }

  const index = geometry.getIndex();
  if (index && pos.count < 65535 && index.array instanceof Uint32Array) {
    geometry.setIndex(new BufferAttribute(new Uint16Array(index.array), 1));
  }

  return geometry;
}

// ============================================================================
// [OPT #12 - Procedural Generation] Deterministic seeded PRNG (Mulberry32)
// Ensures reproducible architectural details, debris placement, and skylines
// across offline and online matches with zero external level downloads.
// ============================================================================
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ============================================================================
// [OPT #9 - Trim Sheets] Single shared procedural Canvas Texture Atlas per map
// Packs concrete, rusted metal, container ribs, hazard stripes, wood crates,
// desert rock, and floor tiles into one GPU texture to minimize state binds.
// ============================================================================
export interface TrimUvRegion {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
}

const TRIM_SHEET_CACHE = new Map<string, CanvasTexture>();

export type TrimTileName =
  | 'concrete'
  | 'metal_rust'
  | 'container_rib'
  | 'hazard'
  | 'wood_crate'
  | 'desert_rock'
  | 'floor_tile'
  | 'neon_panel';

const TRIM_TILE_INDEX: Record<TrimTileName, [number, number]> = {
  concrete: [0, 0],
  metal_rust: [1, 0],
  container_rib: [2, 0],
  hazard: [3, 0],
  wood_crate: [0, 1],
  desert_rock: [1, 1],
  floor_tile: [2, 1],
  neon_panel: [3, 1],
};

export function getTrimUvRegion(tile: TrimTileName): TrimUvRegion {
  const [col, row] = TRIM_TILE_INDEX[tile];
  return {
    u0: col * 0.25,
    v0: row * 0.5,
    u1: (col + 1) * 0.25,
    v1: (row + 1) * 0.5,
  };
}

export function getOrCreateProceduralTrimSheet(
  mapId: OptMapId,
  isMobile: boolean
): CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const res = isMobile ? 512 : 1024;
  const cacheKey = `${mapId}_${res}`;
  const cached = TRIM_SHEET_CACHE.get(cacheKey);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = res;
  canvas.height = res / 2;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const tw = res / 4;
  const th = canvas.height / 2;
  const rng = createSeededRng(
    mapId.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 1337)
  );

  // Tile 0,0: Concrete with subtle seam grime
  ctx.fillStyle = mapId === 'desert_outpost' ? '#9e8b70' : '#6c727a';
  ctx.fillRect(0, 0, tw, th);
  for (let i = 0; i < 240; i += 1) {
    const shade = rng() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.07)';
    ctx.fillStyle = shade;
    ctx.fillRect(rng() * tw, rng() * th, 3 + rng() * 6, 3 + rng() * 6);
  }

  // Tile 1,0: Rusted metal
  ctx.fillStyle = '#4f555c';
  ctx.fillRect(tw, 0, tw, th);
  ctx.fillStyle = 'rgba(128, 62, 32, 0.35)';
  for (let i = 0; i < 12; i += 1) {
    ctx.fillRect(tw + rng() * tw * 0.8, rng() * th * 0.8, tw * 0.16, th * 0.16);
  }

  // Tile 2,0: Corrugated shipping container ribs
  ctx.fillStyle = mapId === 'neon_docks' ? '#1e425e' : '#3a5a4e';
  ctx.fillRect(tw * 2, 0, tw, th);
  for (let x = 0; x < tw; x += Math.max(4, Math.floor(tw / 16))) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(tw * 2 + x, 0, 2, th);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(tw * 2 + x + 2, 0, 1, th);
  }

  // Tile 3,0: Hazard stripes
  ctx.fillStyle = '#eab308';
  ctx.fillRect(tw * 3, 0, tw, th);
  ctx.fillStyle = '#18181b';
  for (let i = -th; i < tw + th; i += Math.max(12, Math.floor(tw / 6))) {
    ctx.beginPath();
    ctx.moveTo(tw * 3 + i, 0);
    ctx.lineTo(tw * 3 + i + tw * 0.08, 0);
    ctx.lineTo(tw * 3 + i - th * 0.5 + tw * 0.08, th);
    ctx.lineTo(tw * 3 + i - th * 0.5, th);
    ctx.closePath();
    ctx.fill();
  }

  // Tile 0,1: Wood crate
  ctx.fillStyle = '#7c5a37';
  ctx.fillRect(0, th, tw, th);
  ctx.strokeStyle = 'rgba(40,26,12,0.55)';
  ctx.lineWidth = Math.max(2, tw * 0.04);
  ctx.strokeRect(2, th + 2, tw - 4, th - 4);

  // Tile 1,1: Desert rock
  ctx.fillStyle = '#b58f5f';
  ctx.fillRect(tw, th, tw, th);
  for (let y = 0; y < th; y += Math.max(6, Math.floor(th / 10))) {
    ctx.fillStyle = y % 2 === 0 ? 'rgba(92,58,28,0.18)' : 'rgba(255,232,190,0.12)';
    ctx.fillRect(tw, th + y, tw, 4);
  }

  // Tile 2,1: Industrial floor tile
  ctx.fillStyle = '#3f464e';
  ctx.fillRect(tw * 2, th, tw, th);
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 2;
  ctx.strokeRect(tw * 2 + 1, th + 1, tw / 2 - 2, th / 2 - 2);
  ctx.strokeRect(tw * 2 + tw / 2 + 1, th + 1, tw / 2 - 2, th / 2 - 2);

  // Tile 3,1: Neon accent panel
  ctx.fillStyle = '#111827';
  ctx.fillRect(tw * 3, th, tw, th);
  ctx.fillStyle = mapId === 'neon_docks' ? '#14b8a6' : '#38bdf8';
  ctx.fillRect(tw * 3 + tw * 0.1, th + th * 0.42, tw * 0.8, th * 0.16);

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.magFilter = LinearFilter;
  tex.needsUpdate = true;
  TRIM_SHEET_CACHE.set(cacheKey, tex);
  return tex;
}

// ============================================================================
// [OPT #5 - Billboard Impostors] Pre-rendered canvas skyline sprites
// Replaces distant non-playable background scenery (silos, cranes, cliffs,
// warehouse silhouettes) with lightweight camera-facing quads.
// ============================================================================
const IMPOSTOR_TEX_CACHE = new Map<string, CanvasTexture>();

export function createBackdropImpostorSprite(
  mapId: OptMapId,
  scaleX = 28,
  scaleY = 14
): Sprite | null {
  if (typeof document === 'undefined') return null;
  let tex = IMPOSTOR_TEX_CACHE.get(mapId);
  if (!tex) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.clearRect(0, 0, 256, 128);
    const rng = createSeededRng(mapId.length * 919 + 42);
    const silColor =
      mapId === 'neon_docks'
        ? '#0f1f33'
        : mapId === 'desert_outpost'
          ? '#6e4f34'
          : '#222832';
    ctx.fillStyle = silColor;

    // Distant procedural skyline / cliff / warehouse silhouette
    let x = 0;
    while (x < 256) {
      const w = 16 + Math.floor(rng() * 34);
      const h = 36 + Math.floor(rng() * 72);
      ctx.fillRect(x, 128 - h, w, h);
      if (mapId === 'neon_docks' && rng() > 0.65) {
        ctx.fillStyle = 'rgba(20, 184, 166, 0.7)';
        ctx.fillRect(x + 4, 128 - h + 6, w - 8, 3);
        ctx.fillStyle = silColor;
      }
      x += w + 4;
    }

    tex = new CanvasTexture(canvas);
    tex.colorSpace = SRGBColorSpace;
    tex.needsUpdate = true;
    IMPOSTOR_TEX_CACHE.set(mapId, tex);
  }

  const mat = new SpriteMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  const sprite = new Sprite(mat);
  sprite.scale.set(scaleX, scaleY, 1);
  sprite.frustumCulled = true;
  return sprite;
}

// ============================================================================
// [OPT #11 - Audio Synthesis] Cached procedural Web Audio helper
// Synthesizes crisp short UI/hitmarker ticks in memory with zero MP3 downloads.
// ============================================================================
export function createSynthesizedClickBuffer(
  ctx: AudioContext,
  freqHz = 920,
  durationSec = 0.035
): AudioBuffer {
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i += 1) {
    const t = i / ctx.sampleRate;
    const env = Math.exp(-t * 95);
    data[i] = Math.sin(2 * Math.PI * freqHz * t) * env * 0.35;
  }
  return buffer;
}

// ============================================================================
// Zero-leak cleanup helper for map switches and menu return
// ============================================================================
export function disposeObject3DDeep(root: Object3D): void {
  const geos = new Set<BufferGeometry>();
  const mats = new Set<Material>();
  const texs = new Set<CanvasTexture>();

  root.traverse((obj) => {
    const mesh = obj as Mesh;
    if (mesh.geometry && !geos.has(mesh.geometry)) {
      geos.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    const rawMats = mesh.material
      ? Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material]
      : [];
    for (const m of rawMats) {
      if (!m || mats.has(m)) continue;
      mats.add(m);
      const basic = m as MeshBasicMaterial;
      if (basic.map && basic.map instanceof CanvasTexture && !texs.has(basic.map)) {
        texs.add(basic.map);
      }
      m.dispose();
    }
  });
}
