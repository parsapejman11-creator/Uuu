/**
 * Procedural 3D Legendary Christmas AK-47 "Candy Cane Sovereign" Skin + Lightweight Frost-Gold VFX Pool
 * - 100% procedural CanvasTextures & Three.js PBR materials (zero external files).
 * - Ruby lacquer, snow-white ceramic, diagonal Candy Cane stripes, metallic gold (metalness 0.9, roughness 0.2).
 * - Miniature coiled Christmas fairy lights (4 glowing bulbs, toneMapped: false, ZERO PointLights).
 * - Raised 3D pulsing crystalline snowflake receiver emblem + dynamic swaying golden jingle-bell charm.
 * - Custom clean open-frame gold/white Holo/Red-Dot sight aligned to exact AK-47 ADS optical axis (y = 0.0845)
 *   with a glowing central red/icy-blue holographic snowflake-star reticle.
 * - Custom icy-blue & white-gold muzzle flash starburst + pooled frost-gold muzzle sparks (1 draw call).
 */

import * as THREE from 'three';
import { buildSculptedTacticalHands } from './weaponModels3d';
import { getCachedProceduralCanvas } from './sharedPreviewRenderer';

export const CANDY_CANE_MAX_POOLED_PARTICLES = 56;
export const CANDY_CANE_OPTIC_CENTER_Y = 0.0845;
export const CANDY_CANE_MUZZLE_POS: readonly [number, number, number] = [0, 0.012, -0.6];

export interface CandyCaneTextureSet {
  receiverAlbedoMap: THREE.CanvasTexture;
  receiverRoughnessMap: THREE.CanvasTexture;
  candyStripeMap: THREE.CanvasTexture;
  reticleMap: THREE.CanvasTexture;
  dispose: () => void;
}

export interface CandyCaneAkBuildResult {
  group: THREE.Group;
  mag: THREE.Group;
  bolt: THREE.Object3D;
  charmPivot: THREE.Group;
  muzzlePos: THREE.Vector3;
  opticCenterY: number;
  fairyBulbCount: number;
  goldMaterial: THREE.MeshStandardMaterial;
  snowflakeMaterial: THREE.MeshStandardMaterial;
  reticleMaterial: THREE.MeshBasicMaterial;
  triggerShot: () => void;
  updateAnimation: (
    dt: number,
    elapsedSec: number,
    animateFx: boolean,
    swayInputX?: number,
    swayInputY?: number
  ) => void;
  dispose: () => void;
}

/**
 * Generates cached procedural 2D CanvasTextures for the Legendary Christmas AK-47:
 * 1. Glossy ruby-crimson & snow-white receiver filigree with golden trim
 * 2. Linear roughness contrast map (glossy lacquer vs satin snow ceramic vs gleaming gold)
 * 3. Bold 45-degree diagonal Candy Cane red/white stripes with hairline gold dividers
 * 4. Precision holographic snowflake-star reticle (crisp central dot + icy crystal halo)
 */
