import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  V7_CHARACTER_ORDER,
  V7_LOOP_CLIPS,
  V7_ONESHOT_CLIPS,
  WEAPON_SOCKETS,
  loadV7Character,
  type SocketTransform,
  type V7CharacterAuditReport,
  type V7CharacterId,
  type V7CharacterInstance,
  type V7ClipName,
  type V7FsmDiagnostics,
  type V7SocketSlotName,
  type V7WeaponPropKind,
} from '../game/v7CharacterSystem';

type QuickCameraPreset =
  | 'pose_auto'
  | 'face_closeup'
  | 'hand_closeup'
  | 'full_front'
  | 'full_back'
  | 'low_side_slide';

interface CameraPose {
  pos: [number, number, number];
  target: [number, number, number];
  autoOrbit?: boolean;
}

const QUICK_CAMERA_PRESETS: Record<Exclude<QuickCameraPreset, 'pose_auto'>, CameraPose> = {
  face_closeup: { pos: [0.16, 1.54, 0.72], target: [0, 1.52, 0.03] },
  hand_closeup: { pos: [0.46, 1.28, 1.08], target: [-0.04, 1.24, 0.2] },
  full_front: { pos: [0, 0.96, 2.75], target: [0, 0.88, 0] },
  full_back: { pos: [0, 0.96, -2.75], target: [0, 0.88, 0] },
  low_side_slide: { pos: [2.15, 0.56, 1.35], target: [0, 0.44, 0.12] },
};

function getPoseCameraPreset(clip: V7ClipName): CameraPose {
  switch (clip) {
    case 'Standing_Pose':
      // Front three-quarter view, slightly below eye level
      return { pos: [0.95, 1.18, 2.38], target: [0, 0.94, 0] };
    case 'Walk':
      // Orbiting front-to-back showcase view
      return { pos: [1.1, 1.05, 2.45], target: [0, 0.9, 0], autoOrbit: true };
    case 'Jump':
      // Fixed three-quarter view
      return { pos: [1.5, 1.28, 2.55], target: [0, 1.06, 0] };
    case 'Tactical_Slide':
      // Side & three-quarter low action angle
      return { pos: [2.15, 0.58, 1.4], target: [0, 0.46, 0.12] };
    case 'Gun_Hold_Idle':
    case 'Gun_Draw':
    case 'Weapon_Swap':
    case 'Grenade_Draw':
      return { pos: [1.12, 1.22, 2.02], target: [0, 1.02, 0.1] };
  }
}

export interface V7SkinViewerStudioProps {
  initialCharacter?: V7CharacterId;
  onClose?: () => void;
}

export interface V7ViewerQaBridge {
  selectCharacter: (id: V7CharacterId) => Promise<V7CharacterAuditReport>;
  playClip: (clip: V7ClipName, immediate?: boolean) => void;
  setWeapon: (kind: V7WeaponPropKind) => void;
  setSpeed: (speed: number) => void;
  setPaused: (paused: boolean) => void;
  scrub: (t01: number) => void;
  stepSim: (seconds: number) => void;
  setCameraPreset: (preset: QuickCameraPreset) => void;
  setShowGrid: (v: boolean) => void;
  setShowSkeleton: (v: boolean) => void;
  getDiagnostics: (computeBounds?: boolean) => V7FsmDiagnostics | null;
  getMemoryInfo: () => { geometries: number; textures: number; programs: number } | null;
  getAudit: () => V7CharacterAuditReport | null;
  waitFrame: () => Promise<void>;
}

declare global {
  interface Window {
    __v7ViewerApi?: V7ViewerQaBridge;
  }
}

