import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MapId, WallCollider } from './rules';

/**
 * Interactive, 60fps-optimized 3D Christmas & winter map overhaul for all 4 playable arenas
 * (`warehouse`, `docks`, `outpost`, `duel`).
 *
 * Key architecture & mobile 60fps invariants:
 * - ZERO falling snow / ZERO ambient particle systems (`THREE.Points`).
 * - ZERO `THREE.PointLight` / `THREE.SpotLight` — fairy lights & tree stars use emissive
 *   `MeshStandardMaterial` (`emissiveIntensity: 2.8`, `toneMapped: false`, `fog: false`) so they
 *   stay vividly lit in ALL graphics presets including High / Ultra / UltraMax / ProMax.
 * - Real AABB `WallCollider` registration for every pine tree & snowman (blocks player & bots),
 *   with immediate collider + raycast removal when a snowman explodes and complete cleanup on `dispose()`.
 * - Merged single-draw-call vertex-colored shared geometries for pine trees (trunk + 4 layered snow-frosted
 *   bough tiers + colorful ornaments) and snowmen (3 snowballs + carrot nose + scarf + top hat + twig arms + coal).
 * - Dedicated pre-allocated `THREE.InstancedMesh` Object Pool (96 slots, 1 draw call, zero per-hit GC)
 *   for snowman shatter bursts (18 snow/hat/scarf/carrot particles) and pine-tree bullet showers
 *   (10 green needle + white snow particles).
 * - Static snowdrifts sit cleanly at `+0.022` above floor with `polygonOffset` (zero Z-fighting).
 */

export interface ChristmasPineTreeSpec {
  readonly x: number;
  readonly z: number;
  readonly scale: number;
  readonly rotY: number;
}

export interface ChristmasSnowmanSpec {
  readonly x: number;
  readonly z: number;
  readonly scale: number;
  readonly rotY: number;
}

export interface ChristmasSnowPatchSpec {
  readonly x: number;
  readonly z: number;
  readonly rx: number;
  readonly rz: number;
  readonly rotY: number;
}

export interface ChristmasSnowCapSpec {
  readonly x: number;
  readonly z: number;
  readonly w: number;
  readonly topY: number;
  readonly d: number;
  readonly thickness?: number;
}

export interface ChristmasLightStrandSpec {
  readonly ax: number;
  readonly ay: number;
  readonly az: number;
  readonly bx: number;
  readonly by: number;
  readonly bz: number;
  readonly count: number;
  readonly sag: number;
}

export interface ChristmasWinterEnvironmentSpec {
  readonly backgroundHex: number;
  readonly fogHex: number;
  readonly hemiSkyHex: number;
  readonly hemiGroundHex: number;
  readonly dirLightHex: number;
  readonly floorTintHex: number;
  readonly floorEmissiveHex: number;
  readonly floorEmissiveIntensity: number;
}

export interface ChristmasMapLayoutSpec {
  readonly mapId: MapId;
  readonly arenaHalf: number;
  readonly trees: readonly ChristmasPineTreeSpec[];
  readonly snowmen: readonly ChristmasSnowmanSpec[];
  readonly snowPatches: readonly ChristmasSnowPatchSpec[];
  readonly snowCaps: readonly ChristmasSnowCapSpec[];
  readonly lightStrands: readonly ChristmasLightStrandSpec[];
  readonly winterEnv: ChristmasWinterEnvironmentSpec;
}

export interface ChristmasTintedMaterialSpec {
  readonly material: THREE.MeshStandardMaterial;
  readonly winterColorHex: number;
  readonly winterEmissiveHex?: number;
  readonly winterEmissiveIntensity?: number;
}

export interface ChristmasMapVisualTargets {
  readonly scene: THREE.Scene;
  readonly hemiLight?: THREE.HemisphereLight;
  readonly dirLight?: THREE.DirectionalLight;
  readonly floorMaterial?: THREE.MeshStandardMaterial | null;
  readonly tintedMaterials?: readonly ChristmasTintedMaterialSpec[];
  readonly wallColliders?: WallCollider[];
  readonly shootableEnvironment?: THREE.Object3D[];
}

export interface ChristmasMapDecorStats {
  readonly treeCount: number;
  readonly snowmanCount: number;
  readonly snowPatchCount: number;
  readonly snowCapCount: number;
  readonly fairyBulbCount: number;
  readonly colliderCount: number;
  readonly particlePoolCapacity: number;
  readonly pointLightCount: 0;
  readonly ambientSnowSystemCount: 0;
}

export type ChristmasBulletHitOutcome = 'none' | 'snowman-hit' | 'snowman-exploded' | 'tree-hit';

export interface ChristmasMapDecorHandle {
  readonly mapId: MapId;
  readonly group: THREE.Group;
  readonly stats: ChristmasMapDecorStats;
  /** Handle a bullet raycast hit against a Christmas tree or snowman. */
  handleBulletHit(
    hitObject: THREE.Object3D,
    hitPoint: THREE.Vector3,
    hitDir?: THREE.Vector3
  ): ChristmasBulletHitOutcome;
  /** Advance snowman shake, tree sway, and pooled particles (O(1) early-out when idle). */
  update(dt: number): void;
  /** Query active pooled particle count & remaining alive snowmen (useful for diagnostics/tests). */
  getRuntimeState(): {
    readonly aliveSnowmen: number;
    readonly activeParticles: number;
    readonly animatingProps: number;
  };
  /** Cleanly remove meshes, colliders, raycast targets, restore map materials, and dispose all GPU resources. */
  dispose(): void;
}

/** Vivid festive bulb colors (ruby red, warm gold, emerald green, bright ice blue). */
export const CHRISTMAS_LIGHT_PALETTE_HEX = Object.freeze([
  0xff3344,
  0xffdd33,
  0x22ff77,
  0x38d9ff,
] as const);

export const CHRISTMAS_SNOWMAN_MAX_HP = 3;
export const CHRISTMAS_PARTICLE_POOL_CAPACITY = 96;
export const CHRISTMAS_SNOWMAN_EXPLOSION_PARTICLES = 18;
export const CHRISTMAS_TREE_HIT_PARTICLES = 10;

function faceToward(x: number, z: number, targetX: number, targetZ: number): number {
  return Math.atan2(targetX - x, targetZ - z);
}

/** Sample gently sagging catenary points along a fairy-light strand between A and B. */
export function sampleChristmasStrandPoints(
  strand: ChristmasLightStrandSpec
): Array<{ x: number; y: number; z: number }> {
  const count = Math.max(2, Math.floor(strand.count));
  const pts: Array<{ x: number; y: number; z: number }> = [];
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const x = strand.ax + (strand.bx - strand.ax) * t;
    const z = strand.az + (strand.bz - strand.az) * t;
    const baseY = strand.ay + (strand.by - strand.ay) * t;
    const drape = 4 * t * (1 - t) * strand.sag;
    pts.push({ x, y: baseY - drape, z });
  }
  return pts;
}

/** Sample local-space spiral fairy-light bulb positions hugging the 4 pine bough tiers. */
export function sampleLocalPineTreeLights(): Array<{ x: number; y: number; z: number; colorIdx: number }> {
  const bulbs: Array<{ x: number; y: number; z: number; colorIdx: number }> = [];
  const total = 14;
  for (let i = 0; i < total; i++) {
    const u = (i + 0.35) / total;
    const y = 0.92 + u * 2.75;
    const r = 1.38 * (1 - u * 0.76) + 0.08;
    const angle = i * 1.46;
    bulbs.push({
      x: Math.cos(angle) * r,
      y,
      z: Math.sin(angle) * r,
      colorIdx: i % CHRISTMAS_LIGHT_PALETTE_HEX.length,
    });
  }
  return bulbs;
}

/** Helper: bake a non-indexed, vertex-colored part geometry so multi-part props render in 1 draw call. */
function makeVertexColoredPart(
  rawGeo: THREE.BufferGeometry,
  hexColor: number,
  pos: [number, number, number] = [0, 0, 0],
  rot: [number, number, number] = [0, 0, 0],
  colorBoost = 1.0
): THREE.BufferGeometry {
  const geo = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo.clone();
  rawGeo.dispose();
  if (geo.attributes.uv) geo.deleteAttribute('uv');
  if (rot[0] !== 0) geo.rotateX(rot[0]);
  if (rot[1] !== 0) geo.rotateY(rot[1]);
  if (rot[2] !== 0) geo.rotateZ(rot[2]);
  if (pos[0] !== 0 || pos[1] !== 0 || pos[2] !== 0) geo.translate(pos[0], pos[1], pos[2]);
  const count = geo.attributes.position.count;
  const colors = new Float32Array(count * 3);
  const col = new THREE.Color(hexColor);
  const r = col.r * colorBoost;
  const g = col.g * colorBoost;
  const b = col.b * colorBoost;
  for (let i = 0; i < count; i++) {
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

/** Build shared single-draw-call 4-tier frosted Christmas pine tree body geometry (grounded at y=0). */
function buildSharedPineTreeBodyGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    // Tapered brown wood trunk + sturdy base flare
    makeVertexColoredPart(new THREE.CylinderGeometry(0.16, 0.27, 1.05, 8), 0x5c381e, [0, 0.52, 0]),
    makeVertexColoredPart(new THREE.CylinderGeometry(0.28, 0.36, 0.16, 8), 0x4b2d17, [0, 0.08, 0]),
  ];

  // 4 lush overlapping evergreen bough tiers with graded forest greens + snowy upper rims
  const tiers = [
    { r: 1.46, h: 1.38, y: 1.38, rotY: 0.0, greenHex: 0x0f5c33, snowR: 1.06, snowH: 0.44, snowY: 1.88 },
    { r: 1.22, h: 1.28, y: 2.10, rotY: 0.38, greenHex: 0x13703d, snowR: 0.88, snowH: 0.42, snowY: 2.56 },
    { r: 0.94, h: 1.18, y: 2.78, rotY: 0.76, greenHex: 0x188549, snowR: 0.66, snowH: 0.38, snowY: 3.20 },
    { r: 0.64, h: 1.02, y: 3.40, rotY: 1.14, greenHex: 0x1f9c57, snowR: 0.42, snowH: 0.38, snowY: 3.74 },
  ];

  tiers.forEach((tier) => {
    parts.push(
      makeVertexColoredPart(
        new THREE.ConeGeometry(tier.r, tier.h, 9),
        tier.greenHex,
        [0, tier.y, 0],
        [0, tier.rotY, 0]
      )
    );
    // Frosted ice-white snow cap hugging each tier's upper slope
    parts.push(
      makeVertexColoredPart(
        new THREE.ConeGeometry(tier.snowR, tier.snowH, 9),
        0xeaf4ff,
        [0, tier.snowY, 0],
        [0, tier.rotY, 0]
      )
    );
  });

  // Colorful glossy festive baubles nestled along the pine branches
  const ornamentPalette = [0xef4444, 0xfacc15, 0x38bdf8, 0xf43f5e, 0xe2e8f0];
  const ornamentSpecs: ReadonlyArray<[number, number, number]> = [
    [1.06, 1.02, 0.35],
    [-0.95, 1.08, 0.58],
    [0.22, 1.05, -1.10],
    [-0.45, 1.15, -0.96],
    [0.86, 1.78, -0.45],
    [-0.90, 1.82, -0.32],
    [0.35, 1.84, 0.92],
    [-0.42, 2.48, 0.62],
    [0.64, 2.52, 0.36],
    [-0.12, 2.56, -0.72],
    [0.42, 3.12, -0.25],
    [-0.36, 3.14, 0.28],
  ];
  ornamentSpecs.forEach(([ox, oy, oz], idx) => {
    parts.push(
      makeVertexColoredPart(
        new THREE.IcosahedronGeometry(0.095, 0),
        ornamentPalette[idx % ornamentPalette.length],
        [ox, oy, oz]
      )
    );
  });

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  const out = merged || new THREE.ConeGeometry(1.3, 3.8, 9);
  out.computeBoundingSphere();
  return out;
}

