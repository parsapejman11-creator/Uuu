import * as THREE from 'three';
import type { WeaponMaterialLibrary, WeaponModelResult } from './weaponModels3d';
import {
  EPIC_M249_SAKURA_CRIMSON_HEX,
  EPIC_M249_SAKURA_IMAGE_URL,
  EPIC_M249_SAKURA_PINK_HEX,
} from './christmasEvent';

/**
 * Epic M249 SAW skin ("M249: Sakura Crimson") — Christmas Gift Event Reward.
 *
 * Strictly Epic-tier craft & 60fps mobile optimization:
 * - Identical silhouette, dimensions, and standard open holo/iron sight as standard M249 (NO extra 3D attachments, NO custom scope, NO kill VFX, NO PointLights).
 * - Deep crimson (#7a2233), pastel pink (#f4a4b8), matte black (#15171d), and brushed silver (#d4dbe6) finish.
 * - Clean, aspect-correct Sakura artwork texture composited once via shared CanvasTexture onto
 *   both the main receiver body and the 100-round ammo box (zero Z-fighting, zero duplicate image downloads).
 */

interface SharedSakuraTextures {
  receiverSide: THREE.CanvasTexture;
  ammoBoxSide: THREE.CanvasTexture;
}

let cachedTextures: SharedSakuraTextures | null = null;
let artworkLoadStarted = false;
let loadedArtworkImage: HTMLImageElement | null = null;

function drawReceiverSideCanvas(ctx: CanvasRenderingContext2D, w: number, h: number, img: HTMLImageElement | null): void {
  // Base deep crimson anodized receiver coat
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#5a1624');
  bg.addColorStop(0.5, EPIC_M249_SAKURA_CRIMSON_HEX);
  bg.addColorStop(1, '#4c121e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Matte black lower tactical band & brushed silver upper pinstripe
  ctx.fillStyle = '#14161c';
  ctx.fillRect(0, h * 0.78, w, h * 0.22);
  ctx.fillStyle = '#d4dbe6';
  ctx.fillRect(0, 0, w, 5);
  ctx.fillStyle = EPIC_M249_SAKURA_PINK_HEX;
  ctx.fillRect(0, 6, w, 4);
  ctx.fillRect(0, h * 0.75, w, 4);

  // Subtle pastel pink diagonal racing accents on front section
  ctx.save();
  ctx.fillStyle = 'rgba(244, 164, 184, 0.36)';
  for (let i = 0; i < 3; i++) {
    const x0 = 28 + i * 24;
    ctx.beginPath();
    ctx.moveTo(x0, 14);
    ctx.lineTo(x0 + 12, 14);
    ctx.lineTo(x0 - 8, h * 0.72);
    ctx.lineTo(x0 - 20, h * 0.72);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Framed Sakura artwork panel cleanly inset on main receiver flank (aspect-preserving, zero stretch)
  const panelX = 148;
  const panelY = 12;
  const panelW = 246;
  const panelH = h - 34;

  ctx.fillStyle = '#111318';
  ctx.fillRect(panelX - 4, panelY - 3, panelW + 8, panelH + 6);

  if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(panelX, panelY, panelW, panelH);
    ctx.clip();
    // Draw clean upper-portrait crop focused on face/shoulders so it reads crisply on the long receiver
    const srcW = img.naturalWidth;
    const srcH = Math.min(img.naturalHeight, Math.round(srcW * (panelH / panelW) * 1.12));
    const srcY = Math.round(img.naturalHeight * 0.03);
    ctx.drawImage(img, 0, srcY, srcW, srcH, panelX, panelY, panelW, panelH);
    ctx.restore();
  } else {
    const placeholder = ctx.createLinearGradient(panelX, panelY, panelX + panelW, panelY + panelH);
    placeholder.addColorStop(0, '#9b2d42');
    placeholder.addColorStop(1, EPIC_M249_SAKURA_PINK_HEX);
    ctx.fillStyle = placeholder;
    ctx.fillRect(panelX, panelY, panelW, panelH);
  }

  // Crisp pastel pink + silver border around artwork panel
  ctx.strokeStyle = EPIC_M249_SAKURA_PINK_HEX;
  ctx.lineWidth = 3;
  ctx.strokeRect(panelX, panelY, panelW, panelH);

  // Compact metallic silver "SAKURA // 100" stencil on rear receiver
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText('SAKURA', 412, 52);
  ctx.fillStyle = EPIC_M249_SAKURA_PINK_HEX;
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText('M249 EPIC', 412, 74);
}

function drawAmmoBoxCanvas(ctx: CanvasRenderingContext2D, size: number, img: HTMLImageElement | null): void {
  // Deep crimson heavy polymer frame
  ctx.fillStyle = EPIC_M249_SAKURA_CRIMSON_HEX;
  ctx.fillRect(0, 0, size, size);

  // Dark gunmetal perimeter trim & pastel pink inner frame
  const pad = 22;
  ctx.fillStyle = '#14161d';
  ctx.fillRect(pad - 8, pad - 8, size - (pad - 8) * 2, size - (pad - 8) * 2);

  const innerX = pad;
  const innerY = pad;
  const innerW = size - pad * 2;
  const innerH = size - pad * 2;

  if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(innerX, innerY, innerW, innerH);
    ctx.clip();
    // Square-ish ammo box face fits the vertical character portrait cleanly with top-aligned framing
    const srcW = img.naturalWidth;
    const srcH = Math.min(img.naturalHeight, Math.round(srcW * 1.08));
    const srcY = Math.round(img.naturalHeight * 0.01);
    ctx.drawImage(img, 0, srcY, srcW, srcH, innerX, innerY, innerW, innerH);
    ctx.restore();
  } else {
    const grad = ctx.createLinearGradient(innerX, innerY, innerX, innerY + innerH);
    grad.addColorStop(0, EPIC_M249_SAKURA_PINK_HEX);
    grad.addColorStop(1, EPIC_M249_SAKURA_CRIMSON_HEX);
    ctx.fillStyle = grad;
    ctx.fillRect(innerX, innerY, innerW, innerH);
  }

  // Pastel pink & brushed silver corner brackets
  ctx.strokeStyle = EPIC_M249_SAKURA_PINK_HEX;
  ctx.lineWidth = 8;
  ctx.strokeRect(innerX, innerY, innerW, innerH);

  ctx.strokeStyle = '#d4dbe6';
  ctx.lineWidth = 3;
  ctx.strokeRect(innerX - 7, innerY - 7, innerW + 14, innerH + 14);
}

