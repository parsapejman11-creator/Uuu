import * as THREE from 'three';
import { type SecretSkinId } from './cosmetics';

/**
 * Production-grade Three.js v7 Character Skin & 8-Clip Animation FSM Engine.
 *
 * Built strictly from programmatic GLB inspection of all 5 unified v7 models:
 * - `secret_hinata.glb`  (188 bones, full fingers, 8 clips, 4 morph targets)
 * - `secret_gwen.glb`    (29 bones, NO finger bones, 8 clips, 4 morph targets)
 * - `secret_nami.glb`    (33 bones, single-joint fingers, 8 clips, 6 morph targets incl. HairSway/HairLag)
 * - `secret_tashigi.glb` (157 bones, full fingers, 8 clips, 8 morph targets)
 * - `secret_hancock.glb` (158 bones, full fingers, 8 clips)
 *
 * Strictly enforces:
 * - NO DRACOLoader (all 5 models are uncompressed GLB)
 * - Original GLB materials & sRGB textures preserved untouched (only surgical culling/cape/glasses safety)
 * - Baked morph target & hair/body physics untouched (zero external spring physics)
 * - `frustumCulled = false` on all SkinnedMeshes
 * - Exact 0.25s `crossFadeTo` transitions, spam-proof reset/interruption, and strict one-shot chaining
 * - Timeline-synced weapon/grenade socket transfers + two-handed foregrip alignment
 * - Hinata slide ground clearance (+eased Y lift) & jump neck angle clamp (<= 20 deg)
 * - Full GPU memory disposal (`geometries`, `materials`, `textures`, `mixer.uncacheRoot`)
 */

export type V7CharacterId = SecretSkinId;

export type V7LoopClipName = 'Standing_Pose' | 'Walk' | 'Gun_Hold_Idle';
export type V7OneShotClipName =
  | 'Gun_Draw'
  | 'Grenade_Draw'
  | 'Weapon_Swap'
  | 'Jump'
  | 'Tactical_Slide';
export type V7ClipName = V7LoopClipName | V7OneShotClipName;

export type V7WeaponPropKind = 'rifle' | 'pistol';
export type V7SocketSlotName = 'handRight' | 'backMount' | 'beltMount' | 'grenadeHand';

export const V7_LOOP_CLIPS: readonly V7LoopClipName[] = [
  'Standing_Pose',
  'Walk',
  'Gun_Hold_Idle',
];

export const V7_ONESHOT_CLIPS: readonly V7OneShotClipName[] = [
  'Gun_Draw',
  'Grenade_Draw',
  'Weapon_Swap',
  'Jump',
  'Tactical_Slide',
];

export const V7_ALL_CLIPS: readonly V7ClipName[] = [
  ...V7_LOOP_CLIPS,
  ...V7_ONESHOT_CLIPS,
];

export const V7_CROSSFADE_SEC = 0.25;

export interface SocketTransform {
  position: [number, number, number];
  rotation: [number, number, number]; // Euler XYZ radians
  scale: number;
}

export interface V7CharacterSocketConfig {
  id: V7CharacterId;
  nameEn: string;
  nameFa: string;
  modelUrl: string;
  fingerRig: 'full' | 'single-joint' | 'none';
  bones: {
    handRight: string;
    handLeft: string;
    backMount: string;
    beltMount: string;
    neck: string;
    head: string;
    hips: string;
  };
  /** Exact normalized clip timestamps (0..1) audited from the v7 GLB trajectories */
  timings: {
    /** Normalized time in Gun_Draw when weapon transfers from holster to right hand */
    gunDrawGrabT: number;
    /** Normalized time in Weapon_Swap when weapon transfers from back mount to right hand */
    weaponSwapGrabT: number;
    /** Normalized time in Grenade_Draw when grenade leaves belt to right hand */
    grenadeGrabT: number;
    /** Normalized time in Grenade_Draw when left hand pulls the grenade pin */
    grenadePinPullT: number;
    /** Normalized time in Grenade_Draw when grenade returns to belt */
    grenadeReturnT: number;
  };
  sockets: {
    /** Right-hand rifle/pistol grip offset in world-calibrated grip frame (meters & radians) */
    handRight: SocketTransform;
    /** Pistol-specific extra right-hand offset */
    pistolRight: SocketTransform;
    /** Diagonal back weapon holster relative to upright chest mount (meters & radians) */
    backMount: SocketTransform;
    /** Waist holster offset for Gun_Draw start relative to upright hips mount */
    waistHolster: SocketTransform;
    /** Belt grenade mount relative to upright hips mount */
    beltMount: SocketTransform;
    /** Grenade palm offset relative to right hand */
    grenadeHand: SocketTransform;
  };
  /** Optional character-specific runtime edge-case guards */
  runtimeFixes?: {
    /** Smooth Y lift (meters) during Tactical_Slide so minY never drops below y = 0 */
    slideFloorLiftM?: number;
    /** Max anatomical neck rotation (degrees) relative to Standing_Pose rest during Jump */
    jumpMaxNeckDeg?: number;
    /** Enforce DoubleSide & balanced shading on cape/cloak materials */
    fixCapeMaterials?: boolean;
    /** Verify glasses render cleanly without hiding eyes */
    fixGlassesSorting?: boolean;
  };
}

/**
 * Exact programmatically-audited per-character bone & socket table.
 * Every bone name matches Three.js `GLTFLoader` parsed `Object3D.name` verbatim.
 */
