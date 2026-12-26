import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { weaponHasAdsSlide, type WeaponShowcaseAngleId } from './luckyDrawUi';
import { createWeaponMaterialLibrary } from './weaponModels3d';
import {
  buildCandyCaneSovereignAK47,
  CandyCaneVfxPool,
} from './candyCaneAk3d';
import {
  buildInfernoReaperAK47,
  InfernoVfxPool,
} from './infernoReaper3d';
import {
  buildVoidPiercerSniper,
  VoidPiercerVfxPool,
} from './voidPiercer3d';
import {
  buildFrostbiteSovereignAWM,
  FrostbiteAwmVfxPool,
} from './frostbiteAwm3d';
import {
  buildTempestAegisM249,
  TempestAegisVfxPool,
} from './tempestAegis3d';
import {
  buildEclipseBreacherSpas12,
  EclipseBreacherVfxPool,
} from './eclipseBreacher3d';
import {
  buildSakuraKatana3D,
  SakuraVfxPool,
} from './sakuraKatana3d';
import {
  buildFrostbiteKatana3D,
  FrostbiteKatanaVfxPool,
} from './frostbiteKatana3d';
import {
  buildNovaDragonRpg3D,
  NovaDragonVfxPool,
} from './novaDragonRpg3d';

const BASE_ANGLES: readonly WeaponShowcaseAngleId[] = [
  'full',
  'three_quarter',
  'optic',
  'detail',
  'fire',
  'kill',
];

type ParticleKind = 'snow' | 'embers' | 'cosmos' | 'petals' | 'dragon' | 'lightning' | 'solar';
type AdsKind =
  | 'weapon_3d_ads'
  | 'sniper_2d_scope'
  | 'frostbite_open_chip'
  | 'tempest_2d_holo'
  | 'eclipse_2d_holo'
  | 'none';

interface WeaponStudioSpec {
  readonly bgTop: string;
  readonly bgBottom: string;
  readonly accentHex: string;
  readonly secondaryHex: string;
  readonly glowRgba: string;
  readonly secondaryGlowRgba: string;
  readonly rimLightHex: number;
  readonly underLightHex: number;
  readonly particleKind: ParticleKind;
  readonly preferSideSign: -1 | 1;
  readonly hipPos: [number, number, number];
  readonly hipLookAt: [number, number, number];
  readonly adsPos: [number, number, number];
  readonly adsFov: number;
  readonly adsKind: AdsKind;
  readonly adsEyePos?: [number, number, number];
  readonly adsEyeLook?: [number, number, number];
  readonly opticCamPos: [number, number, number];
  readonly opticLookAt: [number, number, number];
  readonly detailCamPos: [number, number, number];
  readonly detailLookAt: [number, number, number];
}

const WEAPON_STUDIO_SPECS: Readonly<Record<string, WeaponStudioSpec>> = {
  ak_candy_cane_sovereign: {
    bgTop: '#081b38',
    bgBottom: '#1c0c20',
    accentHex: '#7dd3fc',
    secondaryHex: '#fbbf24',
    glowRgba: 'rgba(125, 211, 252, 0.42)',
    secondaryGlowRgba: 'rgba(251, 191, 36, 0.34)',
    rimLightHex: 0x7dd3fc,
    underLightHex: 0xfbbf24,
    particleKind: 'snow',
    preferSideSign: -1,
    hipPos: [0.22, -0.2, -0.34],
    hipLookAt: [0.1, -0.1, -0.66],
    adsPos: [0.0, -0.0845, -0.22],
    adsFov: 40,
    adsKind: 'weapon_3d_ads',
    adsEyePos: [0, 0.0845, 0.088],
    adsEyeLook: [0, 0.0845, -8],
    opticCamPos: [0.015, 0.091, 0.125],
    opticLookAt: [0, 0.084, -0.09],
    detailCamPos: [-0.33, 0.01, -0.045],
    detailLookAt: [0, -0.04, -0.045],
  },
  ak_inferno_reaper: {
    bgTop: '#260b04',
    bgBottom: '#0b080d',
    accentHex: '#ff6b1a',
    secondaryHex: '#fbbf24',
    glowRgba: 'rgba(255, 92, 24, 0.44)',
    secondaryGlowRgba: 'rgba(251, 191, 36, 0.34)',
    rimLightHex: 0xff7b29,
    underLightHex: 0xfbbf24,
    particleKind: 'embers',
    preferSideSign: 1,
    hipPos: [0.22, -0.2, -0.34],
    hipLookAt: [0.1, -0.1, -0.66],
    adsPos: [0.0, -0.0845, -0.22],
    adsFov: 40,
    adsKind: 'weapon_3d_ads',
    adsEyePos: [0, 0.0845, 0.088],
    adsEyeLook: [0, 0.0845, -8],
    opticCamPos: [0.014, 0.091, 0.12],
    opticLookAt: [0, 0.084, -0.09],
    detailCamPos: [0.29, 0.02, 0.01],
    detailLookAt: [0, -0.035, -0.02],
  },
  awm_void_piercer: {
    bgTop: '#0c1633',
    bgBottom: '#160a2a',
    accentHex: '#38bdf8',
    secondaryHex: '#a855f7',
    glowRgba: 'rgba(56, 189, 248, 0.4)',
    secondaryGlowRgba: 'rgba(168, 85, 247, 0.38)',
    rimLightHex: 0x38bdf8,
    underLightHex: 0xa855f7,
    particleKind: 'cosmos',
    preferSideSign: 1,
    hipPos: [0.22, -0.21, -0.34],
    hipLookAt: [0.1, -0.1, -0.7],
    adsPos: [0.0, -0.132, -0.21],
    adsFov: 23,
    adsKind: 'sniper_2d_scope',
    opticCamPos: [0.024, 0.114, 0.25],
    opticLookAt: [0, 0.099, -0.01],
    detailCamPos: [0.29, 0.03, 0.01],
    detailLookAt: [0, 0.005, -0.04],
  },
  awm_frostbite_sovereign: {
    bgTop: '#071d38',
    bgBottom: '#0a1324',
    accentHex: '#38bdf8',
    secondaryHex: '#e0f2fe',
    glowRgba: 'rgba(56, 189, 248, 0.44)',
    secondaryGlowRgba: 'rgba(224, 242, 254, 0.34)',
    rimLightHex: 0x7dd3fc,
    underLightHex: 0x38bdf8,
    particleKind: 'snow',
    preferSideSign: 1,
    hipPos: [0.22, -0.21, -0.34],
    hipLookAt: [0.1, -0.1, -0.7],
    adsPos: [0.0, -0.132, -0.21],
    adsFov: 23,
    adsKind: 'frostbite_open_chip',
    opticCamPos: [0.022, 0.116, 0.14],
    opticLookAt: [0, 0.095, -0.035],
    detailCamPos: [0.3, 0.025, 0.02],
    detailLookAt: [0, -0.015, -0.05],
  },
  m249_tempest_aegis: {
    bgTop: '#240a18',
    bgBottom: '#0a1228',
    accentHex: '#38bdf8',
    secondaryHex: '#ff2a55',
    glowRgba: 'rgba(56, 189, 248, 0.4)',
    secondaryGlowRgba: 'rgba(255, 42, 85, 0.38)',
    rimLightHex: 0xff3b64,
    underLightHex: 0x38bdf8,
    particleKind: 'lightning',
    preferSideSign: -1,
    hipPos: [0.23, -0.21, -0.34],
    hipLookAt: [0.11, -0.105, -0.68],
    adsPos: [0.0, -0.099, -0.22],
    adsFov: 55,
    adsKind: 'tempest_2d_holo',
    opticCamPos: [0.016, 0.106, 0.155],
    opticLookAt: [0, 0.099, -0.06],
    detailCamPos: [-0.34, 0.02, 0.02],
    detailLookAt: [0, -0.035, -0.045],
  },
  spas12_eclipse_breacher: {
    bgTop: '#231605',
    bgBottom: '#09090e',
    accentHex: '#fbbf24',
    secondaryHex: '#fde047',
    glowRgba: 'rgba(251, 191, 36, 0.42)',
    secondaryGlowRgba: 'rgba(253, 224, 71, 0.32)',
    rimLightHex: 0xfbbf24,
    underLightHex: 0xf59e0b,
    particleKind: 'solar',
    preferSideSign: -1,
    hipPos: [0.23, -0.21, -0.35],
    hipLookAt: [0.1, -0.105, -0.66],
    adsPos: [0.0, -0.068, -0.24],
    adsFov: 59,
    adsKind: 'eclipse_2d_holo',
    opticCamPos: [0.015, 0.085, 0.12],
    opticLookAt: [0, 0.08, -0.08],
    detailCamPos: [-0.29, 0.02, 0.02],
    detailLookAt: [0, 0.01, -0.03],
  },
  katana_sakura_moonblade: {
    bgTop: '#26102e',
    bgBottom: '#0d0b1a',
    accentHex: '#f472b6',
    secondaryHex: '#c084fc',
    glowRgba: 'rgba(244, 114, 182, 0.4)',
    secondaryGlowRgba: 'rgba(192, 132, 252, 0.35)',
    rimLightHex: 0xf472b6,
    underLightHex: 0xc084fc,
    particleKind: 'petals',
    preferSideSign: 1,
    hipPos: [0.24, -0.2, -0.4],
    hipLookAt: [0.13, -0.04, -0.62],
    adsPos: [0.24, -0.21, -0.38],
    adsFov: 60,
    adsKind: 'none',
    opticCamPos: [0.22, 0.09, 0.28],
    opticLookAt: [0.22, 0.01, 0.0],
    detailCamPos: [-0.14, 0.07, 0.25],
    detailLookAt: [-0.14, 0.01, 0.0],
  },
  katana_frostbite_sovereign: {
    bgTop: '#07223d',
    bgBottom: '#080e1d',
    accentHex: '#38bdf8',
    secondaryHex: '#fbbf24',
    glowRgba: 'rgba(56, 189, 248, 0.44)',
    secondaryGlowRgba: 'rgba(251, 191, 36, 0.34)',
    rimLightHex: 0x38bdf8,
    underLightHex: 0xfbbf24,
    particleKind: 'snow',
    preferSideSign: 1,
    hipPos: [0.24, -0.2, -0.4],
    hipLookAt: [0.13, -0.04, -0.62],
    adsPos: [0.24, -0.21, -0.38],
    adsFov: 60,
    adsKind: 'none',
    opticCamPos: [-0.08, 0.085, 0.24],
    opticLookAt: [-0.12, 0.0, 0.0],
    detailCamPos: [-0.26, 0.075, 0.27],
    detailLookAt: [-0.25, -0.01, 0.0],
  },
  rpg_nova_dragon: {
    bgTop: '#06261d',
    bgBottom: '#080e14',
    accentHex: '#34d399',
    secondaryHex: '#fbbf24',
    glowRgba: 'rgba(52, 211, 153, 0.42)',
    secondaryGlowRgba: 'rgba(251, 191, 36, 0.34)',
    rimLightHex: 0x34d399,
    underLightHex: 0xfbbf24,
    particleKind: 'dragon',
    preferSideSign: -1,
    hipPos: [0.24, -0.19, -0.3],
    hipLookAt: [0.11, -0.09, -0.66],
    adsPos: [0.0, -0.086, -0.22],
    adsFov: 44,
    adsKind: 'weapon_3d_ads',
    adsEyePos: [0, 0.088, -0.24],
    adsEyeLook: [0, 0.085, -8],
    opticCamPos: [0.018, 0.094, -0.07],
    opticLookAt: [0, 0.082, -0.46],
    detailCamPos: [-0.34, 0.07, -0.62],
    detailLookAt: [0, 0.02, -0.65],
  },
};