export function createCandyCaneTextures(maxAnisotropy = 4): CandyCaneTextureSet {
  const safeAniso = Math.min(8, Math.max(1, maxAnisotropy));

  // 1. Ruby-crimson + Snow-white + Gold filigree receiver texture
  const receiverCanvas = getCachedProceduralCanvas('candy-ak-receiver-512x256', 512, 256, (ctx) => {
    const bg = ctx.createLinearGradient(0, 0, 512, 256);
    bg.addColorStop(0, '#990d22');
    bg.addColorStop(0.45, '#d41634');
    bg.addColorStop(0.75, '#b8102b');
    bg.addColorStop(1, '#7f0a1c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 256);

    // Subtle metallic ruby micro-flake shimmer bands
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    for (let y = 0; y < 256; y += 6) {
      ctx.fillRect(0, y, 512, 2);
    }

    // Snow-white upper & lower porcelain inlay panels
    ctx.fillStyle = '#f5f9ff';
    ctx.fillRect(0, 0, 512, 46);
    ctx.fillRect(0, 214, 512, 42);

    // Diagonal Candy Cane accent band across the forward receiver section
    ctx.save();
    ctx.beginPath();
    ctx.rect(18, 56, 152, 148);
    ctx.clip();
    ctx.fillStyle = '#f8fbff';
    ctx.fillRect(18, 56, 152, 148);
    ctx.fillStyle = '#d91632';
    for (let x = -160; x < 340; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, 56);
      ctx.lineTo(x + 17, 56);
      ctx.lineTo(x - 45, 204);
      ctx.lineTo(x - 62, 204);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Brushed metallic gold border pinstripes & filigree scrollwork
    const goldGrad = ctx.createLinearGradient(0, 0, 512, 256);
    goldGrad.addColorStop(0, '#c6922c');
    goldGrad.addColorStop(0.35, '#ffe07d');
    goldGrad.addColorStop(0.65, '#e5ad36');
    goldGrad.addColorStop(1, '#fff0b3');

    ctx.strokeStyle = goldGrad;
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 48, 492, 164);
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 56, 152, 148);

    // Engraved golden 6-point snowflake motifs along the ruby body
    const drawGoldSnowflake = (cx: number, cy: number, radius: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = goldGrad;
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      for (let a = 0; a < 6; a++) {
        const ang = (a * Math.PI) / 3;
        const x2 = Math.cos(ang) * radius;
        const y2 = Math.sin(ang) * radius;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        // Small chevron barb
        const bx = Math.cos(ang) * radius * 0.62;
        const by = Math.sin(ang) * radius * 0.62;
        const bLen = radius * 0.28;
        ctx.beginPath();
        ctx.moveTo(bx + Math.cos(ang + 0.72) * bLen, by + Math.sin(ang + 0.72) * bLen);
        ctx.lineTo(bx, by);
        ctx.lineTo(bx + Math.cos(ang - 0.72) * bLen, by + Math.sin(ang - 0.72) * bLen);
        ctx.stroke();
      }
      ctx.restore();
    };

    drawGoldSnowflake(245, 130, 34);
    drawGoldSnowflake(348, 130, 26);
    drawGoldSnowflake(442, 130, 32);

    // Fine gold horizontal filigree divider lines on white snow panels
    ctx.fillStyle = goldGrad;
    ctx.fillRect(0, 42, 512, 4);
    ctx.fillRect(0, 212, 512, 4);
  });

  const receiverAlbedoMap = new THREE.CanvasTexture(receiverCanvas);
  receiverAlbedoMap.colorSpace = THREE.SRGBColorSpace;
  receiverAlbedoMap.wrapS = THREE.RepeatWrapping;
  receiverAlbedoMap.wrapT = THREE.RepeatWrapping;
  receiverAlbedoMap.anisotropy = safeAniso;

  // 2. Linear roughness map: glossy ruby lacquer (0.24), satin snow white (0.34), mirror-gold trim (0.16)
  const roughCanvas = getCachedProceduralCanvas('candy-ak-rough-512x256', 512, 256, (rctx) => {
    rctx.fillStyle = '#404040'; // ~0.25 glossy ruby lacquer
    rctx.fillRect(0, 0, 512, 256);
    rctx.fillStyle = '#5a5a5a'; // ~0.35 satin snow ceramic
    rctx.fillRect(0, 0, 512, 46);
    rctx.fillRect(0, 214, 512, 42);
    rctx.strokeStyle = '#262626'; // ~0.15 polished gold trim
    rctx.lineWidth = 5;
    rctx.strokeRect(10, 48, 492, 164);
  });

  const receiverRoughnessMap = new THREE.CanvasTexture(roughCanvas);
  receiverRoughnessMap.wrapS = THREE.RepeatWrapping;
  receiverRoughnessMap.wrapT = THREE.RepeatWrapping;

  // 3. Seamless 45-degree diagonal Candy Cane stripes (magazine, handguard accent & stock)
  const stripeCanvas = getCachedProceduralCanvas('candy-ak-stripes-256x256', 256, 256, (sctx) => {
    sctx.fillStyle = '#f8fbff';
    sctx.fillRect(0, 0, 256, 256);

    const period = 64;
    for (let offset = -256; offset < 512; offset += period) {
      // Bold ruby-red candy cane ribbon
      const redGrad = sctx.createLinearGradient(offset, 0, offset + 28, 28);
      redGrad.addColorStop(0, '#b90f28');
      redGrad.addColorStop(0.5, '#e31937');
      redGrad.addColorStop(1, '#a30c22');
      sctx.fillStyle = redGrad;
      sctx.beginPath();
      sctx.moveTo(offset, 0);
      sctx.lineTo(offset + 28, 0);
      sctx.lineTo(offset + 28 - 256, 256);
      sctx.lineTo(offset - 256, 256);
      sctx.closePath();
      sctx.fill();

      // Hairline metallic gold pinstripe bordering each candy-cane stripe
      sctx.strokeStyle = '#f5ca4c';
      sctx.lineWidth = 3;
      sctx.beginPath();
      sctx.moveTo(offset, 0);
      sctx.lineTo(offset - 256, 256);
      sctx.moveTo(offset + 28, 0);
      sctx.lineTo(offset + 28 - 256, 256);
      sctx.stroke();

      // Delicate thin secondary ruby peppermint thread down the center of the white band
      sctx.strokeStyle = 'rgba(225, 29, 72, 0.32)';
      sctx.lineWidth = 2;
      sctx.beginPath();
      sctx.moveTo(offset + 46, 0);
      sctx.lineTo(offset + 46 - 256, 256);
      sctx.stroke();
    }
  });

  const candyStripeMap = new THREE.CanvasTexture(stripeCanvas);
  candyStripeMap.colorSpace = THREE.SRGBColorSpace;
  candyStripeMap.wrapS = THREE.RepeatWrapping;
  candyStripeMap.wrapT = THREE.RepeatWrapping;
  candyStripeMap.repeat.set(1.3, 1.8);
  candyStripeMap.anisotropy = safeAniso;

  // 4. Custom Holographic Christmas Snowflake-Star Reticle (high-contrast on snow & dark walls)
  const reticleCanvas = getCachedProceduralCanvas('candy-ak-reticle-256x256', 256, 256, (ctx) => {
    ctx.clearRect(0, 0, 256, 256);
    const cx = 128;
    const cy = 128;

    // Subtle icy-blue crystal radial aura behind the center dot
    const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, 56);
    halo.addColorStop(0, 'rgba(255, 65, 95, 0.52)');
    halo.addColorStop(0.28, 'rgba(92, 230, 255, 0.30)');
    halo.addColorStop(0.65, 'rgba(56, 189, 248, 0.08)');
    halo.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, 56, 0, Math.PI * 2);
    ctx.fill();

    // Delicate 6-point crystalline snowflake/star rays (open near center so dot stays razor clear)
    ctx.save();
    ctx.translate(cx, cy);
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 2;
      const cos = Math.cos(a);
      const sin = Math.sin(a);

      // Outer crystal ray
      ctx.strokeStyle = 'rgba(125, 232, 255, 0.88)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(cos * 19, sin * 19);
      ctx.lineTo(cos * 54, sin * 54);
      ctx.stroke();

      // Tiny snowflake V-barbs on each ray
      const bx = cos * 38;
      const by = sin * 38;
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = 'rgba(224, 248, 255, 0.92)';
      ctx.beginPath();
      ctx.moveTo(bx + Math.cos(a + 0.78) * 11, by + Math.sin(a + 0.78) * 11);
      ctx.lineTo(bx, by);
      ctx.lineTo(bx + Math.cos(a - 0.78) * 11, by + Math.sin(a - 0.78) * 11);
      ctx.stroke();

      // Tiny diamond star tip
      ctx.fillStyle = '#e0f7ff';
      ctx.beginPath();
      ctx.arc(cos * 60, sin * 60, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ultra-delicate segmented circular outer ring (6 curved arcs at r = 74)
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.52)';
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 6; i++) {
      const start = (i * Math.PI) / 3 + 0.14;
      const end = ((i + 1) * Math.PI) / 3 - 0.14;
      ctx.beginPath();
      ctx.arc(0, 0, 74, start, end);
      ctx.stroke();
    }
    ctx.restore();

    // Precision central aiming dot: crisp ruby-red halo + bright icy-white pinpoint center
    ctx.fillStyle = '#ff2a55';
    ctx.beginPath();
    ctx.arc(cx, cy, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy, 4.6, 0, Math.PI * 2);
    ctx.fill();
  });

  const reticleMap = new THREE.CanvasTexture(reticleCanvas);
  reticleMap.colorSpace = THREE.SRGBColorSpace;
  reticleMap.anisotropy = safeAniso;

  return {
    receiverAlbedoMap,
    receiverRoughnessMap,
    candyStripeMap,
    reticleMap,
    dispose: () => {
      receiverAlbedoMap.dispose();
      receiverRoughnessMap.dispose();
      candyStripeMap.dispose();
      reticleMap.dispose();
    },
  };
}

/**
 * Builds the bespoke 3D Legendary Christmas AK-47: "Candy Cane Sovereign".
 * Matches exact AK-47 proportions, muzzlePos (0, 0.012, -0.6), and ADS optic height (y = 0.0845)
 * with zero PointLights and zero gameplay/stat changes.
 */
