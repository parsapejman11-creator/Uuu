/**
 * Procedural 3D Legendary Christmas AWM .338 "AWM: Frostbite Sovereign" + Object-Pooled Frost Shatter VFX
 * - Zero external textures/assets (100% procedural CanvasTextures cached via getCachedProceduralCanvas).
 * - Crystal ice-blue, snow-white ceramic, and silver-titanium chassis (metalness: 0.85, roughness: 0.2).
 * - Low-poly 3D translucent ice shards protruding from barrel, shroud, stock & magazine.
 * - Glowing icy-turquoise core chamber + swaying 3D icy snowflake weapon charm (charmPivot).
 * - Compact Titanium-Silver Open Chip Holographic Optic (clear unobstructed target window).
 * - Zero PointLights anywhere (uses emissive + toneMapped: false for 60fps mobile stability).
 * - Strict Object Pooling for muzzle frost sparks, linear fast-fading icy bullet tracers,
 *   and 14–18 shattering blue ice crystal fragments + snow mist on kill.
 */

import * as THREE from 'three';
import { buildSculptedTacticalHands } from './weaponModels3d';
import { getCachedProceduralCanvas } from './sharedPreviewRenderer';

export const FROSTBITE_MAX_POOLED_PARTICLES = 64;
export const FROSTBITE_MAX_POOLED_TRACERS = 6;
export const FROSTBITE_MUZZLE_POS: readonly [number, number, number] = [0, 0.036, -0.76];
export const FROSTBITE_OPTIC_CENTER_Y = 0.098;

export interface FrostbiteTextureSet {
  albedoMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveVeinMap: THREE.CanvasTexture;
  chipGlassMap: THREE.CanvasTexture;
  dispose: () => void;
}

export interface FrostbiteAwmBuildResult {
  group: THREE.Group;
  mag: THREE.Group;
  bolt: THREE.Object3D;
  charmPivot: THREE.Group;
  opticGroup: THREE.Group;
  muzzlePos: THREE.Vector3;
  emissiveMats: THREE.MeshStandardMaterial[];
  veinTexture: THREE.CanvasTexture;
  iceShardCount: number;
  setOpticVisible: (visible: boolean) => void;
  triggerShotPulse: () => void;
  updateAnimation: (
    dt: number,
    elapsedSec: number,
    animateEnergy: boolean,
    swayInputX?: number,
    swayInputY?: number
  ) => void;
  dispose: () => void;
}

/**
 * Generates cached procedural CanvasTextures for AWM: Frostbite Sovereign:
 * 1. Crystal Ice-Blue + Snow-White Ceramic + Silver Titanium chassis panels
 * 2. Linear Roughness Contrast Map (titanium silver 0.2, ice glaze 0.22, snow ceramic 0.36)
 * 3. Glowing Icy Turquoise Frost-Vein Emissive Map (flows along receiver & barrel)
 * 4. Open Chip-Optic Faint Translucent Cyan-Blue Reticle Glass Map
 */