const SNAPSHOT_WIDTH = 640;
const SNAPSHOT_HEIGHT = 360;

const capturedSlideCache = new Map<string, readonly string[]>();
const capturedAngleCache = new Map<string, Map<WeaponShowcaseAngleId, string>>();
const capturedStage1Cache = new Map<string, string>();
const fallbackSvgCache = new Map<string, string>();
const inflightSlideCaptures = new Map<
  string,
  { promise: Promise<readonly string[]>; listeners: Set<(urls: readonly string[]) => void> }
>();
let batchQueue: Promise<unknown> = Promise.resolve();
let priorityStage2Count = 0;

interface MountedWeaponHandle {
  root: THREE.Group;
  muzzlePos: THREE.Vector3;
  setOpticVisible?: (visible: boolean) => void;
  triggerAction: () => void;
  update: (dt: number, elapsed: number) => void;
  spawnFiringVfx: (scene: THREE.Scene) => () => void;
  dispose: () => void;
}

function buildMountedWeapon(
  featuredItemId: string,
  includeHands: boolean,
  matLib: ReturnType<typeof createWeaponMaterialLibrary> | null
): MountedWeaponHandle {
  const studioRoot = new THREE.Group();
  const maxAnisotropy = 4;
  const gloveMat = matLib?.glove;
  const sleeveMat = matLib?.sleeve;

  if (featuredItemId === 'ak_candy_cane_sovereign') {
    const model = buildCandyCaneSovereignAK47({ includeHands, gloveMat, sleeveMat, maxAnisotropy });
    studioRoot.add(model.group);
    return {
      root: studioRoot,
      muzzlePos: model.muzzlePos.clone(),
      triggerAction: () => model.triggerShot(),
      update: (dt, elapsed) => model.updateAnimation(dt, elapsed, true, 0.02, 0.01),
      spawnFiringVfx: (scene) => {
        const pool = new CandyCaneVfxPool(scene, 32);
        model.group.updateMatrixWorld(true);
        const worldMuzzle = model.muzzlePos.clone().applyMatrix4(model.group.matrixWorld);
        pool.spawnMuzzleFrostSparks(worldMuzzle, 1.45, false);
        pool.spawnMuzzleFrostSparks(worldMuzzle, 1.35, false);
        pool.update(0.018);
        return () => pool.dispose();
      },
      dispose: () => model.dispose(),
    };
  }

  if (featuredItemId === 'ak_inferno_reaper') {
    const model = buildInfernoReaperAK47({ includeHands, gloveMat, sleeveMat, maxAnisotropy });
    studioRoot.add(model.group);
    return {
      root: studioRoot,
      muzzlePos: model.muzzlePos.clone(),
      triggerAction: () => model.triggerShot(),
      update: (dt, elapsed) => model.updateAnimation(dt, elapsed, true),
      spawnFiringVfx: (scene) => {
        const pool = new InfernoVfxPool(scene, 40);
        model.group.updateMatrixWorld(true);
        const worldMuzzle = model.muzzlePos.clone().applyMatrix4(model.group.matrixWorld);
        pool.spawnFiringEmbers(worldMuzzle, 1.5, false);
        pool.spawnFiringEmbers(worldMuzzle, 1.3, false);
        const downrange = worldMuzzle.clone().add(new THREE.Vector3(0, 0.02, -0.35));
        pool.spawnKillBurst(downrange, true, 0.6, false);
        pool.update(0.025);
        return () => pool.dispose();
      },
      dispose: () => model.dispose(),
    };
  }

  if (featuredItemId === 'awm_void_piercer') {
    const model = buildVoidPiercerSniper({ includeHands, gloveMat, sleeveMat, maxAnisotropy });
    studioRoot.add(model.group);
    return {
      root: studioRoot,
      muzzlePos: model.muzzlePos.clone(),
      triggerAction: () => model.triggerShotPulse(),
      update: (dt, elapsed) => model.updateAnimation(dt, elapsed, true),
      spawnFiringVfx: (scene) => {
        const pool = new VoidPiercerVfxPool(scene, 44);
        model.group.updateMatrixWorld(true);
        const worldMuzzle = model.muzzlePos.clone().applyMatrix4(model.group.matrixWorld);
        const endWorld = worldMuzzle.clone().add(new THREE.Vector3(0, 0.01, -1.6));
        pool.spawnBeamAndShockwave(worldMuzzle, endWorld, 1.35, false);
        pool.update(0.02);
        return () => pool.dispose();
      },
      dispose: () => model.dispose(),
    };
  }

  if (featuredItemId === 'awm_frostbite_sovereign') {
    const model = buildFrostbiteSovereignAWM({ includeHands, gloveMat, sleeveMat, maxAnisotropy });
    studioRoot.add(model.group);
    return {
      root: studioRoot,
      muzzlePos: model.muzzlePos.clone(),
      setOpticVisible: (visible) => model.setOpticVisible(visible),
      triggerAction: () => model.triggerShotPulse(),
      update: (dt, elapsed) => model.updateAnimation(dt, elapsed, true, 0.02, 0.01),
      spawnFiringVfx: (scene) => {
        const pool = new FrostbiteAwmVfxPool(scene, 48);
        model.group.updateMatrixWorld(true);
        const worldMuzzle = model.muzzlePos.clone().applyMatrix4(model.group.matrixWorld);
        const endWorld = worldMuzzle.clone().add(new THREE.Vector3(0, 0.01, -1.6));
        pool.spawnIcyShotTracerAndMuzzle(worldMuzzle, endWorld, 1.15, false);
        pool.spawnFrostShatterKill(
          worldMuzzle.clone().add(new THREE.Vector3(0, 0.03, -0.45)),
          true,
          0.68,
          false
        );
        pool.update(0.025);
        return () => pool.dispose();
      },
      dispose: () => model.dispose(),
    };
  }

  if (featuredItemId === 'm249_tempest_aegis') {
    const model = buildTempestAegisM249({ includeHands, gloveMat, sleeveMat, maxAnisotropy });
    studioRoot.add(model.group);
    return {
      root: studioRoot,
      muzzlePos: model.muzzlePos.clone(),
      setOpticVisible: (visible) => model.setOpticVisible(visible),
      triggerAction: () => model.triggerShot(),
      update: (dt, elapsed) => model.updateAnimation(dt, elapsed, true),
      spawnFiringVfx: (scene) => {
        const pool = new TempestAegisVfxPool(scene);
        pool.update(0.12);
        model.group.updateMatrixWorld(true);
        const worldMuzzle = model.muzzlePos.clone().applyMatrix4(model.group.matrixWorld);
        const to = worldMuzzle.clone().add(new THREE.Vector3(0, 0.01, -1.3));
        pool.spawnShotEffects(worldMuzzle, to, 0.72, {});
        pool.update(0.02);
        return () => pool.dispose();
      },
      dispose: () => model.dispose(),
    };
  }

  if (featuredItemId === 'spas12_eclipse_breacher') {
    const model = buildEclipseBreacherSpas12({ includeHands, gloveMat, sleeveMat, maxAnisotropy });
    studioRoot.add(model.group);
    return {
      root: studioRoot,
      muzzlePos: model.muzzlePos.clone(),
      setOpticVisible: (visible) => model.setOpticVisible(visible),
      triggerAction: () => model.triggerShot(),
      update: (dt, elapsed) => model.updateAnimation(dt, elapsed, true),
      spawnFiringVfx: (scene) => {
        const pool = new EclipseBreacherVfxPool(scene, 48);
        model.group.updateMatrixWorld(true);
        const worldMuzzle = model.muzzlePos.clone().applyMatrix4(model.group.matrixWorld);
        const pellets: THREE.Vector3[] = [];
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2;
          pellets.push(
            worldMuzzle.clone().add(
              new THREE.Vector3(Math.cos(ang) * 0.14, Math.sin(ang) * 0.1, -1.1)
            )
          );
        }
        pool.spawnShotEffects(worldMuzzle, pellets, { maxParticlesBudget: 36 });
        pool.update(0.02);
        return () => pool.dispose();
      },
      dispose: () => model.dispose(),
    };
  }

  if (featuredItemId === 'katana_sakura_moonblade') {
    const model = buildSakuraKatana3D({ includeHands, gloveMat, sleeveMat, maxAnisotropy });
    if (!includeHands) {
      const displayGroup = new THREE.Group();
      displayGroup.position.set(-0.15, -0.01, 0);
      displayGroup.rotation.set(0.06, 0, -Math.PI / 2 + 0.14);
      model.group.rotation.y = Math.PI / 2;
      model.bladePivot.rotation.set(0, 0, 0);
      model.bladePivot.position.set(0, 0, 0);
      displayGroup.add(model.group);
      studioRoot.add(displayGroup);
    } else {
      studioRoot.add(model.group);
    }
    return {
      root: studioRoot,
      muzzlePos: model.muzzlePos.clone(),
      triggerAction: () => model.triggerSlash(),
      update: (dt, elapsed) => model.updateAnimation(dt, elapsed, true),
      spawnFiringVfx: (scene) => {
        const pool = new SakuraVfxPool(scene, 36);
        const slashMat = new THREE.MeshBasicMaterial({
          color: 0xff4d94,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const slashGeo = new THREE.RingGeometry(0.28, 0.4, 28, 1, -Math.PI * 0.45, Math.PI * 0.9);
        const slashArc = new THREE.Mesh(slashGeo, slashMat);
        slashArc.position.set(0.18, 0.04, 0.04);
        slashArc.rotation.set(0.2, 0.15, -0.35);
        scene.add(slashArc);
        pool.spawnSlashPetals(
          new THREE.Vector3(0.15, 0.02, 0.03),
          new THREE.Vector3(0.6, 0.25, 0.4).normalize(),
          0.95,
          false
        );
        pool.update(0.035);
        return () => {
          scene.remove(slashArc);
          slashGeo.dispose();
          slashMat.dispose();
          pool.dispose();
        };
      },
      dispose: () => model.dispose(),
    };
  }

  if (featuredItemId === 'katana_frostbite_sovereign') {
    const model = buildFrostbiteKatana3D({ includeHands, gloveMat, sleeveMat, maxAnisotropy });
    if (!includeHands) {
      const displayGroup = new THREE.Group();
      displayGroup.position.set(-0.15, -0.01, 0);
      displayGroup.rotation.set(0.06, 0, -Math.PI / 2 + 0.14);
      model.group.rotation.y = Math.PI / 2;
      model.bladePivot.rotation.set(0, 0, 0);
      model.bladePivot.position.set(0, 0, 0);
      displayGroup.add(model.group);
      studioRoot.add(displayGroup);
    } else {
      studioRoot.add(model.group);
    }
    return {
      root: studioRoot,
      muzzlePos: model.muzzlePos.clone(),
      triggerAction: () => model.triggerSlash(),
      update: (dt, elapsed) => model.updateAnimation(dt, elapsed, true),
      spawnFiringVfx: (scene) => {
        const pool = new FrostbiteKatanaVfxPool(scene, 48);
        const slashOuterMat = new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.86,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        });
        const slashInnerMat = new THREE.MeshBasicMaterial({
          color: 0xf0faff,
          transparent: true,
          opacity: 0.94,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        });
        const slashOuterGeo = new THREE.RingGeometry(0.24, 0.42, 28, 1, -Math.PI * 0.45, Math.PI * 0.9);
        const slashInnerGeo = new THREE.RingGeometry(0.32, 0.41, 28, 1, -Math.PI * 0.38, Math.PI * 0.76);
        const slashGroup = new THREE.Group();
        slashGroup.add(new THREE.Mesh(slashOuterGeo, slashOuterMat));
        const innerMesh = new THREE.Mesh(slashInnerGeo, slashInnerMat);
        innerMesh.position.z = 0.005;
        slashGroup.add(innerMesh);
        slashGroup.position.set(0.18, 0.04, 0.04);
        slashGroup.rotation.set(0.2, 0.15, -0.35);
        scene.add(slashGroup);

        // Trigger Frost Shatter crystals + icy ring slightly right of the blade for dramatic Slide 6
        pool.spawnFrostShatterKill(new THREE.Vector3(0.18, 0.04, 0.04), true, 0.62, false, -0.16);
        pool.update(0.17);
        pool.update(0.05);

        return () => {
          scene.remove(slashGroup);
          slashOuterGeo.dispose();
          slashInnerGeo.dispose();
          slashOuterMat.dispose();
          slashInnerMat.dispose();
          pool.dispose();
        };
      },
      dispose: () => model.dispose(),
    };
  }

  const model = buildNovaDragonRpg3D({ includeHands, gloveMat, sleeveMat, maxAnisotropy });
  studioRoot.add(model.group);
  return {
    root: studioRoot,
    muzzlePos: model.muzzlePos.clone(),
    triggerAction: () => model.triggerLaunch(),
    update: (dt, elapsed) => model.updateAnimation(dt, elapsed, true),
    spawnFiringVfx: (scene) => {
      const pool = new NovaDragonVfxPool(scene, 48);
      model.group.updateMatrixWorld(true);
      const worldMuzzle = model.muzzlePos.clone().applyMatrix4(model.group.matrixWorld);
      const to = worldMuzzle.clone().add(new THREE.Vector3(0, 0.02, -1.25));
      pool.spawnRocketTrail(worldMuzzle, to, 1.0, false);
      pool.spawnNovaExplosion(worldMuzzle.clone().add(new THREE.Vector3(0, 0.01, -0.18)), 0.36, false);
      pool.update(0.024);
      return () => pool.dispose();
    },
    dispose: () => model.dispose(),
  };
}