function getSharedSakuraTextures(maxAnisotropy = 4): SharedSakuraTextures {
  if (cachedTextures) {
    cachedTextures.receiverSide.anisotropy = Math.max(cachedTextures.receiverSide.anisotropy, maxAnisotropy);
    cachedTextures.ammoBoxSide.anisotropy = Math.max(cachedTextures.ammoBoxSide.anisotropy, maxAnisotropy);
    return cachedTextures;
  }

  const recCanvas = document.createElement('canvas');
  recCanvas.width = 512;
  recCanvas.height = 128;
  const recCtx = recCanvas.getContext('2d');
  if (recCtx) drawReceiverSideCanvas(recCtx, recCanvas.width, recCanvas.height, loadedArtworkImage);

  const ammoCanvas = document.createElement('canvas');
  ammoCanvas.width = 512;
  ammoCanvas.height = 512;
  const ammoCtx = ammoCanvas.getContext('2d');
  if (ammoCtx) drawAmmoBoxCanvas(ammoCtx, ammoCanvas.width, loadedArtworkImage);

  const receiverSide = new THREE.CanvasTexture(recCanvas);
  receiverSide.colorSpace = THREE.SRGBColorSpace;
  receiverSide.anisotropy = maxAnisotropy;
  receiverSide.needsUpdate = true;

  const ammoBoxSide = new THREE.CanvasTexture(ammoCanvas);
  ammoBoxSide.colorSpace = THREE.SRGBColorSpace;
  ammoBoxSide.anisotropy = maxAnisotropy;
  ammoBoxSide.needsUpdate = true;

  cachedTextures = { receiverSide, ammoBoxSide };

  if (!artworkLoadStarted && typeof Image !== 'undefined') {
    artworkLoadStarted = true;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      loadedArtworkImage = img;
      if (recCtx) drawReceiverSideCanvas(recCtx, recCanvas.width, recCanvas.height, img);
      if (ammoCtx) drawAmmoBoxCanvas(ammoCtx, ammoCanvas.width, img);
      receiverSide.needsUpdate = true;
      ammoBoxSide.needsUpdate = true;
    };
    img.src = EPIC_M249_SAKURA_IMAGE_URL;
    if (img.complete && img.naturalWidth > 0) {
      loadedArtworkImage = img;
      if (recCtx) drawReceiverSideCanvas(recCtx, recCanvas.width, recCanvas.height, img);
      if (ammoCtx) drawAmmoBoxCanvas(ammoCtx, ammoCanvas.width, img);
      receiverSide.needsUpdate = true;
      ammoBoxSide.needsUpdate = true;
    }
  }

  return cachedTextures;
}