/** Build shared glowing 3D star topper geometry perched at y = 4.08 (two crossed octahedra). */
function buildSharedStarTopperGeometry(): THREE.BufferGeometry {
  const s1 = new THREE.OctahedronGeometry(0.28, 0);
  const s2 = new THREE.OctahedronGeometry(0.24, 0);
  s1.scale(1.0, 1.25, 0.48);
  s2.rotateY(Math.PI / 2);
  s2.scale(0.48, 1.25, 1.0);
  const p1 = s1.index ? s1.toNonIndexed() : s1;
  const p2 = s2.index ? s2.toNonIndexed() : s2;
  if (p1 !== s1) s1.dispose();
  if (p2 !== s2) s2.dispose();
  if (p1.attributes.uv) p1.deleteAttribute('uv');
  if (p2.attributes.uv) p2.deleteAttribute('uv');
  const merged = mergeGeometries([p1, p2], false);
  p1.dispose();
  p2.dispose();
  const out = merged || new THREE.OctahedronGeometry(0.28, 0);
  out.translate(0, 4.08, 0);
  out.computeBoundingSphere();
  return out;
}

/** Build shared local-space glowing spiral tree-lights geometry (HDR boosted vertex colors). */
function buildSharedTreeBulbsGeometry(): THREE.BufferGeometry {
  const localLights = sampleLocalPineTreeLights();
  const parts = localLights.map((b) =>
    makeVertexColoredPart(
      new THREE.SphereGeometry(0.088, 6, 5),
      CHRISTMAS_LIGHT_PALETTE_HEX[b.colorIdx],
      [b.x, b.y, b.z],
      [0, 0, 0],
      1.65 // Boost RGB so toneMapped:false + post-processing bloom makes bulbs shine vividly in Ultra/ProMax
    )
  );
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  const out = merged || new THREE.SphereGeometry(0.08, 6, 5);
  out.computeBoundingSphere();
  return out;
}

/** Build shared single-draw-call low-poly snowman geometry (grounded at y=0, facing +Z). */
function buildSharedSnowmanGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    // 3 plump stacked snowballs (bottom slightly embedded at y=0.49 so it never floats)
    makeVertexColoredPart(new THREE.SphereGeometry(0.58, 10, 8), 0xf0f7ff, [0, 0.49, 0]),
    makeVertexColoredPart(new THREE.SphereGeometry(0.42, 10, 8), 0xf2f8ff, [0, 1.22, 0]),
    makeVertexColoredPart(new THREE.SphereGeometry(0.29, 10, 8), 0xf5faff, [0, 1.76, 0]),

    // Bright orange carrot nose pointing forward (+Z)
    makeVertexColoredPart(
      new THREE.ConeGeometry(0.056, 0.34, 6),
      0xff6b1a,
      [0, 1.76, 0.37],
      [Math.PI / 2, 0, 0]
    ),

    // Cozy crimson neck scarf + hanging scarf tail
    makeVertexColoredPart(
      new THREE.TorusGeometry(0.31, 0.068, 6, 12),
      0xdc2626,
      [0, 1.52, 0],
      [Math.PI / 2, 0, 0]
    ),
    makeVertexColoredPart(
      new THREE.BoxGeometry(0.11, 0.36, 0.055),
      0xdc2626,
      [0.20, 1.33, 0.31],
      [0.18, 0.2, -0.22]
    ),

    // Classic dark charcoal top hat (brim + crown) + crimson hatband
    makeVertexColoredPart(new THREE.CylinderGeometry(0.34, 0.34, 0.055, 10), 0x1b202b, [0, 2.02, 0]),
    makeVertexColoredPart(new THREE.CylinderGeometry(0.21, 0.23, 0.38, 10), 0x1b202b, [0, 2.22, 0]),
    makeVertexColoredPart(new THREE.CylinderGeometry(0.238, 0.238, 0.072, 10), 0xdc2626, [0, 2.08, 0]),

    // Two cheerful brown twig arms angled out from torso
    makeVertexColoredPart(
      new THREE.CylinderGeometry(0.024, 0.032, 0.72, 5),
      0x6b4226,
      [-0.58, 1.34, 0.02],
      [0, 0, 0.96]
    ),
    makeVertexColoredPart(
      new THREE.CylinderGeometry(0.024, 0.032, 0.72, 5),
      0x6b4226,
      [0.58, 1.34, 0.02],
      [0, 0, -0.96]
    ),

    // Coal eyes + cheerful coal smile dots + 3 torso buttons
    makeVertexColoredPart(new THREE.SphereGeometry(0.042, 6, 5), 0x161a22, [-0.10, 1.83, 0.26]),
    makeVertexColoredPart(new THREE.SphereGeometry(0.042, 6, 5), 0x161a22, [0.10, 1.83, 0.26]),
    makeVertexColoredPart(new THREE.SphereGeometry(0.024, 5, 4), 0x161a22, [-0.08, 1.67, 0.26]),
    makeVertexColoredPart(new THREE.SphereGeometry(0.024, 5, 4), 0x161a22, [-0.03, 1.65, 0.28]),
    makeVertexColoredPart(new THREE.SphereGeometry(0.024, 5, 4), 0x161a22, [0.03, 1.65, 0.28]),
    makeVertexColoredPart(new THREE.SphereGeometry(0.024, 5, 4), 0x161a22, [0.08, 1.67, 0.26]),
    makeVertexColoredPart(new THREE.SphereGeometry(0.044, 6, 5), 0x161a22, [0, 1.34, 0.39]),
    makeVertexColoredPart(new THREE.SphereGeometry(0.044, 6, 5), 0x161a22, [0, 1.21, 0.42]),
    makeVertexColoredPart(new THREE.SphereGeometry(0.044, 6, 5), 0x161a22, [0, 1.08, 0.40]),
  ];

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  const out = merged || new THREE.SphereGeometry(0.58, 10, 8);
  out.computeBoundingSphere();
  return out;
}

// =============================================================================
// 4 VERIFIED, ZERO-OVERLAP MAP LAYOUTS (clear of all walls, pots, tires, palms, pickups & spawns)
// =============================================================================

