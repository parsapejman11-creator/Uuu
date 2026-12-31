import * as THREE from 'three';

/**
 * [OPT #9 - Trim Sheets] & [OPT #12 - Procedural Generation]
 * Shared procedural texture cache + compact mobile-friendly mipmapped textures.
 * Cutting ground textures from 512x512 (4x pixels & ~7000 fillRects each) to
 * crisp 256x256 with proper mipmaps cuts startup CPU stalls and GPU VRAM by ~75%
 * while keeping the exact visual look.
 */
export type TextureQualityTier = 'lite' | 'standard';

let currentTextureQualityTier: TextureQualityTier = 'standard';

export function setTextureQualityTier(tier: TextureQualityTier): void {
  currentTextureQualityTier = tier === 'lite' ? 'lite' : 'standard';
}

export function getTextureQualityTier(): TextureQualityTier {
  return currentTextureQualityTier;
}

const sharedTextureCache = new Map<string, THREE.CanvasTexture>();

function configureColorTexture(
  tex: THREE.CanvasTexture,
  maxAnisotropy = 4,
  tier: TextureQualityTier = currentTextureQualityTier
): THREE.CanvasTexture {
  tex.colorSpace = THREE.SRGBColorSpace;
  if (tier === 'lite') {
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = 1;
  } else {
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = Math.min(4, Math.max(1, maxAnisotropy));
  }
  return tex;
}

function getOrCreateCachedTexture(
  key: string,
  factory: () => THREE.CanvasTexture
): THREE.CanvasTexture {
  const existing = sharedTextureCache.get(key);
  if (existing) return existing;
  const created = factory();
  sharedTextureCache.set(key, created);
  return created;
}

export function disposeSharedProceduralTextures(): void {
  sharedTextureCache.forEach((tex) => {
    try {
      tex.dispose();
    } catch {
      // ignore
    }
  });
  sharedTextureCache.clear();
}

export function markAllSharedProceduralTexturesForReupload(): void {
  sharedTextureCache.forEach((tex) => {
    tex.needsUpdate = true;
  });
}

function configureLinearDataTexture(
  tex: THREE.CanvasTexture,
  maxAnisotropy = 4,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(4, Math.max(1, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

export function makeConcreteBumpTexture(maxAnisotropy = 4): THREE.CanvasTexture | null {
  if (currentTextureQualityTier === 'lite') return null;
  return getOrCreateCachedTexture('concrete-bump:standard', () => {
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 650; i++) {
      const x = (i * 53) % size;
      const y = (i * 97) % size;
      const v = 104 + ((i * 29) % 48);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 2);
    }
    // Expansion joints recessed sharply for directional key-light catch
    ctx.strokeStyle = '#363636';
    ctx.lineWidth = 2;
    for (let p = 0; p <= size; p += 32) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }
    return configureLinearDataTexture(new THREE.CanvasTexture(c), maxAnisotropy, 14, 14);
  });
}

export function makeAsphaltRoughnessTexture(maxAnisotropy = 4): THREE.CanvasTexture | null {
  if (currentTextureQualityTier === 'lite') return null;
  return getOrCreateCachedTexture('asphalt-rough:standard', () => {
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#b8b8b8';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 520; i++) {
      const x = (i * 41) % size;
      const y = (i * 83) % size;
      const v = 155 + ((i * 31) % 60);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 2);
    }
    // Subtle glossy damp dock patches (lower roughness) for realistic light reflection
    ctx.fillStyle = '#484848';
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.ellipse(((i * 37) % 104) + 12, ((i * 59) % 104) + 12, 16, 9, i * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }
    return configureLinearDataTexture(new THREE.CanvasTexture(c), maxAnisotropy, 12, 12);
  });
}