export function buildCandyCaneSovereignAK47(options: {
  includeHands: boolean;
  gloveMat?: THREE.Material;
  sleeveMat?: THREE.Material;
  maxAnisotropy?: number;
}): CandyCaneAkBuildResult {
  const textures = createCandyCaneTextures(options.maxAnisotropy ?? 4);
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

  // Core PBR Material Palette
  const rubySnowBodyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.receiverAlbedoMap,
      roughnessMap: textures.receiverRoughnessMap,
      roughness: 0.9,
      metalness: 0.42,
    })
  );

  const candyCaneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.candyStripeMap,
      roughness: 0.24,
      metalness: 0.22,
    })
  );

  const rubyLacquerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc8102e,
      metalness: 0.48,
      roughness: 0.2,
    })
  );

  const snowCeramicMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf4f8fc,
      metalness: 0.14,
      roughness: 0.26,
    })
  );

  // Gleaming brushed metallic gold (exact spec: metalness 0.9, roughness 0.2)
  const goldMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf7cf52,
      metalness: 0.9,
      roughness: 0.2,
      emissive: new THREE.Color(0x7c5308),
      emissiveIntensity: 0.3,
    })
  );

  // Frosted winter silver-steel for barrel & gas assembly
  const frostedSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdbe7f3,
      metalness: 0.84,
      roughness: 0.24,
    })
  );

  // Pine-emerald fairy-light wire
  const garlandWireMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f4c2c,
      metalness: 0.35,
      roughness: 0.55,
    })
  );

  // Pulsing crystalline icy-gold snowflake emblem material (zero PointLights!)
  const snowflakeMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe0f7ff,
      metalness: 0.6,
      roughness: 0.15,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 1.35,
    })
  );

  const crystalCoreMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xcffafe,
      toneMapped: false,
    })
  );

  // 4 glowing miniature fairy-light bulb materials (toneMapped: false, 60fps mobile safe)
  const fairyBulbPalette = [
    0xff2a55, // Ruby Christmas Red
    0xffdd55, // Warm Star Gold
    0x5ce6ff, // Glacial Ice Blue
    0xffdd55, // Warm Star Gold
  ];
  const fairyBulbMats = fairyBulbPalette.map((hex) =>
    trackMat(
      new THREE.MeshBasicMaterial({
        color: hex,
        toneMapped: false,
      })
    )
  );

  const g = new THREE.Group();

  // =========================================================================
  // 1. RECEIVER, DUST COVER & GOLDEN TRIM
  // =========================================================================
  const receiver = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.058, 0.072, 0.295)), rubySnowBodyMat);
  g.add(receiver);

  // Golden beveled upper & lower edge rails on both flanks
  const upperRailTrimGeo = trackGeo(new THREE.BoxGeometry(0.0045, 0.007, 0.285));
  const upperTrimL = new THREE.Mesh(upperRailTrimGeo, goldMetalMat);
  upperTrimL.position.set(-0.0305, 0.025, 0);
  const upperTrimR = new THREE.Mesh(upperRailTrimGeo, goldMetalMat);
  upperTrimR.position.set(0.0305, 0.025, 0);

  const lowerRailTrimGeo = trackGeo(new THREE.BoxGeometry(0.004, 0.006, 0.255));
  const lowerTrimL = new THREE.Mesh(lowerRailTrimGeo, goldMetalMat);
  lowerTrimL.position.set(-0.03, -0.028, -0.004);
  const lowerTrimR = new THREE.Mesh(lowerRailTrimGeo, goldMetalMat);
  lowerTrimR.position.set(0.03, -0.028, -0.004);
  g.add(upperTrimL, upperTrimR, lowerTrimL, lowerTrimR);

  // Snow-white contoured dust cover with glossy ruby top stripe & golden bevel ribs
  const dustCover = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.052, 0.024, 0.264)), snowCeramicMat);
  dustCover.position.set(0, 0.043, 0.01);
  const dustRubySpine = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.022, 0.004, 0.258)), rubyLacquerMat);
  dustRubySpine.position.set(0, 0.0555, 0.01);
  const dustGoldCollar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, 0.026, 0.014)), goldMetalMat);
  dustGoldCollar.position.set(0, 0.043, 0.138);
  g.add(dustCover, dustRubySpine, dustGoldCollar);

  // Golden trigger guard & selector lever
  const triggerGuard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.014, 0.026, 0.056)), goldMetalMat);
  triggerGuard.position.set(0, -0.046, 0.048);
  const triggerBlade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.005, 0.018, 0.008)), rubyLacquerMat);
  triggerBlade.position.set(0, -0.045, 0.054);
  triggerBlade.rotation.x = 0.28;
  g.add(triggerGuard, triggerBlade);

  // =========================================================================
  // 2. RAISED 3D CRYSTALLINE SNOWFLAKE EMBLEM (Pulsing glow on both flanks)
  // =========================================================================
  const buildSnowflakeMedallion = (sideSign: -1 | 1): THREE.Group => {
    const med = new THREE.Group();
    med.position.set(sideSign * 0.0315, 0.002, 0.038);

    // Octagonal brushed-gold bezel ring
    const bezel = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.0175, 0.0175, 0.0038, 8)),
      goldMetalMat
    );
    bezel.rotation.z = Math.PI / 2;
    med.add(bezel);

    // Deep ruby recessed backing disc
    const backDisc = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.0145, 0.0145, 0.0042, 8)),
      rubyLacquerMat
    );
    backDisc.rotation.z = Math.PI / 2;
    med.add(backDisc);

    // 3 intersecting 3D crystal arms (6-pointed snowflake star)
    const armGeo = trackGeo(new THREE.BoxGeometry(0.0034, 0.026, 0.003));
    for (let i = 0; i < 3; i++) {
      const arm = new THREE.Mesh(armGeo, snowflakeMaterial);
      arm.position.x = sideSign * 0.0022;
      arm.rotation.x = (i * Math.PI) / 3;
      med.add(arm);
    }

    // Faceted glowing ice-crystal center gem
    const gem = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.0052, 0)), crystalCoreMat);
    gem.position.x = sideSign * 0.0036;
    gem.scale.set(0.55, 1.0, 1.0);
    med.add(gem);

    return med;
  };
  const snowflakeL = buildSnowflakeMedallion(-1);
  const snowflakeR = buildSnowflakeMedallion(1);
  g.add(snowflakeL, snowflakeR);

  // =========================================================================
  // 3. SWAYING 3D WEAPON CHARM (Miniature Golden Jingle Bell + Ruby Bow)
  // =========================================================================
  const charmMount = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.0065, 0.0018, 6, 12)), goldMetalMat);
  charmMount.position.set(-0.0335, 0.011, -0.058);
  charmMount.rotation.y = Math.PI / 2;
  g.add(charmMount);

  const charmPivot = new THREE.Group();
  charmPivot.position.set(-0.038, 0.008, -0.058);

  // Tiny hanging link chain
  const charmLink = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0014, 0.0014, 0.012, 6)), goldMetalMat);
  charmLink.position.set(0, -0.006, 0);
  // Golden Christmas bell body (dome + flared rim + clapper bead)
  const bellDome = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.0082, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.68)),
    goldMetalMat
  );
  bellDome.position.set(0, -0.017, 0);
  const bellSkirt = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.0078, 0.011, 0.0095, 10)),
    goldMetalMat
  );
  bellSkirt.position.set(0, -0.0225, 0);
  const bellRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.0108, 0.0018, 6, 12)), goldMetalMat);
  bellRim.rotation.x = Math.PI / 2;
  bellRim.position.set(0, -0.027, 0);
  const bellClapper = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.003, 6, 6)), crystalCoreMat);
  bellClapper.position.set(0, -0.029, 0);
  // Miniature ruby festive ribbon bow on top of the bell
  const bowLoopGeo = trackGeo(new THREE.TorusGeometry(0.0036, 0.0013, 5, 8));
  const bowL = new THREE.Mesh(bowLoopGeo, rubyLacquerMat);
  bowL.position.set(0, -0.0115, -0.0036);
  bowL.rotation.set(0.35, Math.PI / 2, 0);
  const bowR = new THREE.Mesh(bowLoopGeo, rubyLacquerMat);
  bowR.position.set(0, -0.0115, 0.0036);
  bowR.rotation.set(-0.35, Math.PI / 2, 0);

  charmPivot.add(charmLink, bellDome, bellSkirt, bellRim, bellClapper, bowL, bowR);
  g.add(charmPivot);

  // =========================================================================
  // 4. CUSTOM LEGENDARY CHRISTMAS OPEN HOLO / RED-DOT SIGHT (y = 0.0845)
  //    Ultra-thin panoramic open-top frame so ADS field of view is 100% clear!
  // =========================================================================
  const topRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.028, 0.007, 0.175)), goldMetalMat);
  topRail.position.set(0, 0.0565, -0.02);
  g.add(topRail);

  const opticGroup = new THREE.Group();
  // Low-profile sculpted snow-white & gold base housing (stays below y = 0.0685)
  const opticBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.042, 0.01, 0.058)), snowCeramicMat);
  opticBase.position.set(0, 0.063, -0.019);
  const opticBaseGoldPlate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.044, 0.004, 0.052)), goldMetalMat);
  opticBaseGoldPlate.position.set(0, 0.0595, -0.019);
  const opticSideRubyGeo = trackGeo(new THREE.BoxGeometry(0.0025, 0.0045, 0.036));
  const opticRubyL = new THREE.Mesh(opticSideRubyGeo, rubyLacquerMat);
  opticRubyL.position.set(-0.0215, 0.0635, -0.019);
  const opticRubyR = new THREE.Mesh(opticSideRubyGeo, rubyLacquerMat);
  opticRubyR.position.set(0.0215, 0.0635, -0.019);

  // Ultra-slim open-top panoramic wing pillars (only 0.0026 thick -> zero peripheral blindspot!)
  const pillarGeo = trackGeo(new THREE.BoxGeometry(0.0026, 0.03, 0.012));
  const pillarL = new THREE.Mesh(pillarGeo, goldMetalMat);
  pillarL.position.set(-0.0205, 0.0825, -0.019);
  pillarL.rotation.z = 0.06;
  const pillarR = new THREE.Mesh(pillarGeo, goldMetalMat);
  pillarR.position.set(0.0205, 0.0825, -0.019);
  pillarR.rotation.z = -0.06;

  // Delicate snow-white outer bevel accent on the ultra-slim side arms
  const outerStrutGeo = trackGeo(new THREE.BoxGeometry(0.0018, 0.024, 0.008));
  const strutL = new THREE.Mesh(outerStrutGeo, snowCeramicMat);
  strutL.position.set(-0.0222, 0.0815, -0.019);
  strutL.rotation.z = 0.06;
  const strutR = new THREE.Mesh(outerStrutGeo, snowCeramicMat);
  strutR.position.set(0.0222, 0.0815, -0.019);
  strutR.rotation.z = -0.06;

  // Open-top curved golden corner eyebrows (leaves top-center wide open for unobstructed sight!)
  const browGeo = trackGeo(new THREE.BoxGeometry(0.0105, 0.0025, 0.011));
  const browL = new THREE.Mesh(browGeo, goldMetalMat);
  browL.position.set(-0.0168, 0.0985, -0.019);
  browL.rotation.z = 0.24;
  const browR = new THREE.Mesh(browGeo, goldMetalMat);
  browR.position.set(0.0168, 0.0985, -0.019);
  browR.rotation.z = -0.24;

  // Crystal-clear faintly tinted optical glass pane
  const holoGlassMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.085,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const holoGlass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.038, 0.029)), holoGlassMat);
  holoGlass.position.set(0, CANDY_CANE_OPTIC_CENTER_Y, -0.019);

  // Glowing holographic snowflake-star reticle (dead-center at y = 0.0845, toneMapped: false)
  const reticleMaterial = trackMat(
    new THREE.MeshBasicMaterial({
      map: textures.reticleMap,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    })
  );
  const reticlePlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.024, 0.024)), reticleMaterial);
  reticlePlane.position.set(0, CANDY_CANE_OPTIC_CENTER_Y, -0.0182);

  // Razor-sharp pinpoint ruby-white core dot right on the reticle center
  const centerDotMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xff4d6d,
      toneMapped: false,
      depthWrite: false,
    })
  );
  const centerDot = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.00135, 10)), centerDotMat);
  centerDot.position.set(0, CANDY_CANE_OPTIC_CENTER_Y, -0.0178);

  opticGroup.add(
    opticBase,
    opticBaseGoldPlate,
    opticRubyL,
    opticRubyR,
    pillarL,
    pillarR,
    strutL,
    strutR,
    browL,
    browR,
    holoGlass,
    reticlePlane,
    centerDot
  );
  g.add(opticGroup);

  // =========================================================================
  // 5. RECIPROCATING GOLDEN CHARGING HANDLE & BOLT CARRIER
  // =========================================================================
  const boltGroup = new THREE.Group();
  boltGroup.position.set(0, 0.022, -0.02);
  const boltCarrier = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.012, 0.018, 0.072)), goldMetalMat);
  boltCarrier.position.set(0.025, 0, 0);
  const chargingHandle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.028, 0.011, 0.017)), goldMetalMat);
  chargingHandle.position.set(0.039, 0.002, 0.012);
  boltGroup.add(boltCarrier, chargingHandle);
  g.add(boltGroup);

  // =========================================================================
  // 6. RUBY, SNOW & CANDY-CANE STOCK + PISTOL GRIP
  // =========================================================================
  const stockMain = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.045, 0.08, 0.228)), rubySnowBodyMat);
  stockMain.position.set(0, -0.018, 0.24);
  stockMain.rotation.x = 0.08;
  const stockCandyBand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.0475, 0.082, 0.068)), candyCaneMat);
  stockCandyBand.position.set(0, -0.022, 0.275);
  stockCandyBand.rotation.x = 0.08;
  const stockGoldCollar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.049, 0.086, 0.016)), goldMetalMat);
  stockGoldCollar.position.set(0, -0.01, 0.155);
  const stockButtpad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.048, 0.088, 0.022)), snowCeramicMat);
  stockButtpad.position.set(0, -0.026, 0.354);
  const stockButtGold = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.09, 0.008)), goldMetalMat);
  stockButtGold.position.set(0, -0.026, 0.342);
  g.add(stockMain, stockCandyBand, stockGoldCollar, stockButtpad, stockButtGold);

  const grip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.036, 0.095, 0.045)), snowCeramicMat);
  grip.position.set(0, -0.072, 0.095);
  grip.rotation.x = -0.32;
  const gripStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.038, 0.056, 0.042)), rubyLacquerMat);
  gripStripe.position.set(0, -0.072, 0.095);
  gripStripe.rotation.x = -0.32;
  const gripGoldCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.012, 0.049)), goldMetalMat);
  gripGoldCap.position.set(0, -0.115, 0.11);
  gripGoldCap.rotation.x = -0.32;
  g.add(grip, gripStripe, gripGoldCap);

  // =========================================================================
  // 7. HANDGUARD, BARREL, GOLD MUZZLE BRAKE & MINIATURE FAIRY-LIGHT GARLAND
  // =========================================================================
  const hgMain = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.054, 0.05, 0.194)), candyCaneMat);
  hgMain.position.set(0, 0.005, -0.22);
  const hgTopGuard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.048, 0.016, 0.196)), snowCeramicMat);
  hgTopGuard.position.set(0, 0.029, -0.22);
  const hgBottomRib = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.046, 0.012, 0.192)), rubyLacquerMat);
  hgBottomRib.position.set(0, -0.019, -0.22);
  g.add(hgMain, hgTopGuard, hgBottomRib);

  // 3 Gleaming Metallic Gold Barrel-Cage Rings
  const hgRingGeo = trackGeo(new THREE.BoxGeometry(0.059, 0.057, 0.01));
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(hgRingGeo, goldMetalMat);
    ring.position.set(0, 0.006, -0.148 - i * 0.072);
    g.add(ring);
  }

  // Frosted winter-steel barrel + gas tube + gleaming gold Christmas muzzle brake
  const barrel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0115, 0.0115, 0.35, 12)), frostedSteelMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.01, -0.4);
  const gasTube = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.009, 0.009, 0.18, 8)), frostedSteelMat);
  gasTube.rotation.x = Math.PI / 2;
  gasTube.position.set(0, 0.032, -0.24);
  const gasBlock = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.022, 0.034, 0.022)), goldMetalMat);
  gasBlock.position.set(0, 0.022, -0.335);

  const muzzleBrake = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0175, 0.015, 0.062, 10)), goldMetalMat);
  muzzleBrake.rotation.x = Math.PI / 2;
  muzzleBrake.position.set(0, 0.01, -0.57);
  const muzzleRubyBand = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.0182, 0.0182, 0.012, 10)),
    rubyLacquerMat
  );
  muzzleRubyBand.rotation.x = Math.PI / 2;
  muzzleRubyBand.position.set(0, 0.01, -0.556);
  // Low-profile front sight accent (kept well below optic line y = 0.0845!)
  const lowFrontPost = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.014, 0.02, 0.014)), goldMetalMat);
  lowFrontPost.position.set(0, 0.023, -0.515);
  g.add(barrel, gasTube, gasBlock, muzzleBrake, muzzleRubyBand, lowFrontPost);

  // Miniature Spiral Christmas Fairy-Light Wire + 4 Glowing Bulbs wrapped around handguard & barrel
  const spiralPts: THREE.Vector3[] = [];
  const spiralSteps = 28;
  for (let i = 0; i <= spiralSteps; i++) {
    const t = i / spiralSteps;
    const z = -0.145 - t * 0.305; // wraps across handguard & forward barrel
    const theta = t * Math.PI * 4.2 + 0.5;
    const rX = z > -0.32 ? 0.033 : 0.018;
    const rY = z > -0.32 ? 0.031 : 0.018;
    const centerY = z > -0.32 ? 0.008 : 0.011;
    spiralPts.push(new THREE.Vector3(Math.cos(theta) * rX, centerY + Math.sin(theta) * rY, z));
  }
  const spiralCurve = new THREE.CatmullRomCurve3(spiralPts);
  const wireGeo = trackGeo(new THREE.TubeGeometry(spiralCurve, 32, 0.0017, 5, false));
  const wireMesh = new THREE.Mesh(wireGeo, garlandWireMat);
  g.add(wireMesh);

  const socketGeo = trackGeo(new THREE.CylinderGeometry(0.0028, 0.0032, 0.0045, 6));
  const bulbGeo = trackGeo(new THREE.SphereGeometry(0.0052, 8, 6));
  const bulbPlacements: Array<{ pos: [number, number, number]; tiltZ: number }> = [
    { pos: [-0.0335, 0.024, -0.178], tiltZ: 0.55 }, // Left upper handguard (Ruby Red)
    { pos: [0.0335, 0.022, -0.242], tiltZ: -0.55 }, // Right upper handguard (Warm Gold)
    { pos: [-0.032, 0.025, -0.305], tiltZ: 0.45 }, // Forward handguard left (Icy Blue)
    { pos: [0.0175, 0.024, -0.408], tiltZ: -0.4 }, // Forward barrel crown (Warm Gold)
  ];
  const fairyBulbMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < bulbPlacements.length; i++) {
    const bp = bulbPlacements[i];
    const bulbHolder = new THREE.Group();
    bulbHolder.position.set(bp.pos[0], bp.pos[1], bp.pos[2]);
    bulbHolder.rotation.z = bp.tiltZ;

    const socket = new THREE.Mesh(socketGeo, goldMetalMat);
    const bulb = new THREE.Mesh(bulbGeo, fairyBulbMats[i % fairyBulbMats.length]);
    bulb.position.y = 0.005;
    bulb.scale.set(0.92, 1.28, 0.92);
    bulbHolder.add(socket, bulb);
    g.add(bulbHolder);
    fairyBulbMeshes.push(bulb);
  }

  // =========================================================================
  // 8. CANDY CANE STRIPED CURVED MAGAZINE WITH GOLDEN TRIM & BASEPLATE
  // =========================================================================
  const magGroup = new THREE.Group();
  const magUpper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.038, 0.088, 0.056)), candyCaneMat);
  magUpper.position.set(0, -0.065, -0.025);
  magUpper.rotation.x = 0.14;
  const magLower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.036, 0.088, 0.054)), candyCaneMat);
  magLower.position.set(0, -0.135, -0.048);
  magLower.rotation.x = 0.36;
  const magGoldCollar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.041, 0.011, 0.06)), goldMetalMat);
  magGoldCollar.position.set(0, -0.028, -0.018);
  magGoldCollar.rotation.x = 0.14;
  const magGoldSpine = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.008, 0.155, 0.006)), goldMetalMat);
  magGoldSpine.position.set(0, -0.102, -0.068);
  magGoldSpine.rotation.x = 0.25;
  const magGoldBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.041, 0.014, 0.062)), goldMetalMat);
  magGoldBase.position.set(0, -0.175, -0.065);
  magGoldBase.rotation.x = 0.36;
  magGroup.add(magUpper, magLower, magGoldCollar, magGoldSpine, magGoldBase);
  g.add(magGroup);

  // =========================================================================
  // 9. BESPOKE ICY-BLUE & WHITE-GOLD MUZZLE STARBURST OVERLAY (Zero PointLights)
  // =========================================================================
  const customFlashGroup = new THREE.Group();
  customFlashGroup.position.set(CANDY_CANE_MUZZLE_POS[0], CANDY_CANE_MUZZLE_POS[1], CANDY_CANE_MUZZLE_POS[2]);
  customFlashGroup.visible = false;

  const iceFlashMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    })
  );
  const goldCoreFlashMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfff3b0,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    })
  );

  const iceBladeGeo = trackGeo(new THREE.PlaneGeometry(0.18, 0.055));
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Mesh(iceBladeGeo, iceFlashMat);
    blade.rotation.z = (i * Math.PI) / 3;
    customFlashGroup.add(blade);
  }
  const coreStar = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.036, 0)), goldCoreFlashMat);
  coreStar.scale.set(1.0, 1.0, 2.3);
  customFlashGroup.add(coreStar);
  g.add(customFlashGroup);

  // Optional First-Person Sculpted Tactical Hands & Sleeves
  if (options.includeHands) {
    const gMat = options.gloveMat ?? snowCeramicMat;
    const sMat = options.sleeveMat ?? rubyLacquerMat;
    g.add(
      buildSculptedTacticalHands(trackGeo, gMat, sMat, goldMetalMat, {
        rightPos: [0.006, -0.072, 0.098],
        leftPos: [-0.012, -0.032, -0.225],
      })
    );
  }

  // Runtime animation state (zero GC allocations per frame)
  let boltKickZ = 0;
  let flashTimer = 0;
  let charmAngleZ = 0;
  let charmVelZ = 0;
  let charmAngleX = 0;
  let charmVelX = 0;

  const triggerShot = () => {
    boltKickZ = 0.068;
    flashTimer = 0.062;
    customFlashGroup.visible = true;
    customFlashGroup.rotation.z = (customFlashGroup.rotation.z + 1.15) % (Math.PI * 2);
    customFlashGroup.scale.setScalar(0.95 + (Math.sin(boltKickZ * 90) * 0.1 + 0.1));
    // Kick the hanging bell charm backward & slightly outward on recoil
    charmVelX += 3.8;
    charmVelZ -= 1.6;
  };

  const updateAnimation = (
    dt: number,
    elapsedSec: number,
    animateFx: boolean,
    swayInputX = 0,
    swayInputY = 0
  ) => {
    const clampedDt = Math.min(0.05, Math.max(0, dt));

    // Reciprocating golden bolt carrier
    if (boltKickZ > 0) {
      boltKickZ = Math.max(0, boltKickZ - clampedDt * 0.95);
      boltGroup.position.z = -0.02 + boltKickZ;
    }

    // Short crisp icy-blue & white-gold muzzle starburst
    if (flashTimer > 0) {
      flashTimer -= clampedDt;
      if (flashTimer <= 0) {
        customFlashGroup.visible = false;
      } else {
        const ratio = flashTimer / 0.062;
        iceFlashMat.opacity = 0.92 * ratio;
        goldCoreFlashMat.opacity = 0.96 * ratio;
      }
    }

    if (!animateFx) {
      snowflakeMaterial.emissiveIntensity = 1.25;
      charmPivot.rotation.set(0, 0, 0);
      return;
    }

    // 1. Gentle rhythmic winter pulse on the raised 3D crystalline snowflake emblem
    const snowPulse = 0.5 + 0.5 * Math.sin(elapsedSec * 2.4);
    snowflakeMaterial.emissiveIntensity = 0.95 + snowPulse * 0.85 + boltKickZ * 4.5;

    // 2. Subtle alternating sparkle scale breath on the 4 miniature fairy-light bulbs
    for (let i = 0; i < fairyBulbMeshes.length; i++) {
      const bWave = 0.92 + 0.12 * Math.sin(elapsedSec * 3.1 + i * 1.55);
      fairyBulbMeshes[i].scale.set(0.92 * bWave, 1.28 * bWave, 0.92 * bWave);
    }

    // 3. Lightweight damped pendulum sway for the golden jingle-bell weapon charm
    const targetZ = Math.max(-0.42, Math.min(0.42, -swayInputX * 0.95 + Math.sin(elapsedSec * 2.2) * 0.045));
    const targetX = Math.max(-0.45, Math.min(0.45, swayInputY * 0.85 + Math.cos(elapsedSec * 1.8) * 0.035));
    const stiffness = 46;
    const damping = 7.2;
    charmVelZ += ((targetZ - charmAngleZ) * stiffness - charmVelZ * damping) * clampedDt;
    charmVelX += ((targetX - charmAngleX) * stiffness - charmVelX * damping) * clampedDt;
    charmAngleZ = Math.max(-0.55, Math.min(0.55, charmAngleZ + charmVelZ * clampedDt));
    charmAngleX = Math.max(-0.55, Math.min(0.55, charmAngleX + charmVelX * clampedDt));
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
    muzzlePos: new THREE.Vector3(
      CANDY_CANE_MUZZLE_POS[0],
      CANDY_CANE_MUZZLE_POS[1],
      CANDY_CANE_MUZZLE_POS[2]
    ),
    opticCenterY: CANDY_CANE_OPTIC_CENTER_Y,
    fairyBulbCount: fairyBulbMeshes.length,
    goldMaterial: goldMetalMat,
    snowflakeMaterial,
    reticleMaterial,
    triggerShot,
    updateAnimation,
    dispose,
  };
}

