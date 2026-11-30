import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  CHRISTMAS_LIGHT_PALETTE_HEX,
  CHRISTMAS_PARTICLE_POOL_CAPACITY,
  CHRISTMAS_SNOWMAN_EXPLOSION_PARTICLES,
  CHRISTMAS_SNOWMAN_MAX_HP,
  CHRISTMAS_TREE_HIT_PARTICLES,
  createChristmasMapDecor3d,
  getChristmasMapLayout,
  sampleChristmasStrandPoints,
  sampleLocalPineTreeLights,
} from './christmasMapDecor3d';
import { resolveCircleAABB, type MapId, type WallCollider } from './rules';

const ALL_MAPS: readonly MapId[] = ['warehouse', 'docks', 'outpost', 'duel'];

interface BoxObstacle {
  x: number;
  z: number;
  w: number;
  d: number;
  label: string;
}

interface PointObstacle {
  x: number;
  z: number;
  r: number;
  label: string;
}

/** Exact static box/crate/container/wall obstacles mirrored from buildArenaMap in src/App.tsx. */
const MAP_BOX_OBSTACLES: Record<MapId, readonly BoxObstacle[]> = {
  warehouse: [
    { x: 0, z: 0, w: 3.2, d: 3.2, label: 'center-crate' },
    { x: 0, z: -10, w: 6.5, d: 2.2, label: 'n-wall' },
    { x: 0, z: 10, w: 6.5, d: 2.2, label: 's-wall' },
    { x: -10, z: 0, w: 2.2, d: 6.5, label: 'w-wall' },
    { x: 10, z: 0, w: 2.2, d: 6.5, label: 'e-wall' },
    { x: -14, z: -14, w: 3.6, d: 3.6, label: 'nw-pillar' },
    { x: 14, z: -14, w: 3.6, d: 3.6, label: 'ne-pillar' },
    { x: -14, z: 14, w: 3.6, d: 3.6, label: 'sw-pillar' },
    { x: 14, z: 14, w: 3.6, d: 3.6, label: 'se-pillar' },
    { x: -20, z: -6, w: 4.5, d: 2.4, label: 'w-crate' },
    { x: 20, z: 6, w: 4.5, d: 2.4, label: 'e-crate' },
    { x: -6, z: 21, w: 2.4, d: 4.5, label: 'sw-crate' },
    { x: 6, z: -21, w: 2.4, d: 4.5, label: 'ne-crate' },
    { x: -6, z: -5, w: 1.8, d: 1.8, label: 'inner-nw' },
    { x: 6, z: 5, w: 1.8, d: 1.8, label: 'inner-se' },
    { x: -19, z: 17, w: 2.2, d: 2.2, label: 'outer-sw' },
    { x: 19, z: -17, w: 2.2, d: 2.2, label: 'outer-ne' },
    { x: -32, z: -28, w: 7.5, d: 3.2, label: 'bldg-nw' },
    { x: 32, z: 28, w: 7.5, d: 3.2, label: 'bldg-se' },
    { x: -28, z: 32, w: 3.2, d: 7.5, label: 'bldg-sw' },
    { x: 28, z: -32, w: 3.2, d: 7.5, label: 'bldg-ne' },
    { x: 0, z: -34, w: 9.0, d: 2.6, label: 'outer-n' },
    { x: 0, z: 34, w: 9.0, d: 2.6, label: 'outer-s' },
    { x: -34, z: 0, w: 2.6, d: 9.0, label: 'outer-w' },
    { x: 34, z: 0, w: 2.6, d: 9.0, label: 'outer-e' },
    { x: -38, z: -38, w: 4.8, d: 4.8, label: 'tower-nw' },
    { x: 38, z: -38, w: 4.8, d: 4.8, label: 'tower-ne' },
    { x: -38, z: 38, w: 4.8, d: 4.8, label: 'tower-sw' },
    { x: 38, z: 38, w: 4.8, d: 4.8, label: 'tower-se' },
  ],
  docks: [
    { x: -9, z: -8, w: 3.2, d: 8.5, label: 'stack-nw' },
    { x: 9, z: 8, w: 3.2, d: 8.5, label: 'stack-se' },
    { x: 11, z: -11, w: 8.0, d: 3.2, label: 'cont-ne' },
    { x: -11, z: 11, w: 8.0, d: 3.2, label: 'cont-sw' },
    { x: 0, z: 0, w: 4.6, d: 4.6, label: 'center-pad' },
    { x: -18, z: 0, w: 3.0, d: 5.5, label: 'cont-w' },
    { x: 18, z: 0, w: 3.0, d: 5.5, label: 'cont-e' },
    { x: 0, z: -19, w: 5.5, d: 2.8, label: 'cont-n' },
    { x: 0, z: 19, w: 5.5, d: 2.8, label: 'cont-s' },
    { x: -30, z: -24, w: 3.4, d: 10.0, label: 'yard-nw' },
    { x: 30, z: 24, w: 3.4, d: 10.0, label: 'yard-se' },
    { x: -24, z: 30, w: 10.0, d: 3.4, label: 'yard-sw' },
    { x: 24, z: -30, w: 10.0, d: 3.4, label: 'yard-ne' },
    { x: 0, z: -34, w: 8.5, d: 3.2, label: 'outer-n' },
    { x: 0, z: 34, w: 8.5, d: 3.2, label: 'outer-s' },
    { x: -34, z: 0, w: 3.2, d: 8.5, label: 'outer-w' },
    { x: 34, z: 0, w: 3.2, d: 8.5, label: 'outer-e' },
    { x: -22, z: 0, w: 1.6, d: 1.6, label: 'crane-w' },
    { x: 22, z: 0, w: 1.6, d: 1.6, label: 'crane-e' },
  ],
  outpost: [
    { x: -2.4, z: -2.4, w: 1.2, d: 1.2, label: 'pav-nw' },
    { x: 2.4, z: -2.4, w: 1.2, d: 1.2, label: 'pav-ne' },
    { x: -2.4, z: 2.4, w: 1.2, d: 1.2, label: 'pav-sw' },
    { x: 2.4, z: 2.4, w: 1.2, d: 1.2, label: 'pav-se' },
    { x: 0, z: 0, w: 1.8, d: 1.8, label: 'pav-center' },
    { x: -9.5, z: -10, w: 6.8, d: 1.6, label: 'lwall-nw' },
    { x: 9.5, z: 10, w: 6.8, d: 1.6, label: 'lwall-se' },
    { x: -10, z: 9.5, w: 1.6, d: 6.8, label: 'lwall-sw' },
    { x: 10, z: -9.5, w: 1.6, d: 6.8, label: 'lwall-ne' },
    { x: -18, z: -18, w: 5.2, d: 5.2, label: 'tower-nw' },
    { x: -14.6, z: -18, w: 1.8, d: 2.6, label: 'stair-nw' },
    { x: 18, z: 18, w: 5.2, d: 5.2, label: 'tower-se' },
    { x: 14.6, z: 18, w: 1.8, d: 2.6, label: 'stair-se' },
    { x: -17, z: 16, w: 4.2, d: 1.8, label: 'bunker-sw' },
    { x: -15, z: 13.5, w: 1.8, d: 2.2, label: 'crate-sw' },
    { x: 17, z: -16, w: 4.2, d: 1.8, label: 'bunker-ne' },
    { x: 15, z: -13.5, w: 1.8, d: 2.2, label: 'crate-ne' },
    { x: 0, z: -16, w: 4.8, d: 1.5, label: 'hesco-n' },
    { x: 0, z: 16, w: 4.8, d: 1.5, label: 'hesco-s' },
    { x: -18, z: 0, w: 1.5, d: 4.8, label: 'hesco-w' },
    { x: 18, z: 0, w: 1.5, d: 4.8, label: 'hesco-e' },
    { x: 0, z: -33, w: 9.5, d: 2.2, label: 'outer-n' },
    { x: 0, z: 33, w: 9.5, d: 2.2, label: 'outer-s' },
    { x: -33, z: 0, w: 2.2, d: 9.5, label: 'outer-w' },
    { x: 33, z: 0, w: 2.2, d: 9.5, label: 'outer-e' },
    { x: -32, z: -32, w: 5.6, d: 5.6, label: 'bastion-nw' },
    { x: 32, z: 32, w: 5.6, d: 5.6, label: 'bastion-se' },
    { x: -32, z: 32, w: 5.6, d: 5.6, label: 'bastion-sw' },
    { x: 32, z: -32, w: 5.6, d: 5.6, label: 'bastion-ne' },
  ],
  duel: [
    { x: 0, z: 0, w: 3.4, d: 2.2, label: 'center' },
    { x: -7.8, z: 0, w: 2.2, d: 5.0, label: 'mid-w' },
    { x: 7.8, z: 0, w: 2.2, d: 5.0, label: 'mid-e' },
    { x: -4.6, z: 5.8, w: 2.8, d: 1.6, label: 'diag-sw' },
    { x: 4.6, z: 5.8, w: 2.8, d: 1.6, label: 'diag-se' },
    { x: -4.6, z: -5.8, w: 2.8, d: 1.6, label: 'diag-nw' },
    { x: 4.6, z: -5.8, w: 2.8, d: 1.6, label: 'diag-ne' },
    { x: 0, z: 10.4, w: 3.2, d: 1.0, label: 'bar-s' },
    { x: 0, z: -10.4, w: 3.2, d: 1.0, label: 'bar-n' },
    { x: -6.0, z: 10.8, w: 2.4, d: 1.2, label: 'shield-sw' },
    { x: 6.0, z: 10.8, w: 2.4, d: 1.2, label: 'shield-se' },
    { x: -6.0, z: -10.8, w: 2.4, d: 1.2, label: 'shield-nw' },
    { x: 6.0, z: -10.8, w: 2.4, d: 1.2, label: 'shield-ne' },
    { x: -13.2, z: 6.2, w: 2.2, d: 3.0, label: 'flank-sw' },
    { x: 13.2, z: 6.2, w: 2.2, d: 3.0, label: 'flank-se' },
    { x: -13.2, z: -6.2, w: 2.2, d: 3.0, label: 'flank-nw' },
    { x: 13.2, z: -6.2, w: 2.2, d: 3.0, label: 'flank-ne' },
  ],
};