function makeWarehouseLayout(): ChristmasMapLayoutSpec {
  const trees: ChristmasPineTreeSpec[] = [
    // Front-left & front-right of Alpha spawn (0, 24) on clean open floor (clear of all pots/tires/crates)
    { x: -12.8, z: 22.8, scale: 1.08, rotY: 0.5 },
    { x: 12.8, z: 20.5, scale: 1.08, rotY: 1.8 },
    // Symmetrical Bravo side
    { x: -12.8, z: -20.5, scale: 1.08, rotY: 2.4 },
    { x: 12.8, z: -22.8, scale: 1.08, rotY: 0.9 },
    // Mid-arena side flanks (verified >= 4m clear of (-15,8)/(15,-8)/(-12.5,-4)/(12.5,4) pots!)
    { x: -15.2, z: 2.5, scale: 1.05, rotY: 1.2 },
    { x: 15.2, z: -2.5, scale: 1.05, rotY: 2.7 },
    // Mid-outer flanks
    { x: -24.5, z: 21.5, scale: 1.2, rotY: 0.7 },
    { x: 24.5, z: -21.5, scale: 1.2, rotY: 2.1 },
    // 4 outer mega-warehouse corners behind watchtowers (±38, ±38)
    { x: -43.2, z: -43.2, scale: 1.3, rotY: 0.2 },
    { x: 43.2, z: -43.2, scale: 1.3, rotY: 1.9 },
    { x: -43.2, z: 43.2, scale: 1.3, rotY: 2.6 },
    { x: 43.2, z: 43.2, scale: 1.3, rotY: 0.8 },
  ];

  const snowmen: ChristmasSnowmanSpec[] = [
    // Visible from Alpha spawn (0, 24) — completely clear of (-7,18) pot, (-13,18) tire & (-6,21) crate
    { x: -9.6, z: 15.6, scale: 1.0, rotY: faceToward(-9.6, 15.6, 0, 24) },
    { x: 8.6, z: 17.6, scale: 0.98, rotY: faceToward(8.6, 17.6, 0, 24) },
    // Symmetrical Bravo side
    { x: -8.6, z: -17.6, scale: 0.98, rotY: faceToward(-8.6, -17.6, 0, -24) },
    { x: 9.6, z: -15.6, scale: 1.0, rotY: faceToward(9.6, -15.6, 0, -24) },
    // Outer courtyard flanks
    { x: -25.5, z: -14.5, scale: 1.05, rotY: faceToward(-25.5, -14.5, 0, 0) },
    { x: 25.5, z: 14.5, scale: 1.05, rotY: faceToward(25.5, 14.5, 0, 0) },
  ];

  const snowPatches: ChristmasSnowPatchSpec[] = [
    { x: -4.2, z: 22.8, rx: 3.1, rz: 2.2, rotY: 0.3 },
    { x: 5.5, z: 22.5, rx: 3.4, rz: 2.5, rotY: -0.4 },
    { x: 0.4, z: 15.6, rx: 3.8, rz: 2.4, rotY: 0.15 },
    { x: -12.8, z: 22.8, rx: 3.2, rz: 2.6, rotY: 0.6 },
    { x: 12.8, z: 20.5, rx: 3.3, rz: 2.6, rotY: -0.6 },
    { x: -9.6, z: 15.6, rx: 2.6, rz: 2.2, rotY: 0.2 },
    { x: 8.6, z: 17.6, rx: 2.6, rz: 2.2, rotY: -0.4 },
    { x: -15.2, z: 2.5, rx: 3.0, rz: 2.5, rotY: 0.5 },
    { x: 15.2, z: -2.5, rx: 3.0, rz: 2.5, rotY: -0.5 },
    { x: -0.5, z: -15.8, rx: 3.8, rz: 2.4, rotY: -0.2 },
    { x: -12.8, z: -20.5, rx: 3.3, rz: 2.6, rotY: 0.6 },
    { x: 12.8, z: -22.8, rx: 3.2, rz: 2.6, rotY: -0.6 },
    { x: -24.5, z: 21.5, rx: 3.6, rz: 3.0, rotY: 0.4 },
    { x: 24.5, z: -21.5, rx: 3.6, rz: 3.0, rotY: 1.2 },
    { x: -34.0, z: 18.0, rx: 4.4, rz: 3.1, rotY: 0.3 },
    { x: 34.0, z: -18.0, rx: 4.4, rz: 3.1, rotY: -0.3 },
    { x: -42.5, z: -42.5, rx: 4.4, rz: 4.2, rotY: 0.4 },
    { x: 42.5, z: -42.5, rx: 4.4, rz: 4.2, rotY: -0.4 },
    { x: -42.5, z: 42.5, rx: 4.4, rz: 4.2, rotY: 0.7 },
    { x: 42.5, z: 42.5, rx: 4.4, rz: 4.2, rotY: -0.7 },
  ];

  const snowCaps: ChristmasSnowCapSpec[] = [
    { x: 0, z: 0, w: 3.25, topY: 1.15, d: 3.25, thickness: 0.06 },
    { x: 0, z: -10, w: 6.58, topY: 2.8, d: 2.28 },
    { x: 0, z: 10, w: 6.58, topY: 2.8, d: 2.28 },
    { x: -10, z: 0, w: 2.28, topY: 2.8, d: 6.58 },
    { x: 10, z: 0, w: 2.28, topY: 2.8, d: 6.58 },
    { x: -14, z: -14, w: 3.68, topY: 3.8, d: 3.68 },
    { x: 14, z: -14, w: 3.68, topY: 3.8, d: 3.68 },
    { x: -14, z: 14, w: 3.68, topY: 3.8, d: 3.68 },
    { x: 14, z: 14, w: 3.68, topY: 3.8, d: 3.68 },
    { x: -20, z: -6, w: 4.58, topY: 2.4, d: 2.48 },
    { x: 20, z: 6, w: 4.58, topY: 2.4, d: 2.48 },
    { x: -6, z: 21, w: 2.48, topY: 2.4, d: 4.58 },
    { x: 6, z: -21, w: 2.48, topY: 2.4, d: 4.58 },
    { x: -6, z: -5, w: 1.86, topY: 1.1, d: 1.86, thickness: 0.06 },
    { x: 6, z: 5, w: 1.86, topY: 1.1, d: 1.86 },
    { x: -19, z: 17, w: 2.28, topY: 1.2, d: 2.28 },
    { x: 19, z: -17, w: 2.28, topY: 1.2, d: 2.28 },
    { x: -32, z: -28, w: 7.58, topY: 3.6, d: 3.28 },
    { x: 32, z: 28, w: 7.58, topY: 3.6, d: 3.28 },
    { x: -28, z: 32, w: 3.28, topY: 3.6, d: 7.58 },
    { x: 28, z: -32, w: 3.28, topY: 3.6, d: 7.58 },
    { x: 0, z: -34, w: 9.08, topY: 3.0, d: 2.68 },
    { x: 0, z: 34, w: 9.08, topY: 3.0, d: 2.68 },
    { x: -34, z: 0, w: 2.68, topY: 3.0, d: 9.08 },
    { x: 34, z: 0, w: 2.68, topY: 3.0, d: 9.08 },
    { x: -38, z: -38, w: 4.88, topY: 4.2, d: 4.88 },
    { x: 38, z: -38, w: 4.88, topY: 4.2, d: 4.88 },
    { x: -38, z: 38, w: 4.88, topY: 4.2, d: 4.88 },
    { x: 38, z: 38, w: 4.88, topY: 4.2, d: 4.88 },
  ];

  const lightStrands: ChristmasLightStrandSpec[] = [
    { ax: -26, ay: 5.5, az: 16, bx: 0, by: 5.5, bz: 16, count: 14, sag: 0.7 },
    { ax: 0, ay: 5.5, az: 16, bx: 26, by: 5.5, bz: 16, count: 14, sag: 0.7 },
    { ax: -26, ay: 5.5, az: 0, bx: 0, by: 5.5, bz: 0, count: 14, sag: 0.75 },
    { ax: 0, ay: 5.5, az: 0, bx: 26, by: 5.5, bz: 0, count: 14, sag: 0.75 },
    { ax: -26, ay: 5.5, az: -16, bx: 0, by: 5.5, bz: -16, count: 14, sag: 0.7 },
    { ax: 0, ay: 5.5, az: -16, bx: 26, by: 5.5, bz: -16, count: 14, sag: 0.7 },
    { ax: -14, ay: 3.7, az: 14, bx: 14, by: 3.7, bz: 14, count: 15, sag: 0.85 },
    { ax: -14, ay: 3.7, az: -14, bx: 14, by: 3.7, bz: -14, count: 15, sag: 0.85 },
    { ax: -14, ay: 3.7, az: -14, bx: -14, by: 3.7, bz: 14, count: 15, sag: 0.85 },
    { ax: 14, ay: 3.7, az: -14, bx: 14, by: 3.7, bz: 14, count: 15, sag: 0.85 },
    { ax: -3.2, ay: 2.86, az: 11.15, bx: 3.2, by: 2.86, bz: 11.15, count: 8, sag: 0.14 },
    { ax: -3.2, ay: 2.86, az: -11.15, bx: 3.2, by: 2.86, bz: -11.15, count: 8, sag: 0.14 },
    { ax: -36, ay: 4.5, az: -47.0, bx: 36, by: 4.5, bz: -47.0, count: 22, sag: 0.55 },
    { ax: -36, ay: 4.5, az: 47.0, bx: 36, by: 4.5, bz: 47.0, count: 22, sag: 0.55 },
    { ax: -47.0, ay: 4.5, az: -36, bx: -47.0, by: 4.5, bz: 36, count: 22, sag: 0.55 },
    { ax: 47.0, ay: 4.5, az: -36, bx: 47.0, by: 4.5, bz: 36, count: 22, sag: 0.55 },
  ];

  return {
    mapId: 'warehouse',
    arenaHalf: 48,
    trees,
    snowmen,
    snowPatches,
    snowCaps,
    lightStrands,
    winterEnv: {
      backgroundHex: 0x16273d,
      fogHex: 0x16273d,
      hemiSkyHex: 0xe6f4ff,
      hemiGroundHex: 0x3b5570,
      dirLightHex: 0xf4f9ff,
      floorTintHex: 0xf4f9ff,
      floorEmissiveHex: 0x1b2d42,
      floorEmissiveIntensity: 0.18,
    },
  };
}