export function createFrostbiteAwmTextures(maxAnisotropy = 4): FrostbiteTextureSet {
  const safeAniso = Math.min(8, Math.max(1, maxAnisotropy));

  // 1. Albedo: Glacial Ice Blue, Snow White, and Silver-Titanium seam architecture
  const albedoCanvas = getCachedProceduralCanvas('frostbite-awm-albedo-512x256', 512, 256, (ctx) => {
    const iceBg = ctx.createLinearGradient(0, 0, 512, 256);
    iceBg.addColorStop(0, '#0f3458');
    iceBg.addColorStop(0.42, '#1d5b8a');
    iceBg.addColorStop(0.76, '#14426d');
    iceBg.addColorStop(1, '#0b2644');
    ctx.fillStyle = iceBg;
    ctx.fillRect(0, 0, 512, 256);

    // Subtle crystalline frost shimmer micro-facets
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.12)';
    ctx.lineWidth = 1.2;
    for (let x = -40; x < 540; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 72, 128);
      ctx.lineTo(x + 12, 256);
      ctx.stroke();
    }

    // Crisp Snow-White upper & lower angular armor plates
    const snowGrad = ctx.createLinearGradient(0, 0, 512, 256);
    snowGrad.addColorStop(0, '#eef7ff');
    snowGrad.addColorStop(0.5, '#f8fbff');
    snowGrad.addColorStop(1, '#dcebf8');
    ctx.fillStyle = snowGrad;

    ctx.beginPath();
    ctx.moveTo(16, 14);
    ctx.lineTo(222, 14);
    ctx.lineTo(248, 86);
    ctx.lineTo(36, 86);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(276, 14);
    ctx.lineTo(494, 14);
    ctx.lineTo(476, 92);
    ctx.lineTo(298, 92);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(32, 172);
    ctx.lineTo(244, 172);
    ctx.lineTo(220, 240);
    ctx.lineTo(14, 240);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(282, 168);
    ctx.lineTo(496, 168);
    ctx.lineTo(480, 240);
    ctx.lineTo(264, 240);
    ctx.closePath();
    ctx.fill();

    // Brushed Silver-Titanium structural panel seams
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(8, 8, 496, 240);

    // Recessed glowing icy-turquoise spine line
    const veinGrad = ctx.createLinearGradient(0, 114, 512, 142);
    veinGrad.addColorStop(0, 'rgba(56, 189, 248, 0.55)');
    veinGrad.addColorStop(0.5, 'rgba(165, 243, 252, 0.72)');
    veinGrad.addColorStop(1, 'rgba(56, 189, 248, 0.55)');
    ctx.strokeStyle = veinGrad;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(0, 128);
    ctx.lineTo(512, 128);
    ctx.stroke();
  });

  const albedoMap = new THREE.CanvasTexture(albedoCanvas);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.wrapS = THREE.RepeatWrapping;
  albedoMap.wrapT = THREE.RepeatWrapping;
  albedoMap.anisotropy = safeAniso;

  // 2. Roughness contrast map
  const roughCanvas = getCachedProceduralCanvas('frostbite-awm-rough-512x256', 512, 256, (rctx) => {
    rctx.fillStyle = '#383838'; // ~0.22 glossy glacier ice finish
    rctx.fillRect(0, 0, 512, 256);
    rctx.fillStyle = '#5c5c5c'; // ~0.36 satin snow-white armor plates
    rctx.fillRect(24, 14, 218, 72);
    rctx.fillRect(280, 14, 210, 78);
    rctx.fillRect(20, 172, 220, 68);
    rctx.fillRect(268, 168, 224, 72);
    rctx.fillStyle = '#242424'; // ~0.14 mirrored frost vein channel
    rctx.fillRect(0, 118, 512, 20);
  });
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;

  // 3. Seamless glowing turquoise-ice frost veins (UV scroll + shot reactive pulse)
  const emCanvas = getCachedProceduralCanvas('frostbite-awm-emissive-512x256', 512, 256, (ectx) => {
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, 512, 256);

    const drawFrostVein = (
      baseY: number,
      amp: number,
      cycles: number,
      phase: number,
      outer: string,
      core: string,
      outerW: number,
      coreW: number
    ) => {
      ectx.lineCap = 'round';
      ectx.lineJoin = 'round';
      ectx.strokeStyle = outer;
      ectx.lineWidth = outerW;
      ectx.beginPath();
      for (let x = 0; x <= 512; x += 8) {
        const u = (x / 512) * Math.PI * 2 * cycles + phase;
        const y = baseY + Math.sin(u) * amp + Math.cos(u * 2.1) * (amp * 0.28);
        if (x === 0) ectx.moveTo(x, y);
        else ectx.lineTo(x, y);
      }
      ectx.stroke();

      ectx.strokeStyle = core;
      ectx.lineWidth = coreW;
      ectx.beginPath();
      for (let x = 0; x <= 512; x += 8) {
        const u = (x / 512) * Math.PI * 2 * cycles + phase;
        const y = baseY + Math.sin(u) * amp + Math.cos(u * 2.1) * (amp * 0.28);
        if (x === 0) ectx.moveTo(x, y);
        else ectx.lineTo(x, y);
      }
      ectx.stroke();
    };

    drawFrostVein(96, 10, 2, 0.2, '#0284c7', '#7dd3fc', 8, 2.4);
    drawFrostVein(128, 13, 3, 1.4, '#0ea5e9', '#e0f2fe', 10, 3.2);
    drawFrostVein(160, 10, 2, 2.8, '#0369a1', '#67e8f9', 7.5, 2.2);

    // Crisp crystalline frost spark nodes
    for (let i = 0; i < 10; i++) {
      const px = ((i * 94 + 28) % 476) + 18;
      const py = 104 + ((i * 31) % 48);
      const rg = ectx.createRadialGradient(px, py, 0, px, py, 12);
      rg.addColorStop(0, 'rgba(224, 242, 254, 0.95)');
      rg.addColorStop(0.5, 'rgba(56, 189, 248, 0.55)');
      rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ectx.fillStyle = rg;
      ectx.fillRect(px - 13, py - 13, 26, 26);
    }
  });
  const emissiveVeinMap = new THREE.CanvasTexture(emCanvas);
  emissiveVeinMap.colorSpace = THREE.SRGBColorSpace;
  emissiveVeinMap.wrapS = THREE.RepeatWrapping;
  emissiveVeinMap.wrapT = THREE.RepeatWrapping;
  emissiveVeinMap.anisotropy = safeAniso;

  // 4. Open Chip Holographic Optic Glass Reticle Texture (clean ultra-clear glass + glowing icy dot)
  const chipCanvas = getCachedProceduralCanvas('frostbite-chip-glass-128x128', 128, 128, (lctx) => {
    lctx.clearRect(0, 0, 128, 128);
    const tint = lctx.createRadialGradient(64, 64, 6, 64, 64, 64);
    tint.addColorStop(0, 'rgba(186, 230, 253, 0.14)');
    tint.addColorStop(0.68, 'rgba(56, 189, 248, 0.18)');
    tint.addColorStop(1, 'rgba(14, 165, 233, 0.34)');
    lctx.fillStyle = tint;
    lctx.fillRect(0, 0, 128, 128);

    // Delicate open holographic crosshair ticks + crisp luminous icy-cyan center dot
    lctx.strokeStyle = 'rgba(186, 230, 253, 0.85)';
    lctx.lineWidth = 2.0;
    lctx.lineCap = 'round';
    lctx.beginPath();
    lctx.moveTo(22, 64);
    lctx.lineTo(48, 64);
    lctx.moveTo(80, 64);
    lctx.lineTo(106, 64);
    lctx.moveTo(64, 22);
    lctx.lineTo(64, 48);
    lctx.moveTo(64, 80);
    lctx.lineTo(64, 106);
    lctx.stroke();

    // Inner crystal diamond brackets around center dot
    lctx.strokeStyle = 'rgba(103, 232, 249, 0.72)';
    lctx.lineWidth = 1.6;
    lctx.beginPath();
    lctx.moveTo(64, 44);
    lctx.lineTo(84, 64);
    lctx.lineTo(64, 84);
    lctx.lineTo(44, 64);
    lctx.closePath();
    lctx.stroke();

    lctx.fillStyle = '#e0f2fe';
    lctx.beginPath();
    lctx.arc(64, 64, 3.6, 0, Math.PI * 2);
    lctx.fill();
  });
  const chipGlassMap = new THREE.CanvasTexture(chipCanvas);
  chipGlassMap.colorSpace = THREE.SRGBColorSpace;

  return {
    albedoMap,
    roughnessMap,
    emissiveVeinMap,
    chipGlassMap,
    dispose: () => {
      albedoMap.dispose();
      roughnessMap.dispose();
      emissiveVeinMap.dispose();
      chipGlassMap.dispose();
    },
  };
}

/**
 * Builds the 3D Legendary Christmas AWM .338 "AWM: Frostbite Sovereign".
 * Maintains exact AWM muzzlePos (0, 0.036, -0.76) & hand alignment for zero gameplay/spread changes.
 */