export const WEAPON_SOCKETS: Record<V7CharacterId, V7CharacterSocketConfig> = {
  hinata: {
    id: 'hinata',
    nameEn: 'Hinata',
    nameFa: 'هیناتا',
    modelUrl: 'models/secret_hinata.glb',
    fingerRig: 'full',
    bones: {
      handRight: 'wrist_018',
      handLeft: 'wrist_2_039',
      backMount: 'upper_06',
      beltMount: 'hips_03',
      neck: 'lower_2_055',
      head: 'neck1_0132',
      hips: 'hips_03',
    },
    timings: {
      gunDrawGrabT: 0.2,
      weaponSwapGrabT: 0.45,
      grenadeGrabT: 0.2,
      grenadePinPullT: 0.38,
      grenadeReturnT: 0.88,
    },
    sockets: {
      handRight: { position: [0.0, -0.036, 0.042], rotation: [0, 0, 0], scale: 0.84 },
      pistolRight: { position: [0.0, -0.026, 0.036], rotation: [0, 0, 0], scale: 0.92 },
      // [-pi/2, 0.72, pi/2] aligns rifle strictly flat diagonally in the XY back plane (zero Z torso piercing)
      backMount: { position: [-0.09, -0.04, -0.17], rotation: [-1.5708, 0.72, 1.5708], scale: 0.82 },
      waistHolster: { position: [-0.15, -0.04, -0.03], rotation: [1.5708, 0.0, 0.14], scale: 0.84 },
      beltMount: { position: [-0.135, -0.03, 0.045], rotation: [0.08, 0.2, -0.18], scale: 1.0 },
      grenadeHand: { position: [0.0, -0.028, 0.034], rotation: [0.2, 0.0, 0.15], scale: 1.0 },
    },
    runtimeFixes: {
      slideFloorLiftM: 0.016,
      jumpMaxNeckDeg: 20,
    },
  },
  gwen: {
    id: 'gwen',
    nameEn: 'Gwen',
    nameFa: 'گوئن',
    modelUrl: 'models/secret_gwen.glb',
    fingerRig: 'none',
    bones: {
      handRight: 'arm_right_hand_09',
      handLeft: 'arm_left_hand_035',
      backMount: 'chest',
      beltMount: 'hips',
      neck: 'neck_030',
      head: 'head_031',
      hips: 'hips',
    },
    timings: {
      gunDrawGrabT: 0.16,
      weaponSwapGrabT: 0.32,
      grenadeGrabT: 0.17,
      grenadePinPullT: 0.38,
      grenadeReturnT: 0.88,
    },
    sockets: {
      // Tightly seated into palm center since Gwen has 0 finger bones (prevents floating or wrist clipping)
      handRight: { position: [0.004, -0.034, 0.046], rotation: [0.03, 0, 0], scale: 0.82 },
      pistolRight: { position: [0.004, -0.024, 0.042], rotation: [0.02, 0, 0], scale: 0.9 },
      backMount: { position: [-0.09, -0.02, -0.175], rotation: [-1.5708, 0.72, 1.5708], scale: 0.82 },
      waistHolster: { position: [-0.155, -0.03, -0.025], rotation: [1.5708, 0.0, 0.14], scale: 0.82 },
      beltMount: { position: [-0.155, -0.02, 0.055], rotation: [0.08, 0.2, -0.15], scale: 1.0 },
      grenadeHand: { position: [0.005, -0.024, 0.038], rotation: [0.15, 0, 0.12], scale: 0.96 },
    },
  },
  nami: {
    id: 'nami',
    nameEn: 'Nami',
    nameFa: 'نامی',
    modelUrl: 'models/secret_nami.glb',
    fingerRig: 'single-joint',
    bones: {
      handRight: 'handR',
      handLeft: 'handL',
      backMount: 'spine2',
      beltMount: 'pelvis',
      neck: 'neck',
      head: 'head',
      hips: 'pelvis',
    },
    timings: {
      gunDrawGrabT: 0.27,
      weaponSwapGrabT: 0.25,
      grenadeGrabT: 0.23,
      grenadePinPullT: 0.53,
      grenadeReturnT: 0.88,
    },
    sockets: {
      // Calibrated specifically for Nami's single-joint fingers (fingR0..3 + thumbR)
      handRight: { position: [0.002, -0.038, 0.042], rotation: [0.02, 0, 0], scale: 0.8 },
      pistolRight: { position: [0.002, -0.026, 0.036], rotation: [0.02, 0, 0], scale: 0.9 },
      backMount: { position: [-0.09, -0.03, -0.17], rotation: [-1.5708, 0.72, 1.5708], scale: 0.82 },
      waistHolster: { position: [-0.145, -0.03, -0.025], rotation: [1.5708, 0.0, 0.14], scale: 0.82 },
      beltMount: { position: [-0.13, -0.02, 0.05], rotation: [0.08, 0.2, -0.16], scale: 1.0 },
      grenadeHand: { position: [0.004, -0.028, 0.034], rotation: [0.18, 0, 0.14], scale: 0.98 },
    },
  },
  tashigi: {
    id: 'tashigi',
    nameEn: 'Tashigi',
    nameFa: 'تاشیگی',
    modelUrl: 'models/secret_tashigi.glb',
    fingerRig: 'full',
    bones: {
      handRight: 'Bip001_R_Hand_126',
      handLeft: 'Bip001_L_Hand_32',
      backMount: 'Bip001_Spine2_153',
      beltMount: 'Bip001_Pelvis_16',
      neck: 'Bip001_Neck_106',
      head: 'Bip001_Head_105',
      hips: 'Bip001_Pelvis_16',
    },
    timings: {
      gunDrawGrabT: 0.17,
      weaponSwapGrabT: 0.24,
      grenadeGrabT: 0.12,
      grenadePinPullT: 0.6,
      grenadeReturnT: 0.88,
    },
    sockets: {
      handRight: { position: [0.0, -0.036, 0.04], rotation: [0, 0, 0], scale: 0.84 },
      pistolRight: { position: [0.0, -0.026, 0.034], rotation: [0, 0, 0], scale: 0.92 },
      // Extra -Z clearance so flat-slung rifle sits cleanly behind Tashigi's Marine Justice cloak
      backMount: { position: [-0.09, -0.02, -0.255], rotation: [-1.5708, 0.72, 1.5708], scale: 0.82 },
      waistHolster: { position: [-0.165, -0.03, -0.03], rotation: [1.5708, 0.0, 0.14], scale: 0.84 },
      beltMount: { position: [-0.145, -0.02, 0.06], rotation: [0.08, 0.2, -0.16], scale: 1.0 },
      grenadeHand: { position: [0.0, -0.028, 0.034], rotation: [0.18, 0, 0.12], scale: 1.0 },
    },
    runtimeFixes: {
      fixCapeMaterials: true,
      fixGlassesSorting: true,
    },
  },
  hancock: {
    id: 'hancock',
    nameEn: 'Boa Hancock',
    nameFa: 'بانو هنکوک',
    modelUrl: 'models/secret_hancock.glb',
    fingerRig: 'full',
    bones: {
      handRight: 'Bip001_R_Hand_140',
      handLeft: 'Bip001_L_Hand_117',
      backMount: 'Bip001_Spine2_152',
      beltMount: 'Bip001_Pelvis_40',
      neck: 'Bip001_Neck_101',
      head: 'Bip001_Head_100',
      hips: 'Bip001_Pelvis_40',
    },
    timings: {
      gunDrawGrabT: 0.23,
      weaponSwapGrabT: 0.52,
      grenadeGrabT: 0.12,
      grenadePinPullT: 0.6,
      grenadeReturnT: 0.88,
    },
    sockets: {
      handRight: { position: [0.0, -0.036, 0.042], rotation: [0, 0, 0], scale: 0.84 },
      pistolRight: { position: [0.0, -0.026, 0.036], rotation: [0, 0, 0], scale: 0.92 },
      backMount: { position: [-0.09, -0.02, -0.185], rotation: [-1.5708, 0.72, 1.5708], scale: 0.82 },
      waistHolster: { position: [-0.155, -0.03, -0.03], rotation: [1.5708, 0.0, 0.14], scale: 0.84 },
      beltMount: { position: [-0.14, -0.02, 0.06], rotation: [0.08, 0.2, -0.16], scale: 1.0 },
      grenadeHand: { position: [0.0, -0.028, 0.034], rotation: [0.18, 0, 0.12], scale: 1.0 },
    },
  },
};

export const V7_CHARACTER_ORDER: readonly V7CharacterId[] = [
  'hinata',
  'gwen',
  'nami',
  'tashigi',
  'hancock',
];

