import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  buildFrostbiteSovereignAWM,
  FrostbiteAwmVfxPool,
} from '../game/frostbiteAwm3d';
import { attachSharedPreview, type SharedPreviewAttachment } from '../game/sharedPreviewRenderer';
import { FrostbiteSniperScope } from './FrostbiteSniperScope';

interface FrostbitePreview3DProps {
  reducedMotion?: boolean;
  compact?: boolean;
  onTriggerFireSound?: () => void;
  onTriggerKillSound?: (headshot: boolean) => void;
  onTriggerScopeSound?: (entering: boolean) => void;
  showDemoControls?: boolean;
}

export const FrostbitePreview3D: React.FC<FrostbitePreview3DProps> = React.memo(({
  reducedMotion = false,
  compact = false,
  onTriggerFireSound,
  onTriggerKillSound,
  onTriggerScopeSound,
  showDemoControls = true,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const actionsRef = useRef<{
    triggerShot: () => void;
    triggerKill: (headshot: boolean) => void;
  } | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [edgeFlash, setEdgeFlash] = useState<'none' | 'normal' | 'headshot'>('none');
  const [scopePreviewOpen, setScopePreviewOpen] = useState(false);
  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    let cleanupPreview: (() => void) | null = null;
    let mountTimer: number | null = null;

    let rafId2 = 0;
    const rafId = window.requestAnimationFrame(() => {
      rafId2 = window.requestAnimationFrame(() => {
        mountTimer = window.setTimeout(() => {
          if (disposed || !mountRef.current) return;
          const host = mountRef.current;

          const w = Math.max(200, host.clientWidth || 320);
          const h = Math.max(140, host.clientHeight || (compact ? 175 : 225));
          const scene = new THREE.Scene();
          const camera = new THREE.PerspectiveCamera(34, w / h, 0.05, 25);
          camera.position.set(0.05, 0.14, 1.36);
          camera.lookAt(0, 0.01, 0);

          // Crisp icy studio 3-point lighting (0 PointLights, 0 shadow maps)
          const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x0c1a30, 1.15);
          const keyLight = new THREE.DirectionalLight(0xf0f9ff, 2.45);
          keyLight.position.set(2.4, 2.8, 2.2);
          const iceRim = new THREE.DirectionalLight(0x38bdf8, 2.05);
          iceRim.position.set(-2.6, 1.2, -1.6);
          const silverFill = new THREE.DirectionalLight(0xbae6fd, 1.35);
          silverFill.position.set(1.8, -1.0, -2.0);
          scene.add(hemi, keyLight, iceRim, silverFill);

          const baseRingGeo = new THREE.RingGeometry(0.32, 0.37, 28);
          const baseRingMat = new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.3,
            side: THREE.DoubleSide,
            toneMapped: false,
          });
          const baseRing = new THREE.Mesh(baseRingGeo, baseRingMat);
          baseRing.rotation.x = -Math.PI / 2;
          baseRing.position.set(0, -0.22, 0);
          scene.add(baseRing);

          const pivot = new THREE.Group();
          scene.add(pivot);

          const sniper = buildFrostbiteSovereignAWM({
            includeHands: false,
            maxAnisotropy: 2,
          });
          sniper.group.position.set(-0.08, 0.0, 0.14);
          sniper.group.rotation.y = Math.PI / 2;
          pivot.add(sniper.group);

          const flashGeo = new THREE.OctahedronGeometry(0.058, 0);
          const flashMat = new THREE.MeshBasicMaterial({
            color: 0xbae6fd,
            transparent: true,
            opacity: 0.94,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            toneMapped: false,
          });
          const flashMesh = new THREE.Mesh(flashGeo, flashMat);
          flashMesh.position.copy(sniper.muzzlePos);
          flashMesh.visible = false;
          sniper.group.add(flashMesh);

          const vfx = new FrostbiteAwmVfxPool(scene, 48);
          const _muzzleWorld = new THREE.Vector3();
          const _beamEndWorld = new THREE.Vector3();
          const _muzzleQuat = new THREE.Quaternion();
          const _forwardDir = new THREE.Vector3();
          const _killWorld = new THREE.Vector3(0, -0.32, 0.08);

          let flashTimer = 0;
          let kickAmt = 0;
          let yawAngle = -0.34;
          let dragActive = false;
          let lastPtrX = 0;
          let dragVelocity = 0;

          actionsRef.current = {
            triggerShot: () => {
              flashTimer = 0.09;
              kickAmt = 0.052;
              flashMesh.visible = true;
              flashMesh.scale.set(1.2, 1.2, 2.5);
              sniper.triggerShotPulse();
              flashMesh.getWorldPosition(_muzzleWorld);
              sniper.group.getWorldQuaternion(_muzzleQuat);
              _forwardDir.set(0, 0, -1).applyQuaternion(_muzzleQuat).normalize();
              _beamEndWorld.copy(_muzzleWorld).addScaledVector(_forwardDir, 1.55);
              vfx.spawnIcyShotTracerAndMuzzle(
                _muzzleWorld,
                _beamEndWorld,
                1.0,
                reducedMotionRef.current
              );
            },
            triggerKill: (headshot: boolean) => {
              _killWorld.set(0, -0.32, 0.08);
              vfx.spawnFrostShatterKill(_killWorld, headshot, 0.95, reducedMotionRef.current);
            },
          };

          const attachment: SharedPreviewAttachment | null = attachSharedPreview({
            container: host,
            scene,
            camera,
            toneMappingExposure: 1.2,
            onFrame: (dt, elapsed) => {
              if (!dragActive && !reducedMotionRef.current) {
                yawAngle += dt * 0.46;
              }
              pivot.rotation.y = yawAngle;
              pivot.position.y = reducedMotionRef.current ? 0 : Math.sin(elapsed * 1.8) * 0.013;

              if (kickAmt > 0.0005) {
                kickAmt *= Math.exp(-14 * dt);
                sniper.group.position.x = -0.08 - kickAmt;
              } else {
                sniper.group.position.x = -0.08;
              }

              if (flashTimer > 0) {
                flashTimer -= dt;
                if (flashTimer <= 0) flashMesh.visible = false;
              }

              dragVelocity *= Math.exp(-9 * dt);
              const swayX = dragVelocity + Math.sin(elapsed * 1.35) * 0.032;
              const swayY = kickAmt * 0.78;
              sniper.updateAnimation(dt, elapsed, !reducedMotionRef.current, swayX, swayY);
              vfx.update(dt);
            },
          });

          if (!attachment) {
            vfx.dispose();
            sniper.dispose();
            baseRingGeo.dispose();
            baseRingMat.dispose();
            flashGeo.dispose();
            flashMat.dispose();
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
            yawAngle += dx * 0.012;
            dragVelocity = Math.max(-0.5, Math.min(0.5, dx * 0.02));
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
            sniper.dispose();
            baseRingGeo.dispose();
            baseRingMat.dispose();
            flashGeo.dispose();
            flashMat.dispose();
          };
        }, 45);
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

  const handleDemoKill = (headshot: boolean) => {
    actionsRef.current?.triggerKill(headshot);
    onTriggerKillSound?.(headshot);
    if (!reducedMotion) {
      setEdgeFlash(headshot ? 'headshot' : 'normal');
      window.setTimeout(() => setEdgeFlash('none'), headshot ? 560 : 420);
    }
  };

  const handleToggleScopePreview = () => {
    setScopePreviewOpen((prev) => {
      const next = !prev;
      onTriggerScopeSound?.(next);
      return next;
    });
  };

  return (
    <div
      className={`inferno-3d-box frostbite-3d-box${compact ? ' is-compact' : ''}`}
      data-testid="frostbite-preview-3d"
      style={{ borderColor: 'rgba(56, 189, 248, 0.56)' }}
    >
      <div className="inferno-3d-stage frostbite-3d-stage">
        {webglFailed ? (
          <div className="inferno-3d-fallback" dir="rtl">
            <strong>AWM: Frostbite Sovereign</strong>
            <span>بدنه یخ‌زده کریستالی با تکه‌های یخ سه‌بعدی، آویز برف و دوربین باز</span>
          </div>
        ) : (
          <div ref={mountRef} className="inferno-3d-canvas-mount" />
        )}
        {edgeFlash !== 'none' && (
          <div className={`frostbite-stage-edge-flash${edgeFlash === 'headshot' ? ' is-hs' : ''}`} />
        )}
        <div
          className="inferno-3d-badge"
          dir="ltr"
          style={{
            background: 'linear-gradient(90deg, rgba(14,116,144,0.88), rgba(56,189,248,0.85))',
            borderColor: 'rgba(224, 242, 254, 0.78)',
            color: '#f0f9ff',
          }}
        >
          ❄ LEGENDARY · FROSTBITE SOVEREIGN
        </div>
        <div className="inferno-3d-drag-hint" dir="rtl">
          {scopePreviewOpen ? 'نمای دوربین باز چیپ‌مانند' : 'برای چرخاندن بکشید'}
        </div>

        {scopePreviewOpen && (
          <div className="frostbite-scope-inline-wrap" data-testid="frostbite-scope-preview-layer">
            <FrostbiteSniperScope
              simplified={reducedMotion}
              previewMode
              onClosePreview={() => {
                setScopePreviewOpen(false);
                onTriggerScopeSound?.(false);
              }}
            />
          </div>
        )}
      </div>

      {showDemoControls && (
        <div className="inferno-3d-actions frostbite-3d-actions" dir="rtl">
          <button
            type="button"
            className="inferno-demo-btn accent-cyan"
            data-testid="btn-demo-frostbite-shot"
            onClick={handleDemoShot}
          >
            تست شلیک یخی
          </button>
          <button
            type="button"
            className="inferno-demo-btn accent-cyan"
            data-testid="btn-demo-frostbite-kill"
            onClick={() => handleDemoKill(false)}
          >
            خردشدن یخ (Kill)
          </button>
          <button
            type="button"
            className="inferno-demo-btn accent-gold"
            data-testid="btn-demo-frostbite-headshot"
            onClick={() => handleDemoKill(true)}
          >
            افکت هدشات یخی
          </button>
          <button
            type="button"
            className={`inferno-demo-btn accent-scope${scopePreviewOpen ? ' is-active' : ''}`}
            data-testid="btn-demo-frostbite-scope"
            onClick={handleToggleScopePreview}
          >
            {scopePreviewOpen ? 'بستن دوربین باز' : 'پیش‌نمایش دوربین باز'}
          </button>
        </div>
      )}
    </div>
  );
});
