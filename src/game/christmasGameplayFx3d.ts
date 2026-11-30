import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const CHRISTMAS_FLYING_HAT_POOL_SIZE = 8;
export const CHRISTMAS_FLYING_HAT_LIFETIME_SEC = 2.0;
export const CHRISTMAS_ICE_IMPACT_POOL_SIZE = 32;
export const CHRISTMAS_FOOTPRINT_POOL_SIZE = 8;
export const CHRISTMAS_FOOTPRINT_LIFETIME_SEC = 2.5;
export const CHRISTMAS_FOOTPRINT_STRIDE_DIST = 0.95;

export interface ChristmasBotTarget {
  headMesh: THREE.Object3D;
  alive: boolean;
  cfg?: { scale?: number };
}

export interface ChristmasPickupTarget {
  group: THREE.Group;
  type: 'hp' | 'armor' | 'power';
}

export interface ChristmasPlayerMovementInput {
  x: number;
  z: number;
  yaw: number;
  walkingOnGround: boolean;
}

export interface ChristmasGameplayFxStateSnapshot {
  enabled: boolean;
  attachedBotHatCount: number;
  poppedBotHatCount: number;
  activeFlyingHatCount: number;
  swappedPickupCount: number;
  activeIceParticleCount: number;
  activeFootprintCount: number;
  sharedSantaHatGeometry: THREE.BufferGeometry;
  sharedSantaHatMaterial: THREE.Material;
  sharedGiftRedGeometry: THREE.BufferGeometry;
  sharedGiftGreenGeometry: THREE.BufferGeometry;
  sharedGiftMaterial: THREE.Material;
  sharedIceGeometry: THREE.BufferGeometry;
  sharedIceMaterial: THREE.Material;
  sharedFootprintGeometry: THREE.BufferGeometry;
  sharedFootprintMaterial: THREE.Material;
}

export interface ChristmasGameplayFxHandle {
  isEnabled: () => boolean;
  setEnabled: (enabled: boolean) => void;
  attachBot: (bot: ChristmasBotTarget) => void;
  detachBot: (bot: ChristmasBotTarget) => void;
  syncBots: (bots: ReadonlyArray<ChristmasBotTarget>) => void;
  popBotSantaHat: (bot: ChristmasBotTarget, shotDir?: THREE.Vector3) => boolean;
  syncPickups: (pickups: ReadonlyArray<ChristmasPickupTarget>) => void;
  spawnIceImpact: (point: THREE.Vector3, normal?: THREE.Vector3) => number;
  update: (dt: number, movement?: ChristmasPlayerMovementInput) => void;
  resetRuntimeFx: () => void;
  dispose: () => void;
  getRuntimeState: () => ChristmasGameplayFxStateSnapshot;
}

function makeColoredGeometryPart(
  rawGeo: THREE.BufferGeometry,
  colorHex: number,
  pos?: [number, number, number],
  rot?: [number, number, number]
): THREE.BufferGeometry {
  const geo = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo;
  if (geo !== rawGeo) rawGeo.dispose();
  if (rot) {
    if (rot[0]) geo.rotateX(rot[0]);
    if (rot[1]) geo.rotateY(rot[1]);
    if (rot[2]) geo.rotateZ(rot[2]);
  }
  if (pos) {
    geo.translate(pos[0], pos[1], pos[2]);
  }
  const posAttr = geo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const c = new THREE.Color(colorHex);
  for (let i = 0; i < posAttr.count; i++) {
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  if (geo.attributes.uv) geo.deleteAttribute('uv');
  return geo;
}

/**
 * Single merged low-poly Santa hat geometry (white fluffy brim + tilted red cone + white pom-pom).
 * Pivoted at y = 0 at the base of the brim so it sits naturally on top of bot helmets.
 */
export function buildSharedSantaHatGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    // White fluffy brim hugging the helmet crown
    makeColoredGeometryPart(
      new THREE.TorusGeometry(0.225, 0.056, 6, 12),
      0xf8fafc,
      [0, 0.035, 0],
      [Math.PI / 2, 0, 0]
    ),
    // Lower festive crimson cone
    makeColoredGeometryPart(
      new THREE.CylinderGeometry(0.115, 0.22, 0.23, 10),
      0xdc2626,
      [0, 0.155, -0.015],
      [-0.14, 0, 0]
    ),
    // Upper playfully bent crimson tip
    makeColoredGeometryPart(
      new THREE.ConeGeometry(0.118, 0.24, 9),
      0xdc2626,
      [0.055, 0.325, -0.085],
      [-0.58, 0, -0.42]
    ),
    // White low-poly pom-pom at the tip
    makeColoredGeometryPart(
      new THREE.IcosahedronGeometry(0.068, 0),
      0xffffff,
      [0.115, 0.405, -0.155]
    ),
  ];

  const merged = mergeGeometries(parts, false) || new THREE.ConeGeometry(0.22, 0.4, 8);
  for (let i = 0; i < parts.length; i++) parts[i].dispose();
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Single merged low-poly Christmas Gift Box geometry (red or green box + lid + golden cross ribbons & bow).
 * Sized to match the standard pickup box (0.65 x 0.45 x 0.65) so pickup readability & silhouette stay consistent.
 */