export function buildFrostbiteSovereignAWM(options: {
  includeHands: boolean;
  gloveMat?: THREE.Material;
  sleeveMat?: THREE.Material;
  maxAnisotropy?: number;
}): FrostbiteAwmBuildResult {
  const textures = createFrostbiteAwmTextures(options.maxAnisotropy ?? 4);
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

  // Glacial Crystal Ice-Blue + Snow-White Chassis with Luminous Turquoise Veins
  const frostChassisMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.albedoMap,
      roughnessMap: textures.roughnessMap,
      roughness: 0.34,
      metalness: 0.38,
      emissive: new THREE.Color(0x38bdf8),
      emissiveMap: textures.emissiveVeinMap,
      emissiveIntensity: 0.95,
    })
  );

  // Satin Snow-White Armor Cowling & Thumbhole Stock Trim
  const snowCeramicMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf1f7fd,
      roughness: 0.34,
      metalness: 0.16,
    })
  );

  // Silver-Titanium Precision Alloy (exact spec: metalness 0.85, roughness 0.2)
  const silverTitaniumMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd6e3f0,
      metalness: 0.85,
      roughness: 0.2,
      emissive: new THREE.Color(0x0c243c),
      emissiveIntensity: 0.2,
    })
  );

  // Deep Glacier Steel (barrel, bipod mount, recessed grip core)
  const glacierSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x163859,
      metalness: 0.72,
      roughness: 0.28,
    })
  );

  // Translucent Jagged 3D Ice Crystal Shards (toneMapped: false glow edges, ZERO PointLights)
  const iceShardMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      roughness: 0.12,
      metalness: 0.15,
      transparent: true,
      opacity: 0.84,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 0.85,
      flatShading: true,
    })
  );

  const frostRimShardMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.92,
      toneMapped: false,
    })
  );

  // Glowing Turquoise-Ice Energy Core & Vein Strips
  const veinStripMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0c2a44,
      roughness: 0.2,
      metalness: 0.2,
      emissive: new THREE.Color(0x67e8f9),
      emissiveMap: textures.emissiveVeinMap,
      emissiveIntensity: 1.7,
    })
  );

  const energyCoreMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x075985,
      roughness: 0.14,
      metalness: 0.2,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 1.9,
    })
  );

  const coreGemBasicMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xbaf2ff,
      toneMapped: false,
    })
  );

  // Open Chip Holographic Optic Glass
  const chipGlassMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: textures.chipGlassMap,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    })
  );

  const g = new THREE.Group();

  // =========================================================================
  // 1. PRIMARY FROST CHASSIS, SNOW-WHITE SHROUD & SILVER TITANIUM ACCENTS
  // =========================================================================
  const chassis = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.056, 0.066, 0.365)),
    frostChassisMat
  );
  g.add(chassis);

  const upperRec = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.05, 0.036, 0.29)),
    snowCeramicMat
  );
  upperRec.position.set(0, 0.044, -0.01);
  g.add(upperRec);

  const sideVeinGeo = trackGeo(new THREE.BoxGeometry(0.0046, 0.0082, 0.342));
  const sideVeinL = new THREE.Mesh(sideVeinGeo, veinStripMat);
  sideVeinL.position.set(-0.0295, 0.015, -0.01);
  const sideVeinR = new THREE.Mesh(sideVeinGeo, veinStripMat);
  sideVeinR.position.set(0.0295, 0.015, -0.01);
  g.add(sideVeinL, sideVeinR);

  // =========================================================================
  // 2. GLOWING ICY ENERGY CORE CHAMBER NEAR BOLT/RECEIVER
  // =========================================================================
  const coreHousing = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.017, 0.017, 0.062, 12)),
    silverTitaniumMat
  );
  coreHousing.rotation.z = Math.PI / 2;
  coreHousing.position.set(0, 0.016, -0.085);
  g.add(coreHousing);

  const iceCoreMesh = new THREE.Mesh(
    trackGeo(new THREE.OctahedronGeometry(0.0155, 0)),
    energyCoreMat
  );
  iceCoreMesh.scale.set(2.15, 0.94, 0.94);
  iceCoreMesh.position.set(0, 0.016, -0.085);
  g.add(iceCoreMesh);

  const coreRingGeo = trackGeo(new THREE.TorusGeometry(0.0188, 0.0032, 8, 16));
  const coreRingL = new THREE.Mesh(coreRingGeo, silverTitaniumMat);
  coreRingL.rotation.y = Math.PI / 2;
  coreRingL.position.set(-0.031, 0.016, -0.085);
  const coreRingR = new THREE.Mesh(coreRingGeo, silverTitaniumMat);
  coreRingR.rotation.y = Math.PI / 2;
  coreRingR.position.set(0.031, 0.016, -0.085);
  g.add(coreRingL, coreRingR);

  // Articulated Silver-Titanium Bolt Handle with Glowing Crystal Knob
  const boltGroup = new THREE.Group();
  boltGroup.position.set(0, 0.036, 0.05);
  const boltShaft = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.0048, 0.0048, 0.052, 8)),
    silverTitaniumMat
  );
  boltShaft.rotation.z = -Math.PI / 2.4;
  boltShaft.position.set(0.038, 0, 0);
  const boltKnob = new THREE.Mesh(
    trackGeo(new THREE.OctahedronGeometry(0.0118, 0)),
    iceShardMat
  );
  boltKnob.position.set(0.057, -0.012, 0);
  const boltCoreDot = new THREE.Mesh(
    trackGeo(new THREE.OctahedronGeometry(0.0055, 0)),
    coreGemBasicMat
  );
  boltCoreDot.position.set(0.057, -0.012, 0);
  boltGroup.add(boltShaft, boltKnob, boltCoreDot);
  g.add(boltGroup);

  // =========================================================================
  // 3. SWAYING 3D HANGING ICE-CRYSTAL SNOWFLAKE WEAPON CHARM (charmPivot)
  // =========================================================================
  const charmAnchor = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.0065, 0.0018, 6, 12)),
    silverTitaniumMat
  );
  charmAnchor.position.set(-0.033, 0.012, 0.072);
  charmAnchor.rotation.y = Math.PI / 2;
  g.add(charmAnchor);

  const charmPivot = new THREE.Group();
  charmPivot.position.set(-0.038, 0.009, 0.072);

  const charmChain = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.0014, 0.0014, 0.013, 6)),
    silverTitaniumMat
  );
  charmChain.position.set(0, -0.0065, 0);

  const snowflakeCharmGroup = new THREE.Group();
  snowflakeCharmGroup.position.set(0, -0.022, 0);
  const armGeo = trackGeo(new THREE.BoxGeometry(0.0028, 0.024, 0.0028));
  for (let i = 0; i < 3; i++) {
    const arm = new THREE.Mesh(armGeo, iceShardMat);
    arm.rotation.z = (i * Math.PI) / 3;
    snowflakeCharmGroup.add(arm);
  }
  const charmCenterGem = new THREE.Mesh(
    trackGeo(new THREE.OctahedronGeometry(0.0052, 0)),
    coreGemBasicMat
  );
  charmCenterGem.scale.set(1.0, 1.0, 0.6);
  snowflakeCharmGroup.add(charmCenterGem);

  charmPivot.add(charmChain, snowflakeCharmGroup);
  g.add(charmPivot);

  // =========================================================================
  // 4. THUMBHOLE STOCK, SNOW CHEEK REST & ICY GRIP
  // =========================================================================
  const stockMain = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.048, 0.088, 0.255)),
    frostChassisMat
  );
  stockMain.position.set(0, -0.016, 0.28);
  const stockSnowCap = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.052, 0.026, 0.224)),
    snowCeramicMat
  );
  stockSnowCap.position.set(0, 0.022, 0.272);
  const cheekRest = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.05, 0.024, 0.135)),
    silverTitaniumMat
  );
  cheekRest.position.set(0, 0.042, 0.26);
  const buttpad = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.05, 0.094, 0.02)),
    glacierSteelMat
  );
  buttpad.position.set(0, -0.018, 0.41);
  const grip = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.038, 0.098, 0.048)),
    glacierSteelMat
  );
  grip.position.set(0, -0.072, 0.12);
  grip.rotation.x = -0.24;
  const gripTrim = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.041, 0.011, 0.05)),
    snowCeramicMat
  );
  gripTrim.position.set(0, -0.114, 0.13);
  gripTrim.rotation.x = -0.24;
  g.add(stockMain, stockSnowCap, cheekRest, buttpad, grip, gripTrim);

  // =========================================================================
  // 5. HEAVY FLUTED SILVER-GLACIER BARREL, SHROUD & FROSTED MUZZLE BRAKE
  // =========================================================================
  const barrel = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.0125, 0.0155, 0.56, 12)),
    silverTitaniumMat
  );
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.036, -0.42);
  g.add(barrel);

  const shroudTop = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.042, 0.012, 0.32)),
    snowCeramicMat
  );
  shroudTop.position.set(0, 0.056, -0.34);
  const shroudBot = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.038, 0.014, 0.34)),
    glacierSteelMat
  );
  shroudBot.position.set(0, 0.014, -0.35);
  const barrelVeinL = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.005, 0.006, 0.36)),
    veinStripMat
  );
  barrelVeinL.position.set(-0.02, 0.036, -0.38);
  const barrelVeinR = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.005, 0.006, 0.36)),
    veinStripMat
  );
  barrelVeinR.position.set(0.02, 0.036, -0.38);
  g.add(shroudTop, shroudBot, barrelVeinL, barrelVeinR);

  // Muzzle brake preserving exact muzzlePos (0, 0.036, -0.76)
  const muzzleBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.036, 0.03, 0.078)),
    silverTitaniumMat
  );
  muzzleBody.position.set(0, 0.036, -0.72);
  const muzzleFinTop = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.04, 0.007, 0.07)),
    snowCeramicMat
  );
  muzzleFinTop.position.set(0, 0.052, -0.72);
  const muzzleFinBot = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.04, 0.007, 0.07)),
    snowCeramicMat
  );
  muzzleFinBot.position.set(0, 0.02, -0.72);
  const muzzleIceCollar = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.041, 0.012, 0.018)),
    energyCoreMat
  );
  muzzleIceCollar.position.set(0, 0.036, -0.705);
  g.add(muzzleBody, muzzleFinTop, muzzleFinBot, muzzleIceCollar);

  // Folded Silver Titanium Bipod
  const bipodMount = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.042, 0.022, 0.045)),
    glacierSteelMat
  );
  bipodMount.position.set(0, -0.032, -0.24);
  const legGeo = trackGeo(new THREE.CylinderGeometry(0.0055, 0.0055, 0.17, 6));
  const legL = new THREE.Mesh(legGeo, silverTitaniumMat);
  legL.rotation.x = Math.PI / 2;
  legL.position.set(-0.024, -0.046, -0.32);
  const legR = new THREE.Mesh(legGeo, silverTitaniumMat);
  legR.rotation.x = Math.PI / 2;
  legR.position.set(0.024, -0.046, -0.32);
  g.add(bipodMount, legL, legR);

  // =========================================================================
  // 6. LOW-POLY 3D PROTRUDING ICE CRYSTAL SHARDS ON BARREL & STOCK
  // =========================================================================
  const shardSpikeGeo = trackGeo(new THREE.ConeGeometry(0.011, 0.052, 5));
  const shardSpecs: Array<{
    pos: [number, number, number];
    rot: [number, number, number];
    scale: [number, number, number];
  }> = [
    // Barrel shroud jagged ice crown shards (angled aggressively forward/upward, clear of sightline)
    { pos: [-0.021, 0.06, -0.23], rot: [-0.72, 0.24, 0.45], scale: [0.85, 1.05, 0.85] },
    { pos: [0.021, 0.06, -0.25], rot: [-0.7, -0.24, -0.45], scale: [0.85, 1.0, 0.85] },
    { pos: [-0.022, 0.054, -0.39], rot: [-0.95, 0.35, 0.6], scale: [0.95, 1.25, 0.95] },
    { pos: [0.022, 0.054, -0.42], rot: [-0.95, -0.35, -0.6], scale: [0.95, 1.15, 0.95] },
    { pos: [-0.019, 0.044, -0.66], rot: [-1.15, 0.32, 0.55], scale: [0.72, 0.9, 0.72] },
    { pos: [0.019, 0.044, -0.66], rot: [-1.15, -0.32, -0.55], scale: [0.72, 0.9, 0.72] },
    // Stock & cheek crystal clusters
    { pos: [-0.023, 0.036, 0.25], rot: [0.68, 0.25, 0.48], scale: [0.9, 1.15, 0.9] },
    { pos: [0.023, 0.036, 0.28], rot: [0.72, -0.25, -0.48], scale: [0.85, 1.05, 0.85] },
    { pos: [0, 0.012, 0.38], rot: [1.18, 0, 0], scale: [1.0, 1.2, 1.0] },
  ];

  const iceShardMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < shardSpecs.length; i++) {
    const sp = shardSpecs[i];
    const shard = new THREE.Mesh(shardSpikeGeo, i % 3 === 0 ? frostRimShardMat : iceShardMat);
    shard.position.set(sp.pos[0], sp.pos[1], sp.pos[2]);
    shard.rotation.set(sp.rot[0], sp.rot[1], sp.rot[2]);
    shard.scale.set(sp.scale[0], sp.scale[1], sp.scale[2]);
    g.add(shard);
    iceShardMeshes.push(shard);
  }

  // =========================================================================
  // 7. DEDICATED OPEN CHIP-STYLE HOLOGRAPHIC OPTIC (Silver & Frost Titanium)
  //    Clean open panoramic top profile — no bulky enclosed cylinder tube!
  // =========================================================================
  const scopeRail = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.032, 0.011, 0.21)),
    silverTitaniumMat
  );
  scopeRail.position.set(0, 0.0655, -0.02);
  g.add(scopeRail);

  const opticGroup = new THREE.Group();
  const opticBase = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.044, 0.014, 0.072)),
    silverTitaniumMat
  );
  opticBase.position.set(0, 0.076, -0.025);
  const opticSnowPlate = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.046, 0.005, 0.066)),
    snowCeramicMat
  );
  opticSnowPlate.position.set(0, 0.071, -0.025);

  // Side open holographic wing struts (panoramic open-top frame)
  const wingGeo = trackGeo(new THREE.BoxGeometry(0.0048, 0.04, 0.042));
  const wingL = new THREE.Mesh(wingGeo, silverTitaniumMat);
  wingL.position.set(-0.0215, 0.097, -0.025);
  wingL.rotation.z = -0.11;
  const wingR = new THREE.Mesh(wingGeo, silverTitaniumMat);
  wingR.position.set(0.0215, 0.097, -0.025);
  wingR.rotation.z = 0.11;

  // Thin open upper corner bevel tabs (open gap in the top middle so view stays panoramic)
  const browTabGeo = trackGeo(new THREE.BoxGeometry(0.011, 0.0042, 0.034));
  const browL = new THREE.Mesh(browTabGeo, frostRimShardMat);
  browL.position.set(-0.0155, 0.118, -0.025);
  const browR = new THREE.Mesh(browTabGeo, frostRimShardMat);
  browR.position.set(0.0155, 0.118, -0.025);

  // Subtle icy-blue crystal holographic glass lens pane inside the open chip housing
  const chipGlassPane = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.038, 0.036)),
    chipGlassMat
  );
  chipGlassPane.position.set(0, FROSTBITE_OPTIC_CENTER_Y, -0.026);

  // Glowing side accent LED bars on chip housing
  const opticGlowBarGeo = trackGeo(new THREE.BoxGeometry(0.0028, 0.005, 0.036));
  const opticGlowL = new THREE.Mesh(opticGlowBarGeo, energyCoreMat);
  opticGlowL.position.set(-0.0245, 0.088, -0.025);
  const opticGlowR = new THREE.Mesh(opticGlowBarGeo, energyCoreMat);
  opticGlowR.position.set(0.0245, 0.088, -0.025);

  opticGroup.add(
    opticBase,
    opticSnowPlate,
    wingL,
    wingR,
    browL,
    browR,
    chipGlassPane,
    opticGlowL,
    opticGlowR
  );
  g.add(opticGroup);

  // =========================================================================
  // 8. .338 FROSTED BOX MAGAZINE WITH ICE SHARD BASEPLATE
  // =========================================================================
  const magGroup = new THREE.Group();
  const boxMag = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.038, 0.095, 0.086)),
    glacierSteelMat
  );
  boxMag.position.set(0, -0.068, -0.02);
  const magVein = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.04, 0.06, 0.013)),
    veinStripMat
  );
  magVein.position.set(0, -0.066, -0.02);
  const magSnowBase = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.042, 0.012, 0.09)),
    snowCeramicMat
  );
  magSnowBase.position.set(0, -0.114, -0.02);
  const magIceTooth = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.0085, 0.028, 4)),
    iceShardMat
  );
  magIceTooth.rotation.x = Math.PI * 0.88;
  magIceTooth.position.set(0, -0.124, -0.056);
  magGroup.add(boxMag, magVein, magSnowBase, magIceTooth);
  g.add(magGroup);

  // Optional First-Person Sculpted Tactical Hands & Sleeves
  if (options.includeHands) {
    const gMat = options.gloveMat ?? snowCeramicMat;
    const sMat = options.sleeveMat ?? glacierSteelMat;
    g.add(
      buildSculptedTacticalHands(trackGeo, gMat, sMat, silverTitaniumMat, {
        rightPos: [0.006, -0.072, 0.12],
        leftPos: [-0.01, -0.028, -0.18],
      })
    );
  }

  let shotPulse = 0;
  let charmAngleZ = 0;
  let charmVelZ = 0;
  let charmAngleX = 0;
  let charmVelX = 0;

  const _coreBlue = new THREE.Color(0x38bdf8);
  const _coreIceWhite = new THREE.Color(0xe0f2fe);
  const _coreMix = new THREE.Color();

  const triggerShotPulse = () => {
    shotPulse = 1.0;
    charmVelX += 3.5;
    charmVelZ -= 1.4;
  };

  const setOpticVisible = (visible: boolean) => {
    opticGroup.visible = visible;
  };

  const updateAnimation = (
    dt: number,
    elapsedSec: number,
    animateEnergy: boolean,
    swayInputX = 0,
    swayInputY = 0
  ) => {
    const clampedDt = Math.min(0.05, Math.max(0, dt));
    if (shotPulse > 0) {
      shotPulse = Math.max(0, shotPulse - clampedDt * 4.2);
    }

    if (!animateEnergy) {
      energyCoreMat.emissiveIntensity = 1.65;
      veinStripMat.emissiveIntensity = 1.45;
      frostChassisMat.emissiveIntensity = 0.85;
      iceShardMat.emissiveIntensity = 0.78;
      charmPivot.rotation.set(0, 0, 0);
      return;
    }

    // Smooth UV flow on icy energy veins
    textures.emissiveVeinMap.offset.x = (elapsedSec * 0.24) % 1;

    // Gentle icy pulse on core chamber & ice crystal shards (0 PointLights)
    const wave = 0.5 + 0.5 * Math.sin(elapsedSec * 2.6);
    _coreMix.copy(_coreBlue).lerp(_coreIceWhite, wave * 0.42 + shotPulse * 0.48);
    energyCoreMat.emissive.copy(_coreMix);
    energyCoreMat.emissiveIntensity = 1.55 + wave * 0.75 + shotPulse * 1.45;
    veinStripMat.emissiveIntensity = 1.35 + wave * 0.55 + shotPulse * 0.95;
    frostChassisMat.emissiveIntensity = 0.8 + wave * 0.3 + shotPulse * 0.5;
    iceShardMat.emissiveIntensity = 0.75 + wave * 0.35 + shotPulse * 0.65;

    iceCoreMesh.rotation.x = elapsedSec * 1.1;
    iceCoreMesh.rotation.z = elapsedSec * 0.85;
    const coreScale = 1.0 + wave * 0.08 + shotPulse * 0.18;
    iceCoreMesh.scale.set(2.15 * coreScale, 0.94 * coreScale, 0.94 * coreScale);

    // Lightweight damped spring pendulum sway for the hanging ice-crystal snowflake charm
    const targetZ = Math.max(
      -0.42,
      Math.min(0.42, -swayInputX * 0.9 + Math.sin(elapsedSec * 2.1) * 0.04)
    );
    const targetX = Math.max(
      -0.44,
      Math.min(0.44, swayInputY * 0.82 + Math.cos(elapsedSec * 1.7) * 0.032)
    );
    const stiffness = 44;
    const damping = 7.0;
    charmVelZ += ((targetZ - charmAngleZ) * stiffness - charmVelZ * damping) * clampedDt;
    charmVelX += ((targetX - charmAngleX) * stiffness - charmVelX * damping) * clampedDt;
    charmAngleZ = Math.max(-0.52, Math.min(0.52, charmAngleZ + charmVelZ * clampedDt));
    charmAngleX = Math.max(-0.52, Math.min(0.52, charmAngleX + charmVelX * clampedDt));
    charmPivot.rotation.set(charmAngleX, 0, charmAngleZ);
  };

  const dispose = () => {
    for (let i = 0; i < ownedGeos.length; i++) ownedGeos[i].dispose();
    for (let i = 0; i < ownedMats.length; i++) ownedMats[i].dispose();
    textures.dispose();
  };

  return {
    group: g,
    mag: magGroup,
    bolt: boltGroup,
    charmPivot,
    opticGroup,
    muzzlePos: new THREE.Vector3(
      FROSTBITE_MUZZLE_POS[0],
      FROSTBITE_MUZZLE_POS[1],
      FROSTBITE_MUZZLE_POS[2]
    ),
    emissiveMats: [energyCoreMat, veinStripMat, frostChassisMat, iceShardMat],
    veinTexture: textures.emissiveVeinMap,
    iceShardCount: iceShardMeshes.length,
    setOpticVisible,
    triggerShotPulse,
    updateAnimation,
    dispose,
  };
}

