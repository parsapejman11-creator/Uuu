import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { DEFAULT_SECRET_SKIN_ID, type SecretSkinId } from '../game/cosmetics';
import { attachSharedPreview } from '../game/sharedPreviewRenderer';
import {
  loadSecretCharacterModel,
  type LoadedSecretCharacter,
} from '../game/secretCharacter3d';

interface SecretCharacterPreview3DProps {
  skinId?: SecretSkinId;
  compact?: boolean;
  reducedMotion?: boolean;
}

/**
 * Lazy-loaded 3D showcase for any unlocked secret character skin.
 * Uses the shared single low-res WebGLRenderer (zero extra WebGL contexts on mobile)
 * and fetches ONLY the selected `models/secret_<skinId>.glb` on demand.
 */
export const SecretCharacterPreview3D: React.FC<SecretCharacterPreview3DProps> = ({
  skinId = DEFAULT_SECRET_SKIN_ID,
  compact = false,
  reducedMotion = false,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');

  // Persistent preview scene refs so switching character skins never tears down WebGL or recompiles lights
  const turntableRef = useRef<THREE.Group | null>(null);
  const previewHandleRef = useRef<ReturnType<typeof attachSharedPreview> | null>(null);
  // CharacterSkinCache: skinId -> instantiated preview character (instant <16ms visibility swap!)
  const charCacheRef = useRef<Map<SecretSkinId, LoadedSecretCharacter>>(new Map());
  const activeCharRef = useRef<LoadedSecretCharacter | null>(null);
  const reducedMotionRef = useRef<boolean>(reducedMotion);

  useEffect(() => {
    reducedMotionRef.current = reducedMotion;
  }, [reducedMotion]);

  // Mount single persistent preview scene ONCE (zero extra WebGL contexts, zero scene rebuild on skin tap)
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 16 / 10, 0.1, 25);
    camera.position.set(0, 1.02, 3.15);
    camera.lookAt(0, 0.88, 0);

    // Balanced mobile-friendly 3-point studio lighting tuned for matte skin & crisp facial detail
    const hemi = new THREE.HemisphereLight(0xeef6ff, 0x243042, 0.82);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff5e8, 0.96);
    keyLight.position.set(2.4, 3.6, 3.2);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.52);
    rimLight.position.set(-2.6, 2.1, -2.4);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xfde68a, 0.24);
    fillLight.position.set(-1.6, 0.9, 2.2);
    scene.add(fillLight);

    // Subtle dark pedestal ring grounded at y = 0 (low-poly 16 segments for mobile)
    const pedGeo = new THREE.CylinderGeometry(0.56, 0.64, 0.05, 16);
    const pedMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
    const pedestal = new THREE.Mesh(pedGeo, pedMat);
    pedestal.position.y = -0.025;
    scene.add(pedestal);

    const ringGeo = new THREE.RingGeometry(0.56, 0.6, 20);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x2dd4bf,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.002;
    scene.add(ring);

    const turntable = new THREE.Group();
    scene.add(turntable);
    turntableRef.current = turntable;

    let dragging = false;
    let lastX = 0;
    let userYawOffset = 0;
    let autoYaw = 0;

    const handle = attachSharedPreview({
      container,
      scene,
      camera,
      toneMappingExposure: 0.96,
      onFrame: (dt, elapsed) => {
        const active = activeCharRef.current;
        if (active) {
          active.update(dt, 0, false);
          if (!dragging && !reducedMotionRef.current) {
            autoYaw += dt * 0.42;
          }
          turntable.rotation.y = autoYaw + userYawOffset;
          if (!active.hasAnimations && !active.proceduralRig?.hasUsableRig && !reducedMotionRef.current) {
            turntable.position.y = Math.sin(elapsed * 1.9) * 0.012;
          } else {
            turntable.position.y = 0;
          }
        }
      },
    });

    if (!handle) {
      setLoadState('error');
      pedGeo.dispose();
      pedMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      return;
    }

    previewHandleRef.current = handle;
    scene.environment = handle.envTexture;

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      try {
        container.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      userYawOffset += dx * 0.012;
      handle.requestRenderNow();
    };
    const onPointerUp = (e: PointerEvent) => {
      dragging = false;
      try {
        if (container.hasPointerCapture(e.pointerId)) {
          container.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
    };

    container.addEventListener('pointerdown', onPointerDown);
    container.addEventListener('pointermove', onPointerMove);
    container.addEventListener('pointerup', onPointerUp);
    container.addEventListener('pointercancel', onPointerUp);

    return () => {
      container.removeEventListener('pointerdown', onPointerDown);
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerup', onPointerUp);
      container.removeEventListener('pointercancel', onPointerUp);
      handle.detach();
      previewHandleRef.current = null;
      activeCharRef.current = null;
      charCacheRef.current.forEach((inst) => {
        turntable.remove(inst.root);
        inst.dispose();
      });
      charCacheRef.current.clear();
      turntableRef.current = null;
      pedGeo.dispose();
      pedMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
    };
  }, []);

  // Swap active character skin instantaneously from CharacterSkinCache (or lazy-load once on first view)
  useEffect(() => {
    const turntable = turntableRef.current;
    const handle = previewHandleRef.current;
    if (!turntable || !handle) return;

    // Hide all cached skins first (O(1) visibility toggle, zero shader recompilation)
    charCacheRef.current.forEach((inst) => {
      inst.root.visible = false;
    });

    const cached = charCacheRef.current.get(skinId);
    if (cached) {
      cached.root.visible = true;
      activeCharRef.current = cached;
      setLoadState('ready');
      handle.requestRenderNow();
      return;
    }

    let cancelled = false;
    const abortCtrl = new AbortController();
    setLoadState('loading');

    void loadSecretCharacterModel({
      skinId,
      targetHeight: 1.75,
      initialWeaponKind: 'none',
      showHolsteredWeapon: false,
      maxAnisotropy: 1,
      signal: abortCtrl.signal,
    }).then((result) => {
      if (cancelled) {
        result?.dispose();
        return;
      }
      if (!result) {
        setLoadState('error');
        return;
      }
      charCacheRef.current.forEach((inst) => {
        inst.root.visible = false;
      });
      result.root.visible = true;
      turntable.add(result.root);
      charCacheRef.current.set(skinId, result);
      activeCharRef.current = result;
      setLoadState('ready');
      handle.requestRenderNow();
    });

    return () => {
      cancelled = true;
      abortCtrl.abort();
    };
  }, [skinId]);

  return (
    <div
      className="secret-char-preview-shell"
      data-testid="secret-character-preview-3d"
      data-skin-id={skinId}
      data-load-state={loadState}
      style={{
        position: 'relative',
        width: '100%',
        height: compact ? '176px' : '220px',
        borderRadius: '12px',
        overflow: 'hidden',
        background:
          'radial-gradient(circle at 50% 35%, rgba(45, 212, 191, 0.16) 0%, rgba(15, 23, 42, 0.92) 72%)',
        border: '1px solid rgba(45, 212, 191, 0.28)',
        touchAction: 'none',
        cursor: 'grab',
      }}
    >
      <div
        ref={mountRef}
        style={{ width: '100%', height: '100%', display: 'block' }}
      />
      {loadState === 'loading' && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '12px',
            color: '#cbd5e1',
            pointerEvents: 'none',
          }}
        >
          در حال بارگذاری کاراکتر...
        </div>
      )}
      {loadState === 'error' && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '12px',
            textAlign: 'center',
            fontSize: '12px',
            color: '#fca5a5',
          }}
        >
          نمایش سه‌بعدی در دسترس نیست (مدل پیش‌فرض فعال است)
        </div>
      )}
      {loadState === 'ready' && (
        <div
          style={{
            position: 'absolute',
            bottom: '6px',
            left: '8px',
            fontSize: '10px',
            color: 'rgba(203, 213, 225, 0.72)',
            pointerEvents: 'none',
          }}
        >
          برای چرخش بکشید
        </div>
      )}
    </div>
  );
};