function makeDocksLayout(): ChristmasMapLayoutSpec {
  const trees: ChristmasPineTreeSpec[] = [
    // Front-left & front-right of Alpha spawn (0, 24) — clear of containers, (-15,8)/(-7,18) pots & tires
    { x: -17.8, z: 13.5, scale: 1.12, rotY: 0.5 },
    { x: 14.8, z: 15.2, scale: 1.14, rotY: 1.8 },
    // Symmetrical Bravo side
    { x: -14.8, z: -15.2, scale: 1.14, rotY: 2.5 },
    { x: 17.8, z: -13.5, scale: 1.12, rotY: 0.8 },
    // Outer dockside lanes
    { x: -24.8, z: 19.2, scale: 1.22, rotY: 1.3 },
    { x: 24.8, z: -19.2, scale: 1.22, rotY: 2.9 },
    // 4 harbor perimeter corners
    { x: -42.5, z: -42.5, scale: 1.34, rotY: 0.3 },
    { x: 42.5, z: -42.5, scale: 1.34, rotY: 1.6 },
    { x: -42.5, z: 42.5, scale: 1.34, rotY: 2.2 },
    { x: 42.5, z: 42.5, scale: 1.34, rotY: 0.9 },
  ];

  const snowmen: ChristmasSnowmanSpec[] = [
    // Flanking south container (0, 19) right in view of spawn (0, 24), clear of (-7,18) pot
    { x: -5.2, z: 21.4, scale: 1.0, rotY: faceToward(-5.2, 21.4, 0, 24) },
    { x: 5.4, z: 20.4, scale: 0.98, rotY: faceToward(5.4, 20.4, 0, 24) },
    // Flanking north container (0, -19) for Bravo spawn
    { x: -5.4, z: -20.4, scale: 0.98, rotY: faceToward(-5.4, -20.4, 0, -24) },
    { x: 5.2, z: -21.4, scale: 1.0, rotY: faceToward(5.2, -21.4, 0, -24) },
    // Mid-dock flanks near gantry crane legs
    { x: -23.0, z: 9.5, scale: 1.04, rotY: faceToward(-23.0, 9.5, 0, 0) },
    { x: 23.0, z: -9.5, scale: 1.04, rotY: faceToward(23.0, -9.5, 0, 0) },
  ];

  const snowPatches: ChristmasSnowPatchSpec[] = [
    { x: -5.2, z: 21.4, rx: 3.3, rz: 2.4, rotY: 0.25 },
    { x: 5.4, z: 20.4, rx: 3.3, rz: 2.4, rotY: -0.35 },
    { x: 0.0, z: 14.5, rx: 4.0, rz: 2.6, rotY: 0.1 },
    { x: -17.8, z: 13.5, rx: 3.3, rz: 2.8, rotY: 0.6 },
    { x: 14.8, z: 15.2, rx: 3.3, rz: 2.8, rotY: -0.5 },
    { x: -14.8, z: -15.2, rx: 3.3, rz: 2.8, rotY: 0.7 },
    { x: 17.8, z: -13.5, rx: 3.3, rz: 2.8, rotY: -0.7 },
    { x: 0.0, z: -14.5, rx: 4.0, rz: 2.6, rotY: -0.15 },
    { x: -5.4, z: -20.4, rx: 3.3, rz: 2.4, rotY: 0.35 },
    { x: 5.2, z: -21.4, rx: 3.3, rz: 2.4, rotY: -0.25 },
    { x: -12.0, z: 2.0, rx: 3.6, rz: 2.5, rotY: 0.5 },
    { x: 12.0, z: -2.0, rx: 3.6, rz: 2.5, rotY: -0.5 },
    { x: -24.8, z: 19.2, rx: 4.0, rz: 3.2, rotY: 0.4 },
    { x: 24.8, z: -19.2, rx: 4.0, rz: 3.2, rotY: -0.4 },
    { x: -36.0, z: 15.0, rx: 4.5, rz: 3.4, rotY: 0.3 },
    { x: 36.0, z: -15.0, rx: 4.5, rz: 3.4, rotY: -0.3 },
    { x: -42.0, z: -42.0, rx: 4.6, rz: 4.2, rotY: 0.4 },
    { x: 42.0, z: -42.0, rx: 4.6, rz: 4.2, rotY: -0.4 },
    { x: -42.0, z: 42.0, rx: 4.6, rz: 4.2, rotY: 0.6 },
    { x: 42.0, z: 42.0, rx: 4.6, rz: 4.2, rotY: -0.6 },
  ];

  const snowCaps: ChristmasSnowCapSpec[] = [
    { x: -9, z: -8, w: 3.1, topY: 6.0, d: 8.3 },
    { x: 9, z: 8, w: 3.1, topY: 6.0, d: 8.3 },
    { x: 11, z: -11, w: 8.1, topY: 3.2, d: 3.3 },
    { x: -11, z: 11, w: 8.1, topY: 3.2, d: 3.3 },
    { x: 0, z: 0, w: 4.68, topY: 0.95, d: 4.68, thickness: 0.08 },
    { x: -18, z: 0, w: 3.08, topY: 2.5, d: 5.58 },
    { x: 18, z: 0, w: 3.08, topY: 2.5, d: 5.58 },
    { x: 0, z: -19, w: 5.58, topY: 2.5, d: 2.88 },
    { x: 0, z: 19, w: 5.58, topY: 2.5, d: 2.88 },
    { x: -30, z: -24, w: 3.48, topY: 3.4, d: 10.08 },
    { x: 30, z: 24, w: 3.48, topY: 3.4, d: 10.08 },
    { x: -24, z: 30, w: 10.08, topY: 3.4, d: 3.48 },
    { x: 24, z: -30, w: 10.08, topY: 3.4, d: 3.48 },
    { x: 0, z: -34, w: 8.58, topY: 3.2, d: 3.28 },
    { x: 0, z: 34, w: 8.58, topY: 3.2, d: 3.28 },
    { x: -34, z: 0, w: 3.28, topY: 3.2, d: 8.58 },
    { x: 34, z: 0, w: 3.28, topY: 3.2, d: 8.58 },
    { x: 0, z: 0, w: 46.1, topY: 9.1, d: 1.48 },
  ];

  const lightStrands: ChristmasLightStrandSpec[] = [
    { ax: -22, ay: 7.9, az: 0.78, bx: 0, by: 7.9, bz: 0.78, count: 16, sag: 0.9 },
    { ax: 0, ay: 7.9, az: 0.78, bx: 22, by: 7.9, bz: 0.78, count: 16, sag: 0.9 },
    { ax: -22, ay: 7.9, az: -0.78, bx: 0, by: 7.9, bz: -0.78, count: 16, sag: 0.9 },
    { ax: 0, ay: 7.9, az: -0.78, bx: 22, by: 7.9, bz: -0.78, count: 16, sag: 0.9 },
    { ax: -2.75, ay: 2.58, az: 20.45, bx: 2.75, by: 2.58, bz: 20.45, count: 8, sag: 0.12 },
    { ax: -2.75, ay: 2.58, az: -20.45, bx: 2.75, by: 2.58, bz: -20.45, count: 8, sag: 0.12 },
    { ax: -15.0, ay: 3.28, az: 12.65, bx: -7.0, by: 3.28, bz: 12.65, count: 10, sag: 0.16 },
    { ax: 7.0, ay: 3.28, az: -12.65, bx: 15.0, by: 3.28, bz: -12.65, count: 10, sag: 0.16 },
    { ax: 7.45, ay: 6.06, az: 3.9, bx: 7.45, by: 6.06, bz: 12.1, count: 10, sag: 0.16 },
    { ax: -7.45, ay: 6.06, az: -12.1, bx: -7.45, by: 6.06, bz: -3.9, count: 10, sag: 0.16 },
    { ax: -11, ay: 3.3, az: 11, bx: 9, by: 5.9, bz: 8, count: 14, sag: 0.8 },
    { ax: -9, ay: 5.9, az: -8, bx: 11, by: 3.3, bz: -11, count: 14, sag: 0.8 },
    { ax: -36, ay: 4.5, az: -47.0, bx: 36, by: 4.5, bz: -47.0, count: 22, sag: 0.55 },
    { ax: -36, ay: 4.5, az: 47.0, bx: 36, by: 4.5, bz: 47.0, count: 22, sag: 0.55 },
    { ax: -47.0, ay: 4.5, az: -36, bx: -47.0, by: 4.5, bz: 36, count: 22, sag: 0.55 },
    { ax: 47.0, ay: 4.5, az: -36, bx: 47.0, by: 4.5, bz: 36, count: 22, sag: 0.55 },
  ];

  return {
    mapId: 'docks',
    arenaHalf: 48,
    trees,
    snowmen,
    snowPatches,
    snowCaps,
    lightStrands,
    winterEnv: {
      backgroundHex: 0x0e223b,
      fogHex: 0x0e223b,
      hemiSkyHex: 0xbfe8ff,
      hemiGroundHex: 0x294461,
      dirLightHex: 0xebf6ff,
      floorTintHex: 0xe6f2ff,
      floorEmissiveHex: 0x1b3048,
      floorEmissiveIntensity: 0.22,
    },
  };
}

function makeOutpostLayout(): ChristmasMapLayoutSpec {
  const trees: ChristmasPineTreeSpec[] = [
    // Open courtyard flanks visible from Alpha spawn (0, 24), strictly clear of (-7.5,19) pot & (-12,19) tire
    { x: -10.8, z: 23.0, scale: 1.1, rotY: 0.4 },
    { x: 11.5, z: 20.8, scale: 1.12, rotY: 1.7 },
    // Symmetrical Bravo side
    { x: -11.5, z: -20.8, scale: 1.12, rotY: 2.3 },
    { x: 10.8, z: -23.0, scale: 1.1, rotY: 0.8 },
    // Behind watchtowers (open flat desert courtyard)
    { x: -24.0, z: -14.0, scale: 1.22, rotY: 1.2 },
    { x: 24.0, z: 14.0, scale: 1.22, rotY: 2.7 },
    // 4 outer fortress corners
    { x: -42.5, z: -42.5, scale: 1.34, rotY: 0.2 },
    { x: 42.5, z: -42.5, scale: 1.34, rotY: 1.9 },
    { x: -42.5, z: 42.5, scale: 1.34, rotY: 2.6 },
    { x: 42.5, z: 42.5, scale: 1.34, rotY: 0.6 },
  ];

  const snowmen: ChristmasSnowmanSpec[] = [
    // Flanking south HESCO barrier (0, 16) in view from spawn (0, 24), clear of pots & palms
    { x: -4.8, z: 17.8, scale: 1.0, rotY: faceToward(-4.8, 17.8, 0, 24) },
    { x: 6.8, z: 18.8, scale: 0.98, rotY: faceToward(6.8, 18.8, 0, 24) },
    // Symmetrical Bravo side
    { x: -6.8, z: -18.8, scale: 0.98, rotY: faceToward(-6.8, -18.8, 0, -24) },
    { x: 4.8, z: -17.8, scale: 1.0, rotY: faceToward(4.8, -17.8, 0, -24) },
    // Outer courtyard sectors (clear of palms & spawns)
    { x: -25.5, z: 16.5, scale: 1.05, rotY: faceToward(-25.5, 16.5, 0, 0) },
    { x: 25.5, z: -16.5, scale: 1.05, rotY: faceToward(25.5, -16.5, 0, 0) },
  ];

  const snowPatches: ChristmasSnowPatchSpec[] = [
    { x: -4.8, z: 21.0, rx: 3.5, rz: 2.5, rotY: 0.2 },
    { x: 5.5, z: 21.2, rx: 3.5, rz: 2.5, rotY: -0.3 },
    { x: 0.0, z: 12.2, rx: 3.7, rz: 2.4, rotY: 0.1 },
    { x: -10.8, z: 23.0, rx: 3.3, rz: 2.8, rotY: 0.5 },
    { x: 11.5, z: 20.8, rx: 3.3, rz: 2.8, rotY: -0.6 },
    { x: -11.5, z: -20.8, rx: 3.3, rz: 2.8, rotY: 0.6 },
    { x: 10.8, z: -23.0, rx: 3.3, rz: 2.8, rotY: -0.5 },
    { x: 0.0, z: -12.2, rx: 3.7, rz: 2.4, rotY: -0.1 },
    { x: -5.5, z: -21.2, rx: 3.5, rz: 2.5, rotY: 0.3 },
    { x: 4.8, z: -21.0, rx: 3.5, rz: 2.5, rotY: -0.2 },
    { x: -13.0, z: 1.2, rx: 3.4, rz: 2.6, rotY: 0.4 },
    { x: 13.0, z: -1.2, rx: 3.4, rz: 2.6, rotY: -0.4 },
    { x: -24.0, z: -14.0, rx: 3.8, rz: 3.0, rotY: 0.7 },
    { x: 24.0, z: 14.0, rx: 3.8, rz: 3.0, rotY: -0.7 },
    { x: -25.5, z: 16.5, rx: 3.8, rz: 3.0, rotY: 0.4 },
    { x: 25.5, z: -16.5, rx: 3.8, rz: 3.0, rotY: -0.4 },
    { x: -42.0, z: -42.0, rx: 4.5, rz: 4.2, rotY: 0.5 },
    { x: 42.0, z: -42.0, rx: 4.5, rz: 4.2, rotY: -0.5 },
    { x: -42.0, z: 42.0, rx: 4.5, rz: 4.2, rotY: 0.7 },
    { x: 42.0, z: 42.0, rx: 4.5, rz: 4.2, rotY: -0.7 },
  ];

  const snowCaps: ChristmasSnowCapSpec[] = [
    { x: 0, z: 0, w: 6.48, topY: 3.9, d: 6.48 },
    { x: 0, z: 0, w: 4.28, topY: 4.5, d: 4.28 },
    { x: -9.5, z: -10, w: 6.88, topY: 3.2, d: 1.68 },
    { x: 9.5, z: 10, w: 6.88, topY: 3.2, d: 1.68 },
    { x: -10, z: 9.5, w: 1.68, topY: 3.2, d: 6.88 },
    { x: 10, z: -9.5, w: 1.68, topY: 3.2, d: 6.88 },
    { x: -9.5, z: -6.2, w: 6.48, topY: 3.55, d: 3.28 },
    { x: 9.5, z: 6.2, w: 6.48, topY: 3.55, d: 3.28 },
    { x: -6.2, z: 9.5, w: 3.28, topY: 3.55, d: 6.48 },
    { x: 6.2, z: -9.5, w: 3.28, topY: 3.55, d: 6.48 },
    { x: -18, z: -18, w: 5.26, topY: 1.55, d: 5.26, thickness: 0.07 },
    { x: 18, z: 18, w: 5.26, topY: 1.55, d: 5.26, thickness: 0.07 },
    { x: -17, z: 16, w: 4.28, topY: 2.2, d: 1.88 },
    { x: 17, z: -16, w: 4.28, topY: 2.2, d: 1.88 },
    { x: 0, z: -16, w: 4.88, topY: 2.3, d: 1.58 },
    { x: 0, z: 16, w: 4.88, topY: 2.3, d: 1.58 },
    { x: -18, z: 0, w: 1.58, topY: 2.3, d: 4.88 },
    { x: 18, z: 0, w: 1.58, topY: 2.3, d: 4.88 },
    { x: 0, z: -33, w: 9.58, topY: 3.2, d: 2.28 },
    { x: 0, z: 33, w: 9.58, topY: 3.2, d: 2.28 },
    { x: -33, z: 0, w: 2.28, topY: 3.2, d: 9.58 },
    { x: 33, z: 0, w: 2.28, topY: 3.2, d: 9.58 },
    { x: -32, z: -32, w: 5.68, topY: 2.6, d: 5.68 },
    { x: 32, z: 32, w: 5.68, topY: 2.6, d: 5.68 },
    { x: -32, z: 32, w: 5.68, topY: 2.6, d: 5.68 },
    { x: 32, z: -32, w: 5.68, topY: 2.6, d: 5.68 },
  ];

  const lightStrands: ChristmasLightStrandSpec[] = [
    { ax: -3.25, ay: 3.65, az: 3.25, bx: 3.25, by: 3.65, bz: 3.25, count: 9, sag: 0.16 },
    { ax: -3.25, ay: 3.65, az: -3.25, bx: 3.25, by: 3.65, bz: -3.25, count: 9, sag: 0.16 },
    { ax: -3.25, ay: 3.65, az: -3.25, bx: -3.25, by: 3.65, bz: 3.25, count: 9, sag: 0.16 },
    { ax: 3.25, ay: 3.65, az: -3.25, bx: 3.25, by: 3.65, bz: 3.25, count: 9, sag: 0.16 },
    { ax: -3.2, ay: 3.8, az: 3.2, bx: -9.5, by: 3.5, bz: 9.5, count: 10, sag: 0.5 },
    { ax: 3.2, ay: 3.8, az: 3.2, bx: 9.5, by: 3.5, bz: 9.5, count: 10, sag: 0.5 },
    { ax: -3.2, ay: 3.8, az: -3.2, bx: -9.5, by: 3.5, bz: -9.5, count: 10, sag: 0.5 },
    { ax: 3.2, ay: 3.8, az: -3.2, bx: 9.5, by: 3.5, bz: -9.5, count: 10, sag: 0.5 },
    { ax: -12.6, ay: 3.45, az: 10.4, bx: -6.2, by: 3.45, bz: 12.7, count: 9, sag: 0.2 },
    { ax: 6.2, ay: 3.45, az: 10.9, bx: 12.8, by: 3.45, bz: 10.9, count: 9, sag: 0.18 },
    { ax: -12.8, ay: 3.45, az: -10.9, bx: -6.2, by: 3.45, bz: -10.9, count: 9, sag: 0.18 },
    { ax: -2.4, ay: 2.38, az: 16.8, bx: 2.4, by: 2.38, bz: 16.8, count: 7, sag: 0.12 },
    { ax: -2.4, ay: 2.38, az: -16.8, bx: 2.4, by: 2.38, bz: -16.8, count: 7, sag: 0.12 },
    { ax: -36, ay: 4.5, az: -47.0, bx: 36, by: 4.5, bz: -47.0, count: 22, sag: 0.55 },
    { ax: -36, ay: 4.5, az: 47.0, bx: 36, by: 4.5, bz: 47.0, count: 22, sag: 0.55 },
    { ax: -47.0, ay: 4.5, az: -36, bx: -47.0, by: 4.5, bz: 36, count: 22, sag: 0.55 },
    { ax: 47.0, ay: 4.5, az: -36, bx: 47.0, by: 4.5, bz: 36, count: 22, sag: 0.55 },
  ];

  return {
    mapId: 'outpost',
    arenaHalf: 48,
    trees,
    snowmen,
    snowPatches,
    snowCaps,
    lightStrands,
    winterEnv: {
      backgroundHex: 0x89a9c7,
      fogHex: 0x86a5c2,
      hemiSkyHex: 0xeef7ff,
      hemiGroundHex: 0x627d96,
      dirLightHex: 0xf6fbff,
      floorTintHex: 0xf1f7fe,
      floorEmissiveHex: 0x24384e,
      floorEmissiveIntensity: 0.16,
    },
  };
}