// =============================================================================
// OBJECT-POOLED FROST SHATTER KILL & ICY TRACER VFX (0 PointLights, 0 Per-Frame GC)
// =============================================================================

interface PooledFrostShardSlot {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rotSpeedX: number;
  rotSpeedY: number;
  rotX: number;
  rotY: number;
  life: number;
  maxLife: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  gravity: number;
}

interface PooledIcyTracerSlot {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

interface PooledFreezeCrystalSlot {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  baseScale: number;
}

interface PooledFrostNovaRingSlot {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  maxRadius: number;
}

interface PendingFrostShatterSlot {
  active: boolean;
  delayLeft: number;
  pos: THREE.Vector3;
  groundY: number;
  isHeadshot: boolean;
  intensityScale: number;
  shardCount: number;
  dustCount: number;
}

const _fbDummy = new THREE.Object3D();
const _fbColor = new THREE.Color();
const _fbDir = new THREE.Vector3();
const _fbMid = new THREE.Vector3();
const _fbUp = new THREE.Vector3(0, 1, 0);
const _fbQuat = new THREE.Quaternion();

// Turquoise & icy cyan shard colors + white ice dust
const FROST_SHARD_COLORS = [0x22d3ee, 0x38bdf8, 0x06b6d4, 0x7dd3fc, 0x67e8f9];
export const FROSTBITE_FREEZE_PHASE_SEC = 0.2;

export class FrostbiteAwmVfxPool {
  private readonly scene: THREE.Scene;
  private readonly instanced: THREE.InstancedMesh;
  private readonly particleGeo: THREE.BufferGeometry;
  private readonly particleMat: THREE.MeshBasicMaterial;
  private readonly slots: PooledFrostShardSlot[] = [];