/** Exact flower pots, tire stacks, desert palms, pickups, and spawn points from src/App.tsx. */
function getMapPointObstacles(mapId: MapId): PointObstacle[] {
  const pts: PointObstacle[] = [];
  if (mapId === 'duel') {
    const pots: ReadonlyArray<[number, number]> = [
      [-11.5, 11.5],
      [11.5, 11.5],
      [-11.5, -11.5],
      [11.5, -11.5],
    ];
    pots.forEach(([x, z]) => pts.push({ x, z, r: 0.65, label: 'pot' }));
    const spawns: ReadonlyArray<[number, number]> = [
      [0, 14.5],
      [-3.2, 14.5],
      [3.2, 14.5],
      [0, -14.5],
      [-3.2, -14.5],
      [3.2, -14.5],
      [-11, -12],
      [11, -12],
      [-11, 12],
      [11, 12],
      [-11, 0],
      [11, 0],
      [0, -13.5],
      [0, 13.5],
    ];
    spawns.forEach(([x, z]) => pts.push({ x, z, r: 1.4, label: 'spawn-or-pickup' }));
    return pts;
  }

  const defaultSpawnsAndPickups: ReadonlyArray<[number, number]> = [
    [0, 24],
    [-3.5, 24],
    [3.5, 24],
    [0, -24],
    [-3.5, -24],
    [3.5, -24],
    [-10, -10],
    [10, 10],
    [-10, 10],
    [10, -10],
    [0, -20],
    [0, 20],
    [-28, -28],
    [28, -28],
    [-28, 28],
    [28, 28],
    [0, -30],
    [-30, 0],
    [30, 0],
    [-18, -26],
    [18, -26],
    [-38, -16],
    [38, 16],
    [-16, 38],
    [16, -38],
  ];
  defaultSpawnsAndPickups.forEach(([x, z]) => pts.push({ x, z, r: 1.4, label: 'spawn-or-pickup' }));

  if (mapId === 'outpost') {
    const pots: ReadonlyArray<[number, number]> = [
      [0, 0],
      [-4.2, -4.2],
      [4.2, 4.2],
      [-4.2, 4.2],
      [4.2, -4.2],
      [-13, -9.5],
      [13, 9.5],
      [-3.5, -15.5],
      [3.5, 15.5],
      [-15, 13.5],
      [15, -13.5],
      [-7.5, 19],
      [7.5, -19],
    ];
    pots.forEach(([x, z]) => pts.push({ x, z, r: 0.75, label: 'pot' }));
    const tires: ReadonlyArray<[number, number]> = [
      [-6.2, -2.2],
      [6.2, 2.2],
      [-2.2, -12.5],
      [2.2, 12.5],
      [-13.5, -13.5],
      [13.5, 13.5],
      [-12, 19],
      [12, -19],
    ];
    tires.forEach(([x, z]) => pts.push({ x, z, r: 0.85, label: 'tire' }));
    const palms: ReadonlyArray<[number, number]> = [
      [-5.5, -14.5],
      [5.5, 14.5],
      [-14.5, 5.5],
      [14.5, -5.5],
      [-22, 22],
      [22, -22],
      [-36, -24],
      [36, 24],
      [-24, 36],
      [24, -36],
    ];
    palms.forEach(([x, z]) => pts.push({ x, z, r: 1.1, label: 'palm' }));
  } else {
    const pots: ReadonlyArray<[number, number]> = [
      [-4.5, -4.5],
      [4.5, 4.5],
      [-4.5, 4.5],
      [4.5, -4.5],
      [-12.5, -4],
      [12.5, 4],
      [-3.5, -14],
      [3.5, 14],
      [-15, 8],
      [15, -8],
      [-7, 18],
      [7, -18],
      [0, 0],
      [-6, -5],
    ];
    pots.forEach(([x, z]) => pts.push({ x, z, r: 0.75, label: 'pot' }));
    const tires: ReadonlyArray<[number, number]> = [
      [-7.5, -1.5],
      [7.5, 1.5],
      [-1.5, -13.5],
      [1.5, 13.5],
      [-16, -10],
      [16, 10],
      [-13, 18],
      [13, -18],
    ];
    tires.forEach(([x, z]) => pts.push({ x, z, r: 0.85, label: 'tire' }));
  }
  return pts;
}

