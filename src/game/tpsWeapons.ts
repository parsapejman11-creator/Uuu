import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Ground-up 3D Weapons built specifically for Third-Person Shooter (3P) visibility & IK:
 * - Realistic real-world scale against a 1.75m character:
 *   - Slot 1 Rifle / AK: ~0.88m long (barrel, gas tube, front sight, handguard, curved mag, receiver, grip, stock)
 *   - Slot 2 Sniper / Void Piercer: ~1.18m long (fluted barrel, muzzle brake, elevated scope, bolt knob, chassis stock)
 *   - Slot 3 Pistol: ~0.24m long (slide, frame, grip, tactical rail, iron sights)
 *   - Melee Katana: ~0.92m long (tsuka hilt, guard, crisp blade)
 * - Every weapon exposes 3 explicit Object3D sockets:
 *   - `gripSocket` (origin — mounts in Right Hand palm, barrel pointing strictly along +Z)
 *   - `foregripSocket` (exact world-space target that Left Hand reaches to grip via 2-bone IK)
 *   - `muzzleSocket` (exact barrel tip where muzzle flash & 3D bullet tracers originate)
 * - All geometries & materials are cached once and shared across all characters (60 FPS safe).
 */

export type TpsWeaponKind = 'none' | 'rifle' | 'sniper' | 'pistol' | 'melee';

export interface TpsWeaponRig {
  root: THREE.Group;
  gripSocket: THREE.Object3D;
  foregripSocket: THREE.Object3D;
  muzzleSocket: THREE.Object3D;
  muzzleFlashSprite: THREE.Mesh;
  activeKind: TpsWeaponKind;
  setKind: (kind: TpsWeaponKind) => void;
  triggerMuzzleFlash: (durationSec?: number) => void;
  updateFlash: (dt: number) => void;
  getMuzzleWorldPos: (out: THREE.Vector3) => THREE.Vector3;
  getForegripWorldPos: (out: THREE.Vector3) => THREE.Vector3;
}

interface SharedTpsWeaponCache {
  rifleBodyGeo: THREE.BufferGeometry;
  rifleAccentGeo: THREE.BufferGeometry;
  sniperBodyGeo: THREE.BufferGeometry;
  sniperAccentGeo: THREE.BufferGeometry;
  pistolBodyGeo: THREE.BufferGeometry;
  pistolAccentGeo: THREE.BufferGeometry;
  meleeBodyGeo: THREE.BufferGeometry;
  meleeAccentGeo: THREE.BufferGeometry;
  flashGeo: THREE.BufferGeometry;
  gunMetalMat: THREE.MeshStandardMaterial;
  gunRimAccentMat: THREE.MeshStandardMaterial;
  sniperVoidAccentMat: THREE.MeshStandardMaterial;
  bladeSteelMat: THREE.MeshStandardMaterial;
  flashMat: THREE.MeshBasicMaterial;
}

let sharedCache: SharedTpsWeaponCache | null = null;

function boxPart(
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

function cylPart(
  rTop: number,
  rBot: number,
  len: number,
  x: number,
  y: number,
  z: number,
  segs = 8
): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(rTop, rBot, len, segs);
  g.rotateX(Math.PI / 2); // Align cylinder length along +Z barrel axis
  g.translate(x, y, z);
  return g;
}

function mergeSafe(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const nonIndexed = parts.map((p) => {
    const out = p.index ? p.toNonIndexed() : p;
    if (out !== p) p.dispose();
    return out;
  });
  const merged = mergeGeometries(nonIndexed, false) || new THREE.BoxGeometry(0.06, 0.08, 0.7);
  nonIndexed.forEach((p) => p.dispose());
  return merged;
}

