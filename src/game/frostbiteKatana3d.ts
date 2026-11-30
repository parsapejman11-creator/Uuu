/**
 * Legendary Christmas Katana: "Katana: Frostbite Sovereign" (کاتانای کریستال یخی)
 *
 * Sculpted 3D weapon & Object-Pooled Frost Slash / Frost Shatter VFX module:
 * - Curved crystalline icy-blue & snow-white katana blade (ExtrudeGeometry) with
 *   sharp silver-blue edge and glowing snowflake filigree along the blade faces.
 * - Sculpted 6-pointed golden-silver 3D snowflake Tsuba handguard with central gem.
 * - Ruby-red & white Candy Cane wrapped Tsuka hilt with golden habaki/fuchi/kashira
 *   and a swinging golden sleigh-bell charm at the pommel end.
 * - Pooled Frost Slash Arc (icy-blue/snow-white crescent + fast-fading snow specks).
 * - Pooled Frost Shatter Kill Effect (brief freeze flash + 14-18 icy crystal shards +
 *   snow dust + expanding icy ground ring).
 *
 * Mobile 60fps discipline:
 * - ZERO PointLights (all glow via emissive + toneMapped: false).
 * - Cached procedural CanvasTextures & shared pooled geometries/materials.
 * - Zero per-frame heap allocations inside update loops.
 */

import * as THREE from 'three';
import { getCachedProceduralCanvas } from './sharedPreviewRenderer';

export const FROSTBITE_KATANA_MAX_POOLED_PARTICLES = 56;
export const FROSTBITE_KATANA_FREEZE_PHASE_SEC = 0.16;

interface FrostbiteKatanaTextureSet {
  bladeColorMap: THREE.CanvasTexture;
  bladeEmissiveMap: THREE.CanvasTexture;
  candyHiltMap: THREE.CanvasTexture;
  dispose: () => void;
}

function drawSnowflakeMotif(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  lineWidth: number,
  strokeStyle: string
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -radius);
    ctx.stroke();

    // Two paired chevron branches per snowflake arm
    const b1 = radius * 0.48;
    const b2 = radius * 0.76;
    const wing1 = radius * 0.24;
    const wing2 = radius * 0.17;
    ctx.beginPath();
    ctx.moveTo(-wing1, -b1 - wing1 * 0.7);
    ctx.lineTo(0, -b1);
    ctx.lineTo(wing1, -b1 - wing1 * 0.7);
    ctx.moveTo(-wing2, -b2 - wing2 * 0.7);
    ctx.lineTo(0, -b2);
    ctx.lineTo(wing2, -b2 - wing2 * 0.7);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function createFrostbiteKatanaTextures(maxAnisotropy = 4): FrostbiteKatanaTextureSet {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));

  // 1. Crystalline icy-blue & snow-white blade albedo map
  const bladeCanvas = getCachedProceduralCanvas('frostbite_katana_blade_albedo_v1', 512, 128, (ctx) => {
    const grad = ctx.createLinearGradient(0, 0, 512, 128);
    grad.addColorStop(0, '#c8eeff');
    grad.addColorStop(0.28, '#5cc8ff');
    grad.addColorStop(0.55, '#eaf8ff');
    grad.addColorStop(0.8, '#38bdf8');
    grad.addColorStop(1, '#f0faff');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 128);

    // Subtle crystalline facet bands
    for (let i = 0; i < 24; i++) {
      const x = (i * 29) % 512;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(14,116,144,0.18)';
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 42, 0);
      ctx.lineTo(x + 14, 128);
      ctx.lineTo(x - 16, 128);
      ctx.closePath();
      ctx.fill();
    }

    // Crisp snow-white frost hamon wave along the blade edge
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 8) {
      const y = 32 + Math.sin(x * 0.06) * 5.5 + Math.cos(x * 0.14) * 2.5;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Etched snowflake medallions along the blade spine
    for (let i = 0; i < 6; i++) {
      drawSnowflakeMotif(ctx, 48 + i * 82, 66, 16, 1.8, 'rgba(224, 242, 254, 0.7)');
    }
  });

  // 2. Emissive snowflake filigree & crystalline frost-vein glow map
  const emissiveCanvas = getCachedProceduralCanvas('frostbite_katana_blade_emissive_v1', 512, 128, (ctx) => {
    ctx.fillStyle = '#03111c';
    ctx.fillRect(0, 0, 512, 128);

    // Glowing icy frost wave along the cutting edge
    const edgeGlow = ctx.createLinearGradient(0, 0, 0, 44);
    edgeGlow.addColorStop(0, '#e0f7ff');
    edgeGlow.addColorStop(0.5, '#38bdf8');
    edgeGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = edgeGlow;
    ctx.fillRect(0, 0, 512, 44);

    // Fine glowing frost veins & 6 delicate glowing snowflakes
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 12) {
      const y = 66 + Math.sin(x * 0.045) * 9;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    for (let i = 0; i < 6; i++) {
      const cx = 48 + i * 82;
      const glow = ctx.createRadialGradient(cx, 66, 2, cx, 66, 22);
      glow.addColorStop(0, 'rgba(224, 248, 255, 0.95)');
      glow.addColorStop(0.55, 'rgba(56, 189, 248, 0.52)');
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, 66, 22, 0, Math.PI * 2);
      ctx.fill();
      drawSnowflakeMotif(ctx, cx, 66, 16, 2.0, '#ffffff');
    }
  });

  // 3. Ruby-red & snow-white Candy Cane diagonal silk tsuka wrap texture
  const hiltCanvas = getCachedProceduralCanvas('frostbite_katana_candy_hilt_v1', 256, 256, (ctx) => {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 256, 256);

    // Bold diagonal Candy Cane ruby-crimson & white stripes
    ctx.save();
    for (let i = -256; i < 512; i += 44) {
      const stripeGrad = ctx.createLinearGradient(i, 0, i + 22, 22);
      stripeGrad.addColorStop(0, '#9f1239');
      stripeGrad.addColorStop(0.5, '#e11d48');
      stripeGrad.addColorStop(1, '#881337');
      ctx.fillStyle = stripeGrad;
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 22, 0);
      ctx.lineTo(i + 22 + 256, 256);
      ctx.lineTo(i + 256, 256);
      ctx.closePath();
      ctx.fill();

      // Delicate gold-thread trim between ruby & snow-white bands
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.82)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 256, 256);
      ctx.moveTo(i + 22, 0);
      ctx.lineTo(i + 22 + 256, 256);
      ctx.stroke();
    }
    ctx.restore();

    // Subtle woven tsuka-ito crosshatch shading
    ctx.fillStyle = 'rgba(15, 23, 42, 0.1)';
    for (let y = 0; y < 256; y += 8) {
      ctx.fillRect(0, y, 256, 1.5);
    }
  });

  const bladeColorMap = new THREE.CanvasTexture(bladeCanvas);
  bladeColorMap.wrapS = THREE.RepeatWrapping;
  bladeColorMap.wrapT = THREE.ClampToEdgeWrapping;
  bladeColorMap.colorSpace = THREE.SRGBColorSpace;
  bladeColorMap.anisotropy = aniso;

  const bladeEmissiveMap = new THREE.CanvasTexture(emissiveCanvas);
  bladeEmissiveMap.wrapS = THREE.RepeatWrapping;
  bladeEmissiveMap.wrapT = THREE.ClampToEdgeWrapping;
  bladeEmissiveMap.colorSpace = THREE.SRGBColorSpace;
  bladeEmissiveMap.anisotropy = aniso;

  const candyHiltMap = new THREE.CanvasTexture(hiltCanvas);
  candyHiltMap.wrapS = THREE.RepeatWrapping;
  candyHiltMap.wrapT = THREE.RepeatWrapping;
  candyHiltMap.repeat.set(1.2, 1.5);
  candyHiltMap.colorSpace = THREE.SRGBColorSpace;
  candyHiltMap.anisotropy = aniso;

  return {
    bladeColorMap,
    bladeEmissiveMap,
    candyHiltMap,
    dispose: () => {
      bladeColorMap.dispose();
      bladeEmissiveMap.dispose();
      candyHiltMap.dispose();
    },
  };
}