function makeDuelLayout(): ChristmasMapLayoutSpec {
  const trees: ChristmasPineTreeSpec[] = [
    { x: -16.2, z: -16.2, scale: 0.86, rotY: 0.4 },
    { x: 16.2, z: -16.2, scale: 0.86, rotY: 1.9 },
    { x: -16.2, z: 16.2, scale: 0.86, rotY: 2.5 },
    { x: 16.2, z: 16.2, scale: 0.86, rotY: 1.0 },
    { x: -16.4, z: 0.0, scale: 0.82, rotY: 0.7 },
    { x: 16.4, z: 0.0, scale: 0.82, rotY: 2.4 },
  ];

  const snowmen: ChristmasSnowmanSpec[] = [
    { x: -13.4, z: -16.6, scale: 0.86, rotY: faceToward(-13.4, -16.6, 0, 0) },
    { x: 13.4, z: -16.6, scale: 0.86, rotY: faceToward(13.4, -16.6, 0, 0) },
    { x: -13.4, z: 16.6, scale: 0.86, rotY: faceToward(-13.4, 16.6, 0, 0) },
    { x: 13.4, z: 16.6, scale: 0.86, rotY: faceToward(13.4, 16.6, 0, 0) },
  ];

  const snowPatches: ChristmasSnowPatchSpec[] = [
    { x: -15.4, z: -15.4, rx: 3.1, rz: 2.9, rotY: 0.4 },
    { x: 15.4, z: -15.4, rx: 3.1, rz: 2.9, rotY: -0.4 },
    { x: -15.4, z: 15.4, rx: 3.1, rz: 2.9, rotY: -0.4 },
    { x: 15.4, z: 15.4, rx: 3.1, rz: 2.9, rotY: 0.4 },
    { x: -16.2, z: 0.0, rx: 2.2, rz: 3.4, rotY: 0.1 },
    { x: 16.2, z: 0.0, rx: 2.2, rz: 3.4, rotY: -0.1 },
    { x: -7.5, z: 14.2, rx: 2.8, rz: 2.0, rotY: 0.3 },
    { x: 7.5, z: 14.2, rx: 2.8, rz: 2.0, rotY: -0.3 },
    { x: -7.5, z: -14.2, rx: 2.8, rz: 2.0, rotY: -0.3 },
    { x: 7.5, z: -14.2, rx: 2.8, rz: 2.0, rotY: 0.3 },
    { x: -4.2, z: 7.6, rx: 2.4, rz: 1.8, rotY: 0.5 },
    { x: 4.2, z: 7.6, rx: 2.4, rz: 1.8, rotY: -0.5 },
    { x: -4.2, z: -7.6, rx: 2.4, rz: 1.8, rotY: -0.5 },
    { x: 4.2, z: -7.6, rx: 2.4, rz: 1.8, rotY: 0.5 },
  ];

  const snowCaps: ChristmasSnowCapSpec[] = [
    { x: 0, z: 0, w: 3.48, topY: 1.08, d: 2.28, thickness: 0.09 },
    { x: -7.8, z: 0, w: 2.28, topY: 2.5, d: 5.08 },
    { x: 7.8, z: 0, w: 2.28, topY: 2.5, d: 5.08 },
    { x: -4.6, z: 5.8, w: 2.88, topY: 2.0, d: 1.68 },
    { x: 4.6, z: 5.8, w: 2.88, topY: 2.0, d: 1.68 },
    { x: -4.6, z: -5.8, w: 2.88, topY: 2.0, d: 1.68 },
    { x: 4.6, z: -5.8, w: 2.88, topY: 2.0, d: 1.68 },
    { x: 0, z: 10.4, w: 3.26, topY: 1.02, d: 1.06, thickness: 0.08 },
    { x: 0, z: -10.4, w: 3.26, topY: 1.02, d: 1.06, thickness: 0.08 },
    { x: -6.0, z: 10.8, w: 2.48, topY: 2.15, d: 1.28 },
    { x: 6.0, z: 10.8, w: 2.48, topY: 2.15, d: 1.28 },
    { x: -6.0, z: -10.8, w: 2.48, topY: 2.15, d: 1.28 },
    { x: 6.0, z: -10.8, w: 2.48, topY: 2.15, d: 1.28 },
    { x: -13.2, z: 6.2, w: 2.28, topY: 1.2, d: 3.08 },
    { x: 13.2, z: 6.2, w: 2.28, topY: 1.2, d: 3.08 },
    { x: -13.2, z: -6.2, w: 2.28, topY: 1.2, d: 3.08 },
    { x: 13.2, z: -6.2, w: 2.28, topY: 1.2, d: 3.08 },
  ];

  const lightStrands: ChristmasLightStrandSpec[] = [
    { ax: -17.8, ay: 5.25, az: -9, bx: 17.8, by: 5.25, bz: -9, count: 18, sag: 0.55 },
    { ax: -17.8, ay: 5.25, az: 0, bx: 17.8, by: 5.25, bz: 0, count: 18, sag: 0.55 },
    { ax: -17.8, ay: 5.25, az: 9, bx: 17.8, by: 5.25, bz: 9, count: 18, sag: 0.55 },
    { ax: -17.8, ay: 4.3, az: -18.2, bx: 17.8, by: 4.3, bz: -18.2, count: 18, sag: 0.45 },
    { ax: -17.8, ay: 4.3, az: 18.2, bx: 17.8, by: 4.3, bz: 18.2, count: 18, sag: 0.45 },
    { ax: -18.2, ay: 4.3, az: -17.8, bx: -18.2, by: 4.3, bz: 17.8, count: 18, sag: 0.45 },
    { ax: 18.2, ay: 4.3, az: -17.8, bx: 18.2, by: 4.3, bz: 17.8, count: 18, sag: 0.45 },
    { ax: -7.8, ay: 2.58, az: -2.4, bx: -7.8, by: 2.58, bz: 2.4, count: 6, sag: 0.1 },
    { ax: 7.8, ay: 2.58, az: -2.4, bx: 7.8, by: 2.58, bz: 2.4, count: 6, sag: 0.1 },
  ];

  return {
    mapId: 'duel',
    arenaHalf: 19,
    trees,
    snowmen,
    snowPatches,
    snowCaps,
    lightStrands,
    winterEnv: {
      backgroundHex: 0x132338,
      fogHex: 0x132338,
      hemiSkyHex: 0xe2f2ff,
      hemiGroundHex: 0x334d68,
      dirLightHex: 0xf6fbff,
      floorTintHex: 0xf0f7ff,
      floorEmissiveHex: 0x1a2c40,
      floorEmissiveIntensity: 0.18,
    },
  };
}

