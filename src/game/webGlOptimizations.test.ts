import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BoxGeometry,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Vector3,
} from 'three';
import {
  ObjectPool,
  applyBakedVertexAO,
  batchStaticMeshesByMaterial,
  createDistanceLodMesh,
  createSeededRng,
  ensureMeshFrustumCulling,
  getTrimUvRegion,
  isPointOccludedConservative,
  isSphereInScratchFrustum,
  quantizeStaticGeometry,
  updateScratchFrustum,
} from './webGlOptimizations';

test('[OPT #1] Frustum culling enables culling and detects visible vs offscreen spheres', () => {
  const m = new Mesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial());
  m.frustumCulled = false;
  assert.equal(ensureMeshFrustumCulling(m, true), 1);
  assert.equal(m.frustumCulled, true);
  assert.ok(m.geometry.boundingSphere);

  const cam = new PerspectiveCamera(60, 1.5, 0.1, 100);
  cam.position.set(0, 0, 10);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld(true);
  cam.updateProjectionMatrix();
  updateScratchFrustum(cam);

  assert.equal(isSphereInScratchFrustum(0, 0, 0, 1), true);
  assert.equal(isSphereInScratchFrustum(0, 0, 50, 1), false);
});

test('[OPT #2] Conservative occlusion culling protects close/mid radius and detects blocked far point', () => {
  const camPos = new Vector3(0, 1.6, 0);
  const wall = { minX: -4, minY: 0, minZ: -12, maxX: 4, maxY: 6, maxZ: -10 };
  // Inside safe combat radius (8m < 12m) -> NEVER occluded
  assert.equal(isPointOccludedConservative(camPos, 0, 1.5, -8, [wall], 12), false);
  // Far behind solid wall (24m > 12m) -> safely occluded
  assert.equal(isPointOccludedConservative(camPos, 0, 1.5, -24, [wall], 12), true);
  // Clearly off to the side -> visible
  assert.equal(isPointOccludedConservative(camPos, 15, 1.5, -24, [wall], 12), false);
});

test('[OPT #3] Draw call batching merges static meshes sharing a material into 1 draw call', () => {
  const mat = new MeshBasicMaterial();
  const a = new Mesh(new BoxGeometry(1, 1, 1), mat);
  const b = new Mesh(new BoxGeometry(1, 1, 1), mat);
  b.position.set(3, 0, 0);
  const batched = batchStaticMeshesByMaterial([a, b]);
  assert.equal(batched.length, 1);
  assert.equal(batched[0].frustumCulled, true);
});

test('[OPT #4] LOD creates 3 distance levels with tighter mobile thresholds', () => {
  const mat = new MeshBasicMaterial();
  const lodMobile = createDistanceLodMesh(
    new BoxGeometry(1, 1, 1),
    new BoxGeometry(1, 1, 1),
    new BoxGeometry(1, 1, 1),
    mat,
    true
  );
  const lodDesktop = createDistanceLodMesh(
    new BoxGeometry(1, 1, 1),
    new BoxGeometry(1, 1, 1),
    new BoxGeometry(1, 1, 1),
    mat,
    false
  );
  assert.equal(lodMobile.levels.length, 3);
  assert.ok(lodMobile.levels[1].distance < lodDesktop.levels[1].distance);
});

test('[OPT #6] Light baking writes contact AO vertex colors', () => {
  const geo = new BoxGeometry(1, 2, 1);
  applyBakedVertexAO(geo, -1, 2, 0.4);
  const col = geo.getAttribute('color');
  assert.ok(col);
  assert.equal(col.count, geo.getAttribute('position').count);
});

test('[OPT #7] Object pool reuses instances and tracks active count accurately', () => {
  let created = 0;
  const pool = new ObjectPool(2, () => ({ id: ++created }));
  assert.equal(pool.totalCount, 2);
  const p1 = pool.acquire();
  const p2 = pool.acquire();
  assert.equal(pool.activeCount, 2);
  pool.release(p1);
  assert.equal(pool.activeCount, 1);
  const p3 = pool.acquire();
  assert.equal(p3, p1);
  assert.equal(created, 2);
  pool.releaseAll();
  assert.equal(pool.activeCount, 0);
  void p2;
});

test('[OPT #8] Mesh quantization compresses normals to Int8Array', () => {
  const geo = new BoxGeometry(1, 1, 1);
  quantizeStaticGeometry(geo);
  const n = geo.getAttribute('normal');
  assert.ok(n.array instanceof Int8Array);
  assert.equal(n.normalized, true);
});

test('[OPT #9] Trim sheet UV regions partition the 4x2 atlas cleanly', () => {
  const c = getTrimUvRegion('concrete');
  const h = getTrimUvRegion('hazard');
  assert.equal(c.u0, 0);
  assert.equal(c.u1, 0.25);
  assert.equal(h.u0, 0.75);
  assert.equal(h.u1, 1.0);
});

test('[OPT #12] Seeded RNG is deterministic for identical seeds', () => {
  const r1 = createSeededRng(42);
  const r2 = createSeededRng(42);
  assert.equal(r1(), r2());
  assert.equal(r1(), r2());
});