// =============================================================================
// POOLED FROST-GOLD MUZZLE SPARKS VFX (1 InstancedMesh Draw Call, 0 Lights)
// =============================================================================

interface PooledFrostSparkSlot {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  baseScale: number;
  rot: number;
  gravity: number;
}

interface PooledCandyRingSlot {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  maxRadius: number;
}

interface PooledCandyEmblemSlot {
  active: boolean;
  group: THREE.Group;
  starMat: THREE.MeshBasicMaterial;
  bellMat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  startY: number;
}

const _frostDummy = new THREE.Object3D();
const _frostColor = new THREE.Color();
const FROST_SPARK_PALETTE = [0x7dd3fc, 0xe0f2fe, 0xfde047, 0xffffff];
// Festive ruby-red crystals, bright golden stars, pure white snow motes
const CANDY_KILL_PALETTE = [
  0xe11d48, // ruby crimson
  0xfbbf24, // rich festive gold
  0xffffff, // pure snow white
  0xff1e42, // bright ruby gem
  0xfde047, // sparkling star gold
  0xe0f2fe, // snow crystal
];

export class CandyCaneVfxPool {
  private readonly scene: THREE.Scene;
  private readonly instanced: THREE.InstancedMesh;
  private readonly geo: THREE.BufferGeometry;
  private readonly mat: THREE.MeshBasicMaterial;
  private readonly slots: PooledFrostSparkSlot[] = [];