function circleIntersectsBox(cx: number, cz: number, radius: number, box: BoxObstacle): boolean {
  const closestX = Math.max(box.x - box.w / 2, Math.min(cx, box.x + box.w / 2));
  const closestZ = Math.max(box.z - box.d / 2, Math.min(cz, box.z + box.d / 2));
  const dx = cx - closestX;
  const dz = cz - closestZ;
  return dx * dx + dz * dz < radius * radius;
}

test('ZERO overlap across all 4 maps: no tree or snowman overlaps any wall, crate, pot, tire, palm, pickup, spawn, or each other', () => {
  for (const mapId of ALL_MAPS) {
    const layout = getChristmasMapLayout(mapId);
    const innerWallLimit = layout.arenaHalf - 0.85;
    const boxes = MAP_BOX_OBSTACLES[mapId];
    const points = getMapPointObstacles(mapId);

    layout.trees.forEach((tree, ti) => {
      const footprintRadius = 1.48 * tree.scale;
      assert.ok(
        Math.abs(tree.x) + footprintRadius <= innerWallLimit &&
          Math.abs(tree.z) + footprintRadius <= innerWallLimit,
        `${mapId} tree #${ti} (${tree.x}, ${tree.z}) overlaps perimeter wall`
      );
      for (const box of boxes) {
        assert.equal(
          circleIntersectsBox(tree.x, tree.z, footprintRadius, box),
          false,
          `${mapId} tree #${ti} (${tree.x}, ${tree.z}) overlaps box "${box.label}" at (${box.x}, ${box.z})`
        );
      }
      for (const pt of points) {
        const dist = Math.hypot(tree.x - pt.x, tree.z - pt.z);
        assert.ok(
          dist >= footprintRadius + pt.r,
          `${mapId} tree #${ti} (${tree.x}, ${tree.z}) overlaps ${pt.label} at (${pt.x}, ${pt.z}) — dist=${dist.toFixed(2)}m`
        );
      }
    });

    layout.snowmen.forEach((sm, si) => {
      const footprintRadius = 0.72 * sm.scale;
      assert.ok(
        Math.abs(sm.x) + footprintRadius <= innerWallLimit &&
          Math.abs(sm.z) + footprintRadius <= innerWallLimit,
        `${mapId} snowman #${si} (${sm.x}, ${sm.z}) overlaps perimeter wall`
      );
      for (const box of boxes) {
        assert.equal(
          circleIntersectsBox(sm.x, sm.z, footprintRadius, box),
          false,
          `${mapId} snowman #${si} (${sm.x}, ${sm.z}) overlaps box "${box.label}" at (${box.x}, ${box.z})`
        );
      }
      for (const pt of points) {
        const dist = Math.hypot(sm.x - pt.x, sm.z - pt.z);
        assert.ok(
          dist >= footprintRadius + pt.r,
          `${mapId} snowman #${si} (${sm.x}, ${sm.z}) overlaps ${pt.label} at (${pt.x}, ${pt.z}) — dist=${dist.toFixed(2)}m`
        );
      }
      layout.trees.forEach((tree, ti) => {
        const dist = Math.hypot(sm.x - tree.x, sm.z - tree.z);
        assert.ok(
          dist >= footprintRadius + 1.48 * tree.scale,
          `${mapId} snowman #${si} overlaps tree #${ti}`
        );
      });
    });
  }
});