const CACHED_LAYOUTS: Record<MapId, ChristmasMapLayoutSpec> = {
  warehouse: makeWarehouseLayout(),
  docks: makeDocksLayout(),
  outpost: makeOutpostLayout(),
  duel: makeDuelLayout(),
};

/** Returns the deterministic static Christmas 3D layout for any of the 4 maps. */
export function getChristmasMapLayout(mapId: MapId): ChristmasMapLayoutSpec {
  return CACHED_LAYOUTS[mapId] ?? CACHED_LAYOUTS.warehouse;
}

/** Build an exact AABB collider for a Christmas pine tree (matches trunk + lower bough footprint). */
export function makeChristmasTreeCollider(tree: ChristmasPineTreeSpec): WallCollider {
  const half = 0.85 * tree.scale;
  return {
    x: tree.x,
    z: tree.z,
    w: half * 2,
    d: half * 2,
    height: 4.0 * tree.scale,
    minX: tree.x - half,
    maxX: tree.x + half,
    minZ: tree.z - half,
    maxZ: tree.z + half,
  };
}

/** Build an exact AABB collider for a Christmas snowman (matches lower snowball footprint). */
export function makeChristmasSnowmanCollider(sm: ChristmasSnowmanSpec): WallCollider {
  const half = 0.62 * sm.scale;
  return {
    x: sm.x,
    z: sm.z,
    w: half * 2,
    d: half * 2,
    height: 2.35 * sm.scale,
    minX: sm.x - half,
    maxX: sm.x + half,
    minZ: sm.z - half,
    maxZ: sm.z + half,
  };
}

function freezeChristmasStatic(obj: THREE.Object3D): void {
  obj.castShadow = false;
  obj.receiveShadow = false;
  obj.updateMatrix();
  obj.matrixAutoUpdate = false;
}

interface SavedStandardMaterialState {
  readonly material: THREE.MeshStandardMaterial;
  readonly colorHex: number;
  readonly emissiveHex: number;
  readonly emissiveIntensity: number;
}

interface InteractiveTreeState {
  readonly id: number;
  readonly group: THREE.Group;
  readonly hitMesh: THREE.Mesh;
  readonly collider: WallCollider;
  readonly baseRotY: number;
  swayTimer: number;
  swayDuration: number;
  swayDirX: number;
  swayDirZ: number;
}

interface InteractiveSnowmanState {
  readonly id: number;
  readonly spec: ChristmasSnowmanSpec;
  readonly group: THREE.Group;
  readonly hitMesh: THREE.Mesh;
  readonly collider: WallCollider;
  hp: number;
  alive: boolean;
  shakeTimer: number;
  shakeDuration: number;
  shakeDirX: number;
  shakeDirZ: number;
}

interface PooledParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  vrx: number;
  vry: number;
  gravity: number;
  drag: number;
  size: number;
  life: number;
  maxLife: number;
  bounceFloor: boolean;
}

const ZERO_SCALE_MATRIX = new THREE.Matrix4().makeScale(0, 0, 0);

/**
 * Builds and mounts the interactive, 60fps-optimized 3D Christmas decor onto `parent`.
 * Registers real colliders & shootable meshes when `targets.wallColliders` / `targets.shootableEnvironment`
 * are supplied, and cleanly unregisters & disposes everything on `dispose()`.
 */