export interface BuildFrostbiteKatanaOptions {
  includeHands?: boolean;
  gloveMat?: THREE.Material;
  sleeveMat?: THREE.Material;
  maxAnisotropy?: number;
}

export interface FrostbiteKatanaModelResult {
  group: THREE.Group;
  bladePivot: THREE.Group;
  bellPivot: THREE.Group;
  muzzlePos: THREE.Vector3;
  triggerSlash: () => void;
  updateAnimation: (
    dt: number,
    elapsedSec: number,
    animateEffects?: boolean,
    swayInputX?: number,
    swayInputY?: number
  ) => void;
  dispose: () => void;
}

/**
 * Builds the Legendary Christmas "Katana: Frostbite Sovereign" 3D model.
 * Orientation & pivot match `buildSakuraKatana3D` for seamless first-person & studio rendering.
 */
export function buildFrostbiteKatana3D(
  options: BuildFrostbiteKatanaOptions = {}
): FrostbiteKatanaModelResult {
  const { includeHands = false, gloveMat, sleeveMat, maxAnisotropy = 4 } = options;

  const textures = createFrostbiteKatanaTextures(maxAnisotropy);
  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(geo: T): T => {
    ownedGeos.push(geo);
    return geo;
  };
  const trackMat = <T extends THREE.Material>(mat: T): T => {
    ownedMats.push(mat);
    return mat;
  };

  // --- Materials (ZERO PointLights; emissive + toneMapped: false for icy glow) ---
  const crystalBladeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6f8ff,
      map: textures.bladeColorMap,
      emissive: new THREE.Color(0x38bdf8),
      emissiveMap: textures.bladeEmissiveMap,
      emissiveIntensity: 0.95,
      metalness: 0.72,
      roughness: 0.16,
      toneMapped: false,
    })
  );

  const frostEdgeGlowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xbef2ff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    })
  );

  const crystalShardMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 1.05,
      metalness: 0.3,
      roughness: 0.1,
      transparent: true,
      opacity: 0.9,
      toneMapped: false,
    })
  );

  const snowflakeGoldSilverMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf4dca0,
      emissive: new THREE.Color(0x3b2a08),
      emissiveIntensity: 0.28,
      metalness: 0.92,
      roughness: 0.18,
    })
  );

  const frostSilverMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2eef8,
      metalness: 0.9,
      roughness: 0.2,
    })
  );

  const royalGoldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf5c451,
      emissive: new THREE.Color(0x523400),
      emissiveIntensity: 0.26,
      metalness: 0.92,
      roughness: 0.2,
    })
  );

  const candyHiltMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.candyHiltMap,
      roughness: 0.42,
      metalness: 0.16,
    })
  );

  const rubyGemMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: new THREE.Color(0xe11d48),
      emissiveIntensity: 1.15,
      metalness: 0.25,
      roughness: 0.08,
      toneMapped: false,
    })
  );

  const bellCordMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xbe123c,
      roughness: 0.6,
      metalness: 0.1,
    })
  );

  const bellSlitMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x1a0e05,
    })
  );

  const root = new THREE.Group();
  const bladePivot = new THREE.Group();
  bladePivot.position.set(0.02, -0.05, -0.18);
  bladePivot.rotation.set(-0.48, 0.25, 0.32);
  root.add(bladePivot);

  // =========================================================================
  // 1. CURVED CRYSTALLINE KATANA BLADE (AUTHENTIC SORI CURVE)
  // =========================================================================
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0.042, 0.014);
  bladeShape.quadraticCurveTo(0.36, 0.017, 0.685, 0.041);
  bladeShape.lineTo(0.757, 0.036); // razor kissaki tip
  bladeShape.quadraticCurveTo(0.71, 0.013, 0.665, 0.011);
  bladeShape.quadraticCurveTo(0.35, -0.01, 0.042, -0.013);
  bladeShape.closePath();

  const bladeGeo = trackGeo(
    new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.0052,
      bevelEnabled: true,
      bevelThickness: 0.0019,
      bevelSize: 0.0017,
      bevelSegments: 2,
      curveSegments: 22,
    })
  );
  // Rotate so shape.x -> +Y (blade length), shape.y -> +Z (sori curve), extrude.z -> X (thickness)
  bladeGeo.rotateZ(Math.PI / 2);
  bladeGeo.rotateY(-Math.PI / 2);
  bladeGeo.translate(-0.0026, 0, 0);

  // Normalize UVs cleanly along blade length (0..1) so snowflakes map evenly down the blade
  const posAttr = bladeGeo.attributes.position;
  const uvAttr = bladeGeo.attributes.uv;
  if (posAttr && uvAttr) {
    for (let i = 0; i < posAttr.count; i++) {
      const py = posAttr.getY(i);
      const pz = posAttr.getZ(i);
      const u = Math.max(0, Math.min(1, (py - 0.04) / 0.72));
      const v = Math.max(0, Math.min(1, (pz + 0.02) / 0.068));
      uvAttr.setXY(i, u, v);
    }
    uvAttr.needsUpdate = true;
  }

  const bladeMesh = new THREE.Mesh(bladeGeo, crystalBladeMat);
  bladePivot.add(bladeMesh);

  // Sharp glowing silver-blue cutting edge strip (Ha) tracing the sori curve
  const edgeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.045, -0.0142),
    new THREE.Vector3(0, 0.22, -0.0112),
    new THREE.Vector3(0, 0.44, -0.0025),
    new THREE.Vector3(0, 0.65, 0.0118),
    new THREE.Vector3(0, 0.752, 0.0355),
  ]);
  const edgeGlowGeo = trackGeo(new THREE.TubeGeometry(edgeCurve, 26, 0.0026, 6, false));
  const edgeGlowMesh = new THREE.Mesh(edgeGlowGeo, frostEdgeGlowMat);
  bladePivot.add(edgeGlowMesh);

  // Sculpted crystalline frost ridge shards emerging cleanly near the habaki collar
  const shardGeo = trackGeo(new THREE.OctahedronGeometry(0.01, 0));
  const shardSpecs: Array<{ pos: [number, number, number]; rot: [number, number, number]; scale: [number, number, number] }> = [
    { pos: [0.006, 0.072, 0.015], rot: [0.22, 0.15, -0.2], scale: [0.42, 1.8, 0.7] },
    { pos: [-0.006, 0.072, 0.015], rot: [0.22, -0.15, 0.2], scale: [0.42, 1.8, 0.7] },
    { pos: [0, 0.115, 0.017], rot: [0.35, 0, 0], scale: [0.48, 2.0, 0.72] },
    { pos: [0, 0.168, 0.019], rot: [0.4, 0, 0], scale: [0.36, 1.35, 0.55] },
  ];
  for (let i = 0; i < shardSpecs.length; i++) {
    const s = shardSpecs[i];
    const crystal = new THREE.Mesh(shardGeo, crystalShardMat);
    crystal.position.set(s.pos[0], s.pos[1], s.pos[2]);
    crystal.rotation.set(s.rot[0], s.rot[1], s.rot[2]);
    crystal.scale.set(s.scale[0], s.scale[1], s.scale[2]);
    bladePivot.add(crystal);
  }

  // Polished golden Habaki collar + frost-silver Seppa spacer washers
  const habaki = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.0145, 0.034, 0.034)),
    royalGoldMat
  );
  habaki.position.set(0, 0.025, 0);
  bladePivot.add(habaki);

  const seppaGeo = trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.0036, 12));
  const seppaTop = new THREE.Mesh(seppaGeo, frostSilverMat);
  seppaTop.position.set(0, 0.007, 0);
  const seppaBot = new THREE.Mesh(seppaGeo, frostSilverMat);
  seppaBot.position.set(0, -0.007, 0);
  bladePivot.add(seppaTop, seppaBot);

  // =========================================================================
  // 2. SCULPTED 6-POINTED GOLDEN-SILVER SNOWFLAKE TSUBA GUARD
  // =========================================================================
  const tsubaGroup = new THREE.Group();
  tsubaGroup.position.set(0, 0, 0);

  // Openwork inner hexagonal filigree ring (NOT a solid disc!)
  const hexRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.025, 0.0032, 6, 6)),
    frostSilverMat
  );
  hexRing.rotation.x = Math.PI / 2;
  tsubaGroup.add(hexRing);

  const armMainGeo = trackGeo(new THREE.BoxGeometry(0.0064, 0.0056, 0.046));
  const armBranchGeo = trackGeo(new THREE.BoxGeometry(0.0042, 0.0048, 0.0175));
  const armTipGeo = trackGeo(new THREE.OctahedronGeometry(0.0065, 0));

  for (let i = 0; i < 6; i++) {
    const armRoot = new THREE.Group();
    armRoot.rotation.y = (i * Math.PI) / 3;

    const mainArm = new THREE.Mesh(armMainGeo, i % 2 === 0 ? snowflakeGoldSilverMat : frostSilverMat);
    mainArm.position.set(0, 0, 0.028);
    armRoot.add(mainArm);

    // Paired crystalline snowflake V-branches on each arm
    const branchL = new THREE.Mesh(armBranchGeo, snowflakeGoldSilverMat);
    branchL.position.set(-0.0068, 0, 0.036);
    branchL.rotation.y = -0.62;
    const branchR = new THREE.Mesh(armBranchGeo, snowflakeGoldSilverMat);
    branchR.position.set(0.0068, 0, 0.036);
    branchR.rotation.y = 0.62;
    armRoot.add(branchL, branchR);

    // Glowing icy diamond tip at the point of each snowflake arm
    const tip = new THREE.Mesh(armTipGeo, crystalShardMat);
    tip.position.set(0, 0, 0.052);
    tip.scale.set(0.85, 0.62, 1.35);
    armRoot.add(tip);

    tsubaGroup.add(armRoot);
  }

  // Central sculpted ruby-gold collar bezel on top & underside of the snowflake guard
  const tsubaCenterHub = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.013, 0.013, 0.0082, 6)),
    royalGoldMat
  );
  tsubaGroup.add(tsubaCenterHub);

  const tsubaGemGeo = trackGeo(new THREE.OctahedronGeometry(0.0058, 0));
  const tsubaGemFront = new THREE.Mesh(tsubaGemGeo, rubyGemMat);
  tsubaGemFront.position.set(0.014, 0.002, 0);
  tsubaGemFront.scale.set(0.65, 0.75, 1.1);
  const tsubaGemBack = new THREE.Mesh(tsubaGemGeo, rubyGemMat);
  tsubaGemBack.position.set(-0.014, 0.002, 0);
  tsubaGemBack.scale.set(0.65, 0.75, 1.1);
  tsubaGroup.add(tsubaGemFront, tsubaGemBack);

  bladePivot.add(tsubaGroup);

  // =========================================================================
  // 3. RUBY & WHITE CANDY CANE TSUKA HILT + GOLDEN FITTINGS
  // =========================================================================
  const fuchi = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.0155, 0.015, 0.019, 12)),
    royalGoldMat
  );
  fuchi.scale.set(0.76, 1, 1.15);
  fuchi.position.set(0, -0.018, 0);
  bladePivot.add(fuchi);

  const tsuka = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.0142, 0.0132, 0.228, 14)),
    candyHiltMat
  );
  tsuka.scale.set(0.74, 1, 1.15);
  tsuka.position.set(0, -0.138, 0);
  bladePivot.add(tsuka);

  // Golden holiday snowflake-gem menuki ornaments embedded on both sides of the Candy Cane hilt
  const menukiGeo = trackGeo(new THREE.OctahedronGeometry(0.0052, 0));
  for (const side of [-1, 1]) {
    const menuki = new THREE.Mesh(menukiGeo, side > 0 ? royalGoldMat : crystalShardMat);
    menuki.position.set(side * 0.0112, side > 0 ? -0.105 : -0.155, 0);
    menuki.scale.set(0.55, 1.25, 1.1);
    bladePivot.add(menuki);
  }

  // Golden Kashira pommel cap + cord eyelet ring
  const kashira = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.0145, 0.0124, 0.022, 12)),
    royalGoldMat
  );
  kashira.scale.set(0.76, 1, 1.15);
  kashira.position.set(0, -0.258, 0);
  bladePivot.add(kashira);

  const pommelRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.0068, 0.0018, 8, 14)),
    royalGoldMat
  );
  pommelRing.position.set(0, -0.271, 0);
  bladePivot.add(pommelRing);

  // =========================================================================
  // 4. SWINGING GOLDEN CHRISTMAS BELL CHARM AT POMMEL END
  // =========================================================================
  const bellPivot = new THREE.Group();
  bellPivot.position.set(0, -0.273, 0);

  const bellCord = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.0022, 0.0022, 0.026, 6)),
    bellCordMat
  );
  bellCord.position.set(0, -0.013, 0);
  bellPivot.add(bellCord);

  // Small festive crimson ribbon knot above the bell
  const bowL = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.0056, 8, 6)), rubyGemMat);
  bowL.scale.set(1.25, 0.62, 0.72);
  bowL.position.set(-0.0055, -0.024, 0);
  const bowR = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.0056, 8, 6)), rubyGemMat);
  bowR.scale.set(1.25, 0.62, 0.72);
  bowR.position.set(0.0055, -0.024, 0);
  bellPivot.add(bowL, bowR);

  // Sculpted golden sleigh-bell sphere + equatorial band + dark acoustic slit + icy accent bead
  const bellBody = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.0145, 14, 12)),
    royalGoldMat
  );
  bellBody.position.set(0, -0.04, 0);
  bellPivot.add(bellBody);

  const bellRim = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.0148, 0.002, 8, 16)),
    snowflakeGoldSilverMat
  );
  bellRim.rotation.x = Math.PI / 2;
  bellRim.position.set(0, -0.04, 0);
  bellPivot.add(bellRim);

  const bellSlit = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.018, 0.0026, 0.004)),
    bellSlitMat
  );
  bellSlit.position.set(0, -0.052, 0.004);
  bellPivot.add(bellSlit);

  const bellTipSpark = new THREE.Mesh(
    trackGeo(new THREE.OctahedronGeometry(0.0038, 0)),
    crystalShardMat
  );
  bellTipSpark.position.set(0, -0.056, 0);
  bellPivot.add(bellTipSpark);

  bladePivot.add(bellPivot);

  // =========================================================================
  // 5. OPTIONAL FIRST-PERSON TACTICAL HANDS (MATCHING SAKURA KATANA GRIP)
  // =========================================================================
  if (includeHands) {
    const gMat =
      gloveMat ??
      trackMat(new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.72, metalness: 0.12 }));
    const sMat =
      sleeveMat ??
      trackMat(new THREE.MeshStandardMaterial({ color: 0x161b24, roughness: 0.85, metalness: 0.05 }));

    const rightHand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.068, 0.088, 0.072)), gMat);
    rightHand.position.set(0.0, -0.092, 0.0);
    const rightArm = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.046, 0.34, 10)), sMat);
    rightArm.rotation.set(0.65, 0, -0.25);
    rightArm.position.set(0.06, -0.18, 0.15);
    bladePivot.add(rightHand, rightArm);

    const leftHand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.062, 0.08, 0.066)), gMat);
    leftHand.position.set(-0.008, -0.198, 0.008);
    const leftArm = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.036, 0.042, 0.34, 10)), sMat);
    leftArm.rotation.set(0.85, 0, 0.52);
    leftArm.position.set(-0.11, -0.27, 0.16);
    bladePivot.add(leftHand, leftArm);
  }

  // --- Lightweight animation state (zero allocations per frame) ---
  let slashBoost = 0;
  let bellAngleX = 0;
  let bellVelX = 0;
  let bellAngleZ = 0;
  let bellVelZ = 0;

  const triggerSlash = () => {
    slashBoost = 1.0;
    // Dynamic pendulum kick on the golden bell charm when slashing
    bellVelZ += 7.4;
    bellVelX -= 4.2;
  };

  const updateAnimation = (
    dt: number,
    elapsedSec: number,
    animateEffects = true,
    swayInputX = 0,
    swayInputY = 0
  ) => {
    const safeDt = Math.min(0.05, Math.max(0, dt));
    if (slashBoost > 0) {
      slashBoost = Math.max(0, slashBoost - safeDt * 3.1);
    }

    if (!animateEffects) {
      crystalBladeMat.emissiveIntensity = 0.92;
      crystalShardMat.emissiveIntensity = 1.0;
      frostEdgeGlowMat.opacity = 0.92;
      bellPivot.rotation.set(0, 0, 0);
      return;
    }

    // Subtle crystalline frost shimmer along blade snowflakes (0 PointLights)
    const shimmer = 0.5 + 0.5 * Math.sin(elapsedSec * 3.2);
    crystalBladeMat.emissiveIntensity = 0.85 + shimmer * 0.32 + slashBoost * 1.15;
    crystalShardMat.emissiveIntensity = 0.95 + shimmer * 0.4 + slashBoost * 1.2;
    frostEdgeGlowMat.opacity = Math.min(1.0, 0.85 + shimmer * 0.12 + slashBoost * 0.18);

    // Damped spring pendulum physics for the hanging golden bell charm
    const targetZ = Math.max(
      -0.62,
      Math.min(0.62, -swayInputX * 0.95 + Math.sin(elapsedSec * 2.4) * 0.12)
    );
    const targetX = Math.max(
      -0.55,
      Math.min(0.55, swayInputY * 0.8 + Math.cos(elapsedSec * 1.9) * 0.08)
    );
    const stiffness = 36;
    const damping = 5.4;
    bellVelZ += ((targetZ - bellAngleZ) * stiffness - bellVelZ * damping) * safeDt;
    bellVelX += ((targetX - bellAngleX) * stiffness - bellVelX * damping) * safeDt;
    bellAngleZ = Math.max(-0.85, Math.min(0.85, bellAngleZ + bellVelZ * safeDt));
    bellAngleX = Math.max(-0.75, Math.min(0.75, bellAngleX + bellVelX * safeDt));
    bellPivot.rotation.set(bellAngleX, 0, bellAngleZ);
  };

  const dispose = () => {
    for (let i = 0; i < ownedGeos.length; i++) ownedGeos[i].dispose();
    for (let i = 0; i < ownedMats.length; i++) ownedMats[i].dispose();
    textures.dispose();
  };

  return {
    group: root,
    bladePivot,
    bellPivot,
    muzzlePos: new THREE.Vector3(0.05, 0.14, -0.58),
    triggerSlash,
    updateAnimation,
    dispose,
  };
}

