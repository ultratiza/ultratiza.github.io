// Milliton - High-Quality Built-in & Custom Brush Engine (procedural 128x128 GPU tips + SVG/PNG import)

const CUSTOM_BRUSHES_KEY = 'milliton_custom_brushes_v1';

export const BUILTIN_BRUSHES = [
  { id: 'round', nameKey: 'brush_round', kind: 'round', spacing: 0.15, scatter: 0, angleFollow: false },
  { id: 'soft', nameKey: 'brush_soft', kind: 'soft', spacing: 0.12, scatter: 0, angleFollow: false },
  { id: 'flat', nameKey: 'brush_flat', kind: 'flat', spacing: 0.05, scatter: 0, angleFollow: false, angleDeg: -35 },
  { id: 'pencil', nameKey: 'brush_pencil', kind: 'pencil', spacing: 0.09, scatter: 0.05, angleFollow: false },
  { id: 'charcoal', nameKey: 'brush_charcoal', kind: 'charcoal', spacing: 0.11, scatter: 0.10, angleFollow: false },
  { id: 'spray', nameKey: 'brush_spray', kind: 'spray', spacing: 0.22, scatter: 0.25, angleFollow: false },
  { id: 'dashed', nameKey: 'brush_dashed', kind: 'dashed', spacing: 0.2, scatter: 0, angleFollow: false },
  { id: 'watercolor', nameKey: 'brush_watercolor', kind: 'watercolor', spacing: 0.14, scatter: 0.06, angleFollow: false },
];

// In-memory cache so rendering & brush switching NEVER hit localStorage/JSON.parse
let _customBrushesCache = null;

export function loadCustomBrushes() {
  if (_customBrushesCache !== null) return _customBrushesCache;
  try {
    const raw = JSON.parse(localStorage.getItem(CUSTOM_BRUSHES_KEY) || '[]');
    if (Array.isArray(raw)) {
      _customBrushesCache = raw;
      return _customBrushesCache;
    }
  } catch {}
  _customBrushesCache = [];
  return _customBrushesCache;
}

export function saveCustomBrushes(list) {
  _customBrushesCache = Array.isArray(list) ? list : [];
  try {
    localStorage.setItem(CUSTOM_BRUSHES_KEY, JSON.stringify(_customBrushesCache));
  } catch (err) {
    console.warn('Could not save custom brushes:', err);
  }
}

export function getAllBrushes() {
  return [...BUILTIN_BRUSHES, ...loadCustomBrushes()];
}

export function findBrushById(id) {
  if (!id || id === 'round') return BUILTIN_BRUSHES[0];
  for (let i = 0; i < BUILTIN_BRUSHES.length; i++) {
    if (BUILTIN_BRUSHES[i].id === id) return BUILTIN_BRUSHES[i];
  }
  const custom = loadCustomBrushes();
  for (let i = 0; i < custom.length; i++) {
    if (custom[i].id === id) return custom[i];
  }
  return BUILTIN_BRUSHES[0];
}