test('high-graphics glow & mobile 60fps invariants: emissiveIntensity>=2.5 toneMapped:false bulbs & stars, zero PointLight/Points, Object Pool', () => {
  assert.equal(CHRISTMAS_LIGHT_PALETTE_HEX.length, 4);
  assert.equal(sampleLocalPineTreeLights().length, 14);
  const strandPts = sampleChristmasStrandPoints({
    ax: -10,
    ay: 5,
    az: 0,
    bx: 10,
    by: 5,
    bz: 0,
    count: 5,
    sag: 0.8,
  });
  assert.ok(Math.abs(strandPts[2].y - 4.2) < 1e-6);

  for (const mapId of ALL_MAPS) {
    const scene = new THREE.Scene();
    const root = new THREE.Group();
    scene.add(root);
    const wallColliders: WallCollider[] = [];
    const shootableEnvironment: THREE.Object3D[] = [];

    const handle = createChristmasMapDecor3d(root, mapId, {
      scene,
      wallColliders,
      shootableEnvironment,
    });

    assert.equal(handle.stats.pointLightCount, 0);
    assert.equal(handle.stats.ambientSnowSystemCount, 0);
    assert.equal(handle.stats.particlePoolCapacity, CHRISTMAS_PARTICLE_POOL_CAPACITY);
    assert.equal(
      wallColliders.length,
      handle.stats.treeCount + handle.stats.snowmanCount,
      `${mapId} must register real AABB colliders for all trees and snowmen`
    );
    assert.equal(
      shootableEnvironment.length,
      handle.stats.treeCount + handle.stats.snowmanCount,
      `${mapId} must register all trees and snowmen in shootableEnvironment`
    );

    let strandBulbBatchCount = 0;
    let starMeshCount = 0;
    let particlePoolFound = false;

    handle.group.traverse((obj) => {
      assert.equal(obj.matrixAutoUpdate, false, `${obj.name || obj.type} must have matrixAutoUpdate=false`);
      assert.equal(obj.castShadow, false, `${obj.name || obj.type} must disable castShadow`);
      assert.equal(obj.receiveShadow, false, `${obj.name || obj.type} must disable receiveShadow`);
      assert.equal(obj instanceof THREE.PointLight, false, 'must NEVER add PointLight');
      assert.equal(obj instanceof THREE.SpotLight, false, 'must NEVER add SpotLight');
      assert.equal(obj instanceof THREE.Points, false, 'must NEVER add ambient Points snow');

      if (obj.name.startsWith('christmas-fairy-bulbs-')) {
        strandBulbBatchCount += 1;
        assert.ok(obj instanceof THREE.InstancedMesh);
        const mat = obj.material as THREE.MeshStandardMaterial;
        assert.ok(mat instanceof THREE.MeshStandardMaterial);
        assert.ok(mat.emissiveIntensity >= 2.5, 'fairy bulbs must have strong emissiveIntensity >= 2.5');
        assert.equal(mat.toneMapped, false, 'fairy bulbs must bypass toneMapping darkening in High/Ultra/ProMax');
      }
      if (obj.name.startsWith('christmas-tree-star-')) {
        starMeshCount += 1;
        const mat = (obj as THREE.Mesh).material as THREE.MeshStandardMaterial;
        assert.ok(mat instanceof THREE.MeshStandardMaterial);
        assert.ok(mat.emissiveIntensity >= 2.5, 'tree star must have strong emissiveIntensity >= 2.5');
        assert.equal(mat.toneMapped, false, 'tree star must bypass toneMapping darkening');
      }
      if (obj.name === 'christmas-pooled-particles') {
        particlePoolFound = true;
        assert.ok(obj instanceof THREE.InstancedMesh);
        assert.equal(obj.count, CHRISTMAS_PARTICLE_POOL_CAPACITY);
      }
    });

    assert.equal(strandBulbBatchCount, 4, `${mapId} should render 4 emissive fairy-bulb instanced batches`);
    assert.equal(starMeshCount, handle.stats.treeCount);
    assert.equal(particlePoolFound, true);

    handle.dispose();
    assert.equal(wallColliders.length, 0, `${mapId} dispose() must remove all Christmas colliders`);
    assert.equal(shootableEnvironment.length, 0, `${mapId} dispose() must remove all shootable Christmas meshes`);
  }
});