function getSharedCache(): SharedTpsWeaponCache {
  if (sharedCache) return sharedCache;

  // -------------------------------------------------------------------------
  // SLOT 1: RIFLE / AK (~0.88m total length: stock z=-0.24 -> muzzle z=+0.64)
  // Grip center at (0, 0, 0), barrel points strictly along +Z
  // -------------------------------------------------------------------------
  const rifleBodyGeo = mergeSafe([
    boxPart(0.056, 0.092, 0.34, 0, 0.045, 0.12), // stamped receiver
    boxPart(0.044, 0.11, 0.054, 0, -0.042, 0.0, -0.24), // angled pistol grip
    boxPart(0.044, 0.096, 0.25, 0, 0.025, -0.145), // shoulder stock
    boxPart(0.054, 0.036, 0.06, 0, -0.015, -0.24), // buttpad
    boxPart(0.062, 0.072, 0.23, 0, 0.04, 0.37), // ventilated handguard
    cylPart(0.015, 0.015, 0.36, 0, 0.052, 0.46, 8), // barrel
    cylPart(0.012, 0.012, 0.2, 0, 0.082, 0.38, 6), // gas tube
    boxPart(0.042, 0.185, 0.072, 0, -0.075, 0.21, 0.26), // iconic curved AK magazine
    boxPart(0.014, 0.048, 0.022, 0, 0.092, 0.59), // front iron sight post
  ]);
  const rifleAccentGeo = mergeSafe([
    boxPart(0.044, 0.018, 0.26, 0, 0.098, 0.14), // crisp top picatinny rail highlight
    boxPart(0.036, 0.04, 0.09, 0, 0.122, 0.13), // compact reflex optic housing
    cylPart(0.02, 0.018, 0.055, 0, 0.052, 0.635, 8), // slant muzzle brake
    boxPart(0.066, 0.024, 0.18, 0, 0.042, 0.37), // brushed handguard accent rib
  ]);

  // -------------------------------------------------------------------------
  // SLOT 2: SNIPER / VOID PIERCER (~1.18m total length: z=-0.28 -> z=+0.90)
  // -------------------------------------------------------------------------
  const sniperBodyGeo = mergeSafe([
    boxPart(0.06, 0.092, 0.44, 0, 0.042, 0.17), // precision chassis receiver
    boxPart(0.042, 0.115, 0.054, 0, -0.042, 0.0, -0.18), // vertical sniper grip
    boxPart(0.044, 0.105, 0.28, 0, 0.022, -0.16), // thumbhole tactical stock
    boxPart(0.052, 0.042, 0.14, 0, 0.088, -0.15), // cheek riser
    cylPart(0.016, 0.02, 0.56, 0, 0.06, 0.62, 8), // long fluted heavy barrel
    boxPart(0.046, 0.125, 0.088, 0, -0.045, 0.22), // .338 Lapua box magazine
    cylPart(0.01, 0.01, 0.08, -0.048, 0.055, 0.05, 6), // bolt handle knob
  ]);
  const sniperAccentGeo = mergeSafe([
    cylPart(0.028, 0.024, 0.34, 0, 0.132, 0.22, 10), // elevated telescopic scope tube
    boxPart(0.028, 0.045, 0.024, 0, 0.102, 0.14), // rear scope mount ring
    boxPart(0.028, 0.045, 0.024, 0, 0.102, 0.3), // front scope mount ring
    boxPart(0.048, 0.046, 0.085, 0, 0.06, 0.89), // multi-chamber muzzle brake
    boxPart(0.066, 0.018, 0.34, 0, 0.065, 0.25), // Void Piercer cyan/teal energy side rail
  ]);

  // -------------------------------------------------------------------------
  // SLOT 3: PISTOL / G18 (~0.24m total length: z=-0.04 -> z=+0.20)
  // -------------------------------------------------------------------------
  const pistolBodyGeo = mergeSafe([
    boxPart(0.036, 0.036, 0.21, 0, 0.022, 0.075), // lower polymer frame & tactical rail
    boxPart(0.034, 0.105, 0.05, 0, -0.04, 0.0, -0.22), // angled stippled grip
    boxPart(0.03, 0.022, 0.054, 0, -0.095, -0.012), // extended mag baseplate
  ]);
  const pistolAccentGeo = mergeSafe([
    boxPart(0.038, 0.036, 0.22, 0, 0.055, 0.08), // brushed steel upper slide
    boxPart(0.012, 0.014, 0.018, 0, 0.078, 0.18), // front iron sight
    boxPart(0.026, 0.012, 0.016, 0, 0.077, -0.02), // rear iron sight
  ]);

  // -------------------------------------------------------------------------
  // MELEE: KATANA (~0.92m total length)
  // -------------------------------------------------------------------------
  const meleeBodyGeo = mergeSafe([
    boxPart(0.026, 0.032, 0.24, 0, 0, -0.04), // tsuka hilt
    boxPart(0.075, 0.075, 0.014, 0, 0, 0.085), // tsuba guard
  ]);
  const meleeAccentGeo = mergeSafe([
    boxPart(0.012, 0.036, 0.74, 0, 0.005, 0.46), // honed steel blade
  ]);

  // Lightweight star/cone additive muzzle flash mesh at muzzleSocket
  const flashGeo = mergeSafe([
    boxPart(0.045, 0.22, 0.045, 0, 0, 0.04),
    boxPart(0.22, 0.045, 0.045, 0, 0, 0.04),
    cylPart(0.005, 0.075, 0.26, 0, 0, 0.14, 6),
  ]);

  const gunMetalMat = new THREE.MeshStandardMaterial({
    color: 0x26303d,
    roughness: 0.52,
    metalness: 0.48,
    envMapIntensity: 0.35,
  });
  const gunRimAccentMat = new THREE.MeshStandardMaterial({
    color: 0x7b8ea3,
    roughness: 0.36,
    metalness: 0.65,
    envMapIntensity: 0.45,
  });
  const sniperVoidAccentMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: new THREE.Color(0x0ea5e9),
    emissiveIntensity: 0.55,
    roughness: 0.32,
    metalness: 0.55,
    envMapIntensity: 0.42,
  });
  const bladeSteelMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.26,
    metalness: 0.82,
    envMapIntensity: 0.55,
  });
  const flashMat = new THREE.MeshBasicMaterial({
    color: 0xffd166,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  sharedCache = {
    rifleBodyGeo,
    rifleAccentGeo,
    sniperBodyGeo,
    sniperAccentGeo,
    pistolBodyGeo,
    pistolAccentGeo,
    meleeBodyGeo,
    meleeAccentGeo,
    flashGeo,
    gunMetalMat,
    gunRimAccentMat,
    sniperVoidAccentMat,
    bladeSteelMat,
    flashMat,
  };
  return sharedCache;
}

const SOCKET_LAYOUTS: Record<
  TpsWeaponKind,
  { foregrip: [number, number, number]; muzzle: [number, number, number] }
> = {
  none: { foregrip: [0, 0, 0.2], muzzle: [0, 0, 0.3] },
  rifle: { foregrip: [0.01, 0.015, 0.34], muzzle: [0, 0.052, 0.67] },
  sniper: { foregrip: [0.01, 0.02, 0.38], muzzle: [0, 0.06, 0.94] },
  pistol: { foregrip: [0.015, -0.025, 0.02], muzzle: [0, 0.055, 0.21] },
  melee: { foregrip: [0, 0, -0.09], muzzle: [0, 0.005, 0.82] },
};

/**
 * Instantiates a 3P weapon rig sharing cached geometries/materials with explicit
 * `gripSocket`, `foregripSocket`, and `muzzleSocket` transforms.
 */
export function createTpsWeaponRig(initialKind: TpsWeaponKind = 'rifle'): TpsWeaponRig {
  const cache = getSharedCache();

  const root = new THREE.Group();
  root.name = 'tps_weapon_root';

  const gripSocket = new THREE.Object3D();
  gripSocket.name = 'gripSocket';
  gripSocket.position.set(0, 0, 0);
  root.add(gripSocket);

  const foregripSocket = new THREE.Object3D();
  foregripSocket.name = 'foregripSocket';
  root.add(foregripSocket);

  const muzzleSocket = new THREE.Object3D();
  muzzleSocket.name = 'muzzleSocket';
  root.add(muzzleSocket);

  const bodyMesh = new THREE.Mesh(cache.rifleBodyGeo, cache.gunMetalMat);
  bodyMesh.castShadow = false;
  bodyMesh.receiveShadow = false;
  bodyMesh.frustumCulled = false;
  root.add(bodyMesh);

  const accentMesh = new THREE.Mesh(cache.rifleAccentGeo, cache.gunRimAccentMat);
  accentMesh.castShadow = false;
  accentMesh.receiveShadow = false;
  accentMesh.frustumCulled = false;
  root.add(accentMesh);

  const muzzleFlashSprite = new THREE.Mesh(cache.flashGeo, cache.flashMat);
  muzzleFlashSprite.visible = false;
  muzzleFlashSprite.castShadow = false;
  muzzleFlashSprite.receiveShadow = false;
  muzzleSocket.add(muzzleFlashSprite);

  let flashTimer = 0;
  let activeKind: TpsWeaponKind = initialKind;

  const applyKind = (kind: TpsWeaponKind) => {
    activeKind = kind;
    const layout = SOCKET_LAYOUTS[kind] || SOCKET_LAYOUTS.rifle;
    foregripSocket.position.set(layout.foregrip[0], layout.foregrip[1], layout.foregrip[2]);
    muzzleSocket.position.set(layout.muzzle[0], layout.muzzle[1], layout.muzzle[2]);

    if (kind === 'none') {
      bodyMesh.visible = false;
      accentMesh.visible = false;
      muzzleFlashSprite.visible = false;
      return;
    }

    bodyMesh.visible = true;
    accentMesh.visible = true;
    if (kind === 'sniper') {
      bodyMesh.geometry = cache.sniperBodyGeo;
      bodyMesh.material = cache.gunMetalMat;
      accentMesh.geometry = cache.sniperAccentGeo;
      accentMesh.material = cache.sniperVoidAccentMat;
    } else if (kind === 'pistol') {
      bodyMesh.geometry = cache.pistolBodyGeo;
      bodyMesh.material = cache.gunMetalMat;
      accentMesh.geometry = cache.pistolAccentGeo;
      accentMesh.material = cache.gunRimAccentMat;
    } else if (kind === 'melee') {
      bodyMesh.geometry = cache.meleeBodyGeo;
      bodyMesh.material = cache.gunMetalMat;
      accentMesh.geometry = cache.meleeAccentGeo;
      accentMesh.material = cache.bladeSteelMat;
    } else {
      bodyMesh.geometry = cache.rifleBodyGeo;
      bodyMesh.material = cache.gunMetalMat;
      accentMesh.geometry = cache.rifleAccentGeo;
      accentMesh.material = cache.gunRimAccentMat;
    }
  };

  applyKind(initialKind);

  return {
    root,
    gripSocket,
    foregripSocket,
    muzzleSocket,
    muzzleFlashSprite,
    get activeKind() {
      return activeKind;
    },
    setKind: (kind: TpsWeaponKind) => {
      if (kind !== activeKind) applyKind(kind);
    },
    triggerMuzzleFlash: (durationSec = 0.055) => {
      if (activeKind === 'none' || activeKind === 'melee') return;
      flashTimer = Math.max(flashTimer, durationSec);
      muzzleFlashSprite.visible = true;
      muzzleFlashSprite.rotation.z = Math.random() * Math.PI;
      const sc = activeKind === 'sniper' ? 1.35 : activeKind === 'pistol' ? 0.72 : 1.0;
      muzzleFlashSprite.scale.setScalar(sc * (0.85 + Math.random() * 0.3));
    },
    updateFlash: (dt: number) => {
      if (flashTimer > 0) {
        flashTimer -= dt;
        if (flashTimer <= 0) {
          flashTimer = 0;
          muzzleFlashSprite.visible = false;
        }
      }
    },
    getMuzzleWorldPos: (out: THREE.Vector3) => {
      muzzleSocket.updateWorldMatrix(true, false);
      return muzzleSocket.getWorldPosition(out);
    },
    getForegripWorldPos: (out: THREE.Vector3) => {
      foregripSocket.updateWorldMatrix(true, false);
      return foregripSocket.getWorldPosition(out);
    },
  };
}

let cachedHolsterAccentMat: THREE.MeshStandardMaterial | null = null;

/**
 * Lightweight holstered back weapon slung naturally at a diagonal (~42 deg) across the character's
 * back with subtle matte-metal shading (never bright vertical neon).
 * Reuses shared cached geometries/materials (2 tiny draw calls, zero allocations).
 */
export function createHolsteredBackWeapon(kind: 'rifle' | 'sniper' = 'sniper'): THREE.Group {
  const cache = getSharedCache();
  if (!cachedHolsterAccentMat) {
    cachedHolsterAccentMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.68,
      metalness: 0.42,
      envMapIntensity: 0.2,
    });
  }
  const group = new THREE.Group();
  group.name = 'tps_holstered_back_weapon';

  const body = new THREE.Mesh(
    kind === 'sniper' ? cache.sniperBodyGeo : cache.rifleBodyGeo,
    cache.gunMetalMat
  );
  const accent = new THREE.Mesh(
    kind === 'sniper' ? cache.sniperAccentGeo : cache.rifleAccentGeo,
    cachedHolsterAccentMat
  );
  body.castShadow = false;
  body.receiveShadow = false;
  accent.castShadow = false;
  accent.receiveShadow = false;

  // Slung naturally at a clean ~42 deg diagonal across the back (centered on torso, never vertical)
  const sub = new THREE.Group();
  sub.add(body, accent);
  // Weapon geometry extends along +Z from -0.25 to +0.90; shift center near (0,0,0) before diagonal rotation
  sub.position.set(0, 0, -0.22);
  group.add(sub);

  group.position.set(0.0, 0.03, -0.155);
  group.rotation.order = 'ZYX';
  // Tilt barrel diagonally up-left across shoulder blades (~42 deg diagonal in X-Y plane, flush against back)
  group.rotation.set(-Math.PI * 0.5, 0.04, -0.78);
  group.scale.setScalar(0.68);
  return group;
}