  private readonly ringGeo: THREE.BufferGeometry;
  private readonly rings: PooledCandyRingSlot[] = [];

  private readonly emblemStarGeo: THREE.BufferGeometry;
  private readonly emblemBellGeo: THREE.BufferGeometry;
  private readonly emblems: PooledCandyEmblemSlot[] = [];

  private cursor = 0;
  private ringCursor = 0;
  private emblemCursor = 0;
  private activeCount = 0;

  constructor(scene: THREE.Scene, maxParticles = CANDY_CANE_MAX_POOLED_PARTICLES) {
    this.scene = scene;
    const cap = Math.max(16, Math.min(CANDY_CANE_MAX_POOLED_PARTICLES, maxParticles));
    this.geo = new THREE.OctahedronGeometry(0.056, 0);
    this.mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.instanced = new THREE.InstancedMesh(this.geo, this.mat, cap);
    this.instanced.frustumCulled = false;
    this.instanced.visible = false;

    _frostDummy.position.set(0, -999, 0);
    _frostDummy.scale.set(0, 0, 0);
    _frostDummy.updateMatrix();
    for (let i = 0; i < cap; i++) {
      this.instanced.setMatrixAt(i, _frostDummy.matrix);
      this.instanced.setColorAt(i, _frostColor.setHex(0x7dd3fc));
      this.slots.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.34,
        baseScale: 1,
        rot: 0,
        gravity: 1.2,
      });
    }
    this.instanced.instanceMatrix.needsUpdate = true;
    if (this.instanced.instanceColor) this.instanced.instanceColor.needsUpdate = true;
    scene.add(this.instanced);

    // Pooled expanding golden-ruby ground shockwave rings (0 PointLights)
    this.ringGeo = new THREE.RingGeometry(0.36, 0.54, 24);
    for (let i = 0; i < 4; i++) {
      const rMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xfbbf24 : 0xf43f5e,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const rMesh = new THREE.Mesh(this.ringGeo, rMat);
      rMesh.rotation.x = -Math.PI / 2;
      rMesh.visible = false;
      rMesh.frustumCulled = false;
      scene.add(rMesh);
      this.rings.push({
        active: false,
        mesh: rMesh,
        mat: rMat,
        life: 0,
        maxLife: 0.48,
        maxRadius: 2.3,
      });
    }

    // Pooled rising & spinning golden star-bell emblems (shared geometries, toneMapped: false)
    this.emblemStarGeo = new THREE.OctahedronGeometry(0.16, 0);
    this.emblemBellGeo = new THREE.ConeGeometry(0.14, 0.22, 6);
    for (let i = 0; i < 3; i++) {
      const eGroup = new THREE.Group();
      const starMat = new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const bellMat = new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        toneMapped: false,
      });
      const starMesh = new THREE.Mesh(this.emblemStarGeo, starMat);
      starMesh.position.y = 0.14;
      starMesh.scale.set(1.05, 1.35, 0.55);
      const bellMesh = new THREE.Mesh(this.emblemBellGeo, bellMat);
      bellMesh.position.y = -0.06;
      eGroup.add(bellMesh);
      eGroup.add(starMesh);
      eGroup.visible = false;
      scene.add(eGroup);
      this.emblems.push({
        active: false,
        group: eGroup,
        starMat,
        bellMat,
        life: 0,
        maxLife: 0.78,
        startY: 0,
      });
    }
  }

  public spawnMuzzleFrostSparks(
    origin: THREE.Vector3,
    intensityScale = 1.0,
    disabled = false
  ): number {
    if (disabled || intensityScale <= 0.05) return 0;
    const count = Math.max(2, Math.min(5, Math.round(4.5 * intensityScale)));
    const cap = this.slots.length;
    for (let i = 0; i < count; i++) {
      const idx = this.cursor;
      this.cursor = (this.cursor + 1) % cap;
      const slot = this.slots[idx];
      if (!slot.active) this.activeCount++;
      slot.active = true;
      const a = (i / count) * Math.PI * 2 + idx * 0.6;
      slot.pos.set(
        origin.x + Math.cos(a) * 0.04,
        origin.y + Math.sin(a) * 0.03,
        origin.z + Math.sin(a * 1.4) * 0.04
      );
      slot.vel.set(
        Math.cos(a) * (0.45 + (i % 3) * 0.18),
        0.38 + (i % 2) * 0.42,
        Math.sin(a) * (0.45 + (i % 2) * 0.2)
      );
      slot.maxLife = 0.24 + (i % 3) * 0.06;
      slot.life = slot.maxLife;
      slot.baseScale = 0.24 + (i % 3) * 0.08;
      slot.rot = a;
      slot.gravity = 1.2;
      this.instanced.setColorAt(
        idx,
        _frostColor.setHex(FROST_SPARK_PALETTE[(idx + i) % FROST_SPARK_PALETTE.length])
      );
    }
    if (this.instanced.instanceColor) this.instanced.instanceColor.needsUpdate = true;
    this.instanced.visible = true;
    return count;
  }

  /**
   * Signature festive kill effect for "AK-47: Candy Cane Sovereign":
   * - 14–18 pooled ruby red crystals, golden stars & white snow motes
   * - Expanding golden-ruby ground shockwave ring
   * - Small spinning & rising golden star/bell emblem that fades cleanly
   */
  public spawnCandyCaneKillBurst(
    worldPos: THREE.Vector3,
    isHeadshot = false,
    intensityScale = 1.0,
    disabled = false,
    groundY?: number
  ): number {
    if (disabled || intensityScale <= 0.05) return 0;

    const targetCount = isHeadshot
      ? 18
      : Math.max(14, Math.min(18, Math.round(14 + 2 * Math.min(1, intensityScale))));
    const cap = this.slots.length;
    const burstScale = isHeadshot ? 1.25 : 1.0;

    for (let i = 0; i < targetCount; i++) {
      const idx = this.cursor;
      this.cursor = (this.cursor + 1) % cap;
      const slot = this.slots[idx];
      if (!slot.active) this.activeCount++;
      slot.active = true;

      const azimuth = (i / targetCount) * Math.PI * 2 + (i % 3) * 0.21;
      const elev = 0.12 + ((i % 4) / 3) * 0.95;
      const speed = (2.1 + (i % 4) * 0.72) * burstScale;
      const horiz = Math.cos(elev) * speed;

      slot.pos.set(
        worldPos.x + Math.cos(azimuth) * 0.16,
        worldPos.y + ((i % 3) - 1) * 0.16,
        worldPos.z + Math.sin(azimuth) * 0.16
      );
      slot.vel.set(
        Math.cos(azimuth) * horiz,
        Math.sin(elev) * speed + (isHeadshot ? 1.85 : 1.35),
        Math.sin(azimuth) * horiz
      );
      slot.maxLife = (isHeadshot ? 0.68 : 0.56) + (i % 3) * 0.07;
      slot.life = slot.maxLife;
      slot.baseScale = (i % 3 === 2 ? 0.68 : 1.05 + (i % 3) * 0.18) * (isHeadshot ? 1.15 : 1.0);
      slot.rot = azimuth;
      slot.gravity = i % 3 === 2 ? 1.5 : 3.8; // Snow motes float lighter than ruby/gold crystals

      this.instanced.setColorAt(
        idx,
        _frostColor.setHex(CANDY_KILL_PALETTE[i % CANDY_KILL_PALETTE.length])
      );
    }
    if (this.instanced.instanceColor) this.instanced.instanceColor.needsUpdate = true;
    this.instanced.visible = true;

    // Ground golden-ruby shockwave ring(s)
    const ringFloorY = typeof groundY === 'number' ? groundY + 0.08 : Math.max(0.08, worldPos.y - 1.02);
    const ringCount = isHeadshot ? 2 : 1;
    for (let r = 0; r < ringCount; r++) {
      const ring = this.rings[this.ringCursor];
      this.ringCursor = (this.ringCursor + 1) % this.rings.length;
      ring.active = true;
      ring.maxLife = isHeadshot ? 0.56 - r * 0.08 : 0.48;
      ring.life = ring.maxLife;
      ring.maxRadius = r === 0 ? (isHeadshot ? 3.1 : 2.35) : 1.9;
      ring.mesh.position.set(worldPos.x, ringFloorY + r * 0.04, worldPos.z);
      ring.mesh.scale.setScalar(0.28);
      ring.mat.color.setHex(r === 0 ? 0xfbbf24 : 0xe11d48);
      ring.mat.opacity = 0.9;
      ring.mesh.visible = true;
    }

    // Small spinning & rising golden star-bell emblem
    const emblem = this.emblems[this.emblemCursor];
    this.emblemCursor = (this.emblemCursor + 1) % this.emblems.length;
    emblem.active = true;
    emblem.maxLife = isHeadshot ? 0.86 : 0.74;
    emblem.life = emblem.maxLife;
    emblem.startY = worldPos.y + 0.25;
    emblem.group.position.set(worldPos.x, emblem.startY, worldPos.z);
    emblem.group.rotation.set(0, 0, 0);
    emblem.group.scale.setScalar(isHeadshot ? 1.18 : 0.95);
    emblem.starMat.opacity = 0.96;
    emblem.bellMat.opacity = 0.92;
    emblem.group.visible = true;

    return targetCount;
  }

  public update(dt: number): void {
    if (dt <= 0) return;
    const clampedDt = Math.min(0.05, dt);

    if (this.instanced.visible) {
      let alive = 0;
      for (let i = 0; i < this.slots.length; i++) {
        const s = this.slots[i];
        if (!s.active) continue;
        s.life -= clampedDt;
        if (s.life <= 0) {
          s.active = false;
          _frostDummy.position.set(0, -999, 0);
          _frostDummy.scale.set(0, 0, 0);
          _frostDummy.updateMatrix();
          this.instanced.setMatrixAt(i, _frostDummy.matrix);
          continue;
        }
        alive++;
        s.vel.y -= s.gravity * clampedDt;
        s.pos.addScaledVector(s.vel, clampedDt);
        s.rot += 6.2 * clampedDt;
        const sc = s.baseScale * Math.max(0.02, s.life / s.maxLife);
        _frostDummy.position.copy(s.pos);
        _frostDummy.rotation.set(s.rot, s.rot * 1.2, 0);
        _frostDummy.scale.setScalar(sc);
        _frostDummy.updateMatrix();
        this.instanced.setMatrixAt(i, _frostDummy.matrix);
      }
      this.activeCount = alive;
      this.instanced.instanceMatrix.needsUpdate = true;
      if (alive === 0) {
        this.instanced.visible = false;
      }
    }

    // Update golden-ruby ground shockwave rings
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      if (!r.active) continue;
      r.life -= clampedDt;
      if (r.life <= 0) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const prog = 1 - r.life / r.maxLife;
      const eased = 1 - Math.pow(1 - prog, 2.3);
      r.mesh.scale.setScalar(0.28 + eased * r.maxRadius);
      r.mat.opacity = (1 - prog) * 0.88;
    }

    // Update rising & spinning golden star-bell emblems
    for (let i = 0; i < this.emblems.length; i++) {
      const em = this.emblems[i];
      if (!em.active) continue;
      em.life -= clampedDt;
      if (em.life <= 0) {
        em.active = false;
        em.group.visible = false;
        continue;
      }
      const prog = 1 - em.life / em.maxLife;
      const easedRise = 1 - Math.pow(1 - prog, 2);
      em.group.position.y = em.startY + easedRise * 1.35;
      em.group.rotation.y += clampedDt * 6.8;
      const fade = prog < 0.65 ? 1 : Math.max(0, (1 - prog) / 0.35);
      em.starMat.opacity = 0.96 * fade;
      em.bellMat.opacity = 0.92 * fade;
    }
  }

  public clear(): void {
    _frostDummy.position.set(0, -999, 0);
    _frostDummy.scale.set(0, 0, 0);
    _frostDummy.updateMatrix();
    for (let i = 0; i < this.slots.length; i++) {
      this.slots[i].active = false;
      this.instanced.setMatrixAt(i, _frostDummy.matrix);
    }
    this.activeCount = 0;
    this.instanced.instanceMatrix.needsUpdate = true;
    this.instanced.visible = false;

    for (let i = 0; i < this.rings.length; i++) {
      this.rings[i].active = false;
      this.rings[i].mesh.visible = false;
    }
    for (let i = 0; i < this.emblems.length; i++) {
      this.emblems[i].active = false;
      this.emblems[i].group.visible = false;
    }
  }

  public getActiveParticleCount(): number {
    return this.activeCount;
  }

  public getActiveRingCount(): number {
    let n = 0;
    for (let i = 0; i < this.rings.length; i++) {
      if (this.rings[i].active) n++;
    }
    return n;
  }

  public getActiveEmblemCount(): number {
    let n = 0;
    for (let i = 0; i < this.emblems.length; i++) {
      if (this.emblems[i].active) n++;
    }
    return n;
  }

  public dispose(): void {
    this.scene.remove(this.instanced);
    this.geo.dispose();
    this.mat.dispose();
    for (let i = 0; i < this.rings.length; i++) {
      this.scene.remove(this.rings[i].mesh);
      this.rings[i].mat.dispose();
    }
    this.ringGeo.dispose();
    for (let i = 0; i < this.emblems.length; i++) {
      this.scene.remove(this.emblems[i].group);
      this.emblems[i].starMat.dispose();
      this.emblems[i].bellMat.dispose();
    }
    this.emblemStarGeo.dispose();
    this.emblemBellGeo.dispose();
  }
}