export function resolveV7ModelUrl(charId: V7CharacterId, baseUrl?: string): string {
  const rel = WEAPON_SOCKETS[charId].modelUrl;
  const rawBase =
    typeof baseUrl === 'string'
      ? baseUrl
      : typeof import.meta !== 'undefined' &&
          (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL
        ? (import.meta as unknown as { env?: { BASE_URL?: string } }).env!.BASE_URL!
        : './';
  const normalizedBase = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  return `${normalizedBase}${rel}`;
}

// ============================================================================
// REALISTICALLY PROPORTIONED TACTICAL PLACEHOLDER PROPS (RIFLE, PISTOL, M67 GRENADE)
// Origin = Right Hand Grip Center, Barrel Points Strictly Along +Z
// ============================================================================

export interface TacticalPropRig {
  rifle: THREE.Group;
  pistol: THREE.Group;
  grenade: THREE.Group;
  grenadePin: THREE.Group;
  grenadePinRestPos: THREE.Vector3;
  dispose: () => void;
}

export function createTacticalPropRig(): TacticalPropRig {
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };

  const matReceiver = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x3b4658, roughness: 0.44, metalness: 0.58 })
  );
  const matBarrel = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x55647a, roughness: 0.34, metalness: 0.72 })
  );
  const matPolymer = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x242c39, roughness: 0.72, metalness: 0.16 })
  );
  const matAccent = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x14b8a6, roughness: 0.35, metalness: 0.35 })
  );
  const matGrenadeBody = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x3b4d34, roughness: 0.62, metalness: 0.25 })
  );
  const matBrass = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd4a942, roughness: 0.3, metalness: 0.85 })
  );
  const matSteel = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xb8c2cc, roughness: 0.28, metalness: 0.88 })
  );

  const addPart = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos: [number, number, number],
    rot: [number, number, number] = [0, 0, 0],
    name?: string
  ) => {
    const m = new THREE.Mesh(trackGeo(geo), mat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.set(rot[0], rot[1], rot[2]);
    if (name) m.name = name;
    m.castShadow = false;
    m.receiveShadow = false;
    parent.add(m);
    return m;
  };

  // --- 1. Tactical Assault Rifle (~0.78m total length, grip at (0,0,0), barrel +Z) ---
  const rifle = new THREE.Group();
  rifle.name = 'tactical_rifle_prop';
  // Pistol grip centered at origin
  addPart(rifle, new THREE.BoxGeometry(0.026, 0.092, 0.036), matPolymer, [0, -0.028, -0.004], [-0.24, 0, 0]);
  // Upper + lower receiver (sleek carbine profile)
  addPart(rifle, new THREE.BoxGeometry(0.034, 0.056, 0.255), matReceiver, [0, 0.04, 0.095]);
  // Top picatinny rail + compact holographic sight
  addPart(rifle, new THREE.BoxGeometry(0.022, 0.01, 0.22), matBarrel, [0, 0.073, 0.11]);
  addPart(rifle, new THREE.BoxGeometry(0.028, 0.03, 0.062), matPolymer, [0, 0.092, 0.09]);
  addPart(rifle, new THREE.BoxGeometry(0.03, 0.005, 0.02), matAccent, [0, 0.108, 0.09]);
  // Vented tactical handguard (foregrip zone ~ z = 0.24..0.40)
  addPart(rifle, new THREE.BoxGeometry(0.036, 0.044, 0.23), matPolymer, [0, 0.04, 0.325]);
  addPart(rifle, new THREE.BoxGeometry(0.022, 0.058, 0.028), matPolymer, [0, -0.006, 0.295], [0.16, 0, 0]); // angled foregrip
  // Barrel + flash hider
  addPart(rifle, new THREE.CylinderGeometry(0.009, 0.01, 0.22, 10), matBarrel, [0, 0.045, 0.52], [Math.PI / 2, 0, 0]);
  addPart(rifle, new THREE.CylinderGeometry(0.013, 0.013, 0.042, 10), matReceiver, [0, 0.045, 0.635], [Math.PI / 2, 0, 0]);
  // Curved magazine
  addPart(rifle, new THREE.BoxGeometry(0.024, 0.135, 0.048), matPolymer, [0, -0.056, 0.165], [0.22, 0, 0]);
  // Collapsible tactical stock
  addPart(rifle, new THREE.BoxGeometry(0.028, 0.058, 0.19), matPolymer, [0, 0.032, -0.12]);
  addPart(rifle, new THREE.BoxGeometry(0.032, 0.088, 0.024), matReceiver, [0, 0.02, -0.215]);

  const rifleMuzzle = new THREE.Object3D();
  rifleMuzzle.name = 'muzzleSocket';
  rifleMuzzle.position.set(0, 0.045, 0.66);
  rifle.add(rifleMuzzle);

  const rifleForegrip = new THREE.Object3D();
  rifleForegrip.name = 'foregripSocket';
  rifleForegrip.position.set(0, 0.012, 0.295);
  rifle.add(rifleForegrip);

  // --- 2. Tactical Sidearm Pistol (~0.23m length, grip at (0,0,0), barrel +Z) ---
  const pistol = new THREE.Group();
  pistol.name = 'tactical_pistol_prop';
  addPart(pistol, new THREE.BoxGeometry(0.028, 0.095, 0.042), matPolymer, [0, -0.028, -0.004], [-0.22, 0, 0]);
  addPart(pistol, new THREE.BoxGeometry(0.03, 0.036, 0.195), matReceiver, [0, 0.036, 0.072]);
  addPart(pistol, new THREE.BoxGeometry(0.026, 0.02, 0.165), matPolymer, [0, 0.012, 0.068]);
  addPart(pistol, new THREE.CylinderGeometry(0.007, 0.007, 0.024, 8), matBarrel, [0, 0.036, 0.175], [Math.PI / 2, 0, 0]);
  addPart(pistol, new THREE.BoxGeometry(0.006, 0.008, 0.012), matAccent, [0, 0.058, 0.155]);

  const pistolMuzzle = new THREE.Object3D();
  pistolMuzzle.name = 'muzzleSocket';
  pistolMuzzle.position.set(0, 0.036, 0.19);
  pistol.add(pistolMuzzle);

  // --- 3. Tactical M67 Fragmentation Grenade (~0.092m tall) with Detachable Pull-Pin ---
  const grenade = new THREE.Group();
  grenade.name = 'tactical_grenade_prop';
  addPart(grenade, new THREE.SphereGeometry(0.034, 14, 12), matGrenadeBody, [0, 0, 0]);
  // Yellow tactical band around middle
  addPart(grenade, new THREE.TorusGeometry(0.0335, 0.0032, 6, 18), matBrass, [0, 0.004, 0], [Math.PI / 2, 0, 0]);
  // Fuse neck
  addPart(grenade, new THREE.CylinderGeometry(0.011, 0.014, 0.024, 10), matReceiver, [0, 0.038, 0]);
  // Safety spoon lever down the side
  addPart(grenade, new THREE.BoxGeometry(0.012, 0.066, 0.007), matSteel, [0.024, 0.014, 0], [0, 0, -0.28]);
  addPart(grenade, new THREE.BoxGeometry(0.022, 0.01, 0.014), matSteel, [0.01, 0.048, 0]);

  // Separate animated Pull-Pin + Ring assembly
  const grenadePin = new THREE.Group();
  grenadePin.name = 'grenade_pull_pin';
  const grenadePinRestPos = new THREE.Vector3(-0.016, 0.042, 0.008);
  grenadePin.position.copy(grenadePinRestPos);
  addPart(grenadePin, new THREE.CylinderGeometry(0.0022, 0.0022, 0.024, 6), matSteel, [0.008, 0, 0], [0, 0, Math.PI / 2]);
  addPart(grenadePin, new THREE.TorusGeometry(0.013, 0.0024, 8, 16), matSteel, [-0.012, 0, 0], [0, Math.PI / 6, 0]);
  grenade.add(grenadePin);

  return {
    rifle,
    pistol,
    grenade,
    grenadePin,
    grenadePinRestPos,
    dispose: () => {
      for (const g of disposableGeos) {
        try {
          g.dispose();
        } catch {
          // ignore
        }
      }
      for (const m of disposableMats) {
        try {
          m.dispose();
        } catch {
          // ignore
        }
      }
    },
  };
}