export function createChristmasMapDecor3d(
  parent: THREE.Object3D,
  mapId: MapId,
  targets?: ChristmasMapVisualTargets
): ChristmasMapDecorHandle {
  const layout = getChristmasMapLayout(mapId);
  const group = new THREE.Group();
  group.name = `christmas-map-decor-${mapId}`;

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const instancedMeshes: THREE.InstancedMesh[] = [];
  const registeredColliders: WallCollider[] = [];
  const registeredShootables: THREE.Object3D[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };
  const finalizeInstanced = (inst: THREE.InstancedMesh, name: string): THREE.InstancedMesh => {
    inst.name = name;
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
    inst.frustumCulled = false;
    freezeChristmasStatic(inst);
    group.add(inst);
    instancedMeshes.push(inst);
    return inst;
  };

  // --- Shared low-cost Christmas materials ---
  const snowCapMat = trackMat(
    new THREE.MeshLambertMaterial({
      color: 0xeef7ff,
      emissive: 0x1c344d,
      emissiveIntensity: 0.24,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  // Soft ice-tinted white for ground snowdrifts (anti-Z-fighting polygonOffset + elevated Y)
  const snowDriftMat = trackMat(
    new THREE.MeshLambertMaterial({
      color: 0xe5f2ff,
      emissive: 0x1a314a,
      emissiveIntensity: 0.24,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  // Single vertex-colored material shared by all pine trees and snowmen
  const vertexPropMat = trackMat(
    new THREE.MeshLambertMaterial({
      vertexColors: true,
      emissive: 0x142433,
      emissiveIntensity: 0.2,
    })
  );
  // Emissive golden star material (blazingly bright across Low, High, Ultra, UltraMax & ProMax!)
  const starEmissiveMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffe866,
      emissive: 0xffc800,
      emissiveIntensity: 2.8,
      roughness: 0.12,
      metalness: 0.1,
      toneMapped: false,
      fog: false,
    })
  );
  // Unlit HDR vertex-colored material for tree spiral fairy bulbs (sways with tree, never darkens!)
  const treeBulbGlowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      vertexColors: true,
      toneMapped: false,
      fog: false,
    })
  );
  // 4 dedicated emissive MeshStandardMaterials for strand fairy lights (guaranteed glow in Ultra/ProMax!)
  const strandBulbMats = CHRISTMAS_LIGHT_PALETTE_HEX.map((hex) =>
    trackMat(
      new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 2.8,
        roughness: 0.12,
        metalness: 0.0,
        toneMapped: false,
        fog: false,
      })
    )
  );
  const wireMat = trackMat(
    new THREE.LineBasicMaterial({
      color: 0x1c2836,
    })
  );
  const particleMat = trackMat(
    new THREE.MeshLambertMaterial({
      color: 0xffffff,
      emissive: 0x24384e,
      emissiveIntensity: 0.28,
    })
  );

  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();

  // 1. Settled Ground Snow Patches (Elevated +0.022 above floor, 16-segment smooth silhouettes, zero Z-fighting)
  if (layout.snowPatches.length > 0) {
    const patchGeo = trackGeo(new THREE.CylinderGeometry(0.94, 1.18, 0.04, 16));
    const patchInst = new THREE.InstancedMesh(patchGeo, snowDriftMat, layout.snowPatches.length);
    layout.snowPatches.forEach((p, idx) => {
      dummy.position.set(p.x, 0.022, p.z);
      dummy.rotation.set(0, p.rotY, 0);
      dummy.scale.set(p.rx, 1, p.rz);
      dummy.updateMatrix();
      patchInst.setMatrixAt(idx, dummy.matrix);
    });
    finalizeInstanced(patchInst, 'christmas-snow-patches');
  }

  // 2. Settled Snow Caps on Containers, Boxes, Pillars & Short Roofs
  if (layout.snowCaps.length > 0) {
    const capGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
    const capInst = new THREE.InstancedMesh(capGeo, snowCapMat, layout.snowCaps.length);
    layout.snowCaps.forEach((c, idx) => {
      const h = c.thickness ?? 0.14;
      dummy.position.set(c.x, c.topY + h * 0.5 + 0.008, c.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(c.w, h, c.d);
      dummy.updateMatrix();
      capInst.setMatrixAt(idx, dummy.matrix);
    });
    finalizeInstanced(capInst, 'christmas-snow-caps');
  }

  // 3. Interactive High-Craft 4-Tier Pine Trees (Shared merged geometries + Real Colliders + Raycast)
  const sharedTreeBodyGeo = trackGeo(buildSharedPineTreeBodyGeometry());
  const sharedStarGeo = trackGeo(buildSharedStarTopperGeometry());
  const sharedTreeBulbsGeo = trackGeo(buildSharedTreeBulbsGeometry());
  const treesState: InteractiveTreeState[] = [];

  layout.trees.forEach((t, idx) => {
    const treeGroup = new THREE.Group();
    treeGroup.name = `christmas-tree-${idx}`;
    treeGroup.position.set(t.x, 0, t.z);
    treeGroup.rotation.set(0, t.rotY, 0);
    treeGroup.scale.setScalar(t.scale);

    const bodyMesh = new THREE.Mesh(sharedTreeBodyGeo, vertexPropMat);
    bodyMesh.name = `christmas-tree-body-${idx}`;
    bodyMesh.userData = { christmasTreeId: idx };
    freezeChristmasStatic(bodyMesh);
    treeGroup.add(bodyMesh);

    const starMesh = new THREE.Mesh(sharedStarGeo, starEmissiveMat);
    starMesh.name = `christmas-tree-star-${idx}`;
    freezeChristmasStatic(starMesh);
    treeGroup.add(starMesh);

    const bulbsMesh = new THREE.Mesh(sharedTreeBulbsGeo, treeBulbGlowMat);
    bulbsMesh.name = `christmas-tree-bulbs-${idx}`;
    freezeChristmasStatic(bulbsMesh);
    treeGroup.add(bulbsMesh);

    freezeChristmasStatic(treeGroup);
    group.add(treeGroup);

    const collider = makeChristmasTreeCollider(t);
    registeredColliders.push(collider);
    targets?.wallColliders?.push(collider);

    registeredShootables.push(bodyMesh);
    targets?.shootableEnvironment?.push(bodyMesh);

    treesState.push({
      id: idx,
      group: treeGroup,
      hitMesh: bodyMesh,
      collider,
      baseRotY: t.rotY,
      swayTimer: 0,
      swayDuration: 0.45,
      swayDirX: 1,
      swayDirZ: 0,
    });
  });

  // 4. Interactive Destructible Snowmen (Shared merged geometry + Real Colliders + Raycast)
  const sharedSnowmanGeo = trackGeo(buildSharedSnowmanGeometry());
  const snowmenState: InteractiveSnowmanState[] = [];

  layout.snowmen.forEach((sm, idx) => {
    const smGroup = new THREE.Group();
    smGroup.name = `christmas-snowman-${idx}`;
    smGroup.position.set(sm.x, 0, sm.z);
    smGroup.rotation.set(0, sm.rotY, 0);
    smGroup.scale.setScalar(sm.scale);

    const bodyMesh = new THREE.Mesh(sharedSnowmanGeo, vertexPropMat);
    bodyMesh.name = `christmas-snowman-body-${idx}`;
    bodyMesh.userData = { christmasSnowmanId: idx };
    freezeChristmasStatic(bodyMesh);
    smGroup.add(bodyMesh);

    freezeChristmasStatic(smGroup);
    group.add(smGroup);

    const collider = makeChristmasSnowmanCollider(sm);
    registeredColliders.push(collider);
    targets?.wallColliders?.push(collider);

    registeredShootables.push(bodyMesh);
    targets?.shootableEnvironment?.push(bodyMesh);

    snowmenState.push({
      id: idx,
      spec: sm,
      group: smGroup,
      hitMesh: bodyMesh,
      collider,
      hp: CHRISTMAS_SNOWMAN_MAX_HP,
      alive: true,
      shakeTimer: 0,
      shakeDuration: 0.28,
      shakeDirX: 1,
      shakeDirZ: 0,
    });
  });

  // 5. Festive Draped Fairy Lights (4 Emissive MeshStandardMaterial InstancedMeshes, ZERO PointLight!)
  const buckets: Array<Array<{ x: number; y: number; z: number }>> = [[], [], [], []];
  const wirePositions: number[] = [];
  let strandBulbCounter = 0;

  layout.lightStrands.forEach((strand) => {
    const pts = sampleChristmasStrandPoints(strand);
    for (let i = 0; i < pts.length; i++) {
      buckets[strandBulbCounter % buckets.length].push(pts[i]);
      strandBulbCounter += 1;
      if (i > 0) {
        wirePositions.push(
          pts[i - 1].x,
          pts[i - 1].y + 0.055,
          pts[i - 1].z,
          pts[i].x,
          pts[i].y + 0.055,
          pts[i].z
        );
      }
    }
  });

  if (wirePositions.length >= 6) {
    const wireGeo = trackGeo(new THREE.BufferGeometry());
    wireGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(wirePositions), 3));
    const wireLines = new THREE.LineSegments(wireGeo, wireMat);
    wireLines.name = 'christmas-fairy-wires';
    wireLines.frustumCulled = false;
    freezeChristmasStatic(wireLines);
    group.add(wireLines);
  }

  const strandBulbGeo = trackGeo(new THREE.SphereGeometry(0.115, 7, 6));
  buckets.forEach((positions, colorIdx) => {
    if (positions.length === 0) return;
    const bulbInst = new THREE.InstancedMesh(strandBulbGeo, strandBulbMats[colorIdx], positions.length);
    positions.forEach((pt, idx) => {
      dummy.position.set(pt.x, pt.y, pt.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      bulbInst.setMatrixAt(idx, dummy.matrix);
    });
    finalizeInstanced(bulbInst, `christmas-fairy-bulbs-${colorIdx}`);
  });

  // 6. Pre-Allocated Object-Pooled Particle System (1 InstancedMesh, 96 slots, ZERO GC!)
  const particleGeo = trackGeo(new THREE.DodecahedronGeometry(0.088, 0));
  const particleInst = new THREE.InstancedMesh(
    particleGeo,
    particleMat,
    CHRISTMAS_PARTICLE_POOL_CAPACITY
  );
  particleInst.name = 'christmas-pooled-particles';
  particleInst.frustumCulled = false;

  const particlePool: PooledParticleSlot[] = [];
  tmpColor.setHex(0xffffff);
  for (let i = 0; i < CHRISTMAS_PARTICLE_POOL_CAPACITY; i++) {
    particlePool.push({
      active: false,
      x: 0,
      y: -100,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      vrx: 0,
      vry: 0,
      gravity: 10,
      drag: 1,
      size: 1,
      life: 0,
      maxLife: 1,
      bounceFloor: true,
    });
    particleInst.setMatrixAt(i, ZERO_SCALE_MATRIX);
    particleInst.setColorAt(i, tmpColor);
  }
  particleInst.instanceMatrix.needsUpdate = true;
  if (particleInst.instanceColor) particleInst.instanceColor.needsUpdate = true;
  particleInst.computeBoundingSphere();
  freezeChristmasStatic(particleInst);
  group.add(particleInst);
  instancedMeshes.push(particleInst);

  let poolCursor = 0;
  let activeParticleCount = 0;
  let animatingPropCount = 0;
  let prngState = 0x51f23a9d;

  function nextRand(): number {
    // Fast deterministic Xorshift32 (zero Math.random GC overhead)
    prngState ^= prngState << 13;
    prngState ^= prngState >>> 17;
    prngState ^= prngState << 5;
    return ((prngState >>> 0) % 10000) / 10000;
  }

  function spawnPooledParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    colorHex: number,
    size: number,
    maxLife: number,
    gravity: number,
    drag: number,
    bounceFloor: boolean
  ): void {
    // Scan from poolCursor for an inactive slot, else recycle oldest cursor slot
    let slotIdx = poolCursor;
    for (let k = 0; k < CHRISTMAS_PARTICLE_POOL_CAPACITY; k++) {
      const idx = (poolCursor + k) % CHRISTMAS_PARTICLE_POOL_CAPACITY;
      if (!particlePool[idx].active) {
        slotIdx = idx;
        break;
      }
    }
    poolCursor = (slotIdx + 1) % CHRISTMAS_PARTICLE_POOL_CAPACITY;

    const slot = particlePool[slotIdx];
    if (!slot.active) {
      activeParticleCount += 1;
    }
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.rx = nextRand() * Math.PI * 2;
    slot.ry = nextRand() * Math.PI * 2;
    slot.vrx = (nextRand() - 0.5) * 10;
    slot.vry = (nextRand() - 0.5) * 10;
    slot.gravity = gravity;
    slot.drag = drag;
    slot.size = size;
    slot.life = maxLife;
    slot.maxLife = maxLife;
    slot.bounceFloor = bounceFloor;

    tmpColor.setHex(colorHex);
    particleInst.setColorAt(slotIdx, tmpColor);
    if (particleInst.instanceColor) particleInst.instanceColor.needsUpdate = true;

    dummy.position.set(x, y, z);
    dummy.rotation.set(slot.rx, slot.ry, 0);
    dummy.scale.setScalar(size);
    dummy.updateMatrix();
    particleInst.setMatrixAt(slotIdx, dummy.matrix);
    particleInst.instanceMatrix.needsUpdate = true;
  }

  const SNOWMAN_EXPLOSION_PALETTE: readonly number[] = [
    0xf4faff,
    0xe8f4ff,
    0xdbeafe,
    0xf4faff,
    0xf0f8ff,
    0xe2f0ff,
    0xf4faff,
    0xdbeafe,
    0xf4faff,
    0xe8f4ff,
    0xdbeafe,
    0xf4faff,
    0xef4444, // red scarf
    0xdc2626, // red scarf
    0xff6b1a, // carrot nose
    0xff8533, // carrot bit
    0x1e293b, // top hat
    0x111827, // coal
  ];

  const TREE_FOLIAGE_PALETTE: readonly number[] = [
    0x15803d,
    0x16a34a,
    0x22c55e,
    0x14532d,
    0x16a34a,
    0x15803d,
    0xf0f8ff, // frosty snow flake
    0xe6f3ff, // frosty snow flake
    0xf5faff, // frosty snow flake
    0xdbeafe, // frosty snow flake
  ];

  function emitSnowmanExplosion(cx: number, cy: number, cz: number): void {
    for (let i = 0; i < CHRISTMAS_SNOWMAN_EXPLOSION_PARTICLES; i++) {
      const angle = (i / CHRISTMAS_SNOWMAN_EXPLOSION_PARTICLES) * Math.PI * 2 + (nextRand() - 0.5) * 0.4;
      const horizSpeed = 1.9 + nextRand() * 3.4;
      const vx = Math.cos(angle) * horizSpeed;
      const vz = Math.sin(angle) * horizSpeed;
      const vy = 2.4 + nextRand() * 3.6;
      const ox = (nextRand() - 0.5) * 0.48;
      const oy = (nextRand() - 0.35) * 0.9;
      const oz = (nextRand() - 0.5) * 0.48;
      const size = i < 12 ? 0.85 + nextRand() * 0.75 : 0.7 + nextRand() * 0.45;
      const life = 0.65 + nextRand() * 0.45;
      spawnPooledParticle(
        cx + ox,
        Math.max(0.25, cy + oy),
        cz + oz,
        vx,
        vy,
        vz,
        SNOWMAN_EXPLOSION_PALETTE[i % SNOWMAN_EXPLOSION_PALETTE.length],
        size,
        life,
        13.2,
        1.1,
        true
      );
    }
  }

  function emitSnowmanChipPuff(hitPoint: THREE.Vector3): void {
    for (let i = 0; i < 6; i++) {
      const angle = nextRand() * Math.PI * 2;
      const speed = 1.2 + nextRand() * 2.1;
      spawnPooledParticle(
        hitPoint.x,
        hitPoint.y,
        hitPoint.z,
        Math.cos(angle) * speed,
        1.2 + nextRand() * 1.9,
        Math.sin(angle) * speed,
        i % 2 === 0 ? 0xf2f8ff : 0xdbeafe,
        0.55 + nextRand() * 0.4,
        0.42 + nextRand() * 0.25,
        11.5,
        1.4,
        true
      );
    }
  }

  function emitTreeFoliageShower(hitPoint: THREE.Vector3): void {
    for (let i = 0; i < CHRISTMAS_TREE_HIT_PARTICLES; i++) {
      const angle = nextRand() * Math.PI * 2;
      const spread = 0.65 + nextRand() * 1.45;
      spawnPooledParticle(
        hitPoint.x + (nextRand() - 0.5) * 0.25,
        hitPoint.y + (nextRand() - 0.5) * 0.25,
        hitPoint.z + (nextRand() - 0.5) * 0.25,
        Math.cos(angle) * spread,
        0.35 + nextRand() * 1.35,
        Math.sin(angle) * spread,
        TREE_FOLIAGE_PALETTE[i % TREE_FOLIAGE_PALETTE.length],
        i < 6 ? 0.52 + nextRand() * 0.34 : 0.48 + nextRand() * 0.36,
        0.58 + nextRand() * 0.42,
        3.9, // gentle leaf/snow gravity
        2.3, // high drag so needles & snow flutter down softly
        false
      );
    }
  }

  freezeChristmasStatic(group);
  parent.add(group);

  // --- Apply subtle reversible winter tint to existing map environment & floor ---
  let savedBgColorHex: number | null = null;
  let savedFogColorHex: number | null = null;
  let savedHemiSkyHex: number | null = null;
  let savedHemiGroundHex: number | null = null;
  let savedDirColorHex: number | null = null;
  const savedMaterials: SavedStandardMaterialState[] = [];

  if (targets) {
    const env = layout.winterEnv;
    if (targets.scene.background instanceof THREE.Color) {
      savedBgColorHex = targets.scene.background.getHex();
      targets.scene.background.setHex(env.backgroundHex);
    }
    if (targets.scene.fog && 'color' in targets.scene.fog) {
      savedFogColorHex = targets.scene.fog.color.getHex();
      targets.scene.fog.color.setHex(env.fogHex);
    }
    if (targets.hemiLight) {
      savedHemiSkyHex = targets.hemiLight.color.getHex();
      savedHemiGroundHex = targets.hemiLight.groundColor.getHex();
      targets.hemiLight.color.setHex(env.hemiSkyHex);
      targets.hemiLight.groundColor.setHex(env.hemiGroundHex);
    }
    if (targets.dirLight) {
      savedDirColorHex = targets.dirLight.color.getHex();
      targets.dirLight.color.setHex(env.dirLightHex);
    }
    if (targets.floorMaterial) {
      savedMaterials.push({
        material: targets.floorMaterial,
        colorHex: targets.floorMaterial.color.getHex(),
        emissiveHex: targets.floorMaterial.emissive.getHex(),
        emissiveIntensity: targets.floorMaterial.emissiveIntensity,
      });
      targets.floorMaterial.color.setHex(env.floorTintHex);
      targets.floorMaterial.emissive.setHex(env.floorEmissiveHex);
      targets.floorMaterial.emissiveIntensity = env.floorEmissiveIntensity;
    }
    if (targets.tintedMaterials) {
      targets.tintedMaterials.forEach((entry) => {
        savedMaterials.push({
          material: entry.material,
          colorHex: entry.material.color.getHex(),
          emissiveHex: entry.material.emissive.getHex(),
          emissiveIntensity: entry.material.emissiveIntensity,
        });
        entry.material.color.setHex(entry.winterColorHex);
        if (typeof entry.winterEmissiveHex === 'number') {
          entry.material.emissive.setHex(entry.winterEmissiveHex);
        }
        if (typeof entry.winterEmissiveIntensity === 'number') {
          entry.material.emissiveIntensity = entry.winterEmissiveIntensity;
        }
      });
    }
  }

  function removeColliderFromMap(collider: WallCollider): void {
    const list = targets?.wallColliders;
    if (!list) return;
    const idx = list.indexOf(collider);
    if (idx !== -1) list.splice(idx, 1);
  }

  function removeShootableFromMap(mesh: THREE.Object3D): void {
    const list = targets?.shootableEnvironment;
    if (!list) return;
    const idx = list.indexOf(mesh);
    if (idx !== -1) list.splice(idx, 1);
  }

  let disposed = false;

  const stats: ChristmasMapDecorStats = Object.freeze({
    treeCount: layout.trees.length,
    snowmanCount: layout.snowmen.length,
    snowPatchCount: layout.snowPatches.length,
    snowCapCount: layout.snowCaps.length,
    fairyBulbCount: strandBulbCounter + layout.trees.length * 14,
    colliderCount: registeredColliders.length,
    particlePoolCapacity: CHRISTMAS_PARTICLE_POOL_CAPACITY,
    pointLightCount: 0,
    ambientSnowSystemCount: 0,
  });

  return {
    mapId,
    group,
    stats,
    handleBulletHit(hitObject, hitPoint, hitDir): ChristmasBulletHitOutcome {
      if (disposed || !hitObject?.userData) return 'none';

      // 1. Check Snowman hit
      const smId = hitObject.userData.christmasSnowmanId;
      if (typeof smId === 'number') {
        const sm = snowmenState[smId];
        if (!sm || !sm.alive) return 'none';
        sm.hp -= 1;

        if (sm.hp <= 0) {
          sm.alive = false;
          if (sm.shakeTimer > 0) {
            sm.shakeTimer = 0;
            animatingPropCount = Math.max(0, animatingPropCount - 1);
          }
          sm.group.visible = false;
          removeColliderFromMap(sm.collider);
          removeShootableFromMap(sm.hitMesh);
          emitSnowmanExplosion(sm.spec.x, 1.15 * sm.spec.scale, sm.spec.z);
          return 'snowman-exploded';
        }

        // Non-lethal snowman hit: snappy damped shake + snow puff
        if (sm.shakeTimer <= 0) {
          animatingPropCount += 1;
        }
        sm.shakeTimer = sm.shakeDuration;
        if (hitDir) {
          const len = Math.hypot(hitDir.x, hitDir.z) || 1;
          sm.shakeDirX = hitDir.x / len;
          sm.shakeDirZ = hitDir.z / len;
        }
        emitSnowmanChipPuff(hitPoint);
        return 'snowman-hit';
      }

      // 2. Check Pine Tree hit
      const treeId = hitObject.userData.christmasTreeId;
      if (typeof treeId === 'number') {
        const tree = treesState[treeId];
        if (!tree) return 'none';
        if (tree.swayTimer <= 0) {
          animatingPropCount += 1;
        }
        tree.swayTimer = tree.swayDuration;
        if (hitDir) {
          const len = Math.hypot(hitDir.x, hitDir.z) || 1;
          tree.swayDirX = hitDir.x / len;
          tree.swayDirZ = hitDir.z / len;
        }
        emitTreeFoliageShower(hitPoint);
        return 'tree-hit';
      }

      return 'none';
    },

    update(dt: number): void {
      if (disposed || dt <= 0) return;
      if (activeParticleCount === 0 && animatingPropCount === 0) return;
      const clampedDt = Math.min(dt, 0.05);

      // Update swaying pine trees & shaking snowmen
      if (animatingPropCount > 0) {
        for (let i = 0; i < treesState.length; i++) {
          const tree = treesState[i];
          if (tree.swayTimer <= 0) continue;
          tree.swayTimer -= clampedDt;
          if (tree.swayTimer <= 0) {
            tree.swayTimer = 0;
            tree.group.rotation.set(0, tree.baseRotY, 0);
            tree.group.updateMatrix();
            animatingPropCount = Math.max(0, animatingPropCount - 1);
          } else {
            const p = tree.swayTimer / tree.swayDuration; // 1 -> 0
            const wave = Math.sin((1 - p) * Math.PI * 3.5) * p * 0.075;
            tree.group.rotation.set(tree.swayDirZ * wave, tree.baseRotY, -tree.swayDirX * wave);
            tree.group.updateMatrix();
          }
        }

        for (let i = 0; i < snowmenState.length; i++) {
          const sm = snowmenState[i];
          if (!sm.alive || sm.shakeTimer <= 0) continue;
          sm.shakeTimer -= clampedDt;
          if (sm.shakeTimer <= 0) {
            sm.shakeTimer = 0;
            sm.group.rotation.set(0, sm.spec.rotY, 0);
            sm.group.updateMatrix();
            animatingPropCount = Math.max(0, animatingPropCount - 1);
          } else {
            const p = sm.shakeTimer / sm.shakeDuration;
            const wobble = Math.sin((1 - p) * Math.PI * 4.0) * p * 0.14;
            sm.group.rotation.set(sm.shakeDirZ * wobble, sm.spec.rotY, -sm.shakeDirX * wobble);
            sm.group.updateMatrix();
          }
        }
      }

      // Update Object-Pooled 3D Particles
      if (activeParticleCount > 0) {
        let matrixDirty = false;
        for (let i = 0; i < CHRISTMAS_PARTICLE_POOL_CAPACITY; i++) {
          const p = particlePool[i];
          if (!p.active) continue;
          p.life -= clampedDt;
          if (p.life <= 0) {
            p.active = false;
            activeParticleCount = Math.max(0, activeParticleCount - 1);
            particleInst.setMatrixAt(i, ZERO_SCALE_MATRIX);
            matrixDirty = true;
            continue;
          }

          const dragFactor = Math.max(0, 1 - p.drag * clampedDt);
          p.vx *= dragFactor;
          p.vz *= dragFactor;
          p.vy -= p.gravity * clampedDt;
          p.x += p.vx * clampedDt;
          p.y += p.vy * clampedDt;
          p.z += p.vz * clampedDt;
          p.rx += p.vrx * clampedDt;
          p.ry += p.vry * clampedDt;

          if (p.y <= 0.05) {
            p.y = 0.05;
            if (p.bounceFloor && Math.abs(p.vy) > 0.8) {
              p.vy = -p.vy * 0.28;
              p.vx *= 0.65;
              p.vz *= 0.65;
            } else {
              p.vy = 0;
              p.vx *= 0.8;
              p.vz *= 0.8;
            }
          }

          const lifeRatio = p.life / p.maxLife;
          // Smooth scale fade-out in final 45% of lifetime
          const scaleFactor = lifeRatio < 0.45 ? lifeRatio / 0.45 : 1.0;
          dummy.position.set(p.x, p.y, p.z);
          dummy.rotation.set(p.rx, p.ry, 0);
          dummy.scale.setScalar(Math.max(0.001, p.size * scaleFactor));
          dummy.updateMatrix();
          particleInst.setMatrixAt(i, dummy.matrix);
          matrixDirty = true;
        }
        if (matrixDirty) {
          particleInst.instanceMatrix.needsUpdate = true;
        }
      }
    },

    getRuntimeState() {
      let aliveSnowmen = 0;
      for (let i = 0; i < snowmenState.length; i++) {
        if (snowmenState[i].alive) aliveSnowmen += 1;
      }
      return {
        aliveSnowmen,
        activeParticles: activeParticleCount,
        animatingProps: animatingPropCount,
      };
    },

    dispose() {
      if (disposed) return;
      disposed = true;

      // Remove all registered Christmas colliders & shootable hit meshes from map physics/raycasting
      for (let i = 0; i < registeredColliders.length; i++) {
        removeColliderFromMap(registeredColliders[i]);
      }
      registeredColliders.length = 0;

      for (let i = 0; i < registeredShootables.length; i++) {
        removeShootableFromMap(registeredShootables[i]);
      }
      registeredShootables.length = 0;

      if (group.parent) {
        group.parent.remove(group);
      }

      // Restore original map colors & winter atmosphere tint cleanly
      if (targets) {
        if (savedBgColorHex !== null && targets.scene.background instanceof THREE.Color) {
          targets.scene.background.setHex(savedBgColorHex);
        }
        if (savedFogColorHex !== null && targets.scene.fog && 'color' in targets.scene.fog) {
          targets.scene.fog.color.setHex(savedFogColorHex);
        }
        if (targets.hemiLight && savedHemiSkyHex !== null && savedHemiGroundHex !== null) {
          targets.hemiLight.color.setHex(savedHemiSkyHex);
          targets.hemiLight.groundColor.setHex(savedHemiGroundHex);
        }
        if (targets.dirLight && savedDirColorHex !== null) {
          targets.dirLight.color.setHex(savedDirColorHex);
        }
        for (let i = savedMaterials.length - 1; i >= 0; i--) {
          const entry = savedMaterials[i];
          entry.material.color.setHex(entry.colorHex);
          entry.material.emissive.setHex(entry.emissiveHex);
          entry.material.emissiveIntensity = entry.emissiveIntensity;
        }
        savedMaterials.length = 0;
      }

      while (instancedMeshes.length > 0) {
        instancedMeshes.pop()?.dispose();
      }
      while (disposableGeos.length > 0) {
        disposableGeos.pop()?.dispose();
      }
      while (disposableMats.length > 0) {
        disposableMats.pop()?.dispose();
      }
    },
  };
}