export const V7SkinViewerStudio: React.FC<V7SkinViewerStudioProps> = ({
  initialCharacter = 'hinata',
  onClose,
}) => {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const charRef = useRef<V7CharacterInstance | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const floorGridRef = useRef<THREE.Group | null>(null);
  const loadAbortRef = useRef<AbortController | null>(null);

  const camTargetPosRef = useRef(new THREE.Vector3(0.95, 1.18, 2.38));
  const camTargetLookRef = useRef(new THREE.Vector3(0, 0.94, 0));
  const camTransitionRef = useRef(0);
  const autoOrbitRef = useRef(false);
  const userInteractingRef = useRef(false);

  const [charId, setCharId] = useState<V7CharacterId>(initialCharacter);
  const [activeClip, setActiveClip] = useState<V7ClipName>('Standing_Pose');
  const [weaponKind, setWeaponKind] = useState<V7WeaponPropKind>('rifle');
  const [holsterInIdle, setHolsterInIdle] = useState(true);
  const [speed, setSpeed] = useState(1.0);
  const [paused, setPaused] = useState(false);
  const [scrubT, setScrubT] = useState(0);
  const [hudCollapsed, setHudCollapsed] = useState(false);
  const [calibratorOpen, setCalibratorOpen] = useState(false);
  const [calSlot, setCalSlot] = useState<V7SocketSlotName>('handRight');
  const [calTransform, setCalTransform] = useState<SocketTransform>({
    ...WEAPON_SOCKETS[initialCharacter].sockets.handRight,
    position: [...WEAPON_SOCKETS[initialCharacter].sockets.handRight.position],
    rotation: [...WEAPON_SOCKETS[initialCharacter].sockets.handRight.rotation],
  });
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [showSkeleton, setShowSkeleton] = useState(false);
  const [useAcesToneMap, setUseAcesToneMap] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [audit, setAudit] = useState<V7CharacterAuditReport | null>(null);
  const [diag, setDiag] = useState<V7FsmDiagnostics | null>(null);
  const [perfInfo, setPerfInfo] = useState({ fps: 60, geometries: 0, textures: 0 });

  const applyCameraPose = useCallback((pose: CameraPose, instant = false) => {
    camTargetPosRef.current.set(pose.pos[0], pose.pos[1], pose.pos[2]);
    camTargetLookRef.current.set(pose.target[0], pose.target[1], pose.target[2]);
    autoOrbitRef.current = Boolean(pose.autoOrbit);
    if (instant && cameraRef.current && controlsRef.current) {
      cameraRef.current.position.copy(camTargetPosRef.current);
      controlsRef.current.target.copy(camTargetLookRef.current);
      controlsRef.current.update();
      camTransitionRef.current = 0;
    } else {
      camTransitionRef.current = 1.0;
    }
  }, []);

  const setCameraPreset = useCallback(
    (preset: QuickCameraPreset, clipOverride?: V7ClipName, instant = false) => {
      if (preset === 'pose_auto') {
        applyCameraPose(getPoseCameraPreset(clipOverride ?? activeClip), instant);
      } else {
        applyCameraPose(QUICK_CAMERA_PRESETS[preset], instant);
      }
    },
    [activeClip, applyCameraPose]
  );

  const loadCharacterIntoScene = useCallback(
    async (nextId: V7CharacterId): Promise<V7CharacterAuditReport> => {
      const scene = sceneRef.current;
      if (!scene) throw new Error('Scene not initialized');

      if (loadAbortRef.current) {
        loadAbortRef.current.abort();
      }
      const ctrl = new AbortController();
      loadAbortRef.current = ctrl;

      setLoading(true);
      setErrorMsg(null);
      setCharId(nextId);

      // Strict GPU memory cleanup of previous character before mounting next
      if (charRef.current) {
        scene.remove(charRef.current.root);
        charRef.current.dispose();
        charRef.current = null;
      }

      const inst = await loadV7Character(nextId, {
        initialClip: 'Standing_Pose',
        initialWeapon: weaponKind,
        signal: ctrl.signal,
      });

      if (ctrl.signal.aborted) {
        inst.dispose();
        throw new DOMException('Aborted', 'AbortError');
      }

      inst.setPlaybackSpeed(speed);
      inst.setPaused(paused);
      inst.setHolsterVisibleInIdle(holsterInIdle);
      inst.setSkeletonVisible(showSkeleton);

      scene.add(inst.root);
      charRef.current = inst;
      setAudit(inst.audit);
      setActiveClip('Standing_Pose');
      setScrubT(0);
      setCalSlot('handRight');
      setCalTransform({
        position: [...inst.config.sockets.handRight.position],
        rotation: [...inst.config.sockets.handRight.rotation],
        scale: inst.config.sockets.handRight.scale,
      });
      setDiag(inst.getDiagnostics(true));
      applyCameraPose(getPoseCameraPreset('Standing_Pose'), false);
      setLoading(false);
      return inst.audit;
    },
    [applyCameraPose, holsterInIdle, paused, showSkeleton, speed, weaponKind]
  );

  // Initialize Three.js WebGL2 Studio Scene, 3-Point Anime Lighting, OrbitControls & Floor Grid
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x131822);
    sceneRef.current = scene;

    const width = Math.max(320, host.clientWidth || window.innerWidth);
    const height = Math.max(240, host.clientHeight || window.innerHeight);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.05, 60);
    camera.position.set(0.95, 1.18, 2.38);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.toneMappingExposure = 1.0;
    rendererRef.current = renderer;

    host.innerHTML = '';
    host.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    // Clean 3-point stylized/anime studio lighting rig (vibrant faces, zero harsh shadows or plastic sheen)
    const hemi = new THREE.HemisphereLight(0xf6f9ff, 0x3b4252, 1.35);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfffaf2, 1.12);
    keyLight.position.set(2.2, 3.2, 3.4);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xeef4ff, 0.55);
    fillLight.position.set(-2.6, 1.8, 2.4);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xa5f3fc, 0.62);
    rimLight.position.set(-1.6, 2.3, -2.8);
    scene.add(rimLight);

    // Ground y = 0 inspection grid + soft stage disc
    const floorGroup = new THREE.Group();
    floorGroup.name = 'qa_floor_grid_y0';
    const gridHelper = new THREE.GridHelper(6, 24, 0x14b8a6, 0x263244);
    gridHelper.position.y = 0;
    floorGroup.add(gridHelper);

    const discGeo = new THREE.CircleGeometry(1.15, 48);
    const discMat = new THREE.MeshStandardMaterial({
      color: 0x1b2333,
      roughness: 0.92,
      metalness: 0.05,
    });
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = -0.001;
    floorGroup.add(disc);

    const ringGeo = new THREE.RingGeometry(1.14, 1.18, 48);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x14b8a6,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.0005;
    floorGroup.add(ring);

    scene.add(floorGroup);
    floorGridRef.current = floorGroup;

    // Smooth OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 0.45;
    controls.maxDistance = 8.0;
    controls.maxPolarAngle = Math.PI * 0.53;
    controls.target.set(0, 0.94, 0);
    controls.update();
    controlsRef.current = controls;

    const onControlStart = () => {
      userInteractingRef.current = true;
      camTransitionRef.current = 0;
      autoOrbitRef.current = false;
    };
    const onControlEnd = () => {
      userInteractingRef.current = false;
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('end', onControlEnd);

    const onResize = () => {
      if (!host || !rendererRef.current || !cameraRef.current) return;
      const w = Math.max(320, host.clientWidth || window.innerWidth);
      const h = Math.max(240, host.clientHeight || window.innerHeight);
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Main RAF Loop
    let rafId = 0;
    let lastTime = performance.now();
    let fpsAccum = 0;
    let fpsFrames = 0;
    let hudSyncAccum = 0;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(0.05, Math.max(0, rawDt));

      if (charRef.current) {
        charRef.current.update(dt);
      }

      // Smooth camera preset transition
      if (camTransitionRef.current > 0.001 && !userInteractingRef.current) {
        const lerpAlpha = 1 - Math.exp(-7.5 * dt);
        camera.position.lerp(camTargetPosRef.current, lerpAlpha);
        controls.target.lerp(camTargetLookRef.current, lerpAlpha);
        if (
          camera.position.distanceTo(camTargetPosRef.current) < 0.01 &&
          controls.target.distanceTo(camTargetLookRef.current) < 0.01
        ) {
          camTransitionRef.current = 0;
        }
      } else if (autoOrbitRef.current && !userInteractingRef.current) {
        // Walk showcase: gently orbit front -> back around target
        const offset = camera.position.clone().sub(controls.target);
        const angle = dt * 0.45;
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);
        const nx = offset.x * cosA - offset.z * sinA;
        const nz = offset.x * sinA + offset.z * cosA;
        offset.x = nx;
        offset.z = nz;
        camera.position.copy(controls.target).add(offset);
      }

      controls.update();
      renderer.render(scene, camera);

      // Update lightweight HUD diagnostics at ~6Hz (zero React overhead at 60-120Hz)
      fpsAccum += rawDt;
      fpsFrames += 1;
      hudSyncAccum += rawDt;
      if (hudSyncAccum >= 0.16) {
        const fps = fpsAccum > 0 ? Math.round(fpsFrames / fpsAccum) : 60;
        fpsAccum = 0;
        fpsFrames = 0;
        hudSyncAccum = 0;
        setPerfInfo({
          fps: Math.min(240, Math.max(1, fps)),
          geometries: renderer.info.memory.geometries,
          textures: renderer.info.memory.textures,
        });
        if (charRef.current) {
          const d = charRef.current.getDiagnostics(false);
          setDiag(d);
          setActiveClip(d.activeClip);
          setScrubT(d.normalizedTime);
        }
      }
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('end', onControlEnd);
      controls.dispose();
      if (loadAbortRef.current) {
        loadAbortRef.current.abort();
      }
      if (charRef.current) {
        scene.remove(charRef.current.root);
        charRef.current.dispose();
        charRef.current = null;
      }
      discGeo.dispose();
      discMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      gridHelper.dispose();
      renderer.dispose();
      rendererRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
      delete window.__v7ViewerApi;
    };
  }, []);

  // Load initial character on mount
  useEffect(() => {
    void loadCharacterIntoScene(initialCharacter).catch((err) => {
      if ((err as DOMException)?.name !== 'AbortError') {
        setErrorMsg(String(err));
        setLoading(false);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync tone mapping toggle
  useEffect(() => {
    if (!rendererRef.current) return;
    rendererRef.current.toneMapping = useAcesToneMap
      ? THREE.ACESFilmicToneMapping
      : THREE.NoToneMapping;
    rendererRef.current.toneMappingExposure = useAcesToneMap ? 1.05 : 1.0;
  }, [useAcesToneMap]);

  // Sync grid & skeleton visibility
  useEffect(() => {
    if (floorGridRef.current) floorGridRef.current.visible = showGrid;
  }, [showGrid]);

  useEffect(() => {
    charRef.current?.setSkeletonVisible(showSkeleton);
  }, [showSkeleton]);

  const handleSelectCharacter = useCallback(
    (nextId: V7CharacterId) => {
      void loadCharacterIntoScene(nextId).catch((err) => {
        if ((err as DOMException)?.name !== 'AbortError') {
          setErrorMsg(String(err));
          setLoading(false);
        }
      });
    },
    [loadCharacterIntoScene]
  );

  const handlePlayClip = useCallback(
    (clip: V7ClipName, immediate = false) => {
      if (!charRef.current) return;
      charRef.current.playClip(clip, { immediate, forceRestart: true });
      setActiveClip(clip);
      setCameraPreset('pose_auto', clip, immediate);
    },
    [setCameraPreset]
  );

  const handleWeaponChange = useCallback((kind: V7WeaponPropKind) => {
    setWeaponKind(kind);
    charRef.current?.setWeaponPropKind(kind);
  }, []);

  const handleSpeedChange = useCallback((nextSpeed: number) => {
    setSpeed(nextSpeed);
    charRef.current?.setPlaybackSpeed(nextSpeed);
  }, []);

  const handleTogglePause = useCallback(() => {
    setPaused((prev) => {
      const next = !prev;
      charRef.current?.setPaused(next);
      return next;
    });
  }, []);

  const handleScrub = useCallback((val: number) => {
    setPaused(true);
    charRef.current?.setPaused(true);
    charRef.current?.scrubNormalizedTime(val);
    setScrubT(val);
    if (charRef.current) {
      setDiag(charRef.current.getDiagnostics(true));
    }
  }, []);

  const handleStepFrame = useCallback((deltaFrames: number) => {
    setPaused(true);
    charRef.current?.stepFrame(deltaFrames);
    if (charRef.current) {
      const d = charRef.current.getDiagnostics(true);
      setDiag(d);
      setScrubT(d.normalizedTime);
    }
  }, []);

  const handleSwitchCalSlot = useCallback(
    (slot: V7SocketSlotName) => {
      setCalSlot(slot);
      const src = WEAPON_SOCKETS[charId].sockets[slot];
      setCalTransform({
        position: [...src.position],
        rotation: [...src.rotation],
        scale: src.scale,
      });
    },
    [charId]
  );

  const handleUpdateCalField = useCallback(
    (field: 'pos' | 'rot' | 'scale', axisIdx: number, val: number) => {
      setCalTransform((prev) => {
        const next: SocketTransform = {
          position: [...prev.position],
          rotation: [...prev.rotation],
          scale: prev.scale,
        };
        if (field === 'pos') next.position[axisIdx] = val;
        else if (field === 'rot') next.rotation[axisIdx] = val;
        else next.scale = val;
        charRef.current?.setSocketOverride(calSlot, next);
        return next;
      });
    },
    [calSlot]
  );

  const handleCopyConfigJson = useCallback(() => {
    if (!charRef.current) return;
    const json = charRef.current.getSocketConfigJson();
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(json).catch(() => {});
    }
    setCopiedNotice(true);
    window.setTimeout(() => setCopiedNotice(false), 1800);
  }, []);

  // Expose deterministic QA bridge for automated 40-state browser verification
  useEffect(() => {
    window.__v7ViewerApi = {
      selectCharacter: async (id: V7CharacterId) => loadCharacterIntoScene(id),
      playClip: (clip: V7ClipName, immediate = false) => handlePlayClip(clip, immediate),
      setWeapon: (kind: V7WeaponPropKind) => handleWeaponChange(kind),
      setSpeed: (s: number) => handleSpeedChange(s),
      setPaused: (p: boolean) => {
        setPaused(p);
        charRef.current?.setPaused(p);
      },
      scrub: (t01: number) => handleScrub(t01),
      stepSim: (seconds: number) => {
        if (!charRef.current) return;
        let rem = Math.max(0, seconds);
        while (rem > 1e-4) {
          const step = Math.min(0.033, rem);
          charRef.current.update(step);
          rem -= step;
        }
      },
      setCameraPreset: (preset: QuickCameraPreset) => setCameraPreset(preset, undefined, true),
      setShowGrid: (v: boolean) => setShowGrid(v),
      setShowSkeleton: (v: boolean) => setShowSkeleton(v),
      getDiagnostics: (computeBounds = true) => charRef.current?.getDiagnostics(computeBounds) ?? null,
      getMemoryInfo: () =>
        rendererRef.current
          ? {
              geometries: rendererRef.current.info.memory.geometries,
              textures: rendererRef.current.info.memory.textures,
              programs: rendererRef.current.info.programs?.length ?? 0,
            }
          : null,
      getAudit: () => charRef.current?.audit ?? null,
      waitFrame: () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        ),
    };
  }, [
    handlePlayClip,
    handleScrub,
    handleSpeedChange,
    handleWeaponChange,
    loadCharacterIntoScene,
    setCameraPreset,
  ]);

  return (
    <div
      data-testid="v7-skin-viewer-studio"
      dir="ltr"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 12000,
        background: '#0f141e',
        color: '#e2e8f0',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        overflow: 'hidden',
        userSelect: 'none',
      }}
    >
      {/* Fullscreen Three.js Canvas */}
      <div
        ref={canvasHostRef}
        data-testid="v7-viewer-canvas-host"
        style={{ position: 'absolute', inset: 0 }}
      />

      {/* Top Left Minimal Status Bar */}
      <div
        style={{
          position: 'absolute',
          top: 10,
          left: 10,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 8,
          background: 'rgba(15, 23, 42, 0.82)',
          border: '1px solid rgba(45, 212, 191, 0.35)',
          borderRadius: 10,
          padding: '6px 10px',
          fontSize: 11,
          backdropFilter: 'blur(6px)',
        }}
      >
        <span style={{ fontWeight: 800, color: '#2dd4bf', letterSpacing: '0.04em' }}>
          V7 SKIN QA STUDIO
        </span>
        <span style={{ color: '#94a3b8' }}>|</span>
        <span data-testid="v7-fps-readout" style={{ fontWeight: 700 }}>
          {perfInfo.fps} FPS
        </span>
        <span style={{ color: '#94a3b8' }}>
          Geo: {perfInfo.geometries} · Tex: {perfInfo.textures}
        </span>
        {diag && (
          <>
            <span style={{ color: '#94a3b8' }}>|</span>
            <span style={{ color: '#f8fafc', fontWeight: 700 }}>{diag.activeClip}</span>
            <span style={{ color: '#38bdf8' }}>
              Wpn: {diag.weaponLocation} · Grn: {diag.grenadeLocation}
              {diag.grenadePinPulled ? ' (PIN OUT)' : ''}
            </span>
            {charId === 'hinata' && (
              <span style={{ color: '#fbbf24' }}>
                Lift: +{(diag.hinataSlideLiftM * 1000).toFixed(1)}mm · Neck: {diag.hinataNeckAngleDeg.toFixed(1)}°
              </span>
            )}
          </>
        )}
        {onClose && (
          <button
            type="button"
            data-testid="v7-viewer-close"
            onClick={onClose}
            style={{
              marginLeft: 4,
              padding: '3px 9px',
              borderRadius: 6,
              border: '1px solid rgba(248, 113, 113, 0.5)',
              background: 'rgba(127, 29, 29, 0.65)',
              color: '#fee2e2',
              fontSize: 11,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Exit Studio
          </button>
        )}
      </div>

      {/* Top Right HUD Collapse Toggle */}
      <button
        type="button"
        data-testid="v7-hud-toggle"
        onClick={() => setHudCollapsed((c) => !c)}
        style={{
          position: 'absolute',
          top: 10,
          right: 10,
          padding: '6px 12px',
          borderRadius: 8,
          border: '1px solid rgba(45, 212, 191, 0.45)',
          background: 'rgba(15, 23, 42, 0.88)',
          color: '#e2e8f0',
          fontSize: 11,
          fontWeight: 700,
          cursor: 'pointer',
          zIndex: 5,
        }}
      >
        {hudCollapsed ? 'Show QA HUD' : 'Hide QA HUD'}
      </button>

      {/* Collapsible Right-Side QA & Calibration HUD */}
      {!hudCollapsed && (
        <aside
          data-testid="v7-qa-hud"
          style={{
            position: 'absolute',
            top: 46,
            right: 10,
            bottom: 10,
            width: 'min(320px, 92vw)',
            overflowY: 'auto',
            background: 'rgba(15, 23, 42, 0.88)',
            border: '1px solid rgba(148, 163, 184, 0.25)',
            borderRadius: 12,
            padding: 12,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            fontSize: 11.5,
            backdropFilter: 'blur(8px)',
          }}
        >
          {/* 1. Character Switcher */}
          <div>
            <div style={{ fontSize: 10, fontWeight: 800, color: '#94a3b8', marginBottom: 5 }}>
              CHARACTER SKINS (5 RIGGED v7)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 }}>
              {V7_CHARACTER_ORDER.map((id) => {
                const cfg = WEAPON_SOCKETS[id];
                const selected = id === charId;
                return (
                  <button
                    key={id}
                    type="button"
                    data-testid={`v7-char-${id}`}
                    onClick={() => handleSelectCharacter(id)}
                    style={{
                      padding: '6px 4px',
                      borderRadius: 7,
                      border: selected
                        ? '1px solid #2dd4bf'
                        : '1px solid rgba(148, 163, 184, 0.25)',
                      background: selected
                        ? 'rgba(20, 184, 166, 0.28)'
                        : 'rgba(30, 41, 59, 0.72)',
                      color: selected ? '#ecfeff' : '#cbd5e1',
                      fontSize: 11,
                      fontWeight: selected ? 800 : 600,
                      cursor: 'pointer',
                    }}
                  >
                    {cfg.nameEn}
                  </button>
                );
              })}
            </div>
            {audit && (
              <div style={{ marginTop: 4, fontSize: 10, color: '#94a3b8' }}>
                Height: {audit.heightM}m · Bones: {audit.boneCount} · Fingers:{' '}
                {WEAPON_SOCKETS[charId].fingerRig} · Morphs: {audit.morphTargetNames.length}
              </div>
            )}
          </div>

          {/* 2. Animation FSM Controls (3 Loops + 5 One-Shots) */}
          <div>
            <div style={{ fontSize: 10, fontWeight: 800, color: '#94a3b8', marginBottom: 5 }}>
              LOOPING ANIMATIONS (0.25s CROSSFADE)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 }}>
              {V7_LOOP_CLIPS.map((clip) => (
                <button
                  key={clip}
                  type="button"
                  data-testid={`v7-clip-${clip}`}
                  onClick={() => handlePlayClip(clip)}
                  style={{
                    padding: '6px 4px',
                    borderRadius: 7,
                    border:
                      activeClip === clip
                        ? '1px solid #38bdf8'
                        : '1px solid rgba(148, 163, 184, 0.24)',
                    background:
                      activeClip === clip
                        ? 'rgba(56, 189, 248, 0.25)'
                        : 'rgba(30, 41, 59, 0.7)',
                    color: '#f8fafc',
                    fontSize: 10,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {clip.replace(/_/g, ' ')}
                </button>
              ))}
            </div>

            <div style={{ fontSize: 10, fontWeight: 800, color: '#94a3b8', margin: '8px 0 5px' }}>
              ONE-SHOT CLIPS (AUTO-CHAINED)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 5 }}>
              {V7_ONESHOT_CLIPS.map((clip) => (
                <button
                  key={clip}
                  type="button"
                  data-testid={`v7-clip-${clip}`}
                  onClick={() => handlePlayClip(clip)}
                  style={{
                    padding: '6px 6px',
                    borderRadius: 7,
                    border:
                      activeClip === clip
                        ? '1px solid #f59e0b'
                        : '1px solid rgba(148, 163, 184, 0.24)',
                    background:
                      activeClip === clip
                        ? 'rgba(245, 158, 11, 0.24)'
                        : 'rgba(30, 41, 59, 0.7)',
                    color: '#f8fafc',
                    fontSize: 10.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {clip.replace(/_/g, ' ')}
                </button>
              ))}
            </div>
          </div>

          {/* 3. Playback Speed, Pause & Frame-Step Scrubber */}
          <div
            style={{
              padding: 8,
              borderRadius: 8,
              background: 'rgba(30, 41, 59, 0.55)',
              border: '1px solid rgba(148, 163, 184, 0.18)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <span style={{ fontSize: 10, fontWeight: 800, color: '#94a3b8' }}>
                TIMELINE & SPEED
              </span>
              <span style={{ fontSize: 10, color: '#2dd4bf', fontWeight: 700 }}>
                {(scrubT * 100).toFixed(0)}% ({(scrubT * (diag?.clipDurationSec ?? 0)).toFixed(2)}s)
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={0.999}
              step={0.005}
              value={scrubT}
              data-testid="v7-timeline-scrubber"
              onChange={(e) => handleScrub(parseFloat(e.target.value))}
              style={{ width: '100%', accentColor: '#14b8a6' }}
            />
            <div style={{ display: 'flex', gap: 4, marginTop: 6 }}>
              <button
                type="button"
                onClick={handleTogglePause}
                style={{
                  flex: 1,
                  padding: '4px 6px',
                  borderRadius: 6,
                  border: '1px solid rgba(148, 163, 184, 0.3)',
                  background: paused ? 'rgba(245, 158, 11, 0.3)' : 'rgba(15, 23, 42, 0.8)',
                  color: '#f8fafc',
                  fontSize: 10.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {paused ? '▶ Play' : '⏸ Pause'}
              </button>
              <button
                type="button"
                onClick={() => handleStepFrame(-1)}
                style={{
                  padding: '4px 8px',
                  borderRadius: 6,
                  border: '1px solid rgba(148, 163, 184, 0.3)',
                  background: 'rgba(15, 23, 42, 0.8)',
                  color: '#e2e8f0',
                  fontSize: 10.5,
                  cursor: 'pointer',
                }}
              >
                -1f
              </button>
              <button
                type="button"
                onClick={() => handleStepFrame(1)}
                style={{
                  padding: '4px 8px',
                  borderRadius: 6,
                  border: '1px solid rgba(148, 163, 184, 0.3)',
                  background: 'rgba(15, 23, 42, 0.8)',
                  color: '#e2e8f0',
                  fontSize: 10.5,
                  cursor: 'pointer',
                }}
              >
                +1f
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4, marginTop: 5 }}>
              {[0.1, 0.25, 0.5, 1.0].map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => handleSpeedChange(sp)}
                  style={{
                    padding: '4px 0',
                    borderRadius: 6,
                    border:
                      Math.abs(speed - sp) < 0.01
                        ? '1px solid #2dd4bf'
                        : '1px solid rgba(148, 163, 184, 0.22)',
                    background:
                      Math.abs(speed - sp) < 0.01
                        ? 'rgba(20, 184, 166, 0.28)'
                        : 'rgba(15, 23, 42, 0.65)',
                    color: '#f8fafc',
                    fontSize: 10,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {sp}x
                </button>
              ))}
            </div>
          </div>

          {/* 4. Camera Inspection Angles & Weapon Prop Selector */}
          <div>
            <div style={{ fontSize: 10, fontWeight: 800, color: '#94a3b8', marginBottom: 5 }}>
              CAMERA INSPECTION PRESETS
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 5 }}>
              {(
                [
                  ['pose_auto', 'Pose Auto Cam'],
                  ['face_closeup', 'Face Close-Up'],
                  ['hand_closeup', 'Weapon/Hand Close-Up'],
                  ['full_front', 'Full Body Front'],
                  ['full_back', 'Full Body Back'],
                  ['low_side_slide', 'Low Slide Angle'],
                ] as Array<[QuickCameraPreset, string]>
              ).map(([preset, label]) => (
                <button
                  key={preset}
                  type="button"
                  data-testid={`v7-cam-${preset}`}
                  onClick={() => setCameraPreset(preset)}
                  style={{
                    padding: '5px 6px',
                    borderRadius: 6,
                    border: '1px solid rgba(148, 163, 184, 0.24)',
                    background: 'rgba(30, 41, 59, 0.72)',
                    color: '#e2e8f0',
                    fontSize: 10,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* 5. Weapon Prop & Debug Overlays */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
            {(['rifle', 'pistol'] as const).map((wk) => (
              <button
                key={wk}
                type="button"
                onClick={() => handleWeaponChange(wk)}
                style={{
                  flex: 1,
                  padding: '5px 6px',
                  borderRadius: 6,
                  border:
                    weaponKind === wk ? '1px solid #2dd4bf' : '1px solid rgba(148, 163, 184, 0.25)',
                  background:
                    weaponKind === wk ? 'rgba(20, 184, 166, 0.25)' : 'rgba(30, 41, 59, 0.7)',
                  color: '#f8fafc',
                  fontSize: 10.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                  textTransform: 'uppercase',
                }}
              >
                {wk}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setHolsterInIdle((v) => {
                  const next = !v;
                  charRef.current?.setHolsterVisibleInIdle(next);
                  return next;
                });
              }}
              style={{
                padding: '5px 8px',
                borderRadius: 6,
                border: '1px solid rgba(148, 163, 184, 0.25)',
                background: holsterInIdle ? 'rgba(56, 189, 248, 0.2)' : 'rgba(30, 41, 59, 0.7)',
                color: '#e2e8f0',
                fontSize: 10,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Holster: {holsterInIdle ? 'ON' : 'OFF'}
            </button>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
            <button
              type="button"
              onClick={() => setShowGrid((g) => !g)}
              style={{
                flex: 1,
                padding: '5px 6px',
                borderRadius: 6,
                border: showGrid ? '1px solid #2dd4bf' : '1px solid rgba(148, 163, 184, 0.24)',
                background: showGrid ? 'rgba(20, 184, 166, 0.22)' : 'rgba(30, 41, 59, 0.7)',
                color: '#f8fafc',
                fontSize: 10,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Floor y=0 Grid: {showGrid ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => setShowSkeleton((s) => !s)}
              style={{
                flex: 1,
                padding: '5px 6px',
                borderRadius: 6,
                border: showSkeleton ? '1px solid #f59e0b' : '1px solid rgba(148, 163, 184, 0.24)',
                background: showSkeleton ? 'rgba(245, 158, 11, 0.22)' : 'rgba(30, 41, 59, 0.7)',
                color: '#f8fafc',
                fontSize: 10,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Skeleton: {showSkeleton ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => setUseAcesToneMap((v) => !v)}
              style={{
                width: '100%',
                padding: '4px 6px',
                borderRadius: 6,
                border: '1px solid rgba(148, 163, 184, 0.22)',
                background: 'rgba(30, 41, 59, 0.65)',
                color: '#cbd5e1',
                fontSize: 10,
                cursor: 'pointer',
              }}
            >
              ToneMapping: {useAcesToneMap ? 'ACESFilmic' : 'NoToneMapping (Vibrant sRGB)'}
            </button>
          </div>

          {/* 6. Live Socket Calibrator + Copy JSON */}
          <div
            style={{
              borderRadius: 8,
              border: '1px solid rgba(148, 163, 184, 0.22)',
              background: 'rgba(15, 23, 42, 0.6)',
              padding: 8,
            }}
          >
            <button
              type="button"
              onClick={() => setCalibratorOpen((o) => !o)}
              style={{
                width: '100%',
                border: 'none',
                background: 'transparent',
                color: '#2dd4bf',
                fontSize: 10.5,
                fontWeight: 800,
                display: 'flex',
                justifyContent: 'space-between',
                cursor: 'pointer',
                padding: 0,
              }}
            >
              <span>LIVE SOCKET CALIBRATOR</span>
              <span>{calibratorOpen ? '▾' : '▸'}</span>
            </button>

            {calibratorOpen && (
              <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 4 }}>
                  {(['handRight', 'backMount', 'beltMount', 'grenadeHand'] as const).map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => handleSwitchCalSlot(slot)}
                      style={{
                        padding: '4px 5px',
                        borderRadius: 5,
                        border:
                          calSlot === slot
                            ? '1px solid #2dd4bf'
                            : '1px solid rgba(148, 163, 184, 0.24)',
                        background:
                          calSlot === slot ? 'rgba(20, 184, 166, 0.24)' : 'rgba(30, 41, 59, 0.7)',
                        color: '#f8fafc',
                        fontSize: 10,
                        cursor: 'pointer',
                      }}
                    >
                      {slot}
                    </button>
                  ))}
                </div>

                {(['X', 'Y', 'Z'] as const).map((axis, idx) => (
                  <label
                    key={`pos-${axis}`}
                    style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 10 }}
                  >
                    <span style={{ width: 34 }}>Pos {axis}</span>
                    <input
                      type="range"
                      min={-0.35}
                      max={0.35}
                      step={0.005}
                      value={calTransform.position[idx]}
                      onChange={(e) => handleUpdateCalField('pos', idx, parseFloat(e.target.value))}
                      style={{ flex: 1, accentColor: '#14b8a6' }}
                    />
                    <span style={{ width: 42, textAlign: 'right' }}>
                      {calTransform.position[idx].toFixed(3)}
                    </span>
                  </label>
                ))}

                {(['RX', 'RY', 'RZ'] as const).map((axis, idx) => (
                  <label
                    key={`rot-${axis}`}
                    style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 10 }}
                  >
                    <span style={{ width: 34 }}>{axis}</span>
                    <input
                      type="range"
                      min={-3.14}
                      max={3.14}
                      step={0.02}
                      value={calTransform.rotation[idx]}
                      onChange={(e) => handleUpdateCalField('rot', idx, parseFloat(e.target.value))}
                      style={{ flex: 1, accentColor: '#38bdf8' }}
                    />
                    <span style={{ width: 42, textAlign: 'right' }}>
                      {calTransform.rotation[idx].toFixed(2)}
                    </span>
                  </label>
                ))}

                <button
                  type="button"
                  data-testid="v7-copy-socket-json"
                  onClick={handleCopyConfigJson}
                  style={{
                    marginTop: 4,
                    padding: '6px 8px',
                    borderRadius: 6,
                    border: '1px solid rgba(45, 212, 191, 0.55)',
                    background: 'rgba(13, 148, 136, 0.35)',
                    color: '#ecfeff',
                    fontSize: 10.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {copiedNotice ? 'Copied Socket JSON ✓' : 'Copy Config JSON'}
                </button>
              </div>
            )}
          </div>
        </aside>
      )}

      {/* Loading / Error Banner */}
      {loading && (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            transform: 'translate(-50%, -50%)',
            padding: '10px 18px',
            borderRadius: 10,
            background: 'rgba(15, 23, 42, 0.9)',
            border: '1px solid rgba(45, 212, 191, 0.45)',
            fontSize: 12,
            fontWeight: 700,
            pointerEvents: 'none',
          }}
        >
          Loading {WEAPON_SOCKETS[charId].nameEn} (v7 GLB)...
        </div>
      )}
      {errorMsg && (
        <div
          style={{
            position: 'absolute',
            left: 16,
            bottom: 16,
            padding: '8px 12px',
            borderRadius: 8,
            background: 'rgba(127, 29, 29, 0.92)',
            color: '#fecaca',
            fontSize: 11,
          }}
        >
          {errorMsg}
        </div>
      )}
    </div>
  );
};