function createStudioSceneAndCamera(spec: WeaponStudioSpec, aspect: number) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, aspect, 0.02, 30);

  const ambient = new THREE.AmbientLight(0xffffff, 0.44);
  const hemi = new THREE.HemisphereLight(0xf3f8ff, 0x2d3748, 1.48);
  const keyLight = new THREE.DirectionalLight(0xfff7ea, 2.55);
  keyLight.position.set(2.4, 3.1, 2.5);
  const frontFill = new THREE.DirectionalLight(0xe0ecff, 1.6);
  frontFill.position.set(-2.2, 0.95, 2.7);
  const rimLight = new THREE.DirectionalLight(spec.rimLightHex, 2.35);
  rimLight.position.set(-2.6, 1.5, -2.2);
  const underLight = new THREE.DirectionalLight(spec.underLightHex, 1.15);
  underLight.position.set(1.1, -1.8, -1.8);

  scene.add(ambient, hemi, keyLight, frontFill, rimLight, underLight);
  return { scene, camera };
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647 || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function encodeCanvasWebp(canvas: HTMLCanvasElement, quality = 0.82): string {
  try {
    const webp = canvas.toDataURL('image/webp', quality);
    if (webp.startsWith('data:image/webp')) return webp;
  } catch {
    // fallback to jpeg
  }
  try {
    const jpeg = canvas.toDataURL('image/jpeg', Math.min(0.9, quality + 0.04));
    if (jpeg.startsWith('data:image/jpeg')) return jpeg;
  } catch {
    // fallback to png
  }
  return canvas.toDataURL('image/png');
}

interface SharedStudioContext {
  renderer: THREE.WebGLRenderer;
  envRT: THREE.WebGLRenderTarget | null;
  matLib: ReturnType<typeof createWeaponMaterialLibrary> | null;
  compositeCanvas: HTMLCanvasElement;
  compositeCtx: CanvasRenderingContext2D | null;
  idleTimer: number | null;
}

let sharedStudioCtx: SharedStudioContext | null = null;

function clearStudioIdleTimer(ctx: SharedStudioContext | null): void {
  if (ctx && ctx.idleTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(ctx.idleTimer);
    ctx.idleTimer = null;
  }
}

export function disposeWeaponSnapshotRenderer(): void {
  const ctx = sharedStudioCtx;
  if (!ctx) return;
  sharedStudioCtx = null;
  clearStudioIdleTimer(ctx);
  try {
    ctx.matLib?.dispose();
  } catch {
    // ignore dispose errors
  }
  try {
    ctx.envRT?.dispose();
  } catch {
    // ignore
  }
  try {
    ctx.renderer.dispose();
  } catch {
    // ignore
  }
}

function scheduleStudioIdleDispose(): void {
  if (!sharedStudioCtx || typeof window === 'undefined') return;
  clearStudioIdleTimer(sharedStudioCtx);
  sharedStudioCtx.idleTimer = window.setTimeout(() => {
    if (priorityStage2Count === 0 && inflightSlideCaptures.size === 0) {
      disposeWeaponSnapshotRenderer();
    }
  }, 900);
}