// =============================================================================
// OBJECT-POOLED FROST SLASH ARC & FROST SHATTER KILL VFX (0 PointLights, 0 GC)
// =============================================================================

interface PooledFrostParticleSlot {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rotX: number;
  rotY: number;
  rotSpeedX: number;
  rotSpeedY: number;
  life: number;
  maxLife: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  gravity: number;
}

interface PooledFrostArcSlot {
  active: boolean;
  group: THREE.Group;
  outerMat: THREE.MeshBasicMaterial;
  innerMat: THREE.MeshBasicMaterial;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  baseScale: number;
}

interface PooledFreezeFlashSlot {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  baseScale: number;
}

interface PooledIceRingSlot {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  maxRadius: number;
}

interface PendingKatanaShatterSlot {
  active: boolean;
  delayLeft: number;
  pos: THREE.Vector3;
  groundY: number;
  isHeadshot: boolean;
  intensityScale: number;
}

const _fkDummy = new THREE.Object3D();
const _fkColor = new THREE.Color();
const _fkRight = new THREE.Vector3();
const _fkUp = new THREE.Vector3();
const _fkWorldUp = new THREE.Vector3(0, 1, 0);

const FROST_SHARD_PALETTE = [0x38bdf8, 0x7dd3fc, 0x22d3ee, 0xe0f2fe, 0xbae6fd];