  private readonly tracerGeo: THREE.BufferGeometry;
  private readonly tracers: PooledIcyTracerSlot[] = [];

  private readonly freezeShellGeo: THREE.BufferGeometry;
  private readonly freezeShells: PooledFreezeCrystalSlot[] = [];

  private readonly novaRingGeo: THREE.BufferGeometry;
  private readonly novaRings: PooledFrostNovaRingSlot[] = [];

  private readonly pendingShatters: PendingFrostShatterSlot[] = [];

  private particleCursor = 0;
  private tracerCursor = 0;
  private freezeCursor = 0;
  private novaCursor = 0;
  private pendingCursor = 0;
  private activeParticleCount = 0;

  constructor(scene: THREE.Scene, maxParticles = FROSTBITE_MAX_POOLED_PARTICLES) {
    this.scene = scene;
    const cap = Math.max(20, Math.min(FROSTBITE_MAX_POOLED_PARTICLES, maxParticles));

    // Low-poly pointed 4-sided ice crystal spike shared across all pooled shatter shards
    this.particleGeo = new THREE.ConeGeometry(0.055, 0.22, 4);
    this.particleMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.instanced = new THREE.InstancedMesh(this.particleGeo, this.particleMat, cap);
    this.instanced.frustumCulled = false;
    this.instanced.visible = false;

    _fbDummy.position.set(0, -999, 0);
    _fbDummy.scale.set(0, 0, 0);
    _fbDummy.updateMatrix();

    for (let i = 0; i < cap; i++) {
      this.instanced.setMatrixAt(i, _fbDummy.matrix);
      this.instanced.setColorAt(i, _fbColor.setHex(0x22d3ee));
      this.slots.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rotSpeedX: 0,
        rotSpeedY: 0,
        rotX: 0,
        rotY: 0,
        life: 0,
        maxLife: 0.6,
        scaleX: 1,
        scaleY: 1,
        scaleZ: 1,
        gravity: 4.5,
      });
    }
    this.instanced.instanceMatrix.needsUpdate = true;
    if (this.instanced.instanceColor) this.instanced.instanceColor.needsUpdate = true;
    scene.add(this.instanced);