function acquireSharedStudioContext(needHands: boolean): SharedStudioContext | null {
  if (typeof document === 'undefined') return null;

  if (sharedStudioCtx) {
    clearStudioIdleTimer(sharedStudioCtx);
    if (needHands && !sharedStudioCtx.matLib) {
      sharedStudioCtx.matLib = createWeaponMaterialLibrary(4);
    }
    return sharedStudioCtx;
  }

  try {
    const isMobileUa =
      typeof navigator !== 'undefined' &&
      /Android|iPhone|iPad|iPod|Mobile|Opera Mini|IEMobile/i.test(navigator.userAgent);
    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: !isMobileUa,
      preserveDrawingBuffer: true,
      powerPreference: isMobileUa ? 'default' : 'high-performance',
    });
    renderer.setPixelRatio(1);
    renderer.setSize(SNAPSHOT_WIDTH, SNAPSHOT_HEIGHT, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.32;
    renderer.setClearColor(0x000000, 0);

    renderer.domElement.addEventListener(
      'webglcontextlost',
      (ev) => {
        ev.preventDefault();
        if (sharedStudioCtx?.renderer === renderer) {
          disposeWeaponSnapshotRenderer();
        }
      },
      false
    );

    let envRT: THREE.WebGLRenderTarget | null = null;
    try {
      const supportsHalfFloat =
        renderer.extensions.has('EXT_color_buffer_half_float') ||
        renderer.extensions.has('EXT_color_buffer_float');
      if (supportsHalfFloat) {
        const pmremGenerator = new THREE.PMREMGenerator(renderer);
        const roomEnv = new RoomEnvironment();
        envRT = pmremGenerator.fromScene(roomEnv, 0.04);
        roomEnv.dispose();
        pmremGenerator.dispose();
        renderer.setRenderTarget(null);
      }
    } catch {
      envRT = null;
    }

    const compositeCanvas = document.createElement('canvas');
    compositeCanvas.width = SNAPSHOT_WIDTH;
    compositeCanvas.height = SNAPSHOT_HEIGHT;
    const compositeCtx = compositeCanvas.getContext('2d');

    sharedStudioCtx = {
      renderer,
      envRT,
      matLib: needHands ? createWeaponMaterialLibrary(4) : null,
      compositeCanvas,
      compositeCtx,
      idleTimer: null,
    };
    return sharedStudioCtx;
  } catch {
    return null;
  }
}

function yieldSnapshotFrame(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    const fallbackTimer = window.setTimeout(finish, 32);
    if (typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(() => {
        window.clearTimeout(fallbackTimer);
        finish();
      });
    }
  });
}

function getOrCreateAngleMap(featuredItemId: string): Map<WeaponShowcaseAngleId, string> {
  let map = capturedAngleCache.get(featuredItemId);
  if (!map) {
    map = new Map<WeaponShowcaseAngleId, string>();
    capturedAngleCache.set(featuredItemId, map);
  }
  return map;
}

function compositeStudioFrame(
  glCanvas: HTMLCanvasElement,
  spec: WeaponStudioSpec,
  mode: 'stage1_hero' | 'stage2_studio',
  angle: WeaponShowcaseAngleId,
  width: number,
  height: number,
  targetCtx?: CanvasRenderingContext2D | null,
  targetCanvas?: HTMLCanvasElement
): string {
  const out = targetCanvas ?? document.createElement('canvas');
  if (out.width !== width) out.width = width;
  if (out.height !== height) out.height = height;
  const ctx = targetCtx ?? out.getContext('2d');
  if (!ctx) return encodeCanvasWebp(glCanvas, 0.82);
  ctx.clearRect(0, 0, width, height);

  const bg = ctx.createLinearGradient(0, 0, width, height);
  if (mode === 'stage1_hero') {
    bg.addColorStop(0, spec.bgTop);
    bg.addColorStop(1, spec.bgBottom);
  } else {
    bg.addColorStop(0, '#0b101d');
    bg.addColorStop(0.55, '#111829');
    bg.addColorStop(1, '#090d16');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const auraRadius = mode === 'stage1_hero' ? width * 0.56 : width * 0.44;
  const halo = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    8,
    width * 0.5,
    height * 0.5,
    auraRadius
  );
  halo.addColorStop(0, spec.glowRgba);
  halo.addColorStop(0.5, spec.secondaryGlowRgba);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = mode === 'stage1_hero' ? 0.95 : 0.46;
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, width, height);

  if (mode === 'stage1_hero') {
    const shaft = ctx.createLinearGradient(0, 0, width, height);
    shaft.addColorStop(0, spec.glowRgba);
    shaft.addColorStop(0.42, 'rgba(255,255,255,0)');
    shaft.addColorStop(1, spec.secondaryGlowRgba);
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = shaft;
    ctx.fillRect(0, 0, width, height);
  } else {
    const plinth = ctx.createRadialGradient(
      width * 0.5,
      height * 0.84,
      10,
      width * 0.5,
      height * 0.84,
      width * 0.42
    );
    plinth.addColorStop(0, spec.glowRgba);
    plinth.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = plinth;
    ctx.fillRect(0, height * 0.55, width, height * 0.45);
  }
  ctx.restore();

  ctx.drawImage(glCanvas, 0, 0, width, height);

  if (mode === 'stage1_hero' || angle === 'kill') {
    const rand = seededRand(width + (mode === 'stage1_hero' ? 17 : 91));
    const count = mode === 'stage1_hero' ? 18 : 14;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < count; i++) {
      const x = rand() * width;
      const y = rand() * height;
      const r = 2.5 + rand() * 8;
      const useSec = i % 3 === 0;
      ctx.globalAlpha = mode === 'stage1_hero' ? 0.14 + rand() * 0.24 : 0.08 + rand() * 0.16;
      if (spec.particleKind === 'petals') {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rand() * Math.PI * 2);
        ctx.fillStyle = useSec ? spec.secondaryHex : spec.accentHex;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.72, r * 0.34, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        const gDot = ctx.createRadialGradient(x, y, 0, x, y, r);
        gDot.addColorStop(0, useSec ? spec.secondaryHex : spec.accentHex);
        gDot.addColorStop(0.5, useSec ? spec.secondaryGlowRgba : spec.glowRgba);
        gDot.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gDot;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  const vig = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    width * 0.3,
    width * 0.5,
    height * 0.5,
    width * 0.72
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, mode === 'stage1_hero' ? 'rgba(2, 6, 16, 0.54)' : 'rgba(2, 6, 16, 0.38)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  return encodeCanvasWebp(out, 0.9);
}

/**
 * Draws a crisp, uncluttered tactical range horizon behind Active ADS sights
 * so transparent optic windows, glass sheen, and glowing reticles read just like real gameplay.
 */
function drawAdsRangeBackdrop(
  ctx: CanvasRenderingContext2D,
  spec: WeaponStudioSpec,
  width: number,
  height: number,
  isSnowy: boolean,
  isZoomedScope: boolean
): void {
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  if (isSnowy) {
    sky.addColorStop(0, '#13243e');
    sky.addColorStop(0.48, '#233c5c');
    sky.addColorStop(0.54, '#2c4868');
    sky.addColorStop(0.56, '#151e2b');
    sky.addColorStop(1, '#0d141e');
  } else {
    sky.addColorStop(0, '#121b2c');
    sky.addColorStop(0.48, '#24354c');
    sky.addColorStop(0.54, '#2d4158');
    sky.addColorStop(0.56, '#141a24');
    sky.addColorStop(1, '#0b0f17');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  const horizonY = height * (isZoomedScope ? 0.52 : 0.54);

  // Atmospheric horizon haze
  const haze = ctx.createRadialGradient(
    width * 0.5,
    horizonY,
    12,
    width * 0.5,
    horizonY,
    width * 0.56
  );
  haze.addColorStop(0, isSnowy ? 'rgba(186, 230, 253, 0.22)' : 'rgba(148, 163, 184, 0.18)');
  haze.addColorStop(0.5, spec.secondaryGlowRgba.replace(/0\.[0-9]+\)/, '0.09)'));
  haze.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, width, height);

  // Subtle distant tactical arena crates / tower silhouettes (never noisy, clear aim lane in center)
  ctx.save();
  ctx.fillStyle = isSnowy ? 'rgba(15, 29, 48, 0.72)' : 'rgba(12, 18, 30, 0.74)';
  const structures: Array<[number, number, number, number]> = [
    [0.06, 0.14, 0.11, 0.16],
    [0.2, 0.08, 0.08, 0.1],
    [0.34, 0.05, 0.05, 0.065],
    [0.62, 0.06, 0.06, 0.07],
    [0.72, 0.11, 0.09, 0.12],
    [0.84, 0.15, 0.12, 0.18],
  ];
  for (const [rx, rw, rh, _unused] of structures) {
    const sw = width * rw;
    const sh = height * rh;
    const sx = width * rx;
    ctx.fillRect(sx, horizonY - sh, sw, sh);
  }
  // Subtle tactical floor perspective grid lines
  ctx.strokeStyle = isSnowy ? 'rgba(125, 211, 252, 0.10)' : 'rgba(148, 163, 184, 0.09)';
  ctx.lineWidth = 1;
  for (let i = -4; i <= 4; i++) {
    ctx.beginPath();
    ctx.moveTo(width * 0.5 + i * width * 0.045, horizonY);
    ctx.lineTo(width * 0.5 + i * width * 0.24, height);
    ctx.stroke();
  }
  for (let r = 1; r <= 4; r++) {
    const gy = horizonY + Math.pow(r / 4, 1.7) * (height - horizonY);
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
    ctx.stroke();
  }
  ctx.restore();

  // Subtle distant target silhouette slightly left/below center or faint range plate downrange (unobstructed!)
  if (isZoomedScope) {
    const plateH = 38;
    const plateW = 24;
    ctx.save();
    ctx.fillStyle = 'rgba(20, 32, 48, 0.42)';
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.22)';
    ctx.lineWidth = 1;
    ctx.fillRect(width * 0.5 - plateW / 2, horizonY - plateH * 0.68, plateW, plateH);
    ctx.strokeRect(width * 0.5 - plateW / 2, horizonY - plateH * 0.68, plateW, plateH);
    ctx.restore();
  }
}