export function buildSharedGiftBoxGeometry(variant: 'red' | 'green'): THREE.BufferGeometry {
  const boxHex = variant === 'red' ? 0xdc2626 : 0x15803d;
  const lidHex = variant === 'red' ? 0xb91c1c : 0x166534;
  const ribbonHex = 0xfacc15;
  const bowHex = 0xfde047;
  const knotHex = 0xf59e0b;

  const parts: THREE.BufferGeometry[] = [
    // Main gift body
    makeColoredGeometryPart(new THREE.BoxGeometry(0.64, 0.44, 0.64), boxHex, [0, -0.01, 0]),
    // Slightly overhanging top lid rim
    makeColoredGeometryPart(new THREE.BoxGeometry(0.68, 0.1, 0.68), lidHex, [0, 0.185, 0]),
    // Golden cross ribbons wrapping all sides
    makeColoredGeometryPart(new THREE.BoxGeometry(0.705, 0.48, 0.125), ribbonHex, [0, 0.005, 0]),
    makeColoredGeometryPart(new THREE.BoxGeometry(0.125, 0.48, 0.705), ribbonHex, [0, 0.005, 0]),
    // Golden center bow knot
    makeColoredGeometryPart(new THREE.BoxGeometry(0.11, 0.09, 0.11), knotHex, [0, 0.27, 0]),
    // Left & right golden bow loops
    makeColoredGeometryPart(
      new THREE.TorusGeometry(0.105, 0.03, 5, 10),
      bowHex,
      [-0.1, 0.305, 0],
      [0.15, 0, 0.42]
    ),
    makeColoredGeometryPart(
      new THREE.TorusGeometry(0.105, 0.03, 5, 10),
      bowHex,
      [0.1, 0.305, 0],
      [0.15, 0, -0.42]
    ),
    // Two small ribbon tails on top of lid
    makeColoredGeometryPart(
      new THREE.BoxGeometry(0.06, 0.02, 0.16),
      ribbonHex,
      [-0.075, 0.245, 0.09],
      [0, -0.45, 0]
    ),
    makeColoredGeometryPart(
      new THREE.BoxGeometry(0.06, 0.02, 0.16),
      ribbonHex,
      [0.075, 0.245, 0.09],
      [0, 0.45, 0]
    ),
  ];

  const merged = mergeGeometries(parts, false) || new THREE.BoxGeometry(0.65, 0.45, 0.65);
  for (let i = 0; i < parts.length; i++) parts[i].dispose();
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Low-poly flat boot-sole footprint geometry in XZ plane (forefoot + heel, 2 flat quads = 4 triangles).
 */
export function buildSharedFootprintGeometry(): THREE.BufferGeometry {
  const forefoot = new THREE.PlaneGeometry(0.145, 0.175);
  forefoot.rotateX(-Math.PI / 2);
  forefoot.translate(0, 0, -0.055);
  const heel = new THREE.PlaneGeometry(0.115, 0.095);
  heel.rotateX(-Math.PI / 2);
  heel.translate(0, 0, 0.105);

  const p1 = forefoot.index ? forefoot.toNonIndexed() : forefoot;
  const p2 = heel.index ? heel.toNonIndexed() : heel;
  if (p1 !== forefoot) forefoot.dispose();
  if (p2 !== heel) heel.dispose();

  const merged = mergeGeometries([p1, p2], false) || new THREE.PlaneGeometry(0.16, 0.28);
  p1.dispose();
  p2.dispose();
  merged.computeBoundingSphere();
  return merged;
}

const NOOP_RAYCAST = () => {};

interface BotHatRecord {
  mesh: THREE.Mesh;
  popped: boolean;
}

interface FlyingHatSlot {
  mesh: THREE.Mesh;
  active: boolean;
  age: number;
  baseScale: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  bounced: boolean;
}

interface IceParticleSlot {
  active: boolean;
  age: number;
  life: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  baseScale: number;
  rotY: number;
  rotX: number;
}

interface FootprintSlot {
  active: boolean;
  age: number;
  x: number;
  z: number;
  yaw: number;
}

const ICE_IMPACT_COLORS = [
  new THREE.Color(0xffffff),
  new THREE.Color(0xe0f2fe),
  new THREE.Color(0xbae6fd),
  new THREE.Color(0x7dd3fc),
];

const FOOTPRINT_FRESH_COLOR = new THREE.Color(0x7aa4c8);
const FOOTPRINT_FADE_COLOR = new THREE.Color(0xeef6fc);

/**
 * Self-contained, 60fps-optimized Christmas Gameplay FX system:
 * - Bot Santa hats + pooled flying headshot pop-off animation
 * - Christmas Gift Box visual pickup mesh swap (logic untouched)
 * - Pooled InstancedMesh icy bullet impacts (4-5 white/icy-blue sparks)
 * - Circular ring-buffer pooled InstancedMesh snowy footprints (max 8 slots, fades over 2.5s)
 * Zero PointLights, 100% Shared Geometries & Shared Materials.
 */
export function createChristmasGameplayFx3d(scene: THREE.Scene): ChristmasGameplayFxHandle {
  let enabled = false;
  let disposed = false;

  // Shared Geometries & Shared Materials (created once, reused across all bots/pickups/pools)
  const sharedSantaHatGeo = buildSharedSantaHatGeometry();
  const sharedSantaHatMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.65,
    metalness: 0.05,
  });

  const sharedGiftRedGeo = buildSharedGiftBoxGeometry('red');
  const sharedGiftGreenGeo = buildSharedGiftBoxGeometry('green');
  const sharedGiftMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.36,
    metalness: 0.22,
  });

  const sharedIceGeo = new THREE.OctahedronGeometry(0.056, 0);
  const sharedIceMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });

  const sharedFootprintGeo = buildSharedFootprintGeometry();
  const sharedFootprintMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  // Reusable scratch objects (zero per-frame heap allocations)
  const _dummy = new THREE.Object3D();
  const _worldHeadPos = new THREE.Vector3();
  const _tmpColor = new THREE.Color();

  // 1. Bot Santa hats registry
  const botHats = new Map<ChristmasBotTarget, BotHatRecord>();

  // 2. Flying headshot Santa hat Object Pool
  const flyingHats: FlyingHatSlot[] = [];
  let nextFlyingHatCursor = 0;
  let activeFlyingHatCount = 0;
  for (let i = 0; i < CHRISTMAS_FLYING_HAT_POOL_SIZE; i++) {
    const mesh = new THREE.Mesh(sharedSantaHatGeo, sharedSantaHatMat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.raycast = NOOP_RAYCAST;
    scene.add(mesh);
    flyingHats.push({
      mesh,
      active: false,
      age: 0,
      baseScale: 1,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      rz: 0,
      bounced: false,
    });
  }

  // 3. Swapped Christmas Gift Box Pickups registry
  const pickupGifts = new Map<ChristmasPickupTarget, THREE.Mesh>();

  // 4. Icy Bullet Impact Object Pool (single InstancedMesh draw call)
  const iceMesh = new THREE.InstancedMesh(sharedIceGeo, sharedIceMat, CHRISTMAS_ICE_IMPACT_POOL_SIZE);
  iceMesh.frustumCulled = false;
  iceMesh.visible = false;
  iceMesh.raycast = NOOP_RAYCAST;
  scene.add(iceMesh);

  const iceSlots: IceParticleSlot[] = [];
  let iceCursor = 0;
  let activeIceCount = 0;
  _dummy.scale.set(0, 0, 0);
  _dummy.updateMatrix();
  for (let i = 0; i < CHRISTMAS_ICE_IMPACT_POOL_SIZE; i++) {
    iceMesh.setMatrixAt(i, _dummy.matrix);
    iceMesh.setColorAt(i, ICE_IMPACT_COLORS[0]);
    iceSlots.push({
      active: false,
      age: 0,
      life: 0.32,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      baseScale: 1,
      rotY: 0,
      rotX: 0,
    });
  }
  iceMesh.instanceMatrix.needsUpdate = true;
  if (iceMesh.instanceColor) iceMesh.instanceColor.needsUpdate = true;

  // 5. Snowy Footprints Circular Object Pool (max 8 slots, single InstancedMesh draw call)
  const footprintMesh = new THREE.InstancedMesh(
    sharedFootprintGeo,
    sharedFootprintMat,
    CHRISTMAS_FOOTPRINT_POOL_SIZE
  );
  footprintMesh.frustumCulled = false;
  footprintMesh.visible = false;
  footprintMesh.raycast = NOOP_RAYCAST;
  scene.add(footprintMesh);

  const footprintSlots: FootprintSlot[] = [];
  let footprintCursor = 0;
  let activeFootprintCount = 0;
  let strideAccum = 0;
  let hasPrevPos = false;
  let prevPlayerX = 0;
  let prevPlayerZ = 0;
  let nextFootLeft = true;

  for (let i = 0; i < CHRISTMAS_FOOTPRINT_POOL_SIZE; i++) {
    footprintMesh.setMatrixAt(i, _dummy.matrix);
    footprintMesh.setColorAt(i, FOOTPRINT_FRESH_COLOR);
    footprintSlots.push({
      active: false,
      age: 0,
      x: 0,
      z: 0,
      yaw: 0,
    });
  }
  footprintMesh.instanceMatrix.needsUpdate = true;
  if (footprintMesh.instanceColor) footprintMesh.instanceColor.needsUpdate = true;

  function ensureBotHatAttached(bot: ChristmasBotTarget) {
    let rec = botHats.get(bot);
    if (!rec) {
      const mesh = new THREE.Mesh(sharedSantaHatGeo, sharedSantaHatMat);
      mesh.position.set(0, 0.21, -0.015);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.raycast = NOOP_RAYCAST;
      mesh.userData = { isChristmasBotHat: true };
      rec = { mesh, popped: false };
      botHats.set(bot, rec);
    }
    if (!bot.alive && rec.popped) {
      rec.popped = false;
    }
    const shouldShow = enabled && bot.alive && !rec.popped;
    if (shouldShow) {
      if (rec.mesh.parent !== bot.headMesh) {
        bot.headMesh.add(rec.mesh);
      }
      rec.mesh.visible = true;
    } else {
      rec.mesh.visible = false;
      if (rec.mesh.parent === bot.headMesh) {
        bot.headMesh.remove(rec.mesh);
      }
    }
  }

  function restorePickupStandardVisuals(pickup: ChristmasPickupTarget) {
    const gift = pickupGifts.get(pickup);
    if (gift) {
      if (gift.parent === pickup.group) {
        pickup.group.remove(gift);
      }
      pickupGifts.delete(pickup);
    }
    for (let i = 0; i < pickup.group.children.length; i++) {
      const child = pickup.group.children[i];
      if (child.userData?.isStandardPickupMesh) {
        child.visible = true;
      }
    }
  }

  function applyPickupGiftVisual(pickup: ChristmasPickupTarget, index: number) {
    for (let i = 0; i < pickup.group.children.length; i++) {
      const child = pickup.group.children[i];
      if (child.userData?.isStandardPickupMesh) {
        child.visible = false;
      }
    }
    let gift = pickupGifts.get(pickup);
    if (!gift) {
      const variant: 'red' | 'green' =
        pickup.type === 'armor' || (pickup.type === 'power' && index % 2 === 1) ? 'green' : 'red';
      gift = new THREE.Mesh(
        variant === 'red' ? sharedGiftRedGeo : sharedGiftGreenGeo,
        sharedGiftMat
      );
      gift.castShadow = false;
      gift.receiveShadow = false;
      gift.raycast = NOOP_RAYCAST;
      gift.userData = { isChristmasGiftBox: true, giftVariant: variant };
      gift.matrixAutoUpdate = false;
      gift.updateMatrix();
      pickupGifts.set(pickup, gift);
    }
    if (gift.parent !== pickup.group) {
      pickup.group.add(gift);
    }
    gift.visible = true;
  }

  function resetRuntimeFx() {
    // Hide all flying headshot hats
    for (let i = 0; i < flyingHats.length; i++) {
      const slot = flyingHats[i];
      slot.active = false;
      slot.age = 0;
      slot.mesh.visible = false;
    }
    activeFlyingHatCount = 0;

    // Hide all icy impact particles
    _dummy.position.set(0, -100, 0);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(0, 0, 0);
    _dummy.updateMatrix();
    for (let i = 0; i < iceSlots.length; i++) {
      iceSlots[i].active = false;
      iceSlots[i].age = 0;
      iceMesh.setMatrixAt(i, _dummy.matrix);
    }
    activeIceCount = 0;
    iceMesh.visible = false;
    iceMesh.instanceMatrix.needsUpdate = true;

    // Hide all snowy footprints
    for (let i = 0; i < footprintSlots.length; i++) {
      footprintSlots[i].active = false;
      footprintSlots[i].age = 0;
      footprintMesh.setMatrixAt(i, _dummy.matrix);
    }
    activeFootprintCount = 0;
    strideAccum = 0;
    hasPrevPos = false;
    footprintMesh.visible = false;
    footprintMesh.instanceMatrix.needsUpdate = true;
  }

  function setEnabled(nextEnabled: boolean) {
    if (disposed) return;
    const prev = enabled;
    enabled = nextEnabled;
    if (!enabled) {
      // Immediately strip all bot hats & restore all pickups and clear transient FX
      botHats.forEach((rec, bot) => {
        rec.mesh.visible = false;
        if (rec.mesh.parent === bot.headMesh) {
          bot.headMesh.remove(rec.mesh);
        }
      });
      const trackedPickups = Array.from(pickupGifts.keys());
      for (let i = 0; i < trackedPickups.length; i++) {
        restorePickupStandardVisuals(trackedPickups[i]);
      }
      resetRuntimeFx();
    } else if (!prev) {
      botHats.forEach((_rec, bot) => {
        ensureBotHatAttached(bot);
      });
    }
  }

  function attachBot(bot: ChristmasBotTarget) {
    if (disposed) return;
    ensureBotHatAttached(bot);
  }

  function detachBot(bot: ChristmasBotTarget) {
    const rec = botHats.get(bot);
    if (rec) {
      if (rec.mesh.parent === bot.headMesh) {
        bot.headMesh.remove(rec.mesh);
      }
      botHats.delete(bot);
    }
  }

  function syncBots(bots: ReadonlyArray<ChristmasBotTarget>) {
    if (disposed) return;
    const liveSet = new Set(bots);
    botHats.forEach((rec, bot) => {
      if (!liveSet.has(bot)) {
        if (rec.mesh.parent === bot.headMesh) {
          bot.headMesh.remove(rec.mesh);
        }
        botHats.delete(bot);
      }
    });
    for (let i = 0; i < bots.length; i++) {
      ensureBotHatAttached(bots[i]);
    }
  }

  function syncPickups(pickups: ReadonlyArray<ChristmasPickupTarget>) {
    if (disposed) return;
    const liveSet = new Set(pickups);
    const tracked = Array.from(pickupGifts.keys());
    for (let i = 0; i < tracked.length; i++) {
      if (!liveSet.has(tracked[i])) {
        restorePickupStandardVisuals(tracked[i]);
      }
    }
    if (!enabled) {
      for (let i = 0; i < pickups.length; i++) {
        restorePickupStandardVisuals(pickups[i]);
      }
      return;
    }
    for (let i = 0; i < pickups.length; i++) {
      applyPickupGiftVisual(pickups[i], i);
    }
  }

  function popBotSantaHat(bot: ChristmasBotTarget, shotDir?: THREE.Vector3): boolean {
    if (disposed || !enabled) return false;
    let rec = botHats.get(bot);
    if (!rec) {
      ensureBotHatAttached(bot);
      rec = botHats.get(bot);
    }
    if (!rec || rec.popped) return false;

    rec.popped = true;
    rec.mesh.visible = false;
    if (rec.mesh.parent === bot.headMesh) {
      bot.headMesh.remove(rec.mesh);
    }

    // Grab world position of the bot's helmet top
    bot.headMesh.updateWorldMatrix(true, false);
    bot.headMesh.getWorldPosition(_worldHeadPos);
    const scale = bot.cfg?.scale ?? 1;
    _worldHeadPos.y += 0.21 * scale;

    // Pick free or oldest pooled flying hat slot
    let slot = flyingHats[nextFlyingHatCursor];
    for (let i = 0; i < flyingHats.length; i++) {
      const idx = (nextFlyingHatCursor + i) % flyingHats.length;
      if (!flyingHats[idx].active) {
        slot = flyingHats[idx];
        nextFlyingHatCursor = (idx + 1) % flyingHats.length;
        break;
      }
    }
    if (slot === flyingHats[nextFlyingHatCursor]) {
      nextFlyingHatCursor = (nextFlyingHatCursor + 1) % flyingHats.length;
    }

    const wasActive = slot.active;
    slot.active = true;
    slot.age = 0;
    slot.baseScale = scale;
    slot.bounced = false;

    const dirX = shotDir && Number.isFinite(shotDir.x) ? shotDir.x : Math.cos(nextFlyingHatCursor * 1.9);
    const dirZ = shotDir && Number.isFinite(shotDir.z) ? shotDir.z : Math.sin(nextFlyingHatCursor * 1.9);
    const hLen = Math.hypot(dirX, dirZ) || 1;
    const jitter = ((nextFlyingHatCursor % 3) - 1) * 0.45;
    slot.vx = (dirX / hLen) * 1.65 - (dirZ / hLen) * jitter;
    slot.vy = 3.35 + (nextFlyingHatCursor % 3) * 0.28;
    slot.vz = (dirZ / hLen) * 1.65 + (dirX / hLen) * jitter;
    slot.rx = 4.6 + (nextFlyingHatCursor % 2) * 1.6;
    slot.ry = 5.4 - (nextFlyingHatCursor % 3) * 1.2;
    slot.rz = (nextFlyingHatCursor % 2 === 0 ? 1 : -1) * 4.2;

    slot.mesh.position.copy(_worldHeadPos);
    slot.mesh.rotation.set(0, Math.atan2(slot.vx, slot.vz), 0);
    slot.mesh.scale.setScalar(scale);
    slot.mesh.visible = true;

    if (!wasActive) activeFlyingHatCount++;
    return true;
  }

  function spawnIceImpact(point: THREE.Vector3, normal?: THREE.Vector3): number {
    if (disposed || !enabled) return 0;
    // Emit strictly 4 or 5 tiny white & icy-blue particles from the pool
    const count = 4 + (iceCursor % 2);
    const nx = normal && Number.isFinite(normal.x) ? normal.x : 0;
    const ny = normal && Number.isFinite(normal.y) ? normal.y : 1;
    const nz = normal && Number.isFinite(normal.z) ? normal.z : 0;

    for (let i = 0; i < count; i++) {
      const idx = iceCursor;
      iceCursor = (iceCursor + 1) % CHRISTMAS_ICE_IMPACT_POOL_SIZE;
      const slot = iceSlots[idx];
      if (!slot.active) activeIceCount++;

      const angle = (i / count) * Math.PI * 2 + idx * 0.37;
      const spread = 1.25 + (i % 3) * 0.48;
      slot.active = true;
      slot.age = 0;
      slot.life = 0.28 + (i % 3) * 0.045;
      slot.x = point.x + nx * 0.03;
      slot.y = point.y + ny * 0.03;
      slot.z = point.z + nz * 0.03;
      slot.vx = nx * 1.55 + Math.cos(angle) * spread;
      slot.vy = ny * 1.45 + 0.9 + (i % 2) * 0.55;
      slot.vz = nz * 1.55 + Math.sin(angle) * spread;
      slot.baseScale = 0.72 + (i % 3) * 0.22;
      slot.rotX = angle;
      slot.rotY = angle * 1.3;

      _dummy.position.set(slot.x, slot.y, slot.z);
      _dummy.rotation.set(slot.rotX, slot.rotY, 0);
      _dummy.scale.setScalar(slot.baseScale);
      _dummy.updateMatrix();
      iceMesh.setMatrixAt(idx, _dummy.matrix);
      iceMesh.setColorAt(idx, ICE_IMPACT_COLORS[(idx + i) % ICE_IMPACT_COLORS.length]);
    }

    iceMesh.visible = true;
    iceMesh.instanceMatrix.needsUpdate = true;
    if (iceMesh.instanceColor) iceMesh.instanceColor.needsUpdate = true;
    return count;
  }

  function placeFootprint(x: number, z: number, yaw: number) {
    const idx = footprintCursor;
    footprintCursor = (footprintCursor + 1) % CHRISTMAS_FOOTPRINT_POOL_SIZE;
    const slot = footprintSlots[idx];
    if (!slot.active) activeFootprintCount++;

    const sideSign = nextFootLeft ? -1 : 1;
    nextFootLeft = !nextFootLeft;

    // Lateral right vector from player yaw (player forward = (-sin(yaw), -cos(yaw)), right = (cos(yaw), -sin(yaw)))
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    const backX = Math.sin(yaw);
    const backZ = Math.cos(yaw);

    slot.active = true;
    slot.age = 0;
    slot.x = x + rightX * (sideSign * 0.15) + backX * 0.14;
    slot.z = z + rightZ * (sideSign * 0.15) + backZ * 0.14;
    slot.yaw = yaw;

    _dummy.position.set(slot.x, 0.025, slot.z);
    _dummy.rotation.set(0, slot.yaw, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    footprintMesh.setMatrixAt(idx, _dummy.matrix);
    footprintMesh.setColorAt(idx, FOOTPRINT_FRESH_COLOR);
    footprintMesh.visible = true;
    footprintMesh.instanceMatrix.needsUpdate = true;
    if (footprintMesh.instanceColor) footprintMesh.instanceColor.needsUpdate = true;
  }

  function update(dt: number, movement?: ChristmasPlayerMovementInput) {
    if (disposed || !enabled || dt <= 0) return;
    const clampedDt = Math.min(dt, 0.05);

    // 1. Update pooled flying Santa hats (lightweight ballistic hop + ground rest + 2s shrink fade)
    if (activeFlyingHatCount > 0) {
      let aliveHats = 0;
      for (let i = 0; i < flyingHats.length; i++) {
        const slot = flyingHats[i];
        if (!slot.active) continue;
        slot.age += clampedDt;
        if (slot.age >= CHRISTMAS_FLYING_HAT_LIFETIME_SEC) {
          slot.active = false;
          slot.mesh.visible = false;
          continue;
        }
        aliveHats++;

        // Kinematic gravity + single soft ground bounce
        if (slot.mesh.position.y > 0.04 || slot.vy > 0) {
          slot.vy -= 11.5 * clampedDt;
          slot.mesh.position.x += slot.vx * clampedDt;
          slot.mesh.position.y += slot.vy * clampedDt;
          slot.mesh.position.z += slot.vz * clampedDt;
          slot.mesh.rotation.x += slot.rx * clampedDt;
          slot.mesh.rotation.y += slot.ry * clampedDt;
          slot.mesh.rotation.z += slot.rz * clampedDt;

          if (slot.mesh.position.y <= 0.04) {
            slot.mesh.position.y = 0.04;
            if (!slot.bounced && slot.vy < -1.0) {
              slot.bounced = true;
              slot.vy = -slot.vy * 0.26;
              slot.vx *= 0.42;
              slot.vz *= 0.42;
              slot.rx *= 0.35;
              slot.ry *= 0.4;
              slot.rz *= 0.35;
            } else {
              slot.vy = 0;
              slot.vx *= 0.2;
              slot.vz *= 0.2;
              slot.rx = 0;
              slot.ry = 0;
              slot.rz = 0;
            }
          }
        } else {
          // Resting on snow floor with tiny friction slide
          slot.mesh.position.x += slot.vx * clampedDt;
          slot.mesh.position.z += slot.vz * clampedDt;
          const damp = Math.exp(-8 * clampedDt);
          slot.vx *= damp;
          slot.vz *= damp;
        }

        // Smooth fade-out shrink during final 0.45s of the 2-second lifetime
        const remaining = CHRISTMAS_FLYING_HAT_LIFETIME_SEC - slot.age;
        if (remaining < 0.45) {
          const t = Math.max(0, remaining / 0.45);
          slot.mesh.scale.setScalar(slot.baseScale * t * t);
        }
      }
      activeFlyingHatCount = aliveHats;
    }

    // 2. Update pooled icy bullet impact sparks
    if (activeIceCount > 0) {
      let aliveIce = 0;
      for (let i = 0; i < iceSlots.length; i++) {
        const slot = iceSlots[i];
        if (!slot.active) continue;
        slot.age += clampedDt;
        if (slot.age >= slot.life) {
          slot.active = false;
          _dummy.position.set(0, -100, 0);
          _dummy.scale.set(0, 0, 0);
          _dummy.updateMatrix();
          iceMesh.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        aliveIce++;
        slot.vy -= 7.8 * clampedDt;
        slot.x += slot.vx * clampedDt;
        slot.y = Math.max(0.02, slot.y + slot.vy * clampedDt);
        slot.z += slot.vz * clampedDt;
        slot.rotX += 5.5 * clampedDt;
        slot.rotY += 6.2 * clampedDt;

        const progress = slot.age / slot.life;
        const s = slot.baseScale * Math.max(0.02, 1 - progress);
        _dummy.position.set(slot.x, slot.y, slot.z);
        _dummy.rotation.set(slot.rotX, slot.rotY, 0);
        _dummy.scale.setScalar(s);
        _dummy.updateMatrix();
        iceMesh.setMatrixAt(i, _dummy.matrix);
      }
      activeIceCount = aliveIce;
      iceMesh.instanceMatrix.needsUpdate = true;
      if (aliveIce === 0) {
        iceMesh.visible = false;
      }
    }

    // 3. Spawn & fade snowy footprints in circular 8-slot pool
    if (movement) {
      if (!hasPrevPos) {
        prevPlayerX = movement.x;
        prevPlayerZ = movement.z;
        hasPrevPos = true;
      } else {
        const stepDist = Math.hypot(movement.x - prevPlayerX, movement.z - prevPlayerZ);
        prevPlayerX = movement.x;
        prevPlayerZ = movement.z;
        if (stepDist > 3.5) {
          // Ignore teleports/respawns
          strideAccum = 0;
        } else if (movement.walkingOnGround && stepDist > 0.001) {
          strideAccum += stepDist;
          if (strideAccum >= CHRISTMAS_FOOTPRINT_STRIDE_DIST) {
            strideAccum %= CHRISTMAS_FOOTPRINT_STRIDE_DIST;
            placeFootprint(movement.x, movement.z, movement.yaw);
          }
        }
      }
    }

    if (activeFootprintCount > 0) {
      let aliveFootprints = 0;
      let colorDirty = false;
      for (let i = 0; i < footprintSlots.length; i++) {
        const slot = footprintSlots[i];
        if (!slot.active) continue;
        slot.age += clampedDt;
        if (slot.age >= CHRISTMAS_FOOTPRINT_LIFETIME_SEC) {
          slot.active = false;
          _dummy.position.set(0, -100, 0);
          _dummy.scale.set(0, 0, 0);
          _dummy.updateMatrix();
          footprintMesh.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        aliveFootprints++;

        // Smoothly lighten into the white snow and dissolve out over the final 1.2s
        const progress = slot.age / CHRISTMAS_FOOTPRINT_LIFETIME_SEC;
        _tmpColor.copy(FOOTPRINT_FRESH_COLOR).lerp(FOOTPRINT_FADE_COLOR, progress);
        footprintMesh.setColorAt(i, _tmpColor);
        colorDirty = true;

        const fadeScale = progress > 0.52 ? Math.max(0.02, 1 - (progress - 0.52) / 0.48) : 1;
        _dummy.position.set(slot.x, 0.025, slot.z);
        _dummy.rotation.set(0, slot.yaw, 0);
        _dummy.scale.set(fadeScale, 1, fadeScale);
        _dummy.updateMatrix();
        footprintMesh.setMatrixAt(i, _dummy.matrix);
      }
      activeFootprintCount = aliveFootprints;
      footprintMesh.instanceMatrix.needsUpdate = true;
      if (colorDirty && footprintMesh.instanceColor) {
        footprintMesh.instanceColor.needsUpdate = true;
      }
      if (aliveFootprints === 0) {
        footprintMesh.visible = false;
      }
    }
  }

  function dispose() {
    if (disposed) return;
    setEnabled(false);
    disposed = true;
    botHats.clear();
    pickupGifts.clear();
    for (let i = 0; i < flyingHats.length; i++) {
      scene.remove(flyingHats[i].mesh);
    }
    scene.remove(iceMesh);
    scene.remove(footprintMesh);
    sharedSantaHatGeo.dispose();
    sharedSantaHatMat.dispose();
    sharedGiftRedGeo.dispose();
    sharedGiftGreenGeo.dispose();
    sharedGiftMat.dispose();
    sharedIceGeo.dispose();
    sharedIceMat.dispose();
    sharedFootprintGeo.dispose();
    sharedFootprintMat.dispose();
  }

  function getRuntimeState(): ChristmasGameplayFxStateSnapshot {
    let attachedBotHatCount = 0;
    let poppedBotHatCount = 0;
    botHats.forEach((rec) => {
      if (rec.popped) poppedBotHatCount++;
      if (rec.mesh.visible && rec.mesh.parent) attachedBotHatCount++;
    });
    return {
      enabled,
      attachedBotHatCount,
      poppedBotHatCount,
      activeFlyingHatCount,
      swappedPickupCount: pickupGifts.size,
      activeIceParticleCount: activeIceCount,
      activeFootprintCount,
      sharedSantaHatGeometry: sharedSantaHatGeo,
      sharedSantaHatMaterial: sharedSantaHatMat,
      sharedGiftRedGeometry: sharedGiftRedGeo,
      sharedGiftGreenGeometry: sharedGiftGreenGeo,
      sharedGiftMaterial: sharedGiftMat,
      sharedIceGeometry: sharedIceGeo,
      sharedIceMaterial: sharedIceMat,
      sharedFootprintGeometry: sharedFootprintGeo,
      sharedFootprintMaterial: sharedFootprintMat,
    };
  }

  return {
    isEnabled: () => enabled,
    setEnabled,
    attachBot,
    detachBot,
    syncBots,
    popBotSantaHat,
    syncPickups,
    spawnIceImpact,
    update,
    resetRuntimeFx,
    dispose,
    getRuntimeState,
  };
}