test('real collision blocks movement through trees & snowmen; shooting snowman explodes it, spawns pooled particles, and removes its collider', () => {
  const scene = new THREE.Scene();
  const root = new THREE.Group();
  scene.add(root);
  const wallColliders: WallCollider[] = [];
  const shootableEnvironment: THREE.Object3D[] = [];

  const handle = createChristmasMapDecor3d(root, 'warehouse', {
    scene,
    wallColliders,
    shootableEnvironment,
  });

  const layout = getChristmasMapLayout('warehouse');
  const firstSm = layout.snowmen[0];
  const firstTree = layout.trees[0];

  // 1. Standing tree blocks movement (resolveCircleAABB pushes entity outside trunk collider)
  const treeBlocked = resolveCircleAABB(firstTree.x, firstTree.z, 0.45, 0, wallColliders, 48);
  assert.ok(
    Math.hypot(treeBlocked.x - firstTree.x, treeBlocked.z - firstTree.z) > 0.5,
    'player/bot must be physically blocked by pine tree collider'
  );

  // 2. Standing snowman blocks movement
  const smBlocked = resolveCircleAABB(firstSm.x, firstSm.z, 0.45, 0, wallColliders, 48);
  assert.ok(
    Math.hypot(smBlocked.x - firstSm.x, smBlocked.z - firstSm.z) > 0.3,
    'player/bot must be physically blocked by snowman collider'
  );

  const smMesh = shootableEnvironment.find((m) => m.userData?.christmasSnowmanId === 0);
  assert.ok(smMesh, 'snowman #0 mesh must be in shootableEnvironment');
  const initialColliders = wallColliders.length;
  const initialShootables = shootableEnvironment.length;

  // 3. Shoot snowman non-lethal hits (HP = 3 -> 2 -> 1): shakes & puffs snow, keeps collider
  const hitPt = new THREE.Vector3(firstSm.x, 1.2, firstSm.z + 0.3);
  const hitDir = new THREE.Vector3(0, 0, -1);
  for (let i = 0; i < CHRISTMAS_SNOWMAN_MAX_HP - 1; i++) {
    const res = handle.handleBulletHit(smMesh, hitPt, hitDir);
    assert.equal(res, 'snowman-hit');
    assert.equal(wallColliders.length, initialColliders);
    assert.ok(handle.getRuntimeState().animatingProps >= 1);
    assert.ok(handle.getRuntimeState().activeParticles >= 6);
  }

  // 4. Final lethal shot explodes snowman: spawns 18 pooled particles, hides group, removes collider & shootable
  const boom = handle.handleBulletHit(smMesh, hitPt, hitDir);
  assert.equal(boom, 'snowman-exploded');
  assert.equal(wallColliders.length, initialColliders - 1, 'exploded snowman collider must be removed');
  assert.equal(shootableEnvironment.length, initialShootables - 1, 'exploded snowman mesh must be removed');
  assert.equal(handle.getRuntimeState().aliveSnowmen, layout.snowmen.length - 1);
  assert.ok(handle.getRuntimeState().activeParticles >= CHRISTMAS_SNOWMAN_EXPLOSION_PARTICLES);

  // 5. After explosion, player can walk straight through snowman's old spot unobstructed!
  const smClear = resolveCircleAABB(firstSm.x, firstSm.z, 0.45, 0, wallColliders, 48);
  assert.equal(smClear.x, firstSm.x);
  assert.equal(smClear.z, firstSm.z);

  // 6. Step pooled particle physics until all particles fade out cleanly
  for (let step = 0; step < 60; step++) {
    handle.update(0.03);
  }
  assert.equal(handle.getRuntimeState().activeParticles, 0, 'all pooled particles must settle and deactivate');

  handle.dispose();
});

