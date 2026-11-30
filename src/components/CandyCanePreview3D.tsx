import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  CANDY_CANE_OPTIC_CENTER_Y,
  CandyCaneVfxPool,
  buildCandyCaneSovereignAK47,
} from '../game/candyCaneAk3d';
import { attachSharedPreview, type SharedPreviewAttachment } from '../game/sharedPreviewRenderer';

interface CandyCanePreview3DProps {
  reducedMotion?: boolean;
  compact?: boolean;
  onTriggerFireSound?: () => void;
  showDemoControls?: boolean;
}

export const CandyCanePreview3D: React.FC<CandyCanePreview3DProps> = React.memo(({
  reducedMotion = false,
  compact = false,
  onTriggerFireSound,
  showDemoControls = true,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const actionsRef = useRef<{
    triggerShot: () => void;
    toggleAdsView: () => boolean;
  } | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [adsPreviewActive, setAdsPreviewActive] = useState(false);
  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    let cleanupPreview: (() => void) | null = null;
    let mountTimer: number | null = null;

    let rafId2 = 0;
    // Defer 3D model build & shared WebGL attach until after 2 modal paint frames (<50ms open)
    const rafId = window.requestAnimationFrame(() => {
      rafId2 = window.requestAnimationFrame(() => {
        mountTimer = window.setTimeout(() => {
          if (disposed || !mountRef.current) return;
          const host = mountRef.current;

          const w = Math.max(200, host.clientWidth || 320);
          const h = Math.max(140, host.clientHeight || (compact ? 175 : 220));
          const scene = new THREE.Scene();
          const camera = new THREE.PerspectiveCamera(34, w / h, 0.03, 25);
          camera.position.set(0.05, 0.14, 1.12);
          camera.lookAt(0, 0.0, 0);

          // Crisp winter-gold 3-point studio lighting (0 shadow maps, 0 PointLights)
          const hemi = new THREE.HemisphereLight(0xdbf2ff, 0x2b1219, 1.25);
          const keyLight = new THREE.DirectionalLight(0xfff5e4, 2.35);
          keyLight.position.set(2.4, 2.8, 2.2);
          const rimLight = new THREE.DirectionalLight(0x7dd3fc, 1.85);
          rimLight.position.set(-2.5, 1.2, -1.8);
          scene.add(hemi, keyLight, rimLight);

          // Decorative icy-gold pedestal ring
          const baseRingGeo = new THREE.RingGeometry(0.28, 0.34, 32);
          const baseRingMat = new THREE.MeshBasicMaterial({
            color: 0x7dd3fc,
            transparent: true,
            opacity: 0.28,
            side: THREE.DoubleSide,
            toneMapped: false,
          });
          const baseRing = new THREE.Mesh(baseRingGeo, baseRingMat);
          baseRing.rotation.x = -Math.PI / 2;
          baseRing.position.set(0, -0.22, 0);
          scene.add(baseRing);

          const pivot = new THREE.Group();
          scene.add(pivot);

          const ak = buildCandyCaneSovereignAK47({
            includeHands: false,
            maxAnisotropy: 2,
          });
          ak.group.position.set(0, 0.01, 0.12);
          ak.group.rotation.y = Math.PI / 2;
          pivot.add(ak.group);

          const vfx = new CandyCaneVfxPool(scene, 28);
          const _muzzleWorld = new THREE.Vector3();
          const _camTargetPos = new THREE.Vector3(0.05, 0.14, 1.12);
          const _camTargetLook = new THREE.Vector3(0, 0, 0);
          const _camLookCur = new THREE.Vector3(0, 0, 0);

          let kickAmt = 0;
          let yawAngle = -0.38;
          let dragActive = false;
          let lastPtrX = 0;
          let dragVelocity = 0;
          let adsMode = false;

          actionsRef.current = {
            triggerShot: () => {
              kickAmt = 0.044;
              ak.triggerShot();
              ak.group.updateMatrixWorld(true);
              _muzzleWorld.copy(ak.muzzlePos).applyMatrix4(ak.group.matrixWorld);
              vfx.spawnMuzzleFrostSparks(_muzzleWorld, 1.0, reducedMotionRef.current);
            },
            toggleAdsView: () => {
              adsMode = !adsMode;
              return adsMode;
            },
          };

          const attachment: SharedPreviewAttachment | null = attachSharedPreview({
            container: host,
            scene,
            camera,
            toneMappingExposure: 1.15,
            onFrame: (dt, elapsed) => {
              if (adsMode) {
                // Smoothly align rifle straight into camera so player looks right through the open Holo snowflake sight
                const targetYaw = -Math.PI / 2;
                let diff = targetYaw - yawAngle;
                while (diff > Math.PI) diff -= Math.PI * 2;
                while (diff < -Math.PI) diff += Math.PI * 2;
                yawAngle += diff * Math.min(1, dt * 8.5);
                pivot.position.y += (0 - pivot.position.y) * Math.min(1, dt * 8.5);
                _camTargetPos.set(-0.12, CANDY_CANE_OPTIC_CENTER_Y + 0.01, 0.28);
                _camTargetLook.set(-0.12, CANDY_CANE_OPTIC_CENTER_Y + 0.01, -0.55);
              } else {
                if (!dragActive && !reducedMotionRef.current) {
                  yawAngle += dt * 0.48;
                }
                pivot.position.y = reducedMotionRef.current ? 0 : Math.sin(elapsed * 1.8) * 0.013;
                _camTargetPos.set(0.05, 0.14, 1.12);
                _camTargetLook.set(0, 0.01, 0);
              }

              pivot.rotation.y = yawAngle;

              const camLerp = Math.min(1, dt * 7.5);
              camera.position.lerp(_camTargetPos, camLerp);
              _camLookCur.lerp(_camTargetLook, camLerp);
              camera.lookAt(_camLookCur);

              if (kickAmt > 0.0005) {
                kickAmt *= Math.exp(-16 * dt);
                ak.group.position.x = -kickAmt;
              } else {
                ak.group.position.x = 0;
              }

              dragVelocity *= Math.exp(-9 * dt);
              const swayX = dragVelocity + (adsMode ? 0 : Math.sin(elapsed * 1.4) * 0.035);
              const swayY = kickAmt * 0.8;
              ak.updateAnimation(dt, elapsed, !reducedMotionRef.current, swayX, swayY);
              vfx.update(dt);
            },
          });

          if (!attachment) {
            vfx.dispose();
            ak.dispose();
            baseRingGeo.dispose();
            baseRingMat.dispose();
            setWebglFailed(true);
            return;
          }

          const onPointerDown = (e: PointerEvent) => {
            dragActive = true;
            lastPtrX = e.clientX;
          };
          const onPointerMove = (e: PointerEvent) => {
            if (!dragActive) return;
            const dx = e.clientX - lastPtrX;
            lastPtrX = e.clientX;
            if (!adsMode) {
              yawAngle += dx * 0.012;
              dragVelocity = Math.max(-0.5, Math.min(0.5, dx * 0.02));
            }
          };
          const onPointerUp = () => {
            dragActive = false;
          };

          const dom = attachment.domElement;
          dom.addEventListener('pointerdown', onPointerDown);
          window.addEventListener('pointermove', onPointerMove);
          window.addEventListener('pointerup', onPointerUp);
          window.addEventListener('pointercancel', onPointerUp);

          cleanupPreview = () => {
            actionsRef.current = null;
            dom.removeEventListener('pointerdown', onPointerDown);
            window.removeEventListener('pointermove', onPointerMove);
            window.removeEventListener('pointerup', onPointerUp);
            window.removeEventListener('pointercancel', onPointerUp);
            attachment.detach();
            vfx.dispose();
            ak.dispose();
            baseRingGeo.dispose();
            baseRingMat.dispose();
          };
        }, 90);
      });
    });

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      if (rafId2) window.cancelAnimationFrame(rafId2);
      if (mountTimer !== null) window.clearTimeout(mountTimer);
      cleanupPreview?.();
    };
  }, [compact]);

  const handleDemoShot = () => {
    actionsRef.current?.triggerShot();
    onTriggerFireSound?.();
  };

  const handleToggleAds = () => {
    if (!actionsRef.current) return;
    const next = actionsRef.current.toggleAdsView();
    setAdsPreviewActive(next);
  };

  return (
    <div
      className={`inferno-3d-box${compact ? ' is-compact' : ''}`}
      data-testid="candy-cane-preview-3d"
      style={{
        borderColor: 'rgba(225, 29, 72, 0.55)',
      }}
    >
      <div className="inferno-3d-stage">
        {webglFailed ? (
          <div className="inferno-3d-fallback" dir="rtl">
            <strong>AK-47: Candy Cane Sovereign</strong>
            <span>بدنه یاقوتی، سفید برفی و طلایی با دوربین هولوگرافیک دانه برف</span>
          </div>
        ) : (
          <div ref={mountRef} className="inferno-3d-canvas-mount" />
        )}
        <div
          className="inferno-3d-badge"
          dir="ltr"
          style={{
            background: 'linear-gradient(90deg, rgba(190,18,60,0.88), rgba(14,116,144,0.85))',
            borderColor: 'rgba(250, 204, 21, 0.72)',
            color: '#fffbeb',
          }}
        >
          ❄ LEGENDARY · CANDY CANE SOVEREIGN
        </div>
        <div className="inferno-3d-drag-hint" dir="rtl">
          {adsPreviewActive ? 'نمای مستقیم دوربین هولوگرافیک' : 'برای چرخاندن بکشید'}
        </div>
      </div>

      {showDemoControls && (
        <div className="inferno-3d-actions" dir="rtl">
          <button
            type="button"
            className="inferno-demo-btn"
            data-testid="btn-demo-candycane-shot"
            onClick={handleDemoShot}
          >
            تست شلیک یخی
          </button>
          <button
            type="button"
            className={`inferno-demo-btn accent-gold${adsPreviewActive ? ' is-active' : ''}`}
            data-testid="btn-demo-candycane-ads"
            onClick={handleToggleAds}
          >
            {adsPreviewActive ? 'نمای کامل سلاح' : 'نمای دوربین هولوگرافیک'}
          </button>
        </div>
      )}
    </div>
  );
});