    // Pre-allocated linear fast-fading icy-white bullet tracers
    this.tracerGeo = new THREE.CylinderGeometry(0.011, 0.018, 1.0, 5, 1, true);
    for (let i = 0; i < FROSTBITE_MAX_POOLED_TRACERS; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(this.tracerGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      scene.add(mesh);
      this.tracers.push({ active: false, mesh, mat, life: 0, maxLife: 0.14 });
    }

    // Pre-allocated 0.2s crystalline freeze-glow shells on kill (0 PointLights)
    this.freezeShellGeo = new THREE.OctahedronGeometry(0.62, 0);
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(this.freezeShellGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      scene.add(mesh);
      this.freezeShells.push({ active: false, mesh, mat, life: 0, maxLife: FROSTBITE_FREEZE_PHASE_SEC, baseScale: 1 });
    }

    // Pre-allocated expanding glowing icy-blue Frost Nova ground shockwave rings
    this.novaRingGeo = new THREE.RingGeometry(0.35, 0.56, 28);
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0x38bdf8 : 0x22d3ee,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(this.novaRingGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      mesh.frustumCulled = false;
      scene.add(mesh);
      this.novaRings.push({
        active: false,
        mesh,
        mat,
        life: 0,
        maxLife: 0.52,
        maxRadius: 3.1,
      });
    }

    // Pre-allocated pending shatter timers (to fire heavy burst cleanly right after the 0.2s freeze)
    for (let i = 0; i < 4; i++) {
      this.pendingShatters.push({
        active: false,
        delayLeft: 0,
        pos: new THREE.Vector3(),
        groundY: 0,
        isHeadshot: false,
        intensityScale: 1,
        shardCount: 16,
        dustCount: 4,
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
    colorHex: number,
    rot0: number
  ) {
    const idx = this.particleCursor;
    this.particleCursor = (idx + 1) % this.slots.length;
    const s = this.slots[idx];
    if (!s.active) this.activeParticleCount++;
    s.active = true;
    s.pos.set(x, y, z);
    s.vel.set(vx, vy, vz);
    s.rotX = rot0;
    s.rotY = rot0 * 1.4;
    s.rotSpeedX = (idx % 2 === 0 ? 1 : -1) * (4.5 + (idx % 4) * 1.3);
    s.rotSpeedY = (idx % 3 === 0 ? -1 : 1) * (3.8 + (idx % 3) * 1.5);
    s.maxLife = maxLife;
    s.life = maxLife;
    s.scaleX = sx;
    s.scaleY = sy;
    s.scaleZ = sz;
    s.gravity = gravity;
    this.instanced.setColorAt(idx, _fbColor.setHex(colorHex));
  }

  private emitShatterExplosion(
    worldPos: THREE.Vector3,
    groundY: number,
    isHeadshot: boolean,
    shardCount: number,
    dustCount: number
  ): void {
    // 1. 16-20 pointed turquoise/cyan ice crystal shards bursting outward
    for (let i = 0; i < shardCount; i++) {
      const azimuth = (i / shardCount) * Math.PI * 2 + (i % 3) * 0.22;
      const elev = -0.25 + ((i % 5) / 4) * 1.15;
      const speed = (3.1 + (i % 4) * 0.9) * (isHeadshot ? 1.18 : 1.0);
      const horiz = Math.cos(elev) * speed;
      this.allocParticle(
        worldPos.x + Math.cos(azimuth) * 0.18,
        worldPos.y + ((i % 3) - 1) * 0.2,
        worldPos.z + Math.sin(azimuth) * 0.18,
        Math.cos(azimuth) * horiz,
        Math.sin(elev) * speed + 1.55,
        Math.sin(azimuth) * horiz,
        (isHeadshot ? 0.68 : 0.58) + (i % 3) * 0.08,
        0.72 + (i % 3) * 0.18,
        1.15 + (i % 4) * 0.26,
        0.72 + (i % 2) * 0.14,
        5.6,
        FROST_SHARD_COLORS[i % FROST_SHARD_COLORS.length],
        azimuth
      );
    }

    // 2. Crisp white ice dust clouds
    for (let d = 0; d < dustCount; d++) {
      const ang = (d / dustCount) * Math.PI * 2 + 0.5;
      this.allocParticle(
        worldPos.x + Math.cos(ang) * 0.3,
        worldPos.y + 0.16 + (d % 2) * 0.22,
        worldPos.z + Math.sin(ang) * 0.3,
        Math.cos(ang) * 0.95,
        0.48 + (d % 3) * 0.28,
        Math.sin(ang) * 0.95,
        0.68,
        0.65,
        0.48,
        0.65,
        0.9,
        d % 2 === 0 ? 0xffffff : 0xe0f2fe,
        ang
      );
    }

    if (this.instanced.instanceColor) this.instanced.instanceColor.needsUpdate = true;
    this.instanced.visible = true;

    // 3. Expanding glowing blue Frost Nova ground shockwave ring(s)
    const novaCount = isHeadshot ? 2 : 1;
    for (let n = 0; n < novaCount; n++) {
      const ring = this.novaRings[this.novaCursor];
      this.novaCursor = (this.novaCursor + 1) % this.novaRings.length;
      ring.active = true;
      ring.maxLife = isHeadshot ? 0.58 - n * 0.08 : 0.5;
      ring.life = ring.maxLife;
      ring.maxRadius = n === 0 ? (isHeadshot ? 3.8 : 2.95) : 2.2;
      ring.mesh.position.set(worldPos.x, groundY + 0.08 + n * 0.05, worldPos.z);
      ring.mesh.scale.setScalar(0.32);
      ring.mat.color.setHex(n === 0 ? 0x38bdf8 : 0x67e8f9);
      ring.mat.opacity = 0.92;
      ring.mesh.visible = true;
    }
  }

  /**
   * Spawns crisp icy-blue muzzle crystal sparks + a fast-fading linear icy-white bullet tracer.
   */
  public spawnIcyShotTracerAndMuzzle(
    startWorld: THREE.Vector3,
    endWorld: THREE.Vector3,
    intensityScale = 1.0,
    disabled = false
  ): void {
    if (disabled || intensityScale <= 0.05) return;

    // 1. Pooled linear transparent icy-white bullet tracer
    const len = _fbDir.subVectors(endWorld, startWorld).length();
    if (len > 0.25) {
      const tr = this.tracers[this.tracerCursor];
      this.tracerCursor = (this.tracerCursor + 1) % this.tracers.length;
      _fbDir.normalize();
      _fbMid.addVectors(startWorld, endWorld).multiplyScalar(0.5);
      _fbQuat.setFromUnitVectors(_fbUp, _fbDir);
      tr.mesh.position.copy(_fbMid);
      tr.mesh.quaternion.copy(_fbQuat);
      tr.mesh.scale.set(1.0, len, 1.0);
      tr.maxLife = 0.14;
      tr.life = 0.14;
      tr.mat.opacity = 0.85;
      tr.mesh.visible = true;
      tr.active = true;
    }

    // 2. Pooled muzzle icy crystal sparks (4–5 particles max)
    const sparkCount = Math.max(2, Math.min(5, Math.round(4 * intensityScale)));
    for (let i = 0; i < sparkCount; i++) {
      const ang = (i / sparkCount) * Math.PI * 2 + this.particleCursor * 0.45;
      this.allocParticle(
        startWorld.x + Math.cos(ang) * 0.03,
        startWorld.y + Math.sin(ang) * 0.03,
        startWorld.z,
        Math.cos(ang) * 0.65 + _fbDir.x * 0.9,
        0.35 + Math.sin(ang) * 0.45,
        Math.sin(ang) * 0.65 + _fbDir.z * 0.9,
        0.22 + (i % 2) * 0.05,
        0.32,
        0.62,
        0.32,
        1.4,
        FROST_SHARD_COLORS[i % FROST_SHARD_COLORS.length],
        ang
      );
    }
    if (this.instanced.instanceColor) this.instanced.instanceColor.needsUpdate = true;
    this.instanced.visible = true;
  }

  /**
   * Signature "Frost Shatter" Kill VFX:
   * Phase 1 (0.00s -> 0.20s): Light icy-blue crystalline freeze state around the victim.
   * Phase 2 (0.20s): Heavy shatter of 16–20 pointed turquoise/cyan ice shards + white ice dust
   *                  + expanding glowing Frost Nova shockwave ring on the ground.
   */
  public spawnFrostShatterKill(
    worldPos: THREE.Vector3,
    isHeadshot = false,
    intensityScale = 1.0,
    disabled = false,
    groundY?: number
  ): number {
    if (disabled || intensityScale <= 0.05) return 0;

    const resolvedGroundY =
      typeof groundY === 'number' ? groundY : Math.max(0.02, worldPos.y - 1.1);

    // 1. 0.20s icy-blue freeze-crystal shell over enemy body
    const shell = this.freezeShells[this.freezeCursor];
    this.freezeCursor = (this.freezeCursor + 1) % this.freezeShells.length;
    shell.active = true;
    shell.maxLife = FROSTBITE_FREEZE_PHASE_SEC;
    shell.life = FROSTBITE_FREEZE_PHASE_SEC;
    shell.baseScale = (isHeadshot ? 1.18 : 1.04) * Math.min(1.2, Math.max(0.9, intensityScale));
    shell.mesh.position.copy(worldPos);
    shell.mesh.rotation.set(0.25, (this.freezeCursor * 1.1) % Math.PI, 0.15);
    shell.mesh.scale.set(shell.baseScale * 0.8, shell.baseScale * 1.38, shell.baseScale * 0.8);
    shell.mat.opacity = 0.62;
    shell.mesh.visible = true;

    // Subtle initial frost chill mist (3 white motes) during the 0.2s freeze
    for (let m = 0; m < 3; m++) {
      const a = (m / 3) * Math.PI * 2;
      this.allocParticle(
        worldPos.x + Math.cos(a) * 0.25,
        worldPos.y + 0.15 * m,
        worldPos.z + Math.sin(a) * 0.25,
        Math.cos(a) * 0.45,
        0.55,
        Math.sin(a) * 0.45,
        0.19,
        0.55,
        0.4,
        0.55,
        0.4,
        0xe0f2fe,
        a
      );
    }
    if (this.instanced.instanceColor) this.instanced.instanceColor.needsUpdate = true;
    this.instanced.visible = true;

    // 2. Schedule the 16-20 pointed shard shatter + Frost Nova right when the 0.20s freeze ends
    const shardCount = isHeadshot ? 20 : Math.max(16, Math.min(20, Math.round(16 + 2 * Math.min(1, intensityScale))));
    const dustCount = 4;

    const pending = this.pendingShatters[this.pendingCursor];
    this.pendingCursor = (this.pendingCursor + 1) % this.pendingShatters.length;
    pending.active = true;
    pending.delayLeft = FROSTBITE_FREEZE_PHASE_SEC;
    pending.pos.copy(worldPos);
    pending.groundY = resolvedGroundY;
    pending.isHeadshot = isHeadshot;
    pending.intensityScale = intensityScale;
    pending.shardCount = shardCount;
    pending.dustCount = dustCount;

    return shardCount + dustCount;
  }

  public update(dt: number): void {
    if (dt <= 0) return;
    const clampedDt = Math.min(0.05, dt);

    // 1. Check pending 0.20s freeze -> shatter transitions
    for (let i = 0; i < this.pendingShatters.length; i++) {
      const p = this.pendingShatters[i];
      if (!p.active) continue;
      p.delayLeft -= clampedDt;
      if (p.delayLeft <= 0) {
        p.active = false;
        this.emitShatterExplosion(p.pos, p.groundY, p.isHeadshot, p.shardCount, p.dustCount);
      }
    }

    // 2. Update pooled shards & snow dust
    if (this.instanced.visible) {
      let alive = 0;
      for (let i = 0; i < this.slots.length; i++) {
        const s = this.slots[i];
        if (!s.active) continue;
        s.life -= clampedDt;
        if (s.life <= 0) {
          s.active = false;
          _fbDummy.position.set(0, -999, 0);
          _fbDummy.scale.set(0, 0, 0);
          _fbDummy.updateMatrix();
          this.instanced.setMatrixAt(i, _fbDummy.matrix);
          continue;
        }
        alive++;
        s.vel.y -= s.gravity * clampedDt;
        s.pos.addScaledVector(s.vel, clampedDt);
        s.rotX += s.rotSpeedX * clampedDt;
        s.rotY += s.rotSpeedY * clampedDt;
        const fade = Math.max(0.04, s.life / s.maxLife);
        _fbDummy.position.copy(s.pos);
        _fbDummy.rotation.set(s.rotX, s.rotY, 0);
        _fbDummy.scale.set(s.scaleX * fade, s.scaleY * fade, s.scaleZ * fade);
        _fbDummy.updateMatrix();
        this.instanced.setMatrixAt(i, _fbDummy.matrix);
      }
      this.activeParticleCount = alive;
      this.instanced.instanceMatrix.needsUpdate = true;
      if (alive === 0) this.instanced.visible = false;
    }

    // 3. Update pooled linear tracers
    for (let i = 0; i < this.tracers.length; i++) {
      const tr = this.tracers[i];
      if (!tr.active) continue;
      tr.life -= clampedDt;
      if (tr.life <= 0) {
        tr.active = false;
        tr.mesh.visible = false;
      } else {
        const r = tr.life / tr.maxLife;
        tr.mat.opacity = 0.85 * r;
      }
    }

    // 4. Update 0.20s icy freeze crystal shells
    for (let i = 0; i < this.freezeShells.length; i++) {
      const sh = this.freezeShells[i];
      if (!sh.active) continue;
      sh.life -= clampedDt;
      if (sh.life <= 0) {
        sh.active = false;
        sh.mesh.visible = false;
      } else {
        const t = 1 - sh.life / sh.maxLife;
        const pulse = 1 + Math.sin(t * Math.PI) * 0.14;
        sh.mesh.scale.set(
          sh.baseScale * 0.8 * pulse,
          sh.baseScale * 1.38 * pulse,
          sh.baseScale * 0.8 * pulse
        );
        sh.mat.opacity = 0.62 * (1 - t * 0.35);
      }
    }

    // 5. Update Frost Nova ground shockwave rings
    for (let i = 0; i < this.novaRings.length; i++) {
      const r = this.novaRings[i];
      if (!r.active) continue;
      r.life -= clampedDt;
      if (r.life <= 0) {
        r.active = false;
        r.mesh.visible = false;
      } else {
        const prog = 1 - r.life / r.maxLife;
        const eased = 1 - Math.pow(1 - prog, 2.4);
        r.mesh.scale.setScalar(0.32 + eased * r.maxRadius);
        r.mat.opacity = (1 - prog) * 0.9;
      }
    }
  }

  public getActiveParticleCount(): number {
    return this.activeParticleCount;
  }

  public getActiveFreezeShellCount(): number {
    let n = 0;
    for (let i = 0; i < this.freezeShells.length; i++) {
      if (this.freezeShells[i].active) n++;
    }
    return n;
  }

  public getActiveFrostNovaRingCount(): number {
    let n = 0;
    for (let i = 0; i < this.novaRings.length; i++) {
      if (this.novaRings[i].active) n++;
    }
    return n;
  }

  public getPendingShatterCount(): number {
    let n = 0;
    for (let i = 0; i < this.pendingShatters.length; i++) {
      if (this.pendingShatters[i].active) n++;
    }
    return n;
  }

  public getTracerPoolCapacity(): number {
    return this.tracers.length;
  }

  public clear(): void {
    _fbDummy.position.set(0, -999, 0);
    _fbDummy.scale.set(0, 0, 0);
    _fbDummy.updateMatrix();
    for (let i = 0; i < this.slots.length; i++) {
      this.slots[i].active = false;
      this.instanced.setMatrixAt(i, _fbDummy.matrix);
    }
    this.activeParticleCount = 0;
    this.instanced.instanceMatrix.needsUpdate = true;
    this.instanced.visible = false;

    for (let i = 0; i < this.tracers.length; i++) {
      this.tracers[i].active = false;
      this.tracers[i].mesh.visible = false;
    }
    for (let i = 0; i < this.freezeShells.length; i++) {
      this.freezeShells[i].active = false;
      this.freezeShells[i].mesh.visible = false;
    }
    for (let i = 0; i < this.novaRings.length; i++) {
      this.novaRings[i].active = false;
      this.novaRings[i].mesh.visible = false;
    }
    for (let i = 0; i < this.pendingShatters.length; i++) {
      this.pendingShatters[i].active = false;
    }
  }

  public dispose(): void {
    this.scene.remove(this.instanced);
    this.particleGeo.dispose();
    this.particleMat.dispose();
    for (let i = 0; i < this.tracers.length; i++) {
      this.scene.remove(this.tracers[i].mesh);
      this.tracers[i].mat.dispose();
    }
    this.tracerGeo.dispose();
    for (let i = 0; i < this.freezeShells.length; i++) {
      this.scene.remove(this.freezeShells[i].mesh);
      this.freezeShells[i].mat.dispose();
    }
    this.freezeShellGeo.dispose();
    for (let i = 0; i < this.novaRings.length; i++) {
      this.scene.remove(this.novaRings[i].mesh);
      this.novaRings[i].mat.dispose();
    }
    this.novaRingGeo.dispose();
  }
}