export class FrostbiteKatanaVfxPool {
  private readonly scene: THREE.Scene;
  private readonly instanced: THREE.InstancedMesh;
  private readonly shardGeo: THREE.BufferGeometry;
  private readonly shardMat: THREE.MeshBasicMaterial;
  private readonly slots: PooledFrostParticleSlot[] = [];

  private readonly arcOuterGeo: THREE.BufferGeometry;
  private readonly arcInnerGeo: THREE.BufferGeometry;
  private readonly arcs: PooledFrostArcSlot[] = [];

  private readonly freezeShellGeo: THREE.BufferGeometry;
  private readonly freezeShells: PooledFreezeFlashSlot[] = [];

  private readonly iceRingGeo: THREE.BufferGeometry;
  private readonly iceRings: PooledIceRingSlot[] = [];

  private readonly pendingShatters: PendingKatanaShatterSlot[] = [];

  private particleCursor = 0;
  private arcCursor = 0;
  private freezeCursor = 0;
  private ringCursor = 0;
  private pendingCursor = 0;
  private activeParticleCount = 0;

  constructor(scene: THREE.Scene, maxParticles = FROSTBITE_KATANA_MAX_POOLED_PARTICLES) {
    this.scene = scene;
    const cap = Math.max(24, Math.min(FROSTBITE_KATANA_MAX_POOLED_PARTICLES, maxParticles));

    // Shared faceted crystal shard geometry for both slash snow specks & kill shatter shards
    this.shardGeo = new THREE.OctahedronGeometry(0.058, 0);
    this.shardMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });

    this.instanced = new THREE.InstancedMesh(this.shardGeo, this.shardMat, cap);
    this.instanced.frustumCulled = false;
    this.instanced.visible = false;

    _fkDummy.position.set(0, -999, 0);
    _fkDummy.scale.set(0, 0, 0);
    _fkDummy.updateMatrix();

    for (let i = 0; i < cap; i++) {
      this.instanced.setMatrixAt(i, _fkDummy.matrix);
      this.instanced.setColorAt(i, _fkColor.setHex(0x7dd3fc));
      this.slots.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rotX: 0,
        rotY: 0,
        rotSpeedX: 0,
        rotSpeedY: 0,
        life: 0,
        maxLife: 0.45,
        scaleX: 1,
        scaleY: 1,
        scaleZ: 1,
        gravity: 3.6,
      });
    }
    this.instanced.instanceMatrix.needsUpdate = true;
    if (this.instanced.instanceColor) this.instanced.instanceColor.needsUpdate = true;
    this.scene.add(this.instanced);

    // Pooled glowing double-layer icy crescent slash arcs (3 slots)
    this.arcOuterGeo = new THREE.RingGeometry(0.56, 0.96, 20, 1, -Math.PI * 0.44, Math.PI * 0.88);
    this.arcInnerGeo = new THREE.RingGeometry(0.76, 0.95, 20, 1, -Math.PI * 0.38, Math.PI * 0.76);
    for (let i = 0; i < 3; i++) {
      const grp = new THREE.Group();
      grp.visible = false;
      const outerMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const innerMat = new THREE.MeshBasicMaterial({
        color: 0xf0faff,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const outerMesh = new THREE.Mesh(this.arcOuterGeo, outerMat);
      const innerMesh = new THREE.Mesh(this.arcInnerGeo, innerMat);
      innerMesh.position.z = 0.008;
      grp.add(outerMesh, innerMesh);
      this.scene.add(grp);
      this.arcs.push({
        active: false,
        group: grp,
        outerMat,
        innerMat,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.24,
        baseScale: 1,
      });
    }

    // Pooled brief freeze crystal flash shells (3 slots)
    this.freezeShellGeo = new THREE.OctahedronGeometry(0.62, 0);
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0,
        wireframe: false,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(this.freezeShellGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.freezeShells.push({
        active: false,
        mesh,
        mat,
        life: 0,
        maxLife: FROSTBITE_KATANA_FREEZE_PHASE_SEC,
        baseScale: 1,
      });
    }

    // Pooled expanding icy ground rings (4 slots)
    this.iceRingGeo = new THREE.RingGeometry(0.28, 0.5, 24);
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(this.iceRingGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.scene.add(mesh);
      this.iceRings.push({
        active: false,
        mesh,
        mat,
        life: 0,
        maxLife: 0.48,
        maxRadius: 2.3,
      });
    }

    // Pooled pending shatter slots (zero setTimeout allocations)
    for (let i = 0; i < 4; i++) {
      this.pendingShatters.push({
        active: false,
        delayLeft: 0,
        pos: new THREE.Vector3(),
        groundY: 0,
        isHeadshot: false,
        intensityScale: 1,
      });
    }
  }

  private allocParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    maxLife: number,
    sx: number,
    sy: number,
    sz: number,
    gravity: number,
    colorHex: number
  ): void {
    const idx = this.particleCursor % this.slots.length;
    this.particleCursor = (idx + 1) % this.slots.length;
    const slot = this.slots[idx];
    if (!slot.active) {
      slot.active = true;
      this.activeParticleCount++;
    }
    slot.pos.set(x, y, z);
    slot.vel.set(vx, vy, vz);
    slot.rotX = Math.random() * Math.PI * 2;
    slot.rotY = Math.random() * Math.PI * 2;
    slot.rotSpeedX = (Math.random() - 0.5) * 10;
    slot.rotSpeedY = (Math.random() - 0.5) * 10;
    slot.life = maxLife;
    slot.maxLife = maxLife;
    slot.scaleX = sx;
    slot.scaleY = sy;
    slot.scaleZ = sz;
    slot.gravity = gravity;
    this.instanced.setColorAt(idx, _fkColor.setHex(colorHex));
    if (this.instanced.instanceColor) this.instanced.instanceColor.needsUpdate = true;
    this.instanced.visible = true;
  }

  /**
   * Spawns the glowing icy-blue & snow-white crescent Frost Slash Arc + fast-fading snow specks
   * along the swing trajectory.
   */
  public spawnFrostSlashArc(
    origin: THREE.Vector3,
    forward: THREE.Vector3,
    cameraQuat: THREE.Quaternion,
    slashDir = 1,
    intensityScale = 1,
    disabled = false
  ): void {
    if (disabled) return;

    // 1. Pooled glowing icy crescent slash ribbon
    const arcSlot = this.arcs[this.arcCursor % this.arcs.length];
    this.arcCursor = (this.arcCursor + 1) % this.arcs.length;
    arcSlot.group.position.copy(origin).addScaledVector(forward, 1.38);
    arcSlot.group.quaternion.copy(cameraQuat);
    arcSlot.group.rotateX(Math.PI * 0.44);
    arcSlot.group.rotateZ(slashDir * 0.52);
    arcSlot.baseScale = 1.08 * Math.max(0.75, intensityScale);
    arcSlot.group.scale.setScalar(arcSlot.baseScale);
    arcSlot.outerMat.opacity = 0.88;
    arcSlot.innerMat.opacity = 0.96;
    arcSlot.vel.copy(forward).multiplyScalar(2.4);
    arcSlot.life = 0.24;
    arcSlot.maxLife = 0.24;
    arcSlot.active = true;
    arcSlot.group.visible = true;

    // 2. Pooled fine snow & ice crystal trail specks along the crescent sweep
    _fkRight.crossVectors(forward, _fkWorldUp);
    if (_fkRight.lengthSq() < 0.001) _fkRight.set(1, 0, 0);
    else _fkRight.normalize();
    _fkUp.crossVectors(_fkRight, forward).normalize();

    const speckCount = Math.max(6, Math.min(12, Math.round(10 * intensityScale)));
    for (let i = 0; i < speckCount; i++) {
      const t = i / Math.max(1, speckCount - 1) - 0.5;
      const spread = t * 1.18 * slashDir;
      const arcCurveY = Math.cos(t * Math.PI) * 0.24 - 0.08;
      const sx =
        origin.x + forward.x * 1.32 + _fkRight.x * spread + _fkUp.x * arcCurveY;
      const sy =
        origin.y + forward.y * 1.32 + _fkRight.y * spread + _fkUp.y * arcCurveY;
      const sz =
        origin.z + forward.z * 1.32 + _fkRight.z * spread + _fkUp.z * arcCurveY;

      const isSnow = i % 2 === 0;
      const size = isSnow ? 0.34 + Math.random() * 0.24 : 0.45 + Math.random() * 0.35;
      this.allocParticle(
        sx,
        sy,
        sz,
        forward.x * 2.1 + _fkRight.x * spread * 1.35 + (Math.random() - 0.5) * 0.6,
        forward.y * 1.6 + 0.5 + Math.random() * 0.6,
        forward.z * 2.1 + _fkRight.z * spread * 1.35 + (Math.random() - 0.5) * 0.6,
        0.24 + Math.random() * 0.14,
        size * 0.72,
        size * (isSnow ? 0.72 : 1.45),
        size * 0.72,
        1.6,
        isSnow ? 0xf0faff : FROST_SHARD_PALETTE[i % FROST_SHARD_PALETTE.length]
      );
    }
  }

  /**
   * Triggers the Frost Shatter Kill Effect:
   * - Phase 1 (0 -> 0.16s): Brief crystalline freeze shell flash wrapping the defeated enemy.
   * - Phase 2 (+0.16s): Crisp shatter burst of 14-18 icy-blue crystal shards + fine snow mist +
   *   expanding icy frost ring across the ground.
   */
  public spawnFrostShatterKill(
    pos: THREE.Vector3,
    isHeadshot = false,
    intensityScale = 1,
    disabled = false,
    groundY?: number
  ): void {
    if (disabled) return;
    const safeGroundY = typeof groundY === 'number' && Number.isFinite(groundY) ? groundY : pos.y - 1.1;

    // Phase 1: Immediate crystalline freeze shell flash
    const shell = this.freezeShells[this.freezeCursor % this.freezeShells.length];
    this.freezeCursor = (this.freezeCursor + 1) % this.freezeShells.length;
    shell.mesh.position.copy(pos);
    shell.mesh.rotation.set(0.2, Math.random() * Math.PI, 0.15);
    shell.baseScale = (isHeadshot ? 1.12 : 0.98) * Math.max(0.75, intensityScale);
    shell.mesh.scale.set(shell.baseScale * 0.72, shell.baseScale * 1.38, shell.baseScale * 0.72);
    shell.mat.opacity = 0.78;
    shell.life = FROSTBITE_KATANA_FREEZE_PHASE_SEC;
    shell.maxLife = FROSTBITE_KATANA_FREEZE_PHASE_SEC;
    shell.active = true;
    shell.mesh.visible = true;

    // Schedule Phase 2 crisp shatter right as the brief freeze ends
    const pending = this.pendingShatters[this.pendingCursor % this.pendingShatters.length];
    this.pendingCursor = (this.pendingCursor + 1) % this.pendingShatters.length;
    pending.active = true;
    pending.delayLeft = FROSTBITE_KATANA_FREEZE_PHASE_SEC;
    pending.pos.copy(pos);
    pending.groundY = safeGroundY;
    pending.isHeadshot = isHeadshot;
    pending.intensityScale = Math.max(0.7, intensityScale);
  }

  private detonateFrostShatter(slot: PendingKatanaShatterSlot): void {
    // 14-18 icy-blue faceted crystal shards (exact 14-18 budget)
    const shardCount = Math.max(14, Math.min(18, Math.round((slot.isHeadshot ? 18 : 15) * slot.intensityScale)));
    for (let i = 0; i < shardCount; i++) {
      const azimuth = (i / shardCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.32;
      const elev = -0.1 + Math.random() * 0.85;
      const speed = (2.6 + Math.random() * 3.4) * (slot.isHeadshot ? 1.15 : 1.0);
      const sx = 0.62 + Math.random() * 0.45;
      const sy = 1.2 + Math.random() * 0.95;
      this.allocParticle(
        slot.pos.x + (Math.random() - 0.5) * 0.35,
        slot.pos.y + (Math.random() - 0.5) * 0.55,
        slot.pos.z + (Math.random() - 0.5) * 0.35,
        Math.cos(azimuth) * speed,
        1.4 + elev * speed * 0.85,
        Math.sin(azimuth) * speed,
        0.5 + Math.random() * 0.28,
        sx,
        sy,
        sx,
        6.8,
        FROST_SHARD_PALETTE[i % FROST_SHARD_PALETTE.length]
      );
    }

    // Soft snow-dust wisps billowing gently around the shatter
    const dustCount = 8;
    for (let i = 0; i < dustCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 0.8 + Math.random() * 1.4;
      const s = 0.42 + Math.random() * 0.3;
      this.allocParticle(
        slot.pos.x + (Math.random() - 0.5) * 0.45,
        slot.pos.y + (Math.random() - 0.5) * 0.45,
        slot.pos.z + (Math.random() - 0.5) * 0.45,
        Math.cos(a) * sp,
        0.7 + Math.random() * 1.1,
        Math.sin(a) * sp,
        0.55 + Math.random() * 0.25,
        s,
        s,
        s,
        1.4,
        0xf0faff
      );
    }

    // Expanding icy frost ring on the ground
    const ring = this.iceRings[this.ringCursor % this.iceRings.length];
    this.ringCursor = (this.ringCursor + 1) % this.iceRings.length;
    ring.mesh.position.set(slot.pos.x, slot.groundY + 0.06, slot.pos.z);
    ring.mesh.scale.setScalar(0.35);
    ring.mat.opacity = 0.92;
    ring.maxRadius = (slot.isHeadshot ? 2.85 : 2.35) * slot.intensityScale;
    ring.life = 0.46;
    ring.maxLife = 0.46;
    ring.active = true;
    ring.mesh.visible = true;
  }

  public update(dt: number): void {
    const safeDt = Math.min(0.05, Math.max(0, dt));

    // Pending freeze -> shatter timers
    for (let i = 0; i < this.pendingShatters.length; i++) {
      const p = this.pendingShatters[i];
      if (!p.active) continue;
      p.delayLeft -= safeDt;
      if (p.delayLeft <= 0) {
        p.active = false;
        this.detonateFrostShatter(p);
      }
    }

    // Pooled Frost Slash crescent arcs
    for (let i = 0; i < this.arcs.length; i++) {
      const a = this.arcs[i];
      if (!a.active) continue;
      a.life -= safeDt;
      if (a.life <= 0) {
        a.active = false;
        a.group.visible = false;
        continue;
      }
      const ratio = a.life / a.maxLife;
      a.group.position.addScaledVector(a.vel, safeDt);
      a.group.scale.setScalar(a.baseScale * (1.0 + (1.0 - ratio) * 0.32));
      a.outerMat.opacity = ratio * 0.88;
      a.innerMat.opacity = ratio * 0.96;
    }

    // Pooled freeze crystal flash shells
    for (let i = 0; i < this.freezeShells.length; i++) {
      const f = this.freezeShells[i];
      if (!f.active) continue;
      f.life -= safeDt;
      if (f.life <= 0) {
        f.active = false;
        f.mesh.visible = false;
        continue;
      }
      const prog = 1.0 - f.life / f.maxLife;
      const pulse = 1.0 + prog * 0.14;
      f.mesh.scale.set(f.baseScale * 0.72 * pulse, f.baseScale * 1.38 * pulse, f.baseScale * 0.72 * pulse);
      f.mesh.rotation.y += safeDt * 2.2;
      f.mat.opacity = 0.78 * (1.0 - prog * 0.25);
    }

    // Pooled expanding icy ground rings
    for (let i = 0; i < this.iceRings.length; i++) {
      const r = this.iceRings[i];
      if (!r.active) continue;
      r.life -= safeDt;
      if (r.life <= 0) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const prog = 1.0 - r.life / r.maxLife;
      const eased = 1 - Math.pow(1 - prog, 2.4);
      r.mesh.scale.setScalar(0.35 + eased * r.maxRadius);
      r.mat.opacity = (1 - prog) * 0.9;
    }

    // Pooled instanced crystal shards & snow specks
    if (this.activeParticleCount > 0) {
      let remaining = 0;
      for (let i = 0; i < this.slots.length; i++) {
        const s = this.slots[i];
        if (!s.active) continue;
        s.life -= safeDt;
        if (s.life <= 0) {
          s.active = false;
          _fkDummy.position.set(0, -999, 0);
          _fkDummy.scale.set(0, 0, 0);
          _fkDummy.updateMatrix();
          this.instanced.setMatrixAt(i, _fkDummy.matrix);
          continue;
        }
        remaining++;
        s.vel.y -= s.gravity * safeDt;
        s.pos.addScaledVector(s.vel, safeDt);
        s.rotX += s.rotSpeedX * safeDt;
        s.rotY += s.rotSpeedY * safeDt;

        const fade = Math.min(1, (s.life / s.maxLife) * 1.35);
        _fkDummy.position.copy(s.pos);
        _fkDummy.rotation.set(s.rotX, s.rotY, 0);
        _fkDummy.scale.set(s.scaleX * fade, s.scaleY * fade, s.scaleZ * fade);
        _fkDummy.updateMatrix();
        this.instanced.setMatrixAt(i, _fkDummy.matrix);
      }
      this.activeParticleCount = remaining;
      this.instanced.instanceMatrix.needsUpdate = true;
      this.instanced.visible = remaining > 0;
    }
  }

  public getActiveParticleCount(): number {
    return this.activeParticleCount;
  }

  public clear(): void {
    _fkDummy.position.set(0, -999, 0);
    _fkDummy.scale.set(0, 0, 0);
    _fkDummy.updateMatrix();
    for (let i = 0; i < this.slots.length; i++) {
      this.slots[i].active = false;
      this.instanced.setMatrixAt(i, _fkDummy.matrix);
    }
    this.activeParticleCount = 0;
    this.instanced.instanceMatrix.needsUpdate = true;
    this.instanced.visible = false;

    for (let i = 0; i < this.arcs.length; i++) {
      this.arcs[i].active = false;
      this.arcs[i].group.visible = false;
    }
    for (let i = 0; i < this.freezeShells.length; i++) {
      this.freezeShells[i].active = false;
      this.freezeShells[i].mesh.visible = false;
    }
    for (let i = 0; i < this.iceRings.length; i++) {
      this.iceRings[i].active = false;
      this.iceRings[i].mesh.visible = false;
    }
    for (let i = 0; i < this.pendingShatters.length; i++) {
      this.pendingShatters[i].active = false;
    }
  }

  public dispose(): void {
    this.scene.remove(this.instanced);
    this.shardGeo.dispose();
    this.shardMat.dispose();
    for (let i = 0; i < this.arcs.length; i++) {
      this.scene.remove(this.arcs[i].group);
      this.arcs[i].outerMat.dispose();
      this.arcs[i].innerMat.dispose();
    }
    this.arcOuterGeo.dispose();
    this.arcInnerGeo.dispose();
    for (let i = 0; i < this.freezeShells.length; i++) {
      this.scene.remove(this.freezeShells[i].mesh);
      this.freezeShells[i].mat.dispose();
    }
    this.freezeShellGeo.dispose();
    for (let i = 0; i < this.iceRings.length; i++) {
      this.scene.remove(this.iceRings[i].mesh);
      this.iceRings[i].mat.dispose();
    }
    this.iceRingGeo.dispose();
  }
}