test('shooting a pine tree triggers smooth sway rotation and spawns 10 pooled green/white foliage particles without removing its collider', () => {
  const scene = new THREE.Scene();
  const root = new THREE.Group();
  scene.add(root);
  const wallColliders: WallCollider[] = [];
  const shootableEnvironment: THREE.Object3D[] = [];

  const handle = createChristmasMapDecor3d(root, 'docks', {
    scene,
    wallColliders,
    shootableEnvironment,
  });

  const treeMesh = shootableEnvironment.find((m) => m.userData?.christmasTreeId === 0);
  assert.ok(treeMesh, 'tree #0 mesh must be raycastable');
  const treeGroup = treeMesh.parent as THREE.Group;
  const collidersBefore = wallColliders.length;

  const hitPt = new THREE.Vector3(treeGroup.position.x, 2.2, treeGroup.position.z + 0.8);
  const outcome = handle.handleBulletHit(treeMesh, hitPt, new THREE.Vector3(1, 0, 0));
  assert.equal(outcome, 'tree-hit');
  assert.equal(wallColliders.length, collidersBefore, 'shooting a tree must keep its collider intact');
  assert.equal(handle.getRuntimeState().activeParticles, CHRISTMAS_TREE_HIT_PARTICLES);
  assert.equal(handle.getRuntimeState().animatingProps, 1);

  // Mid-sway rotation must be non-zero
  handle.update(0.05);
  assert.ok(
    Math.abs(treeGroup.rotation.x) > 0.001 || Math.abs(treeGroup.rotation.z) > 0.001,
    'pine tree should sway gently when hit by a bullet'
  );

  // After sway & particle lifetime finish, rotation resets cleanly to upright and particles recycle
  for (let step = 0; step < 50; step++) {
    handle.update(0.03);
  }
  assert.equal(treeGroup.rotation.x, 0);
  assert.equal(treeGroup.rotation.z, 0);
  assert.equal(handle.getRuntimeState().animatingProps, 0);
  assert.equal(handle.getRuntimeState().activeParticles, 0);

  handle.dispose();
});

