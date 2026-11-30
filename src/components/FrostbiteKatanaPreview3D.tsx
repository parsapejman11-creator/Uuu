import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  buildFrostbiteKatana3D,
  FrostbiteKatanaVfxPool,
} from '../game/frostbiteKatana3d';
import { attachSharedPreview, type SharedPreviewAttachment } from '../game/sharedPreviewRenderer';

export interface FrostbiteKatanaPreview3DProps {
  className?: string;
  compact?: boolean;
  reducedMotion?: boolean;
  showDemoControls?: boolean;
  onTriggerEquipSound?: () => void;
  onTriggerSlashSound?: (isHit?: boolean) => void;
  onTriggerKillSound?: (headshot: boolean) => void;
}

/**
 * Interactive 3D studio showcase for Legendary Christmas "Katana: Frostbite Sovereign":
 * - Single shared WebGLRenderer, ZERO PointLights (pure emissive + directional/hemi studio lighting).
 * - Drag-to-rotate with crystalline blade, 6-pointed snowflake tsuba, Candy Cane hilt & swinging golden bell.
 * - Interactive Equip, Frost Slash Arc, and Frost Shatter Kill demo controls.
 */
export const FrostbiteKatanaPreview3D: React.FC<FrostbiteKatanaPreview3DProps> = React.memo(({
  className = '',
  compact = false,
  reducedMotion = false,
  showDemoControls = true,
  onTriggerEquipSound,
  onTriggerSlashSound,
  onTriggerKillSound,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const actionsRef = useRef<{
    triggerEquip: () => void;
    triggerSlash: () => void;
    triggerKill: (headshot: boolean) => void;
  } | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [edgeFlash, setEdgeFlash] = useState<'none' | 'slash' | 'kill'>('none');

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
          const camera = new THREE.PerspectiveCamera(32, w / h, 0.05, 25);
          camera.position.set(0.02, 0.08, 1.08);
          camera.lookAt(0.02, 0.01, 0);

          // Studio lighting: ZERO PointLights (Hemisphere + Directional only for 60fps mobile discipline)
          const hemiLight = new THREE.HemisphereLight(0xdff4ff, 0x162038, 1.35);
          const keyLight = new THREE.DirectionalLight(0xf0f9ff, 2.35);
          keyLight.position.set(2.4, 3.0, 2.8);
          const icyRim = new THREE.DirectionalLight(0x38bdf8, 2.1);
          icyRim.position.set(-2.5, 1.4, -1.8);
          const goldFill = new THREE.DirectionalLight(0xfbbf24, 1.05);
          goldFill.position.set(1.5, -0.8, 1.8);
          scene.add(hemiLight, keyLight, icyRim, goldFill);

          // Frosted studio floor glow ring
          const baseRingGeo = new THREE.RingGeometry(0.28, 0.33, 32);
          const baseRingMat = new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.34,
            side: THREE.DoubleSide,
            toneMapped: false,
          });
          const baseRing = new THREE.Mesh(baseRingGeo, baseRingMat);
          baseRing.rotation.x = -Math.PI / 2;
          baseRing.position.set(0, -0.19, 0);
          scene.add(baseRing);

          const pivot = new THREE.Group();
          scene.add(pivot);

          const displayGroup = new THREE.Group();
          displayGroup.position.set(-0.15, -0.02, 0);
          displayGroup.rotation.set(0.06, 0, -Math.PI / 2 + 0.16);
          pivot.add(displayGroup);

          const katana = buildFrostbiteKatana3D({
            includeHands: false,
            maxAnisotropy: 2,
          });
          katana.group.rotation.y = Math.PI / 2;
          katana.bladePivot.rotation.set(0, 0, 0);
          katana.bladePivot.position.set(0, 0, 0);
          displayGroup.add(katana.group);

          // Demo frost slash crescent attached for interactive slash preview
          const slashOuterGeo = new THREE.RingGeometry(
            0.3,
            0.46,
            24,
            1,
            -Math.PI * 0.44,
            Math.PI * 0.88
          );
          const slashInnerGeo = new THREE.RingGeometry(
            0.37,
            0.45,
            24,
            1,
            -Math.PI * 0.36,
            Math.PI * 0.72
          );
          const slashOuterMat = new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            toneMapped: false,
          });
          const slashInnerMat = new THREE.MeshBasicMaterial({
            color: 0xf0faff,
            transparent: true,
            opacity: 0,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            toneMapped: false,
          });
          const demoSlashGroup = new THREE.Group();
          demoSlashGroup.add(new THREE.Mesh(slashOuterGeo, slashOuterMat));
          const innerSlash = new THREE.Mesh(slashInnerGeo, slashInnerMat);
          innerSlash.position.z = 0.005;
          demoSlashGroup.add(innerSlash);
          demoSlashGroup.visible = false;
          scene.add(demoSlashGroup);

          const vfx = new FrostbiteKatanaVfxPool(scene, 48);
          const _origin = new THREE.Vector3(0, 0.03, 0.08);
          const _fwd = new THREE.Vector3(0.42, 0.14, 0.88).normalize();

          let slashTimer = 0;
          let yawAngle = 0.18;
          let dragActive = false;
          let lastPtrX = 0;
          let dragVelX = 0;

          actionsRef.current = {
            triggerEquip: () => {
              katana.triggerSlash();
            },
            triggerSlash: () => {
              slashTimer = 0.38;
              katana.triggerSlash();
              demoSlashGroup.visible = true;
              demoSlashGroup.position.set(0.02, 0.03, 0.12);
              demoSlashGroup.rotation.set(0.28, 0.14, -0.4);
              demoSlashGroup.scale.setScalar(0.84);
              slashOuterMat.opacity = 0.92;
              slashInnerMat.opacity = 0.98;
              vfx.spawnFrostSlashArc(
                _origin,
                _fwd,
                camera.quaternion,
                1,
                0.78,
                reducedMotionRef.current
              );
            },
            triggerKill: (headshot: boolean) => {
              katana.triggerSlash();
              vfx.spawnFrostShatterKill(
                new THREE.Vector3(0.04, 0.02, 0.1),
                headshot,
                0.52,
                reducedMotionRef.current,
                -0.19
              );
            },
          };

          const attachment: SharedPreviewAttachment | null = attachSharedPreview({
            container: host,
            scene,
            camera,
            toneMappingExposure: 1.24,
            onFrame: (dt, elapsed) => {
              if (!dragActive && !reducedMotionRef.current) {
                yawAngle += dt * 0.44;
              }
              dragVelX *= Math.max(0, 1 - dt * 8);
              pivot.rotation.y = yawAngle;
              pivot.position.y = reducedMotionRef.current ? 0 : Math.sin(elapsed * 1.9) * 0.015;

              if (slashTimer > 0) {
                slashTimer = Math.max(0, slashTimer - dt);
                const p = 1 - slashTimer / 0.38;
                const swing = Math.sin(p * Math.PI);
                katana.bladePivot.rotation.set(swing * 0.42, swing * 0.65, -swing * 0.35);
                demoSlashGroup.scale.setScalar(0.84 + p * 0.86);
                demoSlashGroup.rotation.z = -0.4 + p * 1.1;
                slashOuterMat.opacity = Math.max(0, (1 - p) * 0.92);
                slashInnerMat.opacity = Math.max(0, (1 - p) * 0.98);
                if (slashTimer <= 0) {
                  demoSlashGroup.visible = false;
                  katana.bladePivot.rotation.set(0, 0, 0);
                }
              }

              katana.updateAnimation(
                dt,
                elapsed,
                !reducedMotionRef.current,
                dragVelX,
                Math.sin(elapsed * 1.6) * 0.08
              );
              vfx.update(dt);
            },
          });

          if (!attachment) {
            katana.dispose();
            vfx.dispose();
            baseRingGeo.dispose();
            baseRingMat.dispose();
            slashOuterGeo.dispose();
            slashInnerGeo.dispose();
            slashOuterMat.dispose();
            slashInnerMat.dispose();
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
            dragVelX = dx * 0.04;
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
            katana.dispose();
            vfx.dispose();
            baseRingGeo.dispose();
            baseRingMat.dispose();
            slashOuterGeo.dispose();
            slashInnerGeo.dispose();
            slashOuterMat.dispose();
            slashInnerMat.dispose();
          };
        }, 40);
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

  const handleTestEquip = () => {
    actionsRef.current?.triggerEquip();
    onTriggerEquipSound?.();
  };

  const handleTestSlash = () => {
    actionsRef.current?.triggerSlash();
    onTriggerSlashSound?.(true);
    if (!reducedMotion) {
      setEdgeFlash('slash');
      window.setTimeout(() => setEdgeFlash('none'), 220);
    }
  };

  const handleTestKill = () => {
    actionsRef.current?.triggerKill(true);
    onTriggerKillSound?.(true);
    if (!reducedMotion) {
      setEdgeFlash('kill');
      window.setTimeout(() => setEdgeFlash('none'), 300);
    }
  };

  return (
    <div
      className={`inferno-3d-box${compact ? ' is-compact' : ''}${className ? ` ${className}` : ''}`}
      data-testid="frostbite-katana-preview-3d"
    >
      <div
        className="inferno-3d-stage"
        style={{
          borderColor: 'rgba(56, 189, 248, 0.48)',
          background:
            'radial-gradient(circle at 50% 44%, rgba(56, 189, 248, 0.22), rgba(7, 21, 37, 0.96) 72%)',
        }}
      >
        {webglFailed ? (
          <div className="inferno-3d-fallback" dir="rtl">
            <strong>Katana: Frostbite Sovereign · Legendary</strong>
            <span>تیغه کریستال یخی با محافظ دانه برف، دسته آبنبات عصایی و زنگوله طلایی</span>
          </div>
        ) : (
          <div
            ref={mountRef}
            className="inferno-3d-canvas-mount"
            aria-label="پیش‌نمایش سه‌بعدی کاتانای کریستال یخی (Frostbite Sovereign)"
          />
        )}
        {edgeFlash !== 'none' && (
          <div
            className={`inferno-stage-edge-flash${edgeFlash === 'kill' ? ' is-hs' : ''}`}
            style={{
              boxShadow:
                edgeFlash === 'kill'
                  ? 'inset 0 0 42px rgba(56, 189, 248, 0.78)'
                  : 'inset 0 0 28px rgba(253, 224, 71, 0.55)',
            }}
          />
        )}
        <div
          className="inferno-3d-badge"
          dir="ltr"
          style={{
            color: '#e0f2fe',
            borderColor: 'rgba(125, 211, 252, 0.58)',
            background: 'rgba(8, 28, 48, 0.82)',
          }}
        >
          ❄️ LEGENDARY · FROSTBITE KATANA
        </div>
        <div className="inferno-3d-drag-hint" dir="rtl">
          برای چرخاندن بکشید
        </div>
      </div>
      {showDemoControls && (
        <div className="inferno-3d-actions" dir="rtl">
          <button
            type="button"
            className="inferno-demo-btn"
            data-testid="frostbite-katana-demo-equip"
            onClick={handleTestEquip}
          >
            🔔 صدای کشیدن شمشیر
          </button>
          <button
            type="button"
            className="inferno-demo-btn"
            data-testid="frostbite-katana-demo-slash"
            onClick={handleTestSlash}
          >
            ❄️ تست ضربه یخی
          </button>
          <button
            type="button"
            className="inferno-demo-btn accent-gold"
            data-testid="frostbite-katana-demo-kill"
            onClick={handleTestKill}
          >
            ⚔️ تست افکت کشتن
          </button>
        </div>
      )}
    </div>
  );
});