export interface BuildSakuraM249Options {
  baseMats: WeaponMaterialLibrary;
  includeHands?: boolean;
  maxAnisotropy?: number;
}

/**
 * Builds the Epic "M249: Sakura Crimson" model matching the exact standard M249 geometry
 * & standard sight, skinned in crimson (#7a2233), pastel pink (#f4a4b8), matte black & silver,
 * with crisp Sakura artwork decals on both the receiver body and the 100-round ammo box.
 */
export function buildSakuraCrimsonM249(options: BuildSakuraM249Options): WeaponModelResult {
  const { baseMats, includeHands = true, maxAnisotropy = 4 } = options;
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

  const tex = getSharedSakuraTextures(maxAnisotropy);

  // Epic Sakura palette materials (zero PointLights, PBR metalness/roughness variation >= 0.25)
  const crimsonBodyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7a2233,
      roughness: 0.34,
      metalness: 0.56,
    })
  );
  const pastelPinkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf4a4b8,
      roughness: 0.28,
      metalness: 0.22,
    })
  );
  const matteBlackMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x16181f,
      roughness: 0.72,
      metalness: 0.24,
    })
  );
  const silverAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd4dbe6,
      roughness: 0.22,
      metalness: 0.86,
    })
  );
  const receiverDecalMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.receiverSide,
      color: 0xffffff,
      roughness: 0.3,
      metalness: 0.26,
    })
  );
  const ammoDecalMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.ammoBoxSide,
      color: 0xffffff,
      roughness: 0.38,
      metalness: 0.14,
    })
  );

  const g = new THREE.Group();

  // 1. Main Receiver Body (exact standard M249 BoxGeometry with Sakura artwork on both ±X flanks!)
  const recMaterials: THREE.Material[] = [
    receiverDecalMat, // +X right side
    receiverDecalMat, // -X left side (clearly visible in first-person view!)
    crimsonBodyMat,   // +Y top
    matteBlackMat,    // -Y bottom
    crimsonBodyMat,   // +Z rear
    crimsonBodyMat,   // -Z front
  ];
  const rec = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.07, 0.082, 0.35)), recMaterials);
  const feedCover = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.062, 0.024, 0.295)), crimsonBodyMat);
  feedCover.position.set(0, 0.052, -0.01);
  // Subtle pastel pink trim strip along feed cover top edges
  const feedTrimL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.005, 0.005, 0.285)), pastelPinkMat);
  feedTrimL.position.set(-0.029, 0.063, -0.01);
  const feedTrimR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.005, 0.005, 0.285)), pastelPinkMat);
  feedTrimR.position.set(0.029, 0.063, -0.01);
  g.add(rec, feedCover, feedTrimL, feedTrimR);

  // 2. Standard Picatinny Rail + EXACT standard open holo sight (no custom Epic scope!)
  const railBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.026, 0.006, 0.22)), matteBlackMat);
  railBase.position.set(0, 0.065, -0.01);
  g.add(railBase);
  const toothGeo = trackGeo(new THREE.BoxGeometry(0.029, 0.0035, 0.008));
  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    const tooth = new THREE.Mesh(toothGeo, matteBlackMat);
    tooth.position.set(0, 0.0695, -0.12 + 0.22 * t);
    g.add(tooth);
  }
  const holoGroup = new THREE.Group();
  const hBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.036, 0.011, 0.068)), matteBlackMat);
  hBase.position.set(0, 0.0055, 0);
  const hWallGeo = trackGeo(new THREE.BoxGeometry(0.005, 0.034, 0.03));
  const hWallL = new THREE.Mesh(hWallGeo, matteBlackMat);
  hWallL.position.set(-0.0155, 0.028, 0);
  const hWallR = new THREE.Mesh(hWallGeo, matteBlackMat);
  hWallR.position.set(0.0155, 0.028, 0);
  const hTopArch = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.036, 0.005, 0.03)), silverAccentMat);
  hTopArch.position.set(0, 0.0425, 0);
  const hBattery = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.032, 0.016, 0.022)), crimsonBodyMat);
  hBattery.position.set(0, 0.018, -0.023);
  const hGlass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.0255, 0.027)), baseMats.opticGlass);
  hGlass.position.set(0, 0.028, 0.001);
  const hDot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.0021, 8, 8)), baseMats.reticleAmber);
  hDot.position.set(0, 0.028, 0.002);
  const hRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.0072, 0.0085, 20)), baseMats.reticleAmber);
  hRing.position.set(0, 0.028, 0.002);
  holoGroup.add(hBase, hWallL, hWallR, hTopArch, hBattery, hGlass, hDot, hRing);
  holoGroup.position.set(0, 0.068, 0.015);
  g.add(holoGroup);

  // 3. Articulated Silver Charging Handle
  const boltGroup = new THREE.Group();
  boltGroup.position.set(0.044, 0.024, -0.015);
  const chArm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.026, 0.012, 0.026)), silverAccentMat);
  const chKnob = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.022, 8)), pastelPinkMat);
  chKnob.position.set(0.014, 0, 0);
  boltGroup.add(chArm, chKnob);
  g.add(boltGroup);

  // 4. Barrel Heat Shield (Pastel Pink & Crimson), Lower Handguard (Matte Black), Fluted Barrel & Silver Bipod
  const heatShield = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.062, 0.036, 0.255)), pastelPinkMat);
  heatShield.position.set(0, 0.024, -0.27);
  const ventHoleGeo = trackGeo(new THREE.CylinderGeometry(0.006, 0.006, 0.04, 8));
  for (let i = 0; i < 6; i++) {
    const vL = new THREE.Mesh(ventHoleGeo, matteBlackMat);
    vL.position.set(-0.018, 0.026, -0.17 - i * 0.038);
    const vR = new THREE.Mesh(ventHoleGeo, matteBlackMat);
    vR.position.set(0.018, 0.026, -0.17 - i * 0.038);
    g.add(vL, vR);
  }
  const lowerHg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.064, 0.036, 0.25)), matteBlackMat);
  lowerHg.position.set(0, -0.018, -0.265);
  const barrel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.014, 0.016, 0.42, 14)), matteBlackMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.02, -0.44);
  const gasCylinder = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.26, 10)), silverAccentMat);
  gasCylinder.rotation.x = Math.PI / 2;
  gasCylinder.position.set(0, -0.008, -0.41);
  const flashHider = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.016, 0.065, 10)), silverAccentMat);
  flashHider.rotation.x = Math.PI / 2;
  flashHider.position.set(0, 0.02, -0.64);
  const frontSight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.02, 0.036, 0.02)), crimsonBodyMat);
  frontSight.position.set(0, 0.046, -0.56);
  const bipodL = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0055, 0.0055, 0.21, 8)), silverAccentMat);
  bipodL.rotation.x = Math.PI / 2;
  bipodL.position.set(-0.03, -0.044, -0.37);
  const bipodR = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0055, 0.0055, 0.21, 8)), silverAccentMat);
  bipodR.rotation.x = Math.PI / 2;
  bipodR.position.set(0.03, -0.044, -0.37);
  g.add(heatShield, lowerHg, barrel, gasCylinder, flashHider, frontSight, bipodL, bipodR);

  // 5. Crimson & Black Stock + Grip
  const stock = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.052, 0.094, 0.235)), crimsonBodyMat);
  stock.position.set(0, -0.012, 0.26);
  const stockStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.054, 0.014, 0.22)), pastelPinkMat);
  stockStripe.position.set(0, 0.024, 0.26);
  const stockButt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.054, 0.1, 0.024)), matteBlackMat);
  stockButt.position.set(0, -0.012, 0.382);
  const grip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.038, 0.098, 0.048)), matteBlackMat);
  grip.position.set(0, -0.074, 0.1);
  grip.rotation.x = -0.28;
  g.add(stock, stockStripe, stockButt, grip);

  // 6. 100-Round Ammo Box with Crisp Sakura Artwork on all 4 vertical sides + Brass Cartridge Belt
  const magGroup = new THREE.Group();
  const ammoBoxMaterials: THREE.Material[] = [
    ammoDecalMat,   // +X right side
    ammoDecalMat,   // -X left side
    crimsonBodyMat, // +Y top
    matteBlackMat,  // -Y bottom
    ammoDecalMat,   // +Z rear face
    ammoDecalMat,   // -Z front face
  ];
  const ammoBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.112, 0.138, 0.122)), ammoBoxMaterials);
  ammoBox.position.set(0, -0.102, -0.05);
  // Subtle top/bottom silver & pastel clamping lips (kept at top/bottom edges so Sakura artwork stays 100% unobstructed!)
  const boxTopRim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.116, 0.01, 0.126)), silverAccentMat);
  boxTopRim.position.set(0, -0.036, -0.05);
  const boxBotRim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.116, 0.01, 0.126)), matteBlackMat);
  boxBotRim.position.set(0, -0.168, -0.05);
  magGroup.add(ammoBox, boxTopRim, boxBotRim);

  const casingGeo = trackGeo(new THREE.CylinderGeometry(0.0044, 0.0046, 0.03, 6));
  const bulletGeo = trackGeo(new THREE.ConeGeometry(0.0044, 0.012, 6));
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const angle = t * Math.PI * 0.55;
    const x = -0.062 + Math.sin(angle) * 0.024 - Math.sin(t * Math.PI) * 0.012;
    const y = -0.038 + t * 0.078;
    const z = -0.05 + (t - 0.5) * 0.012;
    const link = new THREE.Group();
    const casing = new THREE.Mesh(casingGeo, baseMats.brass);
    casing.rotation.x = Math.PI / 2;
    const tip = new THREE.Mesh(bulletGeo, baseMats.copper);
    tip.rotation.x = -Math.PI / 2;
    tip.position.z = -0.021;
    link.add(casing, tip);
    link.position.set(x, y, z);
    link.rotation.z = -0.45 + t * 0.85;
    magGroup.add(link);
  }
  g.add(magGroup);

  // 7. Standard Sculpted Tactical Hands when rendered in first-person
  if (includeHands) {
    const hands = new THREE.Group();
    const rHand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.056, 0.058, 0.078)), baseMats.glove);
    rHand.position.set(0.008, -0.072, 0.102);
    const rKnuckle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.058, 0.016, 0.034)), baseMats.gloveKnuckle);
    rKnuckle.position.set(0.008, -0.052, 0.088);
    const rArm = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.036, 0.044, 0.25, 10)), baseMats.sleeve);
    rArm.rotation.x = Math.PI / 2 - 0.15;
    rArm.rotation.z = -0.18;
    rArm.position.set(0.056, -0.116, 0.242);

    const lHand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.058, 0.05, 0.082)), baseMats.glove);
    lHand.position.set(-0.012, -0.034, -0.255);
    const lKnuckle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.014, 0.036)), baseMats.gloveKnuckle);
    lKnuckle.position.set(-0.022, -0.028, -0.263);
    const lArm = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.035, 0.043, 0.27, 10)), baseMats.sleeve);
    lArm.rotation.x = Math.PI / 2 + 0.04;
    lArm.rotation.z = 0.44;
    lArm.position.set(-0.112, -0.106, -0.13);

    hands.add(rHand, rKnuckle, rArm, lHand, lKnuckle, lArm);
    g.add(hands);
  }

  return {
    group: g,
    mag: magGroup,
    bolt: boltGroup,
    boltRestZ: -0.015,
    boltTravelZ: 0.075,
    muzzlePos: new THREE.Vector3(0, 0.02, -0.67),
    dispose: () => {
      ownedGeos.forEach((geo) => geo.dispose());
      ownedMats.forEach((mat) => mat.dispose());
    },
  };
}