export function makeSandstoneBumpTexture(maxAnisotropy = 4): THREE.CanvasTexture | null {
  if (currentTextureQualityTier === 'lite') return null;
  return getOrCreateCachedTexture('sandstone-bump:standard', () => {
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 6) {
      ctx.strokeStyle = y % 12 === 0 ? '#9c9c9c' : '#686868';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 0; x <= size; x += 16) {
        const dy = Math.sin(x * 0.09 + y * 0.12) * 2.4;
        if (x === 0) ctx.moveTo(x, y + dy);
        else ctx.lineTo(x, y + dy);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 420; i++) {
      const v = 100 + ((i * 43) % 56);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect((i * 67) % size, (i * 29) % size, 2, 2);
    }
    return configureLinearDataTexture(new THREE.CanvasTexture(c), maxAnisotropy, 14, 14);
  });
}

export function makeWallBumpTexture(maxAnisotropy = 4): THREE.CanvasTexture | null {
  if (currentTextureQualityTier === 'lite') return null;
  return getOrCreateCachedTexture('wall-bump:standard', () => {
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#868686';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#3c3c3c';
    ctx.lineWidth = 1.5;
    for (let y = 0; y < size; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
    for (let i = 0; i < 360; i++) {
      const v = 112 + ((i * 37) % 38);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect((i * 59) % size, (i * 89) % size, 2, 2);
    }
    return configureLinearDataTexture(new THREE.CanvasTexture(c), maxAnisotropy, 1, 1);
  });
}

export function makeConcreteTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const tier = currentTextureQualityTier;
  const size = tier === 'lite' ? 128 : 256;
  const s = size / 256;
  return getOrCreateCachedTexture(`concrete:${tier}`, () => {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#33363b';
    ctx.fillRect(0, 0, size, size);
    const blobs = tier === 'lite' ? 10 : 22;
    for (let i = 0; i < blobs; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(15,17,20,0.18)' : 'rgba(90,94,100,0.12)';
      ctx.beginPath();
      ctx.arc(Math.random() * size, Math.random() * size, (12 + Math.random() * 32) * s, 0, Math.PI * 2);
      ctx.fill();
    }
    const speckles = tier === 'lite' ? 350 : 1600;
    for (let i = 0; i < speckles; i++) {
      const v = 32 + Math.floor(Math.random() * 34);
      ctx.fillStyle = `rgb(${v},${v + 1},${v + 2})`;
      ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
    }
    ctx.strokeStyle = 'rgba(12, 13, 15, 0.72)';
    ctx.lineWidth = tier === 'lite' ? 1.5 : 2;
    const step = Math.round(64 * s);
    for (let p = 0; p <= size; p += step) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(14, 14);
    return configureColorTexture(tex, maxAnisotropy, tier);
  });
}

export function makeAsphaltTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const tier = currentTextureQualityTier;
  const size = tier === 'lite' ? 128 : 256;
  const s = size / 256;
  return getOrCreateCachedTexture(`asphalt:${tier}`, () => {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#181e29';
    ctx.fillRect(0, 0, size, size);
    const speckles = tier === 'lite' ? 420 : 2000;
    for (let i = 0; i < speckles; i++) {
      const v = 18 + Math.floor(Math.random() * 26);
      ctx.fillStyle = `rgb(${v},${v + 4},${v + 10})`;
      ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
    }
    ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
    const patches = tier === 'lite' ? 5 : 10;
    for (let i = 0; i < patches; i++) {
      ctx.beginPath();
      ctx.ellipse(Math.random() * size, Math.random() * size, 24 * s, 12 * s, Math.random() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.52)';
    ctx.lineWidth = tier === 'lite' ? 2 : 3;
    ctx.setLineDash([14 * s, 10 * s]);
    ctx.strokeRect(12 * s, 12 * s, 232 * s, 232 * s);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(12, 12);
    return configureColorTexture(tex, maxAnisotropy, tier);
  });
}