/** Exact replica of `VoidSniperScope` SVG overlay for `awm_void_piercer` Slide 7/7 */
function drawVoidPiercerScopeOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): void {
  const cx = width * 0.5;
  const cy = height * 0.5;
  const scale = (height * 0.93) / 440;
  const lensR = 206 * scale;

  // Dark optical scope casing outside the circular 8x lens
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, height);
  ctx.arc(cx, cy, lensR, 0, Math.PI * 2, true);
  ctx.fillStyle = 'rgba(2, 5, 12, 0.94)';
  ctx.fill();

  // Inner faint cyan-violet glass glint inside circular aperture
  const glint = ctx.createRadialGradient(
    cx - lensR * 0.3,
    cy - lensR * 0.38,
    lensR * 0.05,
    cx,
    cy,
    lensR
  );
  glint.addColorStop(0, 'rgba(103, 232, 249, 0.11)');
  glint.addColorStop(0.55, 'rgba(168, 85, 247, 0.04)');
  glint.addColorStop(1, 'rgba(2, 6, 23, 0.22)');
  ctx.beginPath();
  ctx.arc(cx, cy, lensR, 0, Math.PI * 2);
  ctx.fillStyle = glint;
  ctx.fill();
  ctx.restore();

  // Scale into exact 440x440 VoidSniperScope coordinate space centered at (cx, cy)
  ctx.save();
  ctx.translate(cx - 220 * scale, cy - 220 * scale);
  ctx.scale(scale, scale);

  const bezelGrad = ctx.createLinearGradient(0, 0, 440, 440);
  bezelGrad.addColorStop(0, 'rgba(103, 232, 249, 0.94)');
  bezelGrad.addColorStop(0.5, 'rgba(168, 85, 247, 0.9)');
  bezelGrad.addColorStop(1, 'rgba(34, 211, 238, 0.94)');

  // Outer thin bezel rings
  ctx.strokeStyle = bezelGrad;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(220, 220, 206, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(165, 243, 252, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(220, 220, 196, 0, Math.PI * 2);
  ctx.stroke();

  // Rotating outer holographic zoom-ring brackets
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.78)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(220, 220, 198, -Math.PI / 2, -Math.PI / 4);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(168, 85, 247, 0.78)';
  ctx.beginPath();
  ctx.arc(220, 220, 198, Math.PI / 2, (Math.PI * 3) / 4);
  ctx.stroke();

  ctx.save();
  ctx.setLineDash([6, 8]);
  ctx.lineWidth = 1.25;
  ctx.strokeStyle = 'rgba(165, 243, 252, 0.4)';
  ctx.beginPath();
  ctx.arc(220, 220, 198, -0.38, 0.38);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(192, 132, 252, 0.4)';
  ctx.beginPath();
  ctx.arc(220, 220, 198, Math.PI - 0.38, Math.PI + 0.38);
  ctx.stroke();
  ctx.restore();

  // Inner telemetry tick ring
  ctx.save();
  ctx.setLineDash([2, 12]);
  ctx.strokeStyle = 'rgba(103, 232, 249, 0.26)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(220, 220, 158, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = 'rgba(34, 211, 238, 0.46)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(220, 220, 158, -Math.PI * 0.68, -Math.PI * 0.32);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(168, 85, 247, 0.46)';
  ctx.beginPath();
  ctx.arc(220, 220, 158, Math.PI * 0.32, Math.PI * 0.68);
  ctx.stroke();

  // Corner aperture brackets
  const drawBracket = (pts: Array<[number, number]>, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.lineTo(pts[1][0], pts[1][1]);
    ctx.lineTo(pts[2][0], pts[2][1]);
    ctx.stroke();
  };
  drawBracket([[88, 124], [74, 110], [94, 90]], 'rgba(103, 232, 249, 0.55)');
  drawBracket([[352, 124], [366, 110], [346, 90]], 'rgba(192, 132, 252, 0.55)');
  drawBracket([[88, 316], [74, 330], [94, 350]], 'rgba(192, 132, 252, 0.55)');
  drawBracket([[352, 316], [366, 330], [346, 350]], 'rgba(103, 232, 249, 0.55)');

  // Outer dark stadia bars + glowing edges
  const stadia: Array<[number, number, number, number, string]> = [
    [16, 220, 128, 220, 'rgba(34, 211, 238, 0.65)'],
    [312, 220, 424, 220, 'rgba(34, 211, 238, 0.65)'],
    [220, 16, 220, 128, 'rgba(168, 85, 247, 0.65)'],
    [220, 312, 220, 424, 'rgba(168, 85, 247, 0.65)'],
  ];
  for (const [x1, y1, x2, y2, edgeColor] of stadia) {
    ctx.strokeStyle = 'rgba(10, 16, 30, 0.9)';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.strokeStyle = edgeColor;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // Fine holographic crosshairs around center
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.88)';
  ctx.lineWidth = 1.05;
  const fineLines: Array<[number, number, number, number]> = [
    [128, 220, 206, 220],
    [234, 220, 312, 220],
    [220, 128, 220, 206],
    [220, 234, 220, 312],
  ];
  for (const [x1, y1, x2, y2] of fineLines) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // Graduated mil-dot ticks
  for (const offset of [-72, -52, -32, 32, 52, 72]) {
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.9)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(220 + offset, 216.5);
    ctx.lineTo(220 + offset, 223.5);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(192, 132, 252, 0.86)';
    ctx.beginPath();
    ctx.moveTo(216.5, 220 + offset);
    ctx.lineTo(223.5, 220 + offset);
    ctx.stroke();
  }

  // Central holographic precision ring + bright core dot
  ctx.strokeStyle = bezelGrad;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(220, 220, 14, 0, Math.PI * 2);
  ctx.stroke();

  ctx.save();
  ctx.setLineDash([3, 5]);
  ctx.strokeStyle = 'rgba(103, 232, 249, 0.32)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(220, 220, 24, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#67e8f9';
  ctx.beginPath();
  ctx.arc(220, 220, 2.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(220, 220, 1.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/** Exact replica of `EclipseShotgunSight` 2D HUD overlay for `spas12_eclipse_breacher` Slide 7/7 */
function drawEclipseShotgunAdsOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): void {
  const cx = width * 0.5;
  const cy = height * 0.5;
  const scale = (height * 0.72) / 240;

  ctx.save();
  ctx.translate(cx - 120 * scale, cy - 120 * scale);
  ctx.scale(scale, scale);

  const goldGrad = ctx.createLinearGradient(0, 0, 240, 240);
  goldGrad.addColorStop(0, '#fef08a');
  goldGrad.addColorStop(0.5, '#f59e0b');
  goldGrad.addColorStop(1, '#fffbeb');

  // Contrast halo + primary golden reflex ring
  ctx.strokeStyle = 'rgba(6, 8, 14, 0.58)';
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.arc(120, 120, 84, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.arc(120, 120, 84, 0, Math.PI * 2);
  ctx.stroke();

  // Segmented orbital ring
  ctx.save();
  ctx.setLineDash([10, 14]);
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.42)';
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  ctx.arc(120, 120, 76, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Four clean shotgun pellet-spread golden arcs
  ctx.lineCap = 'round';
  ctx.lineWidth = 2.0;
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
  ctx.beginPath();
  ctx.arc(120, 120, 62, -Math.PI * 0.64, -Math.PI * 0.36);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(120, 120, 62, Math.PI * 0.36, Math.PI * 0.64);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(253, 224, 71, 0.88)';
  ctx.beginPath();
  ctx.arc(120, 120, 62, Math.PI * 0.86, Math.PI * 1.14);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(120, 120, 62, -Math.PI * 0.14, Math.PI * 0.14);
  ctx.stroke();

  // Cardinal alignment ticks
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 1.6;
  const ticks: Array<[number, number, number, number]> = [
    [120, 24, 120, 38],
    [120, 202, 120, 216],
    [24, 120, 38, 120],
    [202, 120, 216, 120],
  ];
  for (const [x1, y1, x2, y2] of ticks) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // Solar eclipse corona ring + crescent flare + dead-center pinpoint dot
  ctx.strokeStyle = 'rgba(6, 8, 14, 0.58)';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(120, 120, 11.5, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(253, 224, 71, 0.95)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(120, 120, 11.5, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#fffbeb';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.arc(120, 120, 12, -Math.PI * 0.72, Math.PI * 0.18);
  ctx.stroke();

  ctx.fillStyle = 'rgba(6, 8, 14, 0.7)';
  ctx.beginPath();
  ctx.arc(120, 120, 2.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fffbeb';
  ctx.beginPath();
  ctx.arc(120, 120, 1.85, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/** Exact replica of `TempestLmgSight` 2D HUD overlay for `m249_tempest_aegis` Slide 7/7 */
function drawTempestLmgAdsOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): void {
  const cx = width * 0.5;
  const cy = height * 0.5;
  const scale = (height * 0.74) / 220;

  ctx.save();
  ctx.translate(cx - 140 * scale, cy - 110 * scale);
  ctx.scale(scale, scale);

  const frameGrad = ctx.createLinearGradient(0, 0, 280, 220);
  frameGrad.addColorStop(0, 'rgba(248, 250, 252, 0.94)');
  frameGrad.addColorStop(0.48, 'rgba(251, 113, 133, 0.95)');
  frameGrad.addColorStop(1, 'rgba(56, 189, 248, 0.92)');

  const arcGrad = ctx.createLinearGradient(0, 110, 280, 110);
  arcGrad.addColorStop(0, 'rgba(56, 189, 248, 0.9)');
  arcGrad.addColorStop(0.5, 'rgba(244, 63, 94, 0.95)');
  arcGrad.addColorStop(1, 'rgba(56, 189, 248, 0.9)');

  // Outer aerospace corner wing brackets
  const brackets: Array<Array<[number, number]>> = [
    [[52, 72], [66, 54], [96, 54]],
    [[228, 72], [214, 54], [184, 54]],
    [[52, 148], [66, 166], [96, 166]],
    [[228, 148], [214, 166], [184, 166]],
  ];
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const pts of brackets) {
    ctx.strokeStyle = 'rgba(6, 10, 18, 0.72)';
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.lineTo(pts[1][0], pts[1][1]);
    ctx.lineTo(pts[2][0], pts[2][1]);
    ctx.stroke();

    ctx.strokeStyle = frameGrad;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.lineTo(pts[1][0], pts[1][1]);
    ctx.lineTo(pts[2][0], pts[2][1]);
    ctx.stroke();
  }

  // Twin curved stabilizer arcs (left & right)
  const drawWingArc = (startAng: number, endAng: number) => {
    ctx.strokeStyle = 'rgba(6, 10, 18, 0.65)';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.arc(140, 110, 96, startAng, endAng);
    ctx.stroke();

    ctx.strokeStyle = '#e11d48';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(140, 110, 96, startAng, endAng);
    ctx.stroke();
  };
  drawWingArc(Math.PI - 0.27, Math.PI + 0.27);
  drawWingArc(-0.27, 0.27);

  // Prismatic holographic ring
  ctx.save();
  ctx.setLineDash([18, 14, 6, 14]);
  ctx.strokeStyle = arcGrad;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(140, 110, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Horizontal & vertical ballistic ticks
  for (const [x1, y1, x2, y2] of [
    [66, 110, 90, 110],
    [190, 110, 214, 110],
  ]) {
    ctx.strokeStyle = 'rgba(6, 10, 18, 0.72)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(248, 250, 252, 0.8)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(140, 54);
  ctx.lineTo(140, 66);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(244, 63, 94, 0.88)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(140, 154);
  ctx.lineTo(140, 168);
  ctx.stroke();

  // Drop-compensation micro dots
  ctx.fillStyle = 'rgba(56, 189, 248, 0.88)';
  ctx.beginPath();
  ctx.arc(140, 130, 1.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(244, 63, 94, 0.8)';
  ctx.beginPath();
  ctx.arc(140, 142, 1.15, 0, Math.PI * 2);
  ctx.fill();

  // Center diamond reticle + pinpoint glowing dot
  ctx.strokeStyle = 'rgba(6, 10, 18, 0.78)';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(140, 98);
  ctx.lineTo(152, 110);
  ctx.lineTo(140, 122);
  ctx.lineTo(128, 110);
  ctx.closePath();
  ctx.stroke();

  ctx.save();
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(140, 98);
  ctx.lineTo(152, 110);
  ctx.lineTo(140, 122);
  ctx.lineTo(128, 110);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = 'rgba(6, 10, 18, 0.85)';
  ctx.beginPath();
  ctx.arc(140, 110, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff2a55';
  ctx.beginPath();
  ctx.arc(140, 110, 2.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff5f7';
  ctx.beginPath();
  ctx.arc(140, 110, 0.9, 0, Math.PI * 2);
  ctx.fill();

  // Subtle TEMPEST AEGIS sight tag below wing
  ctx.font = '700 8px monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
  ctx.fillText('TEMPEST AEGIS', 140, 182);

  ctx.restore();
}

/** Exact replica of `FrostbiteSniperScope` open chip holographic sight for Slide 7/7 */
function drawFrostbiteOpenChipOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): void {
  const scale = Math.min(width / 640, height / 380);
  const cx = width * 0.5;
  const cy = height * 0.5;

  ctx.save();
  ctx.translate(cx - 320 * scale, cy - 190 * scale);
  ctx.scale(scale, scale);

  const iceGrad = ctx.createLinearGradient(120, 40, 520, 340);
  iceGrad.addColorStop(0, 'rgba(224, 242, 254, 0.95)');
  iceGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.95)');
  iceGrad.addColorStop(1, 'rgba(125, 211, 252, 0.95)');

  // Bottom open chip rail sill (clear unobstructed side peripheral vision!)
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.78)';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(192, 342);
  ctx.lineTo(216, 328);
  ctx.lineTo(424, 328);
  ctx.lineTo(448, 342);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(252, 333);
  ctx.lineTo(388, 333);
  ctx.stroke();

  // Four open corner holographic brackets
  const brackets: Array<Array<[number, number]>> = [
    [[136, 112], [136, 62], [160, 44], [222, 44]],
    [[504, 112], [504, 62], [480, 44], [418, 44]],
    [[136, 268], [136, 316], [160, 334], [212, 334]],
    [[504, 268], [504, 316], [480, 334], [428, 334]],
  ];
  for (const pts of brackets) {
    ctx.strokeStyle = 'rgba(4, 14, 28, 0.58)';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();

    ctx.strokeStyle = iceGrad;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
  }

  // Open top crown chevron
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.85)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(304, 42);
  ctx.lineTo(320, 50);
  ctx.lineTo(336, 42);
  ctx.stroke();

  // Fine icy crosshairs
  const lines: Array<[number, number, number, number]> = [
    [204, 190, 302, 190],
    [338, 190, 436, 190],
    [320, 88, 320, 172],
    [320, 208, 320, 292],
  ];
  for (const [x1, y1, x2, y2] of lines) {
    ctx.strokeStyle = 'rgba(4, 14, 28, 0.55)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(186, 230, 253, 0.9)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // Frost mil-dot ticks
  for (const offset of [-82, -56, -32, 32, 56, 82]) {
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(320 + offset, 186.5);
    ctx.lineTo(320 + offset, 193.5);
    ctx.stroke();

    ctx.strokeStyle = '#7dd3fc';
    ctx.beginPath();
    ctx.moveTo(316.5, 190 + offset * 0.85);
    ctx.lineTo(323.5, 190 + offset * 0.85);
    ctx.stroke();
  }

  // Center crystal diamond + bright icy dot
  ctx.save();
  ctx.setLineDash([6, 4]);
  ctx.strokeStyle = iceGrad;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(320, 174);
  ctx.lineTo(336, 190);
  ctx.lineTo(320, 206);
  ctx.lineTo(304, 190);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(320, 190, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(320, 190, 1.05, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = '700 8.5px monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(186, 230, 253, 0.78)';
  ctx.fillText('FROSTBITE OPEN OPTIC', 320, 347);
  ctx.restore();
}

function compositeAdsViewSlide(
  glCanvas: HTMLCanvasElement | null,
  featuredItemId: string,
  spec: WeaponStudioSpec,
  width: number,
  height: number,
  targetCtx?: CanvasRenderingContext2D | null,
  targetCanvas?: HTMLCanvasElement
): string {
  const out = targetCanvas ?? document.createElement('canvas');
  if (out.width !== width) out.width = width;
  if (out.height !== height) out.height = height;
  const ctx = targetCtx ?? out.getContext('2d');
  if (!ctx) return '';
  ctx.clearRect(0, 0, width, height);

  const isSnowy =
    featuredItemId === 'ak_candy_cane_sovereign' ||
    featuredItemId === 'awm_frostbite_sovereign';
  const isZoomedScope =
    spec.adsKind === 'sniper_2d_scope' || spec.adsKind === 'frostbite_open_chip';

  // 1. Tactical combat range horizon backdrop
  drawAdsRangeBackdrop(ctx, spec, width, height, isSnowy, isZoomedScope);

  // 2. Draw rendered 3D weapon ADS model (omitted for full-viewport 2D sniper optics)
  if (glCanvas && spec.adsKind !== 'sniper_2d_scope' && spec.adsKind !== 'frostbite_open_chip') {
    ctx.drawImage(glCanvas, 0, 0, width, height);
  }

  // 3. Draw exact in-game 2D sight/scope overlays
  if (spec.adsKind === 'sniper_2d_scope') {
    drawVoidPiercerScopeOverlay(ctx, width, height);
  } else if (spec.adsKind === 'frostbite_open_chip') {
    drawFrostbiteOpenChipOverlay(ctx, width, height);
  } else if (spec.adsKind === 'tempest_2d_holo') {
    drawTempestLmgAdsOverlay(ctx, width, height);
  } else if (spec.adsKind === 'eclipse_2d_holo') {
    drawEclipseShotgunAdsOverlay(ctx, width, height);
  }

  return encodeCanvasWebp(out, 0.9);
}

function fitCameraToWeaponBox(
  camera: THREE.PerspectiveCamera,
  box: THREE.Box3,
  dirNormalized: THREE.Vector3,
  paddingFactor: number
): THREE.Vector3 {
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  box.getCenter(center);
  box.getSize(size);

  const fovRad = THREE.MathUtils.degToRad(camera.fov);
  const forward = dirNormalized.clone().negate().normalize();
  const upRef = Math.abs(forward.y) > 0.92 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3().crossVectors(forward, upRef).normalize();
  const camUp = new THREE.Vector3().crossVectors(right, forward).normalize();

  const projW =
    Math.abs(right.x) * size.x + Math.abs(right.y) * size.y + Math.abs(right.z) * size.z;
  const projH =
    Math.abs(camUp.x) * size.x + Math.abs(camUp.y) * size.y + Math.abs(camUp.z) * size.z;

  const distH = projH / (2 * Math.tan(fovRad / 2));
  const distW = projW / (2 * Math.tan(fovRad / 2) * camera.aspect);
  const dist = Math.max(distH, distW, 0.25) * paddingFactor;

  camera.position.copy(center).addScaledVector(dirNormalized, dist);
  camera.lookAt(center);
  camera.updateMatrixWorld(true);
  return center;
}

function buildAngleSnapshotUrls(
  featuredItemId: string,
  angles: readonly WeaponShowcaseAngleId[]
): string[] {
  const angleMap = capturedAngleCache.get(featuredItemId);
  const fullFallback =
    angleMap?.get('full') ??
    capturedStage1Cache.get(featuredItemId) ??
    buildFallbackGradientSvg(featuredItemId);
  return angles.map((angle) => angleMap?.get(angle) ?? fullFallback);
}

function notifySlideListeners(featuredItemId: string, urls: readonly string[]): void {
  const entry = inflightSlideCaptures.get(featuredItemId);
  if (!entry) return;
  for (const listener of entry.listeners) {
    try {
      listener(urls);
    } catch {
      // ignore listener errors
    }
  }
}

function renderStage1PosterSingle(itemId: string): void {
  if (capturedStage1Cache.has(itemId)) return;
  const ctx = acquireSharedStudioContext(false);
  if (!ctx) return;

  const spec = WEAPON_STUDIO_SPECS[itemId] ?? WEAPON_STUDIO_SPECS.ak_inferno_reaper;
  let studioWeapon: ReturnType<typeof buildMountedWeapon> | null = null;
  try {
    studioWeapon = buildMountedWeapon(itemId, false, null);
    const { scene, camera } = createStudioSceneAndCamera(spec, SNAPSHOT_WIDTH / SNAPSHOT_HEIGHT);
    scene.environment = ctx.envRT?.texture ?? null;
    scene.add(studioWeapon.root);
    studioWeapon.update(0.016, 0.8);
    studioWeapon.root.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(studioWeapon.root);
    const isKatana =
      itemId === 'katana_sakura_moonblade' || itemId === 'katana_frostbite_sovereign';
    const s = spec.preferSideSign;
    camera.fov = 30;
    camera.updateProjectionMatrix();
    const heroDir = isKatana
      ? new THREE.Vector3(0.42, 0.28, 0.86).normalize()
      : new THREE.Vector3(s * 0.78, 0.18, -0.58).normalize();
    fitCameraToWeaponBox(camera, box, heroDir, isKatana ? 1.04 : 1.15);
    ctx.renderer.render(scene, camera);
    capturedStage1Cache.set(
      itemId,
      compositeStudioFrame(
        ctx.renderer.domElement,
        spec,
        'stage1_hero',
        'three_quarter',
        SNAPSHOT_WIDTH,
        SNAPSHOT_HEIGHT,
        ctx.compositeCtx,
        ctx.compositeCanvas
      )
    );
  } catch {
    // Graceful fallback: Stage 1 keeps instant gradient poster if offscreen WebGL fails
  } finally {
    studioWeapon?.dispose();
  }
}

async function renderWeaponSlidesProgressive(featuredItemId: string): Promise<readonly string[]> {
  const hasAds = weaponHasAdsSlide(featuredItemId);
  const angles: WeaponShowcaseAngleId[] = hasAds ? [...BASE_ANGLES, 'ads_view'] : [...BASE_ANGLES];
  const existingFull = capturedSlideCache.get(featuredItemId);
  if (existingFull && existingFull.length === angles.length) {
    return existingFull;
  }

  const angleMap = getOrCreateAngleMap(featuredItemId);
  if (angles.every((a) => angleMap.has(a))) {
    const assembled = angles.map((a) => angleMap.get(a)!);
    capturedSlideCache.set(featuredItemId, assembled);
    return assembled;
  }

  const ctx = acquireSharedStudioContext(true);
  if (!ctx) {
    return buildAngleSnapshotUrls(featuredItemId, angles);
  }

  const width = SNAPSHOT_WIDTH;
  const height = SNAPSHOT_HEIGHT;
  const spec = WEAPON_STUDIO_SPECS[featuredItemId] ?? WEAPON_STUDIO_SPECS.ak_inferno_reaper;
  let studioWeapon: ReturnType<typeof buildMountedWeapon> | null = null;

  try {
    studioWeapon = buildMountedWeapon(featuredItemId, false, null);
    const { scene, camera } = createStudioSceneAndCamera(spec, width / height);
    scene.environment = ctx.envRT?.texture ?? null;
    scene.add(studioWeapon.root);
    studioWeapon.update(0.016, 0.8);
    studioWeapon.root.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(studioWeapon.root);
    const isKatana =
      featuredItemId === 'katana_sakura_moonblade' ||
      featuredItemId === 'katana_frostbite_sovereign';
    const s = spec.preferSideSign;

    // Step 0: Opportunistically cache Stage 1 poster while weapon is mounted
    if (!capturedStage1Cache.has(featuredItemId)) {
      camera.fov = 30;
      camera.updateProjectionMatrix();
      const heroDir = isKatana
        ? new THREE.Vector3(0.42, 0.28, 0.86).normalize()
        : new THREE.Vector3(s * 0.78, 0.18, -0.58).normalize();
      fitCameraToWeaponBox(camera, box, heroDir, isKatana ? 1.04 : 1.15);
      ctx.renderer.render(scene, camera);
      capturedStage1Cache.set(
        featuredItemId,
        compositeStudioFrame(
          ctx.renderer.domElement,
          spec,
          'stage1_hero',
          'three_quarter',
          width,
          height,
          ctx.compositeCtx,
          ctx.compositeCanvas
        )
      );
    }

    // Step 1: Render Slide 1 ('full') immediately and emit progressive update right away
    if (!angleMap.has('full')) {
      camera.fov = 29;
      camera.updateProjectionMatrix();
      const fullDir = isKatana
        ? new THREE.Vector3(0.02, 0.08, 0.996).normalize()
        : new THREE.Vector3(s * 0.99, 0.09, -0.1).normalize();
      fitCameraToWeaponBox(camera, box, fullDir, isKatana ? 1.1 : 1.18);
      ctx.renderer.render(scene, camera);
      angleMap.set(
        'full',
        compositeStudioFrame(
          ctx.renderer.domElement,
          spec,
          'stage2_studio',
          'full',
          width,
          height,
          ctx.compositeCtx,
          ctx.compositeCanvas
        )
      );
    }
    notifySlideListeners(featuredItemId, buildAngleSnapshotUrls(featuredItemId, angles));

    // Yield one frame so Slide 1 paints on screen immediately without blocking
    await yieldSnapshotFrame();

    // Step 2: Angles 2 & 3 ('three_quarter' + 'optic')
    if (!angleMap.has('three_quarter')) {
      camera.fov = 30;
      camera.updateProjectionMatrix();
      const tqDir = isKatana
        ? new THREE.Vector3(0.36, 0.25, 0.9).normalize()
        : new THREE.Vector3(s * 0.72, 0.24, -0.65).normalize();
      fitCameraToWeaponBox(camera, box, tqDir, isKatana ? 1.08 : 1.16);
      ctx.renderer.render(scene, camera);
      angleMap.set(
        'three_quarter',
        compositeStudioFrame(
          ctx.renderer.domElement,
          spec,
          'stage2_studio',
          'three_quarter',
          width,
          height,
          ctx.compositeCtx,
          ctx.compositeCanvas
        )
      );
    }

    if (!angleMap.has('optic')) {
      camera.fov = 25;
      camera.updateProjectionMatrix();
      camera.position.set(...spec.opticCamPos);
      camera.lookAt(...spec.opticLookAt);
      camera.updateMatrixWorld(true);
      ctx.renderer.render(scene, camera);
      angleMap.set(
        'optic',
        compositeStudioFrame(
          ctx.renderer.domElement,
          spec,
          'stage2_studio',
          'optic',
          width,
          height,
          ctx.compositeCtx,
          ctx.compositeCanvas
        )
      );
    }
    notifySlideListeners(featuredItemId, buildAngleSnapshotUrls(featuredItemId, angles));

    await yieldSnapshotFrame();

    // Step 3: Angle 4 ('detail') & Angle 5 ('fire' first-person hands)
    if (!angleMap.has('detail')) {
      camera.fov = 26;
      camera.updateProjectionMatrix();
      camera.position.set(...spec.detailCamPos);
      camera.lookAt(...spec.detailLookAt);
      camera.updateMatrixWorld(true);
      ctx.renderer.render(scene, camera);
      angleMap.set(
        'detail',
        compositeStudioFrame(
          ctx.renderer.domElement,
          spec,
          'stage2_studio',
          'detail',
          width,
          height,
          ctx.compositeCtx,
          ctx.compositeCanvas
        )
      );
    }

    if (!angleMap.has('fire')) {
      const fpWeapon = buildMountedWeapon(featuredItemId, true, ctx.matLib);
      try {
        const fpSceneCtx = createStudioSceneAndCamera(spec, width / height);
        fpSceneCtx.scene.environment = ctx.envRT?.texture ?? null;
        fpWeapon.root.position.set(...spec.hipPos);
        fpSceneCtx.scene.add(fpWeapon.root);
        fpWeapon.update(0.016, 0.8);
        fpWeapon.root.updateMatrixWorld(true);
        fpSceneCtx.camera.fov = 40;
        fpSceneCtx.camera.updateProjectionMatrix();
        fpSceneCtx.camera.position.set(0.02, 0.02, 0.07);
        fpSceneCtx.camera.lookAt(spec.hipLookAt[0], spec.hipLookAt[1] - 0.04, spec.hipLookAt[2]);
        fpSceneCtx.camera.updateMatrixWorld(true);
        ctx.renderer.render(fpSceneCtx.scene, fpSceneCtx.camera);
        angleMap.set(
          'fire',
          compositeStudioFrame(
            ctx.renderer.domElement,
            spec,
            'stage2_studio',
            'fire',
            width,
            height,
            ctx.compositeCtx,
            ctx.compositeCanvas
          )
        );
      } finally {
        fpWeapon.dispose();
      }
    }
    notifySlideListeners(featuredItemId, buildAngleSnapshotUrls(featuredItemId, angles));

    await yieldSnapshotFrame();

    // Step 4: Slide 7 ('ads_view') BEFORE firing flash, then Slide 6 ('kill')
    if (hasAds && !angleMap.has('ads_view')) {
      let glCanvasForAds: HTMLCanvasElement | null = null;
      if (spec.adsKind !== 'sniper_2d_scope' && spec.adsKind !== 'frostbite_open_chip') {
        studioWeapon.root.position.set(0, 0, 0);
        const adsSceneCtx = createStudioSceneAndCamera(spec, width / height);
        adsSceneCtx.scene.environment = ctx.envRT?.texture ?? null;

        if (spec.adsKind === 'tempest_2d_holo' || spec.adsKind === 'eclipse_2d_holo') {
          studioWeapon.setOpticVisible?.(false);
          studioWeapon.root.position.set(...spec.adsPos);
          adsSceneCtx.scene.add(studioWeapon.root);
          studioWeapon.root.updateMatrixWorld(true);
          adsSceneCtx.camera.fov = spec.adsFov;
          adsSceneCtx.camera.updateProjectionMatrix();
          adsSceneCtx.camera.position.set(0, 0, 0);
          adsSceneCtx.camera.lookAt(0, 0, -10);
        } else {
          adsSceneCtx.scene.add(studioWeapon.root);
          studioWeapon.root.updateMatrixWorld(true);
          adsSceneCtx.camera.fov = spec.adsFov;
          adsSceneCtx.camera.updateProjectionMatrix();
          const eye = spec.adsEyePos ?? [0, -spec.adsPos[1], 0.1];
          const look = spec.adsEyeLook ?? [0, -spec.adsPos[1], -8];
          adsSceneCtx.camera.position.set(...eye);
          adsSceneCtx.camera.lookAt(...look);
        }
        adsSceneCtx.camera.updateMatrixWorld(true);
        ctx.renderer.render(adsSceneCtx.scene, adsSceneCtx.camera);
        glCanvasForAds = ctx.renderer.domElement;
        studioWeapon.setOpticVisible?.(true);
        studioWeapon.root.position.set(0, 0, 0);
        scene.add(studioWeapon.root);
        studioWeapon.root.updateMatrixWorld(true);
      }

      angleMap.set(
        'ads_view',
        compositeAdsViewSlide(
          glCanvasForAds,
          featuredItemId,
          spec,
          width,
          height,
          ctx.compositeCtx,
          ctx.compositeCanvas
        )
      );
    }

    if (!angleMap.has('kill')) {
      camera.fov = 31;
      camera.updateProjectionMatrix();
      const killDir = isKatana
        ? new THREE.Vector3(0.28, 0.16, 0.94).normalize()
        : new THREE.Vector3(s * 0.72, 0.17, -0.67).normalize();
      fitCameraToWeaponBox(camera, box, killDir, isKatana ? 1.18 : 1.32);
      studioWeapon.triggerAction();
      const disposeVfx = studioWeapon.spawnFiringVfx(scene);
      studioWeapon.update(0.018, 1.25);
      ctx.renderer.render(scene, camera);
      angleMap.set(
        'kill',
        compositeStudioFrame(
          ctx.renderer.domElement,
          spec,
          'stage2_studio',
          'kill',
          width,
          height,
          ctx.compositeCtx,
          ctx.compositeCanvas
        )
      );
      disposeVfx();
    }

    const finalUrls = buildAngleSnapshotUrls(featuredItemId, angles);
    capturedSlideCache.set(featuredItemId, finalUrls);
    notifySlideListeners(featuredItemId, finalUrls);
    return finalUrls;
  } catch {
    return buildAngleSnapshotUrls(featuredItemId, angles);
  } finally {
    studioWeapon?.dispose();
    scheduleStudioIdleDispose();
  }
}

function buildFallbackGradientSvg(featuredItemId: string): string {
  const cached = fallbackSvgCache.get(featuredItemId);
  if (cached) return cached;
  const spec = WEAPON_STUDIO_SPECS[featuredItemId] ?? WEAPON_STUDIO_SPECS.ak_inferno_reaper;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${spec.bgTop}"/><stop offset="100%" stop-color="${spec.bgBottom}"/></linearGradient><radialGradient id="a" cx="50%" cy="50%" r="55%"><stop offset="0%" stop-color="${spec.accentHex}" stop-opacity="0.34"/><stop offset="100%" stop-color="${spec.accentHex}" stop-opacity="0"/></radialGradient></defs><rect width="640" height="360" fill="url(#g)"/><rect width="640" height="360" fill="url(#a)"/></svg>`;
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  fallbackSvgCache.set(featuredItemId, url);
  return url;
}

export function getInstantWeaponPosterDataUrl(
  featuredItemId: string,
  angle: WeaponShowcaseAngleId = 'full'
): string {
  return (
    capturedAngleCache.get(featuredItemId)?.get(angle) ??
    capturedSlideCache.get(featuredItemId)?.[0] ??
    capturedStage1Cache.get(featuredItemId) ??
    buildFallbackGradientSvg(featuredItemId)
  );
}

export function getCachedStage1WeaponPoster(featuredItemId: string): string | null {
  return capturedStage1Cache.get(featuredItemId) ?? null;
}

export function getCachedWeaponSlides(featuredItemId: string): readonly string[] | null {
  return capturedSlideCache.get(featuredItemId) ?? null;
}

export function ensureStage1WeaponPosters(featuredItemIds: readonly string[]): Promise<void> {
  const missing = featuredItemIds.filter((id) => !capturedStage1Cache.has(id));
  if (missing.length === 0 || typeof document === 'undefined') {
    return Promise.resolve();
  }

  const next = batchQueue.then(async () => {
    for (const id of missing) {
      if (capturedStage1Cache.has(id)) continue;
      while (priorityStage2Count > 0) {
        await yieldSnapshotFrame();
      }
      try {
        renderStage1PosterSingle(id);
      } catch {
        // Fall back cleanly if headless/sandbox lacks WebGL
      }
      await yieldSnapshotFrame();
    }
    scheduleStudioIdleDispose();
  });
  batchQueue = next.catch(() => {});
  return next;
}

export function ensureWeaponSixAngleSnapshots(
  featuredItemId: string,
  onProgress?: (urls: readonly string[]) => void
): Promise<readonly string[]> {
  const expectedCount = weaponHasAdsSlide(featuredItemId) ? 7 : 6;
  const existing = capturedSlideCache.get(featuredItemId);
  if (existing && existing.length === expectedCount) {
    onProgress?.(existing);
    return Promise.resolve(existing);
  }

  const pending = inflightSlideCaptures.get(featuredItemId);
  if (pending) {
    if (onProgress) pending.listeners.add(onProgress);
    const partial = buildAngleSnapshotUrls(
      featuredItemId,
      weaponHasAdsSlide(featuredItemId) ? [...BASE_ANGLES, 'ads_view'] : BASE_ANGLES
    );
    onProgress?.(partial);
    return pending.promise;
  }

  const fallbackAngles = weaponHasAdsSlide(featuredItemId)
    ? [...BASE_ANGLES, 'ads_view' as const]
    : BASE_ANGLES;
  const fallback = fallbackAngles.map(() => getInstantWeaponPosterDataUrl(featuredItemId, 'full'));
  if (typeof document === 'undefined') {
    return Promise.resolve(fallback);
  }

  const listeners = new Set<(urls: readonly string[]) => void>();
  if (onProgress) listeners.add(onProgress);

  priorityStage2Count += 1;
  const runPromise = (async (): Promise<readonly string[]> => {
    try {
      const result = await renderWeaponSlidesProgressive(featuredItemId);
      return result.length === expectedCount ? result : fallback;
    } catch {
      capturedSlideCache.set(featuredItemId, fallback);
      return fallback;
    } finally {
      priorityStage2Count = Math.max(0, priorityStage2Count - 1);
      inflightSlideCaptures.delete(featuredItemId);
    }
  })();

  inflightSlideCaptures.set(featuredItemId, { promise: runPromise, listeners });
  return runPromise;
}