test('dispose() cleanly removes group, colliders, shootables, and restores all tinted map materials idempotently', () => {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xc89666);
  scene.fog = new THREE.FogExp2(0xc28e5c, 0.0068);
  const hemiLight = new THREE.HemisphereLight(0xffe4b5, 0x7c4a27, 1.0);
  const dirLight = new THREE.DirectionalLight(0xfff3d1, 1.0);
  const floorMat = new THREE.MeshStandardMaterial({ color: 0xfcd34d, emissive: 0x000000, emissiveIntensity: 1 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0x000000, emissiveIntensity: 1 });
  const wallColliders: WallCollider[] = [];
  const shootableEnvironment: THREE.Object3D[] = [];

  const parent = new THREE.Group();
  scene.add(parent);

  const handle = createChristmasMapDecor3d(parent, 'outpost', {
    scene,
    hemiLight,
    dirLight,
    floorMaterial: floorMat,
    tintedMaterials: [
      { material: wallMat, winterColorHex: 0xdce8f4, winterEmissiveHex: 0x1d3145, winterEmissiveIntensity: 0.14 },
    ],
    wallColliders,
    shootableEnvironment,
  });

  assert.ok(wallColliders.length > 0);
  assert.ok(shootableEnvironment.length > 0);

  handle.dispose();
  assert.equal(parent.children.length, 0);
  assert.equal(wallColliders.length, 0);
  assert.equal(shootableEnvironment.length, 0);
  assert.equal((scene.background as THREE.Color).getHex(), 0xc89666);
  assert.equal((scene.fog as THREE.FogExp2).color.getHex(), 0xc28e5c);
  assert.equal(hemiLight.color.getHex(), 0xffe4b5);
  assert.equal(hemiLight.groundColor.getHex(), 0x7c4a27);
  assert.equal(dirLight.color.getHex(), 0xfff3d1);
  assert.equal(floorMat.color.getHex(), 0xfcd34d);
  assert.equal(wallMat.color.getHex(), 0xfbbf24);

  handle.dispose();
  floorMat.dispose();
  wallMat.dispose();
});