export function makeSandstoneTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const tier = currentTextureQualityTier;
  const size = tier === 'lite' ? 128 : 256;
  const s = size / 256;
  return getOrCreateCachedTexture(`sandstone:${tier}`, () => {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#7c5d3f';
    ctx.fillRect(0, 0, size, size);
    const dunes = tier === 'lite' ? 10 : 24;
    for (let i = 0; i < dunes; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(92, 64, 38, 0.25)' : 'rgba(168, 132, 92, 0.2)';
      ctx.beginPath();
      ctx.ellipse(Math.random() * size, Math.random() * size, 34 * s, 14 * s, Math.random() * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    const grains = tier === 'lite' ? 400 : 1800;
    for (let i = 0; i < grains; i++) {
      const r = 105 + Math.floor(Math.random() * 45);
      const g = 78 + Math.floor(Math.random() * 35);
      const b = 50 + Math.floor(Math.random() * 25);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(14, 14);
    return configureColorTexture(tex, maxAnisotropy, tier);
  });
}

export function makeCrateTexture(baseHex: string, stripeHex: string, maxAnisotropy = 4): THREE.CanvasTexture {
  const tier = currentTextureQualityTier;
  const size = tier === 'lite' ? 64 : 128;
  const s = size / 128;
  return getOrCreateCachedTexture(`crate:${tier}:${baseHex}:${stripeHex}`, () => {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);
    const grainCount = tier === 'lite' ? 110 : 450;
    for (let i = 0; i < grainCount; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.04)';
      ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 9 * s;
    ctx.strokeRect(4.5 * s, 4.5 * s, 119 * s, 119 * s);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (let y = 17; y < 110; y += 11) ctx.fillRect(12 * s, y * s, 104 * s, Math.max(2, 4 * s));
    ctx.fillStyle = stripeHex;
    ctx.fillRect(12 * s, 57 * s, 104 * s, Math.max(4, 11 * s));
    if (tier !== 'lite') {
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.font = 'bold 7px monospace';
      ctx.fillText('UNIT-04 · CARGO', 22, 65);
    }
    const tex = new THREE.CanvasTexture(c);
    return configureColorTexture(tex, maxAnisotropy, tier);
  });
}

export function makeWallTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const tier = currentTextureQualityTier;
  const size = tier === 'lite' ? 64 : 128;
  const s = size / 128;
  return getOrCreateCachedTexture(`wall:${tier}`, () => {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#3b3e42';
    ctx.fillRect(0, 0, size, size);
    const speckles = tier === 'lite' ? 160 : 700;
    for (let i = 0; i < speckles; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 1;
    for (let y = 0; y < size; y += Math.max(8, Math.round(16 * s))) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
    ctx.fillStyle = '#222428';
    ctx.fillRect(0, 102 * s, size, 26 * s);
    ctx.fillStyle = '#b57b10';
    for (let x = -16; x < 140; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x * s, 105 * s);
      ctx.lineTo((x + 7) * s, 105 * s);
      ctx.lineTo((x + 2) * s, 113 * s);
      ctx.lineTo((x - 5) * s, 113 * s);
      ctx.closePath();
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return configureColorTexture(tex, maxAnisotropy, tier);
  });
}

export function makeWoodTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const tier = currentTextureQualityTier;
  const size = tier === 'lite' ? 64 : 128;
  return getOrCreateCachedTexture(`wood:${tier}`, () => {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#683619';
    ctx.fillRect(0, 0, size, size);
    const step = tier === 'lite' ? 4 : 3;
    for (let y = 0; y < size; y += step) {
      ctx.fillStyle = y % 6 === 0 ? 'rgba(30,10,2,0.32)' : 'rgba(170,95,40,0.14)';
      ctx.fillRect(0, y, size, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    return configureColorTexture(tex, maxAnisotropy, tier);
  });
}

export function makeFlashTexture(): THREE.CanvasTexture {
  return getOrCreateCachedTexture('flash', () => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
    g.addColorStop(0, 'rgba(255, 255, 245, 1)');
    g.addColorStop(0.22, 'rgba(255, 215, 110, 0.96)');
    g.addColorStop(0.55, 'rgba(255, 120, 25, 0.38)');
    g.addColorStop(1, 'rgba(255, 80, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);

    // Crisp tactical 4-spike star flare for punchier additive muzzle flash
    ctx.save();
    ctx.translate(32, 32);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 4);
      const sg = ctx.createLinearGradient(-28, 0, 28, 0);
      sg.addColorStop(0, 'rgba(255, 160, 40, 0)');
      sg.addColorStop(0.5, 'rgba(255, 252, 230, 0.85)');
      sg.addColorStop(1, 'rgba(255, 160, 40, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.ellipse(0, 0, i % 2 === 0 ? 27 : 21, i % 2 === 0 ? 2.4 : 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  });
}

export function makeRedactedFaceTexture(tintColor: string): THREE.CanvasTexture {
  return getOrCreateCachedTexture(`face:${tintColor}`, () => {
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 32;
    const ctx = c.getContext('2d')!;
    const cols = ['#1a1c20', '#2b2f36', '#4a4e56', '#72767e', '#111215', tintColor];
    for (let y = 0; y < 32; y += 4) {
      for (let x = 0; x < 32; x += 4) {
        ctx.fillStyle = cols[Math.floor(Math.random() * cols.length)];
        ctx.fillRect(x, y, 4, 4);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  });
}

export interface NameplateCosmeticStyle {
  frameColorHex?: string;
  frameBgHex?: string;
  badgeSymbol?: string;
  badgeColorHex?: string;
}

export function makeNameplateTexture(
  callsign: string,
  accentHex = '#00f0ff',
  isSpeaking = false,
  cosmetic?: NameplateCosmeticStyle
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 48;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 48);

  const borderColor = isSpeaking
    ? '#10b981'
    : (cosmetic?.frameColorHex || accentHex);
  const bgColor = isSpeaking
    ? 'rgba(6, 26, 20, 0.92)'
    : (cosmetic?.frameBgHex || 'rgba(6, 12, 22, 0.88)');

  ctx.fillStyle = bgColor;
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = isSpeaking ? 2.5 : cosmetic?.frameColorHex ? 2.4 : 2;
  ctx.beginPath();
  ctx.roundRect(5, 6, 246, 36, 8);
  ctx.fill();
  ctx.stroke();

  if (cosmetic?.frameColorHex && !isSpeaking) {
    // Subtle corner accent ticks for equipped frames
    ctx.strokeStyle = cosmetic.frameColorHex;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(9, 10, 238, 28, 5);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  const badgeSym = cosmetic?.badgeSymbol?.trim() || '';
  const hasBadge = badgeSym.length > 0;
  const label = (callsign || 'OPERATOR').trim().slice(0, 22);
  const maxTextW = (isSpeaking ? 192 : 220) - (hasBadge ? 22 : 0);
  let fontSize = 15;
  ctx.font = `800 ${fontSize}px Tahoma, monospace`;
  while (fontSize > 9 && ctx.measureText(label).width > maxTextW) {
    fontSize -= 1;
    ctx.font = `800 ${fontSize}px Tahoma, monospace`;
  }

  if (hasBadge) {
    ctx.fillStyle = cosmetic?.badgeColorHex || '#fbbf24';
    ctx.font = '800 15px Tahoma, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeSym, 24, 24.5);
  }

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${fontSize}px Tahoma, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const centerX = isSpeaking ? (hasBadge ? 124 : 118) : (hasBadge ? 136 : 128);
  ctx.fillText(label, centerX, 25, maxTextW + 4);

  if (isSpeaking) {
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.arc(231, 24, 8.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#041a11';
    ctx.beginPath();
    ctx.moveTo(226.5, 22);
    ctx.lineTo(229, 22);
    ctx.lineTo(232, 19);
    ctx.lineTo(232, 29);
    ctx.lineTo(229, 26);
    ctx.lineTo(226.5, 26);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#041a11';
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(232, 24, 3, -0.7, 0.7);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(232, 24, 5.2, -0.7, 0.7);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
