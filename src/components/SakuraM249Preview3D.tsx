import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { createWeaponMaterialLibrary } from '../game/weaponModels3d';
import { buildSakuraCrimsonM249 } from '../game/sakuraM249Skin3d';
import { attachSharedPreview, type SharedPreviewAttachment } from '../game/sharedPreviewRenderer';

interface SakuraM249Preview3DProps {
  reducedMotion?: boolean;
  compact?: boolean;
  showDemoControls?: boolean;
  onTriggerAnimeSound?: (context: 'select' | 'equip' | 'reload') => void;
}

export const SakuraM249Preview3D: React.FC<SakuraM249Preview3DProps> = React.memo(({
  reducedMotion = false,
  compact = false,
  showDemoControls = true,
  onTriggerAnimeSound,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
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
          camera.position.set(0.04, 0.14, 1.32);
          camera.lookAt(0, -0.02, 0);

          // Crisp 3-point rose-silver studio lighting (0 PointLights, 0 shadow maps)
          const hemi = new THREE.HemisphereLight(0xffe4ec, 0x1c0d16, 1.2);
          const keyLight = new THREE.DirectionalLight(0xfff5f7, 2.35);
          keyLight.position.set(2.4, 2.8, 2.4);
          const rimLight = new THREE.DirectionalLight(0xf4a4b8, 1.85);
          rimLight.position.set(-2.5, 1.3, -1.5);
          const fillLight = new THREE.DirectionalLight(0xe2e8f0, 1.25);
          fillLight.position.set(1.6, -1.1, -2.0);
          scene.add(hemi, keyLight, rimLight, fillLight);

          const baseRingGeo = new THREE.RingGeometry(0.32, 0.365, 28);
          const baseRingMat = new THREE.MeshBasicMaterial({
            color: 0xf4a4b8,
            transparent: true,
            opacity: 0.32,
            side: THREE.DoubleSide,
            toneMapped: false,
          });
          const baseRing = new THREE.Mesh(baseRingGeo, baseRingMat);
          baseRing.rotation.x = -Math.PI / 2;
          baseRing.position.set(0, -0.24, 0);
          scene.add(baseRing);

          const pivot = new THREE.Group();
          scene.add(pivot);

          const matLib = createWeaponMaterialLibrary(2);
          const lmg = buildSakuraCrimsonM249({
            baseMats: matLib,
            includeHands: false,
            maxAnisotropy: 2,
          });
          lmg.group.position.set(-0.04, 0.02, 0.12);
          lmg.group.rotation.y = Math.PI / 2;
          pivot.add(lmg.group);

          let yawAngle = -0.35;
          let dragActive = false;
          let lastPtrX = 0;

          const attachment: SharedPreviewAttachment | null = attachSharedPreview({
            container: host,
            scene,
            camera,
            toneMappingExposure: 1.16,
            onFrame: (dt, elapsed) => {
              if (!dragActive && !reducedMotionRef.current) {
                yawAngle += dt * 0.44;
              }
              pivot.rotation.y = yawAngle;
              pivot.position.y = reducedMotionRef.current ? 0 : Math.sin(elapsed * 1.7) * 0.012;
            },
          });

          if (!attachment) {
            lmg.dispose();
            matLib.dispose();
            baseRingGeo.dispose();
            baseRingMat.dispose();
            setWebglFailed(true);
            return;
          }

          const onPointerDown = (e: PointerEvent) => {
            dragActive = true;
            lastPtrX = e.clientX;
            host.setPointerCapture?.(e.pointerId);
          };
          const onPointerMove = (e: PointerEvent) => {
            if (!dragActive) return;
            const dx = e.clientX - lastPtrX;
            lastPtrX = e.clientX;
            yawAngle += dx * 0.012;
          };
          const onPointerUp = (e: PointerEvent) => {
            dragActive = false;
            host.releasePointerCapture?.(e.pointerId);
          };

          host.addEventListener('pointerdown', onPointerDown);
          host.addEventListener('pointermove', onPointerMove);
          host.addEventListener('pointerup', onPointerUp);
          host.addEventListener('pointercancel', onPointerUp);

          cleanupPreview = () => {
            host.removeEventListener('pointerdown', onPointerDown);
            host.removeEventListener('pointermove', onPointerMove);
            host.removeEventListener('pointerup', onPointerUp);
            host.removeEventListener('pointercancel', onPointerUp);
            attachment.detach();
            lmg.dispose();
            matLib.dispose();
            baseRingGeo.dispose();
            baseRingMat.dispose();
          };
        }, 40);
      });
    });

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.cancelAnimationFrame(rafId2);
      if (mountTimer !== null) window.clearTimeout(mountTimer);
      cleanupPreview?.();
    };
  }, [compact]);

  return (
    <div
      className="weapon-preview-shell"
      data-testid="sakura-m249-preview-3d"
      style={{ position: 'relative', width: '100%', height: '100%', minHeight: compact ? 170 : 210 }}
    >
      <div
        ref={mountRef}
        style={{ width: '100%', height: '100%', minHeight: compact ? 170 : 210, cursor: 'grab' }}
      />
      {webglFailed && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#f4a4b8',
            fontSize: 12,
          }}
        >
          M249: Sakura Crimson (EPIC)
        </div>
      )}
      {showDemoControls && (
        <div
          style={{
            position: 'absolute',
            bottom: 8,
            left: 8,
            right: 8,
            display: 'flex',
            justifyContent: 'center',
            gap: 8,
            pointerEvents: 'none',
          }}
        >
          <button
            type="button"
            data-testid="sakura-m249-test-sfx-btn"
            style={{
              pointerEvents: 'auto',
              padding: '5px 12px',
              borderRadius: 8,
              border: '1px solid rgba(244, 164, 184, 0.65)',
              background: 'rgba(122, 34, 51, 0.92)',
              color: '#fff1f5',
              fontSize: 11.5,
              fontWeight: 700,
              cursor: 'pointer',
            }}
            onClick={() => onTriggerAnimeSound?.('select')}
          >
            ✿ تست صدای انیمه‌ای
          </button>
          <button
            type="button"
            data-testid="sakura-m249-test-reload-sfx-btn"
            style={{
              pointerEvents: 'auto',
              padding: '5px 12px',
              borderRadius: 8,
              border: '1px solid rgba(212, 219, 230, 0.5)',
              background: 'rgba(20, 22, 29, 0.92)',
              color: '#f4a4b8',
              fontSize: 11.5,
              fontWeight: 700,
              cursor: 'pointer',
            }}
            onClick={() => onTriggerAnimeSound?.('reload')}
          >
            تست صدای ریلود
          </button>
        </div>
      )}
    </div>
  );
});