// ============================================================================
// SURGICAL MATERIAL / CULLING GUARD (PRESERVES ORIGINAL GLB MATERIALS & TEXTURES)
// ============================================================================

export interface V7CharacterAuditReport {
  id: V7CharacterId;
  clipNames: string[];
  clipDurations: Record<string, number>;
  meshNames: string[];
  materialNames: string[];
  morphTargetNames: string[];
  boneCount: number;
  resolvedSockets: Record<string, string | null>;
  missingSockets: string[];
  heightM: number;
  minYM: number;
}

/**
 * Prepares a loaded v7 GLB WITHOUT overwriting, replacing, or degrading original GLB
 * materials or sRGB textures:
 * - Sets `frustumCulled = false` on all `SkinnedMesh` objects so extreme poses never vanish.
 * - Preserves `map.colorSpace = THREE.SRGBColorSpace` on diffuse textures.
 * - Surgical Tashigi fixes: ensures cloak (`5_cloak_1_0_0`) is DoubleSide with clean shading
 *   and glasses (`7_glass_1_0_0`) render cleanly with proper sort order over face/eyes.
 * - Surgical Hancock check: preserves `DoubleSide` on dress/skirt materials.
 */
export function prepareV7CharacterMaterialsAndCulling(
  root: THREE.Object3D,
  config: V7CharacterSocketConfig
): { meshNames: string[]; materialNames: string[]; morphTargetNames: string[] } {
  const meshNames: string[] = [];
  const matNameSet = new Set<string>();
  const morphSet = new Set<string>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    meshNames.push(mesh.name || 'unnamed_mesh');

    // CRITICAL: Disable frustum culling on SkinnedMeshes so hair/faces/limbs never pop out
    // during Jump or Tactical_Slide extreme bone displacements!
    if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
      mesh.frustumCulled = false;
    }

    if (mesh.morphTargetDictionary) {
      for (const k of Object.keys(mesh.morphTargetDictionary)) {
        morphSet.add(k);
      }
    }

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (let i = 0; i < mats.length; i++) {
      const mat = mats[i];
      if (!mat) continue;
      matNameSet.add(mat.name || 'unnamed_mat');
      const std = mat as THREE.MeshStandardMaterial;
      const matLabel = `${mat.name || ''} ${mesh.name || ''}`.toLowerCase();

      // Keep original vibrant sRGB diffuse textures intact
      if (std.map) {
        std.map.colorSpace = THREE.SRGBColorSpace;
      }

      // Surgical Tashigi cloak fix: keep DoubleSide so underside never renders pitch-black
      if (config.runtimeFixes?.fixCapeMaterials && /cloak|cape/i.test(matLabel)) {
        std.side = THREE.DoubleSide;
        std.shadowSide = THREE.FrontSide;
      }

      // Surgical Tashigi glasses & thin transparent alpha-sorting fix
      if (config.runtimeFixes?.fixGlassesSorting && /glass/i.test(matLabel)) {
        std.side = THREE.DoubleSide;
        mesh.renderOrder = 3;
        if (std.transparent) {
          std.depthWrite = false;
        }
      } else if (/hair|lash|brow/i.test(matLabel) && std.transparent) {
        std.side = THREE.DoubleSide;
        std.alphaTest = Math.max(std.alphaTest || 0, 0.35);
        std.depthWrite = true;
        mesh.renderOrder = 2;
      }
    }
  });

  return {
    meshNames,
    materialNames: Array.from(matNameSet),
    morphTargetNames: Array.from(morphSet),
  };
}

// ============================================================================
// STRICT 8-CLIP ANIMATION FSM + SOCKET ATTACHMENT + RUNTIME FIXES
// ============================================================================

export interface V7FsmDiagnostics {
  characterId: V7CharacterId;
  activeClip: V7ClipName;
  previousLoopClip: V7LoopClipName;
  isOneShot: boolean;
  isPaused: boolean;
  playbackSpeed: number;
  normalizedTime: number;
  clipDurationSec: number;
  weaponLocation: 'handRight' | 'backMount' | 'waistHolster' | 'hidden';
  grenadeLocation: 'beltMount' | 'handRight' | 'hidden';
  grenadePinPulled: boolean;
  hinataSlideLiftM: number;
  hinataNeckAngleDeg: number;
  liveMinYM: number;
  hasNaNTransform: boolean;
  missingSockets: string[];
}

export interface V7CharacterInstance {
  id: V7CharacterId;
  config: V7CharacterSocketConfig;
  root: THREE.Group;
  model: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  props: TacticalPropRig;
  skeletonHelper: THREE.SkeletonHelper | null;
  audit: V7CharacterAuditReport;
  /** Play any of the 8 clips with strict 0.25s crossFadeTo and spam-safe reset */
  playClip: (clipName: V7ClipName, options?: { immediate?: boolean; forceRestart?: boolean }) => void;
  setWeaponPropKind: (kind: V7WeaponPropKind) => void;
  setHolsterVisibleInIdle: (visible: boolean) => void;
  setPlaybackSpeed: (speed: number) => void;
  setPaused: (paused: boolean) => void;
  /** Scrub exact normalized time [0..1] on active clip (for frame-by-frame QA inspection) */
  scrubNormalizedTime: (t01: number) => void;
  /** Step active clip by exact frame count (+1 or -1 at 30fps) */
  stepFrame: (deltaFrames: number) => void;
  /** Live QA Socket Calibrator override for active slot */
  setSocketOverride: (slot: V7SocketSlotName, transform: SocketTransform) => void;
  getSocketConfigJson: () => string;
  setSkeletonVisible: (visible: boolean) => void;
  /** Advance animation, apply Hinata slide/neck fixes, and sync weapon/grenade sockets */
  update: (dt: number) => void;
  /** Read exact runtime diagnostics (includes live Box3 minY & NaN audit when computeBounds=true) */
  getDiagnostics: (computeBounds?: boolean) => V7FsmDiagnostics;
  /** Strict GPU memory cleanup */
  dispose: () => void;
}

// Reusable scratch math (zero per-frame allocations)
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vD = new THREE.Vector3();
const _vHandR = new THREE.Vector3();
const _vHandL = new THREE.Vector3();
const _vChest = new THREE.Vector3();
const _vHips = new THREE.Vector3();
const _vLook = new THREE.Vector3();
const _vUp = new THREE.Vector3(0, 1, 0);
const _qA = new THREE.Quaternion();
const _qB = new THREE.Quaternion();
const _qRoot = new THREE.Quaternion();
const _qRootInv = new THREE.Quaternion();
const _qBone = new THREE.Quaternion();
const _mLook = new THREE.Matrix4();
const _eTmp = new THREE.Euler(0, 0, 0, 'XYZ');
const _boxScratch = new THREE.Box3();
const _boxSub = new THREE.Box3();

