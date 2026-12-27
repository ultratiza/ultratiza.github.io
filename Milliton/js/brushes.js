// Milliton - Built-in & Custom Brush Engine (supports SVG/PNG tips + custom brush editor)

const CUSTOM_BRUSHES_KEY = 'milliton_custom_brushes_v1';

export const BUILTIN_BRUSHES = [
  { id: 'round', nameKey: 'brush_round', kind: 'round', spacing: 0.15, scatter: 0, angleFollow: false },
  { id: 'soft', nameKey: 'brush_soft', kind: 'soft', spacing: 0.2, scatter: 0, angleFollow: false },
  { id: 'flat', nameKey: 'brush_flat', kind: 'flat', spacing: 0.12, scatter: 0, angleFollow: true, angleDeg: -35 },
  { id: 'pencil', nameKey: 'brush_pencil', kind: 'pencil', spacing: 0.18, scatter: 0.18, angleFollow: false },
  { id: 'charcoal', nameKey: 'brush_charcoal', kind: 'charcoal', spacing: 0.22, scatter: 0.35, angleFollow: false },
  { id: 'spray', nameKey: 'brush_spray', kind: 'spray', spacing: 0.3, scatter: 1.4, angleFollow: false },
  { id: 'dashed', nameKey: 'brush_dashed', kind: 'dashed', spacing: 0.2, scatter: 0, angleFollow: false },
  { id: 'watercolor', nameKey: 'brush_watercolor', kind: 'watercolor', spacing: 0.22, scatter: 0.08, angleFollow: false },
];

export function loadCustomBrushes() {
  try {
    const raw = JSON.parse(localStorage.getItem(CUSTOM_BRUSHES_KEY) || '[]');
    if (Array.isArray(raw)) return raw;
  } catch {}
  return [];
}

export function saveCustomBrushes(list) {
  try {
    localStorage.setItem(CUSTOM_BRUSHES_KEY, JSON.stringify(list));
  } catch (err) {
    console.warn('Could not save custom brushes:', err);
  }
}

export function getAllBrushes() {
  return [...BUILTIN_BRUSHES, ...loadCustomBrushes()];
}

export function findBrushById(id) {
  if (!id || id === 'round') return BUILTIN_BRUSHES[0];
  return BUILTIN_BRUSHES.find((b) => b.id === id) || loadCustomBrushes().find((b) => b.id === id) || BUILTIN_BRUSHES[0];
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

// Cache loaded tip HTMLImageElements + tinted offscreen stamps for fast rendering
const tipImageCache = new Map();
const tintedStampCache = new Map();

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
  const key = `${dataUrl.slice(0, 48)}|${dataUrl.length}|${colorCss}`;
  let c = tintedStampCache.get(key);
  if (c) return c;
  if (tintedStampCache.size > 80) tintedStampCache.clear();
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