// Deterministic PRNG (Mulberry32) so textured/spray brushes never flicker when panning/zooming
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Fast 2D deterministic value noise for procedural paper/charcoal/watercolor grain
function hash2(ix, iy, seed) {
  let h = (ix * 374761393 + iy * 668265263 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function valueNoise2D(x, y, seed) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm2D(x, y, seed) {
  return (
    valueNoise2D(x, y, seed) * 0.55 +
    valueNoise2D(x * 2.1, y * 2.1, seed + 17) * 0.30 +
    valueNoise2D(x * 4.3, y * 4.3, seed + 53) * 0.15
  );
}

// Cache loaded tip HTMLImageElements + procedural built-in masks + tinted offscreen stamps
const tipImageCache = new Map();
const builtinMaskCache = new Map();
const tintedStampCache = new Map();

export function buildBuiltinMask(kind, variant = 0) {
  const key = `${kind}|${variant}`;
  let c = builtinMaskCache.get(key);
  if (c) return c;

  const size = 128;
  c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const half = size / 2;

  if (kind === 'round' || kind === 'dashed') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(half, half, half * 0.82, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'soft') {
    // True Gaussian soft airbrush falloff
    const img = ctx.createImageData(size, size);
    const d = img.data;
    for (let y = 0; y < size; y++) {
      const ny = (y + 0.5 - half) / half;
      for (let x = 0; x < size; x++) {
        const nx = (x + 0.5 - half) / half;
        const r2 = nx * nx + ny * ny;
        if (r2 >= 1) continue;
        const a = Math.exp(-3.6 * r2) * (1 - r2);
        const idx = (y * size + x) * 4;
        d[idx] = 255; d[idx + 1] = 255; d[idx + 2] = 255;
        d[idx + 3] = Math.round(Math.max(0, Math.min(1, a)) * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
  } else if (kind === 'flat') {
    // Smooth calligraphy chisel nib with subtle bristle edges
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate((-35 * Math.PI) / 180);
    const img = ctx.createImageData(size, size);
    const d = img.data;
    const cos = Math.cos((35 * Math.PI) / 180);
    const sin = Math.sin((35 * Math.PI) / 180);
    for (let y = 0; y < size; y++) {
      const dy = (y + 0.5 - half) / half;
      for (let x = 0; x < size; x++) {
        const dx = (x + 0.5 - half) / half;
        const lx = dx * cos - dy * sin;
        const ly = dy * cos + dx * sin;
        const ax = Math.abs(lx) / 0.88;
        const ay = Math.abs(ly) / 0.22;
        if (ax > 1.05 || ay > 1.05) continue;
        const edgeX = Math.max(0, Math.min(1, (1 - ax) * 7));
        const edgeY = Math.max(0, Math.min(1, (1 - ay) * 4.5));
        const bristle = 0.82 + 0.18 * valueNoise2D(lx * 18, ly * 4, 71);
        const a = edgeX * edgeY * bristle;
        const idx = (y * size + x) * 4;
        d[idx] = 255; d[idx + 1] = 255; d[idx + 2] = 255;
        d[idx + 3] = Math.round(Math.max(0, Math.min(1, a)) * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
    ctx.restore();
  } else if (kind === 'pencil') {
    // Organic graphite pencil with fine paper tooth grain
    const img = ctx.createImageData(size, size);
    const d = img.data;
    const seed = 101 + variant * 31;
    for (let y = 0; y < size; y++) {
      const ny = (y + 0.5 - half) / half;
      for (let x = 0; x < size; x++) {
        const nx = (x + 0.5 - half) / half;
        const r = Math.hypot(nx, ny);
        if (r >= 0.96) continue;
        const falloff = Math.pow(Math.max(0, 1 - r / 0.96), 1.35);
        const grain = fbm2D(x * 0.24, y * 0.24, seed);
        const tooth = grain > 0.34 ? (grain - 0.34) / 0.66 : 0;
        const a = falloff * (0.18 + 0.82 * Math.pow(tooth, 0.85));
        const idx = (y * size + x) * 4;
        d[idx] = 255; d[idx + 1] = 255; d[idx + 2] = 255;
        d[idx + 3] = Math.round(Math.max(0, Math.min(1, a)) * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
  } else if (kind === 'charcoal') {
    // Coarse dry-media charcoal / chalk with broken edges and heavy paper tooth
    const img = ctx.createImageData(size, size);
    const d = img.data;
    const seed = 211 + variant * 43;
    for (let y = 0; y < size; y++) {
      const ny = (y + 0.5 - half) / half;
      for (let x = 0; x < size; x++) {
        const nx = (x + 0.5 - half) / half;
        // Slightly irregular elliptical silhouette
        const warp = (fbm2D(nx * 2.5 + 4, ny * 2.5 + 4, seed + 5) - 0.5) * 0.28;
        const r = Math.hypot(nx * 0.92, ny * 1.12) + warp;
        if (r >= 0.94) continue;
        const falloff = Math.pow(Math.max(0, 1 - r / 0.94), 0.9);
        const coarse = fbm2D(x * 0.14, y * 0.14, seed);
        const fine = valueNoise2D(x * 0.42, y * 0.42, seed + 9);
        const clump = coarse * 0.72 + fine * 0.28;
        const tooth = clump > 0.42 ? (clump - 0.42) / 0.58 : 0;
        const a = falloff * Math.pow(tooth, 0.7);
        const idx = (y * size + x) * 4;
        d[idx] = 255; d[idx + 1] = 255; d[idx + 2] = 255;
        d[idx + 3] = Math.round(Math.max(0, Math.min(1, a)) * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
  } else if (kind === 'spray') {
    // Fine mist + varied organic micro-droplet splatter (4 variants)
    const rng = mulberry32(9001 + variant * 7919);
    // Subtle soft mist center
    const grad = ctx.createRadialGradient(half, half, 0, half, half, half * 0.85);
    grad.addColorStop(0, 'rgba(255,255,255,0.12)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.04)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 155; i++) {
      // Gaussian-like radial concentration
      const u1 = Math.max(1e-4, rng());
      const u2 = rng();
      const gauss = Math.sqrt(-2 * Math.log(u1)) * 0.28;
      const rad = Math.min(0.95, gauss) * half;
      const ang = u2 * Math.PI * 2;
      const x = half + Math.cos(ang) * rad;
      const y = half + Math.sin(ang) * rad;
      const dr = 0.55 + Math.pow(rng(), 2.6) * 2.6;
      ctx.globalAlpha = (0.35 + rng() * 0.65) * Math.max(0.25, 1 - (rad / half) * 0.7);
      ctx.beginPath();
      ctx.arc(x, y, dr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (kind === 'watercolor') {
    // Wet-edge organic watercolor blotch with subtle pigment pooling ring + paper grain
    const img = ctx.createImageData(size, size);
    const d = img.data;
    const seed = 337 + variant * 59;
    for (let y = 0; y < size; y++) {
      const ny = (y + 0.5 - half) / half;
      for (let x = 0; x < size; x++) {
        const nx = (x + 0.5 - half) / half;
        const ang = Math.atan2(ny, nx);
        const wobble = (fbm2D(Math.cos(ang) * 1.8 + 3, Math.sin(ang) * 1.8 + 3, seed) - 0.5) * 0.22;
        const r = Math.hypot(nx, ny) + wobble;
        if (r >= 0.94) continue;
        const edgeFade = Math.max(0, Math.min(1, (0.94 - r) * 9));
        // Subtle darker pigment pooling ring near outer edge (0.68..0.90)
        const poolRing = Math.exp(-Math.pow((r - 0.78) / 0.11, 2)) * 0.38;
        const paper = 0.78 + 0.22 * fbm2D(x * 0.16, y * 0.16, seed + 11);
        const a = edgeFade * (0.48 + poolRing) * paper;
        const idx = (y * size + x) * 4;
        d[idx] = 255; d[idx + 1] = 255; d[idx + 2] = 255;
        d[idx + 3] = Math.round(Math.max(0, Math.min(1, a)) * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  builtinMaskCache.set(key, c);
  return c;
}

export function getBuiltinTipCanvas(kind, colorCss, variant = 0) {
  const key = `bi|${kind}|${variant}|${colorCss}`;
  let c = tintedStampCache.get(key);
  if (c) return c;
  if (tintedStampCache.size > 160) tintedStampCache.clear();
  const mask = buildBuiltinMask(kind, variant);
  c = document.createElement('canvas');
  c.width = mask.width;
  c.height = mask.height;
  const ctx = c.getContext('2d');
  ctx.drawImage(mask, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = colorCss;
  ctx.fillRect(0, 0, c.width, c.height);
  tintedStampCache.set(key, c);
  return c;
}

export function getTipImage(dataUrl, onLoad = null) {
  if (!dataUrl) return null;
  let img = tipImageCache.get(dataUrl);
  if (img) return img.complete && img.naturalWidth > 0 ? img : null;
  img = new Image();
  tipImageCache.set(dataUrl, img);
  img.onload = () => { if (onLoad) onLoad(); };
  img.src = dataUrl;
  return null;
}

export function getTintedTipCanvas(dataUrl, colorCss, onLoad = null) {
  const img = getTipImage(dataUrl, onLoad);
  if (!img) return null;
  const key = `cu|${dataUrl.slice(0, 48)}|${dataUrl.length}|${colorCss}`;
  let c = tintedStampCache.get(key);
  if (c) return c;
  if (tintedStampCache.size > 160) tintedStampCache.clear();
  c = document.createElement('canvas');
  c.width = Math.min(256, img.naturalWidth || 128);
  c.height = Math.min(256, img.naturalHeight || 128);
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, c.width, c.height);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = colorCss;
  ctx.fillRect(0, 0, c.width, c.height);
  tintedStampCache.set(key, c);
  return c;
}

/**
 * Convert an uploaded SVG or PNG/image File into a clean square alpha-masked brush tip PNG dataUrl.
 */
export async function importBrushTipFile(file) {
  const isSvg = /\.svg$/i.test(file.name) || file.type === 'image/svg+xml';
  const dataUrl = await new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
  if (!dataUrl) return null;

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const size = 128;
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const ctx = c.getContext('2d');
      const pad = 8;
      const maxDim = size - pad * 2;
      const aspect = (img.naturalWidth || size) / (img.naturalHeight || size);
      let dw = maxDim, dh = maxDim;
      if (aspect > 1) dh = maxDim / aspect;
      else dw = maxDim * aspect;
      ctx.drawImage(img, (size - dw) / 2, (size - dh) / 2, dw, dh);

      // If opaque raster image (not transparent SVG/PNG), convert darkness to alpha so black-on-white brushes work!
      if (!isSvg) {
        const imgData = ctx.getImageData(0, 0, size, size);
        const d = imgData.data;
        let hasAlpha = false;
        for (let i = 3; i < d.length; i += 4) {
          if (d[i] < 245) { hasAlpha = true; break; }
        }
        if (!hasAlpha) {
          for (let i = 0; i < d.length; i += 4) {
            const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
            d[i] = 255;
            d[i + 1] = 255;
            d[i + 2] = 255;
            d[i + 3] = Math.max(0, Math.min(255, Math.round(255 - lum)));
          }
          ctx.putImageData(imgData, 0, 0);
        }
      }
      resolve(c.toDataURL('image/png'));
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

export function renderBrushPreviewIcon(brush) {
  if (brush.tipDataUrl) {
    return `<img src="${brush.tipDataUrl}" alt="" class="brush-tip-thumb" />`;
  }
  switch (brush.kind) {
    case 'soft':
      return '<svg width="20" height="20" viewBox="0 0 24 24"><defs><radialGradient id="bg-soft"><stop offset="0%" stop-color="currentColor" stop-opacity="1"/><stop offset="100%" stop-color="currentColor" stop-opacity="0"/></radialGradient></defs><circle cx="12" cy="12" r="9" fill="url(#bg-soft)"/></svg>';
    case 'flat':
      return '<svg width="20" height="20" viewBox="0 0 24 24"><rect x="4" y="10" width="16" height="4" rx="1" fill="currentColor" transform="rotate(-35 12 12)"/></svg>';
    case 'pencil':
      return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="1.5 1.2"><path d="M4 17 Q12 7 20 14"/></svg>';
    case 'charcoal':
      return '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><circle cx="7" cy="15" r="2.2" opacity="0.8"/><circle cx="11" cy="12" r="2.6" opacity="0.65"/><circle cx="15" cy="10" r="2.1" opacity="0.85"/><circle cx="18" cy="12" r="1.8" opacity="0.5"/><circle cx="9" cy="11" r="1.3" opacity="0.5"/><circle cx="14" cy="14" r="1.4" opacity="0.6"/></svg>';
    case 'spray':
      return '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="1.3"/><circle cx="8" cy="9" r="1"/><circle cx="16" cy="9" r="1.1"/><circle cx="7" cy="14" r="0.9"/><circle cx="15" cy="15" r="1.2"/><circle cx="11" cy="7" r="0.8"/><circle cx="12" cy="17" r="0.9"/><circle cx="18" cy="12" r="0.8"/><circle cx="6" cy="11" r="0.8"/></svg>';
    case 'dashed':
      return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="3.5 4"><path d="M4 15 Q12 6 20 13"/></svg>';
    case 'watercolor':
      return '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><circle cx="10" cy="12" r="6" opacity="0.35"/><circle cx="14" cy="11" r="5" opacity="0.35"/><circle cx="12" cy="14" r="5" opacity="0.35"/></svg>';
    default:
      return '<svg width="20" height="20" viewBox="0 0 24 24"><circle cx="12" cy="12" r="6" fill="currentColor"/></svg>';
  }
}