function smoothstep01(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-5, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function findBoneByExactOrLooseName(
  root: THREE.Object3D,
  exactName: string
): THREE.Object3D | null {
  const exact = root.getObjectByName(exactName);
  if (exact) return exact;
  // Fallback if spaces vs underscores differ across Three.js versions
  const normalized = exactName.replace(/\s+/g, '_').toLowerCase();
  let found: THREE.Object3D | null = null;
  root.traverse((o) => {
    if (found) return;
    if ((o.name || '').replace(/\s+/g, '_').toLowerCase() === normalized) {
      found = o;
    }
  });
  return found;
}

export function disposeObject3DResources(root: THREE.Object3D): void {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  const texs = new Set<THREE.Texture>();
  const skeletons = new Set<THREE.Skeleton>();

  root.traverse((obj) => {
    const skinned = obj as THREE.SkinnedMesh;
    if (skinned.isSkinnedMesh && skinned.skeleton && !skeletons.has(skinned.skeleton)) {
      skeletons.add(skinned.skeleton);
      try {
        skinned.skeleton.dispose();
      } catch {
        // ignore
      }
    }
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !geos.has(mesh.geometry)) {
      geos.add(mesh.geometry);
      try {
        mesh.geometry.dispose();
      } catch {
        // ignore
      }
    }
    const rawMats = mesh.material ? (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) : [];
    for (const mat of rawMats) {
      if (!mat || mats.has(mat)) continue;
      mats.add(mat);
      const std = mat as THREE.MeshStandardMaterial;
      const maps = [
        std.map,
        std.normalMap,
        std.roughnessMap,
        std.metalnessMap,
        std.aoMap,
        std.bumpMap,
        std.emissiveMap,
        std.alphaMap,
        std.lightMap,
      ];
      for (const tex of maps) {
        if (tex && !texs.has(tex)) {
          texs.add(tex);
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

/**
 * Loads one of the 5 unified v7 GLBs via `GLTFLoader` (NO DRACOLoader) and builds
 * a full 8-clip FSM + timeline-synced weapon/grenade attachment controller + runtime fixes.
 */
export async function loadV7Character(
  charId: V7CharacterId,
  options: {
    baseUrl?: string;
    initialClip?: V7ClipName;
    initialWeapon?: V7WeaponPropKind;
    signal?: AbortSignal;
  } = {}
): Promise<V7CharacterInstance> {
  const config = WEAPON_SOCKETS[charId];
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
  const loader = new GLTFLoader();
  const url = resolveV7ModelUrl(charId, options.baseUrl);
  const gltf = await loader.loadAsync(url);

  if (options.signal?.aborted) {
    disposeObject3DResources(gltf.scene);
    throw new DOMException('Aborted', 'AbortError');
  }

  const model = gltf.scene;
  const clips: THREE.AnimationClip[] = Array.isArray(gltf.animations) ? gltf.animations : [];

  const { meshNames, materialNames, morphTargetNames } = prepareV7CharacterMaterialsAndCulling(
    model,
    config
  );

  // Resolve all exact bones from audited table
  const handRight = findBoneByExactOrLooseName(model, config.bones.handRight);
  const handLeft = findBoneByExactOrLooseName(model, config.bones.handLeft);
  const backMount = findBoneByExactOrLooseName(model, config.bones.backMount);
  const beltMount = findBoneByExactOrLooseName(model, config.bones.beltMount);
  const neckBone = findBoneByExactOrLooseName(model, config.bones.neck);
  const headBone = findBoneByExactOrLooseName(model, config.bones.head);
  const hipsBone = findBoneByExactOrLooseName(model, config.bones.hips);

  const resolvedSockets: Record<string, string | null> = {
    handRight: handRight?.name ?? null,
    handLeft: handLeft?.name ?? null,
    backMount: backMount?.name ?? null,
    beltMount: beltMount?.name ?? null,
    neck: neckBone?.name ?? null,
    head: headBone?.name ?? null,
    hips: hipsBone?.name ?? null,
  };
  const missingSockets = Object.entries(resolvedSockets)
    .filter(([, v]) => v === null)
    .map(([k]) => k);

  let boneCount = 0;
  const skinnedMeshes: THREE.SkinnedMesh[] = [];
  model.traverse((obj) => {
    if ((obj as THREE.Bone).isBone) boneCount++;
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
      skinnedMeshes.push(obj as THREE.SkinnedMesh);
    }
  });

  const root = new THREE.Group();
  root.name = `v7_character_${charId}`;
  root.add(model);

  const mixer = new THREE.AnimationMixer(model);
  const actionMap = new Map<V7ClipName, THREE.AnimationAction>();
  const clipDurations: Record<string, number> = {};

  for (const clipName of V7_ALL_CLIPS) {
    const clip = clips.find((c) => c.name === clipName);
    if (clip) {
      const action = mixer.clipAction(clip);
      const isOneShot = (V7_ONESHOT_CLIPS as readonly string[]).includes(clipName);
      if (isOneShot) {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
      } else {
        action.setLoop(THREE.LoopRepeat, Infinity);
      }
      actionMap.set(clipName, action);
      clipDurations[clipName] = Number(clip.duration.toFixed(3));
    }
  }

  // Evaluate Standing_Pose frame 0 to capture rest neck/head quaternions & measure exact Box3 height/minY
  const standingAction = actionMap.get('Standing_Pose');
  if (standingAction) {
    standingAction.reset().play();
    mixer.update(0.016);
    root.updateMatrixWorld(true);
  }
  const restNeckQuat = neckBone ? neckBone.quaternion.clone() : new THREE.Quaternion();
  const restHeadQuat = headBone ? headBone.quaternion.clone() : new THREE.Quaternion();

  const computeLiveBounds = (): { heightM: number; minYM: number } => {
    root.updateMatrixWorld(true);
    _boxScratch.makeEmpty();
    for (let i = 0; i < skinnedMeshes.length; i++) {
      const sm = skinnedMeshes[i];
      sm.skeleton?.update();
      sm.computeBoundingBox();
      if (sm.boundingBox) {
        _boxSub.copy(sm.boundingBox).applyMatrix4(sm.matrixWorld);
        _boxScratch.union(_boxSub);
      }
    }
    if (_boxScratch.isEmpty()) {
      _boxScratch.setFromObject(model);
    }
    const sz = _boxScratch.getSize(_vA);
    return {
      heightM: Number.isFinite(sz.y) ? sz.y : 1.75,
      minYM: Number.isFinite(_boxScratch.min.y) ? _boxScratch.min.y : 0,
    };
  };

  const initialBounds = computeLiveBounds();
  // Ground model precisely onto y = 0 if Standing_Pose has a millimeter residual offset
  const baseModelY = Math.abs(initialBounds.minYM) > 0.0002 ? -initialBounds.minYM : 0;
  model.position.y = baseModelY;
  root.updateMatrixWorld(true);

  const props = createTacticalPropRig();
  root.add(props.rifle);
  root.add(props.pistol);
  root.add(props.grenade);

  // Skeleton helper (hidden by default, toggleable in QA HUD)
  let skeletonHelper: THREE.SkeletonHelper | null = null;
  if (skinnedMeshes.length > 0) {
    skeletonHelper = new THREE.SkeletonHelper(model);
    skeletonHelper.visible = false;
    root.add(skeletonHelper);
  }

  // Live mutable socket config clone for the QA Socket Calibrator
  const liveSockets: Record<V7SocketSlotName, SocketTransform> = {
    handRight: {
      position: [...config.sockets.handRight.position],
      rotation: [...config.sockets.handRight.rotation],
      scale: config.sockets.handRight.scale,
    },
    backMount: {
      position: [...config.sockets.backMount.position],
      rotation: [...config.sockets.backMount.rotation],
      scale: config.sockets.backMount.scale,
    },
    beltMount: {
      position: [...config.sockets.beltMount.position],
      rotation: [...config.sockets.beltMount.rotation],
      scale: config.sockets.beltMount.scale,
    },
    grenadeHand: {
      position: [...config.sockets.grenadeHand.position],
      rotation: [...config.sockets.grenadeHand.rotation],
      scale: config.sockets.grenadeHand.scale,
    },
  };

  let activeClip: V7ClipName = 'Standing_Pose';
  let activeAction: THREE.AnimationAction | null = standingAction ?? null;
  let previousLoopClip: V7LoopClipName = 'Standing_Pose';
  let activeWeaponKind: V7WeaponPropKind = options.initialWeapon ?? 'rifle';
  let holsterVisibleInIdle = true;
  let playbackSpeed = 1.0;
  let isPaused = false;
  let transitionGen = 0;

  let currentWeaponLoc: V7FsmDiagnostics['weaponLocation'] = 'backMount';
  let currentGrenadeLoc: V7FsmDiagnostics['grenadeLocation'] = 'beltMount';
  let currentGrenadePinPulled = false;
  let lastHinataSlideLiftM = 0;
  let lastHinataNeckAngleDeg = 0;
  let disposed = false;

  const isOneShotClip = (clip: V7ClipName): clip is V7OneShotClipName =>
    (V7_ONESHOT_CLIPS as readonly string[]).includes(clip);

  const getNextClipAfterOneShot = (clip: V7OneShotClipName): V7LoopClipName => {
    switch (clip) {
      case 'Gun_Draw':
      case 'Weapon_Swap':
      case 'Tactical_Slide':
        return 'Gun_Hold_Idle';
      case 'Grenade_Draw':
        return 'Standing_Pose';
      case 'Jump':
        return previousLoopClip;
    }
  };

  const playClip = (
    nextClip: V7ClipName,
    playOpts: { immediate?: boolean; forceRestart?: boolean } = {}
  ) => {
    if (disposed) return;
    const nextAction = actionMap.get(nextClip);
    if (!nextAction) return;

    const immediate = Boolean(playOpts.immediate);
    const forceRestart = playOpts.forceRestart ?? isOneShotClip(nextClip);

    if (nextClip === activeClip && !forceRestart && !immediate) {
      return;
    }

    // Track previous loop state before entering a one-shot (so Jump returns cleanly!)
    if (!isOneShotClip(activeClip)) {
      previousLoopClip = activeClip;
    }
    if (!isOneShotClip(nextClip)) {
      previousLoopClip = nextClip;
    }

    transitionGen += 1;

    // Prevent overlapping ghost weights when users spam animation buttons:
    // stop any third stale action whose weight isn't activeAction or nextAction
    actionMap.forEach((act) => {
      if (act !== activeAction && act !== nextAction) {
        act.stop();
      }
    });

    nextAction.enabled = true;
    nextAction.setEffectiveTimeScale(1.0);
    nextAction.setEffectiveWeight(1.0);
    if (forceRestart || immediate || activeAction !== nextAction) {
      nextAction.reset();
    }
    nextAction.play();

    if (activeAction && activeAction !== nextAction && !immediate) {
      activeAction.crossFadeTo(nextAction, V7_CROSSFADE_SEC, false);
    } else if (activeAction && activeAction !== nextAction && immediate) {
      activeAction.stop();
    }

    activeAction = nextAction;
    activeClip = nextClip;

    if (immediate) {
      mixer.update(0.001);
      applyCharacterFixesAndSockets();
    }
  };

  // Strict `finished` event chaining for all 5 One-Shot clips with generation guard
  const onMixerFinished = (e: { action: THREE.AnimationAction; direction: number }) => {
    if (disposed || isPaused) return;
    if (e.action !== activeAction) return;
    if (!isOneShotClip(activeClip)) return;
    const genSnapshot = transitionGen;
    const targetLoop = getNextClipAfterOneShot(activeClip);
    if (genSnapshot === transitionGen) {
      playClip(targetLoop, { immediate: false, forceRestart: true });
    }
  };
  mixer.addEventListener('finished', onMixerFinished);

  const getNormalizedClipTime = (): number => {
    if (!activeAction) return 0;
    const dur = activeAction.getClip().duration || 1;
    return Math.max(0, Math.min(1, (activeAction.time % dur) / dur));
  };

  /**
   * Positions a weapon or grenade cleanly in `root` local space relative to an upright
   * world frame anchored at `anchorBone` (guarantees identical visual orientation regardless
   * of whether a rig's bone axes are Y-up, Z-up, or Bip001 rotated!).
   */
  const placePropOnBodyMount = (
    prop: THREE.Object3D,
    anchorBone: THREE.Object3D | null,
    offset: SocketTransform
  ) => {
    if (!anchorBone) {
      prop.visible = false;
      return;
    }
    anchorBone.getWorldPosition(_vA);
    root.worldToLocal(_vA);
    prop.position.set(
      _vA.x + offset.position[0],
      _vA.y + offset.position[1],
      _vA.z + offset.position[2]
    );
    _eTmp.set(offset.rotation[0], offset.rotation[1], offset.rotation[2], 'XYZ');
    prop.quaternion.setFromEuler(_eTmp);
    prop.scale.setScalar(offset.scale);
  };

  /**
   * Places weapon in right hand and aligns barrel (`+Z`) accurately:
   * - Two-handed rifle clips (`Gun_Hold_Idle`, `Tactical_Slide`, `Weapon_Swap` post-grab):
   *   aims barrel smoothly along `handRight -> handLeft` (with safe horizontal guard) so
   *   the left hand visibly supports the foregrip across ALL 5 characters (including Gwen & Nami!).
   * - Single-handed / pistol / draw transitions: aligns cleanly forward along character/wrist aim.
   */
  const placeWeaponInRightHand = (
    prop: THREE.Object3D,
    twoHandedSupport: boolean
  ) => {
    if (!handRight) {
      prop.visible = false;
      return;
    }
    const baseOffset =
      activeWeaponKind === 'pistol'
        ? config.sockets.pistolRight
        : liveSockets.handRight;

    handRight.getWorldPosition(_vHandR);
    root.getWorldQuaternion(_qRoot);
    _qRootInv.copy(_qRoot).invert();

    // Compute world aim direction for barrel (+Z)
    _vA.set(0, 0, 1).applyQuaternion(_qRoot).normalize();
    let hasTwoHandDir = false;
    if (twoHandedSupport && handLeft && activeWeaponKind === 'rifle') {
      handLeft.getWorldPosition(_vHandL);
      _vB.subVectors(_vHandL, _vHandR);
      const dist = _vB.length();
      // Only lock directly to handRight->handLeft when hands are cleanly separated
      if (dist >= 0.08 && dist <= 0.65) {
        _vB.divideScalar(dist);
        const fwdDot = _vB.dot(_vA);
        if (fwdDot < 0.35 || dist < 0.16) {
          // Compact/narrow stance (e.g., Gwen fingerless grip): blend smoothly toward character forward +Z
          // so the rifle always aims forward-diagonally rather than pointing 90 deg sideways across the torso
          const blendToFwd = Math.max(0.35, Math.min(0.85, (0.45 - Math.max(-0.5, fwdDot)) * 0.95));
          _vB.lerp(_vA, blendToFwd).normalize();
        }
        hasTwoHandDir = true;
      }
    }

    if (!hasTwoHandDir) {
      // Clean forward aim direction along character +Z (slightly forward/level)
      _vB.copy(_vA);
    }

    // Matrix4.lookAt points -Z at target, so look at `handPos - aimDir` to point barrel +Z along aimDir
    _vLook.copy(_vHandR).sub(_vB);
    _mLook.lookAt(_vHandR, _vLook, _vUp);
    _qA.setFromRotationMatrix(_mLook);

    // Convert world position & orientation into root local space
    _vC.copy(_vHandR);
    root.worldToLocal(_vC);
    prop.position.copy(_vC);
    prop.quaternion.copy(_qRootInv).multiply(_qA);

    // Apply calibrated local palm offset & fine rotation tweak
    _vD.set(baseOffset.position[0], baseOffset.position[1], baseOffset.position[2]);
    _vD.applyQuaternion(prop.quaternion);
    prop.position.add(_vD);

    _eTmp.set(baseOffset.rotation[0], baseOffset.rotation[1], baseOffset.rotation[2], 'XYZ');
    _qB.setFromEuler(_eTmp);
    prop.quaternion.multiply(_qB);
    prop.scale.setScalar(baseOffset.scale);
  };

  const applyCharacterFixesAndSockets = () => {
    const normT = getNormalizedClipTime();

    // -------------------------------------------------------------------------
    // MANDATORY FIX 1: Hinata Slide Ground Penetration (+eased Y lift)
    // -------------------------------------------------------------------------
    let slideLiftM = 0;
    if (config.runtimeFixes?.slideFloorLiftM && activeClip === 'Tactical_Slide') {
      const rampIn = smoothstep01(0.05, 0.18, normT);
      const rampOut = 1 - smoothstep01(0.78, 0.94, normT);
      const curve = Math.max(0, Math.min(1, rampIn * rampOut));
      slideLiftM = config.runtimeFixes.slideFloorLiftM * curve;
    }
    model.position.y = baseModelY + slideLiftM;
    lastHinataSlideLiftM = slideLiftM;

    // -------------------------------------------------------------------------
    // MANDATORY FIX 2: Hinata Jump Neck Bend Clamp (<= 20 deg anatomical limit)
    // -------------------------------------------------------------------------
    let clampedNeckDeg = 0;
    if (config.runtimeFixes?.jumpMaxNeckDeg && activeClip === 'Jump') {
      const maxRad = (config.runtimeFixes.jumpMaxNeckDeg * Math.PI) / 180;
      const clampBoneQuat = (bone: THREE.Object3D | null, restQ: THREE.Quaternion, limitRad: number): number => {
        if (!bone) return 0;
        const angle = bone.quaternion.angleTo(restQ);
        if (angle > limitRad && angle > 1e-5) {
          const factor = limitRad / angle;
          _qBone.copy(restQ).slerp(bone.quaternion, factor);
          bone.quaternion.copy(_qBone);
          return (limitRad * 180) / Math.PI;
        }
        return (angle * 180) / Math.PI;
      };
      const dNeck = clampBoneQuat(neckBone, restNeckQuat, maxRad * 0.65);
      const dHead = clampBoneQuat(headBone, restHeadQuat, maxRad * 0.55);
      clampedNeckDeg = Math.min(config.runtimeFixes.jumpMaxNeckDeg, dNeck + dHead);
    } else if (neckBone) {
      clampedNeckDeg = (neckBone.quaternion.angleTo(restNeckQuat) * 180) / Math.PI;
    }
    lastHinataNeckAngleDeg = clampedNeckDeg;

    root.updateMatrixWorld(true);

    // -------------------------------------------------------------------------
    // TIMELINE-SYNCED WEAPON & GRENADE SOCKET STATE MACHINE
    // -------------------------------------------------------------------------
    const activeGun = activeWeaponKind === 'pistol' ? props.pistol : props.rifle;
    const inactiveGun = activeWeaponKind === 'pistol' ? props.rifle : props.pistol;
    inactiveGun.visible = false;

    const { gunDrawGrabT, weaponSwapGrabT, grenadeGrabT, grenadePinPullT, grenadeReturnT } =
      config.timings;

    let weaponLoc: V7FsmDiagnostics['weaponLocation'] = 'backMount';
    let twoHanded = false;
    let grenadeLoc: V7FsmDiagnostics['grenadeLocation'] = 'beltMount';
    let pinPulled = false;

    switch (activeClip) {
      case 'Standing_Pose':
      case 'Walk':
        weaponLoc = holsterVisibleInIdle ? 'backMount' : 'hidden';
        grenadeLoc = 'beltMount';
        break;
      case 'Jump':
        weaponLoc = previousLoopClip === 'Gun_Hold_Idle' ? 'handRight' : holsterVisibleInIdle ? 'backMount' : 'hidden';
        twoHanded = previousLoopClip === 'Gun_Hold_Idle';
        grenadeLoc = 'beltMount';
        break;
      case 'Gun_Hold_Idle':
      case 'Tactical_Slide':
        weaponLoc = 'handRight';
        twoHanded = true;
        grenadeLoc = 'beltMount';
        break;
      case 'Gun_Draw':
        weaponLoc = normT < gunDrawGrabT ? 'waistHolster' : 'handRight';
        twoHanded = normT >= Math.min(0.85, gunDrawGrabT + 0.35);
        grenadeLoc = 'beltMount';
        break;
      case 'Weapon_Swap':
        weaponLoc = normT < weaponSwapGrabT ? 'backMount' : 'handRight';
        twoHanded = normT >= Math.min(0.88, weaponSwapGrabT + 0.2);
        grenadeLoc = 'beltMount';
        break;
      case 'Grenade_Draw':
        weaponLoc = holsterVisibleInIdle ? 'backMount' : 'hidden';
        if (normT >= grenadeGrabT && normT <= grenadeReturnT) {
          grenadeLoc = 'handRight';
          pinPulled = normT >= grenadePinPullT && normT <= grenadeReturnT - 0.08;
        } else {
          grenadeLoc = 'beltMount';
        }
        break;
    }

    currentWeaponLoc = weaponLoc;
    currentGrenadeLoc = grenadeLoc;
    currentGrenadePinPulled = pinPulled;

    if (weaponLoc === 'hidden') {
      activeGun.visible = false;
    } else {
      activeGun.visible = true;
      if (weaponLoc === 'handRight') {
        placeWeaponInRightHand(activeGun, twoHanded);
      } else if (weaponLoc === 'waistHolster') {
        placePropOnBodyMount(activeGun, hipsBone ?? beltMount, config.sockets.waistHolster);
      } else {
        placePropOnBodyMount(activeGun, backMount, liveSockets.backMount);
      }
    }

    props.grenade.visible = true;
    if (grenadeLoc === 'handRight' && handRight) {
        handRight.getWorldPosition(_vHandR);
        root.worldToLocal(_vHandR);
        props.grenade.position.set(
          _vHandR.x + liveSockets.grenadeHand.position[0],
          _vHandR.y + liveSockets.grenadeHand.position[1],
          _vHandR.z + liveSockets.grenadeHand.position[2]
        );
        _eTmp.set(
          liveSockets.grenadeHand.rotation[0],
          liveSockets.grenadeHand.rotation[1],
          liveSockets.grenadeHand.rotation[2],
          'XYZ'
        );
        props.grenade.quaternion.setFromEuler(_eTmp);
        props.grenade.scale.setScalar(liveSockets.grenadeHand.scale);
      } else {
        placePropOnBodyMount(props.grenade, beltMount ?? hipsBone, liveSockets.beltMount);
      }

    // Animate safety pull-pin cleanly detaching outward during Grenade_Draw pin-pull window
    if (pinPulled) {
      const pinProgress = smoothstep01(grenadePinPullT, Math.min(0.82, grenadePinPullT + 0.14), normT);
      props.grenadePin.position.set(
        props.grenadePinRestPos.x - pinProgress * 0.065,
        props.grenadePinRestPos.y + pinProgress * 0.012,
        props.grenadePinRestPos.z + pinProgress * 0.02
      );
    } else {
      props.grenadePin.position.copy(props.grenadePinRestPos);
    }
  };

  // Start on requested initial clip
  playClip(options.initialClip ?? 'Standing_Pose', { immediate: true, forceRestart: true });

  const audit: V7CharacterAuditReport = {
    id: charId,
    clipNames: clips.map((c) => c.name || 'unnamed'),
    clipDurations,
    meshNames,
    materialNames,
    morphTargetNames,
    boneCount,
    resolvedSockets,
    missingSockets,
    heightM: Number(initialBounds.heightM.toFixed(4)),
    minYM: Number(initialBounds.minYM.toFixed(4)),
  };

  console.info(
    `[V7Viewer] Audited "${charId}":`,
    `height=${audit.heightM}m minY=${audit.minYM}m`,
    `bones=${audit.boneCount}`,
    `clips=${JSON.stringify(audit.clipNames)}`,
    `morphs=${JSON.stringify(audit.morphTargetNames)}`,
    `sockets=${JSON.stringify(audit.resolvedSockets)}`,
    `missing=${JSON.stringify(audit.missingSockets)}`
  );

  const checkHasNaN = (): boolean => {
    let foundNaN = false;
    root.traverse((o) => {
      if (foundNaN) return;
      if (
        !Number.isFinite(o.position.x) ||
        !Number.isFinite(o.position.y) ||
        !Number.isFinite(o.position.z) ||
        !Number.isFinite(o.quaternion.x) ||
        !Number.isFinite(o.quaternion.y) ||
        !Number.isFinite(o.quaternion.z) ||
        !Number.isFinite(o.quaternion.w)
      ) {
        foundNaN = true;
      }
    });
    return foundNaN;
  };

  return {
    id: charId,
    config,
    root,
    model,
    mixer,
    props,
    skeletonHelper,
    audit,
    playClip,
    setWeaponPropKind: (kind: V7WeaponPropKind) => {
      activeWeaponKind = kind;
      if (!disposed) applyCharacterFixesAndSockets();
    },
    setHolsterVisibleInIdle: (visible: boolean) => {
      holsterVisibleInIdle = visible;
      if (!disposed) applyCharacterFixesAndSockets();
    },
    setPlaybackSpeed: (speed: number) => {
      playbackSpeed = Math.max(0.05, Math.min(2.0, speed));
    },
    setPaused: (paused: boolean) => {
      isPaused = paused;
    },
    scrubNormalizedTime: (t01: number) => {
      if (disposed || !activeAction) return;
      const dur = activeAction.getClip().duration || 1;
      const clamped = Math.max(0, Math.min(0.9999, t01));
      // Stop any crossfade residue when scrubbing frame-by-frame
      actionMap.forEach((act) => {
        if (act !== activeAction) act.stop();
      });
      activeAction.enabled = true;
      activeAction.setEffectiveWeight(1.0);
      activeAction.paused = false;
      activeAction.time = clamped * dur;
      mixer.update(0);
      applyCharacterFixesAndSockets();
    },
    stepFrame: (deltaFrames: number) => {
      if (disposed || !activeAction) return;
      isPaused = true;
      const dur = activeAction.getClip().duration || 1;
      const frameSec = 1 / 30; // All 5 v7 GLBs are 30fps
      let nextTime = activeAction.time + deltaFrames * frameSec;
      if (nextTime < 0) nextTime = dur + (nextTime % dur);
      if (nextTime >= dur) nextTime = nextTime % dur;
      activeAction.time = nextTime;
      mixer.update(0);
      applyCharacterFixesAndSockets();
    },
    setSocketOverride: (slot: V7SocketSlotName, transform: SocketTransform) => {
      liveSockets[slot] = {
        position: [...transform.position],
        rotation: [...transform.rotation],
        scale: transform.scale,
      };
      if (!disposed) applyCharacterFixesAndSockets();
    },
    getSocketConfigJson: () =>
      JSON.stringify(
        {
          characterId: charId,
          bones: config.bones,
          timings: config.timings,
          sockets: liveSockets,
        },
        null,
        2
      ),
    setSkeletonVisible: (visible: boolean) => {
      if (skeletonHelper) skeletonHelper.visible = visible;
    },
    update: (dt: number) => {
      if (disposed) return;
      const safeDt = Math.min(0.05, Math.max(0, dt));
      if (!isPaused && safeDt > 0) {
        mixer.update(safeDt * playbackSpeed);
      }
      applyCharacterFixesAndSockets();
    },
    getDiagnostics: (computeBounds = false): V7FsmDiagnostics => {
      const bounds = computeBounds ? computeLiveBounds() : { heightM: audit.heightM, minYM: 0 };
      return {
        characterId: charId,
        activeClip,
        previousLoopClip,
        isOneShot: isOneShotClip(activeClip),
        isPaused,
        playbackSpeed,
        normalizedTime: Number(getNormalizedClipTime().toFixed(3)),
        clipDurationSec: Number((activeAction?.getClip().duration ?? 0).toFixed(3)),
        weaponLocation: currentWeaponLoc,
        grenadeLocation: currentGrenadeLoc,
        grenadePinPulled: currentGrenadePinPulled,
        hinataSlideLiftM: Number(lastHinataSlideLiftM.toFixed(4)),
        hinataNeckAngleDeg: Number(lastHinataNeckAngleDeg.toFixed(2)),
        liveMinYM: Number(bounds.minYM.toFixed(4)),
        hasNaNTransform: checkHasNaN(),
        missingSockets,
      };
    },
    dispose: () => {
      if (disposed) return;
      disposed = true;
      mixer.removeEventListener('finished', onMixerFinished);
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
      if (skeletonHelper) {
        skeletonHelper.dispose();
        root.remove(skeletonHelper);
        skeletonHelper = null;
      }
      props.dispose();
      disposeObject3DResources(model);
      if (root.parent) root.parent.remove(root);
      root.clear();
    },
  };
}
