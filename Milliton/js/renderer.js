// Milliton - High-Performance Infinite Canvas Renderer (Milton-compatible)
// Fixes:
// - Un-premultiplies Milton's premultiplied brush.color (color.rgb / alpha)
// - Handles Milton's NO_PRESSURE_INFO (-1.0f) as 1.0
// - Prevents self-overlapping darkening on semi-transparent variable-pressure strokes
// - Sub-pixel alpha attenuation so zoomed-out fine lines match Milton's GPU rendering
// - Cached sceneCanvas + screen-space point LOD decimation for smooth 60 FPS on large maps

import { StrokeFlag, LayerEffectType } from './mlt-format.js';
import { findBrushById, mulberry32, getTintedTipCanvas, getBuiltinTipCanvas } from './brushes.js?v=20261227ah';

export function canvasToScreen(view, cx, cy) {
  const dx = cx - view.panCenter[0];
  const dy = cy - view.panCenter[1];
  const cosA = Math.cos(-view.angle);
  const sinA = Math.sin(-view.angle);
  return [
    (dx * cosA - dy * sinA) / view.scale + view.zoomCenter[0],
    (dy * cosA + dx * sinA) / view.scale + view.zoomCenter[1],
  ];
}

export function screenToCanvas(view, sx, sy) {
  const x = sx - view.zoomCenter[0];
  const y = sy - view.zoomCenter[1];
  const cosA = Math.cos(view.angle);
  const sinA = Math.sin(view.angle);
  return [
    (x * cosA - y * sinA) * view.scale + view.panCenter[0],
    (y * cosA + x * sinA) * view.scale + view.panCenter[1],
  ];
}

export function getStrokeBounds(stroke) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const r = stroke.brush?.radius || 0;
  const pts = stroke.points;
  for (let i = 0; i < pts.length; i++) {
    const x = pts[i][0];
    const y = pts[i][1];
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return {
    minX: minX - r,
    minY: minY - r,
    maxX: maxX + r,
    maxY: maxY + r,
  };
}

export function getImageLayerCorners(layer) {
  const cx = layer.x + layer.width / 2;
  const cy = layer.y + layer.height / 2;
  const hw = layer.width / 2;
  const hh = layer.height / 2;
  const cos = Math.cos(layer.rotation || 0);
  const sin = Math.sin(layer.rotation || 0);
  const locals = [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ];
  return locals.map(([lx, ly]) => [
    cx + lx * cos - ly * sin,
    cy + lx * sin + ly * cos,
  ]);
}

export function getImageLayerBounds(layer) {
  const corners = getImageLayerCorners(layer);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of corners) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY };
}

/**
 * Milton stores brush.color as premultiplied RGBA: (r*a, g*a, b*a, a).
 * Un-premultiply safely into straight RGB (0..255) and alpha (0..1).
 */
function unpackMiltonBrushColor(brush) {
  const c = brush.color || [0, 0, 0, 1];
  const rawA = c[3] !== undefined && c[3] > 0 ? c[3] : (brush.alpha ?? 1);
  const a = Math.max(0, Math.min(1, rawA));
  let r = c[0] ?? 0;
  let g = c[1] ?? 0;
  let b = c[2] ?? 0;
  if (a > 1e-4 && a < 0.9999) {
    r = r / a;
    g = g / a;
    b = b / a;
  }
  return {
    r: Math.round(Math.max(0, Math.min(1, r)) * 255),
    g: Math.round(Math.max(0, Math.min(1, g)) * 255),
    b: Math.round(Math.max(0, Math.min(1, b)) * 255),
    a,
  };
}

function normPressure(p) {
  // Milton uses NO_PRESSURE_INFO = -1.0f when no stylus pressure is recorded
  if (p === undefined || p === null || p <= 0) return 1.0;
  return Math.max(0.08, Math.min(1.5, p));
}

// Liang-Barsky segment clip against a screen-space rectangle.
// Prevents Skia/Chromium GPU crashes from huge offscreen coordinates or million-dash paths at extreme zoom.
function clipSegmentToRect(x0, y0, x1, y1, minX, minY, maxX, maxY) {
  if (!isFinite(x0) || !isFinite(y0) || !isFinite(x1) || !isFinite(y1)) return null;
  const dx = x1 - x0;
  const dy = y1 - y0;
  let t0 = 0;
  let t1 = 1;
  const p = [-dx, dx, -dy, dy];
  const q = [x0 - minX, maxX - x0, y0 - minY, maxY - y0];
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) {
      if (q[i] < 0) return null;
    } else {
      const r = q[i] / p[i];
      if (p[i] < 0) {
        if (r > t1) return null;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return null;
        if (r < t1) t1 = r;
      }
    }
  }
  return [x0 + t0 * dx, y0 + t0 * dy, x0 + t1 * dx, y0 + t1 * dy, t0, t1];
}

// Sutherland-Hodgman convex polygon clipper against [minX, minY, maxX, maxY].
// Guarantees 100% exact viewport-bounded geometry for giant strokes even at 2,000,000% zoom.
function clipPolygonToRect(poly, minX, minY, maxX, maxY) {
  const clipEdge = (pts, inside, intersect) => {
    const out = [];
    const n = pts.length;
    if (n === 0) return out;
    let prev = pts[n - 1];
    let prevIn = inside(prev);
    for (let i = 0; i < n; i++) {
      const cur = pts[i];
      const curIn = inside(cur);
      if (curIn) {
        if (!prevIn) out.push(intersect(prev, cur));
        out.push(cur);
      } else if (prevIn) {
        out.push(intersect(prev, cur));
      }
      prev = cur;
      prevIn = curIn;
    }
    return out;
  };
  let pts = poly;
  pts = clipEdge(pts, (p) => p[0] >= minX, (a, b) => {
    const t = (minX - a[0]) / (b[0] - a[0]);
    return [minX, a[1] + t * (b[1] - a[1])];
  });
  pts = clipEdge(pts, (p) => p[0] <= maxX, (a, b) => {
    const t = (maxX - a[0]) / (b[0] - a[0]);
    return [maxX, a[1] + t * (b[1] - a[1])];
  });
  pts = clipEdge(pts, (p) => p[1] >= minY, (a, b) => {
    const t = (minY - a[1]) / (b[1] - a[1]);
    return [a[0] + t * (b[0] - a[0]), minY];
  });
  pts = clipEdge(pts, (p) => p[1] <= maxY, (a, b) => {
    const t = (maxY - a[1]) / (b[1] - a[1]);
    return [a[0] + t * (b[0] - a[0]), maxY];
  });
  return pts;
}

export class CanvasRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.sceneCanvas = document.createElement('canvas');
    this.sceneCtx = this.sceneCanvas.getContext('2d', { alpha: false });
    this.layerCanvas = document.createElement('canvas');
    this.layerCtx = this.layerCanvas.getContext('2d');
    this.strokeCanvas = document.createElement('canvas');
    this.strokeCtx = this.strokeCanvas.getContext('2d');

    this.dpr = window.devicePixelRatio || 1;
    this.width = 1280;
    this.height = 720;
    this.sceneDirty = true;
  }

  invalidateScene() {
    this.sceneDirty = true;
  }

  resize(cssWidth, cssHeight) {
    this.dpr = window.devicePixelRatio || 1;
    this.width = Math.max(1, Math.floor(cssWidth));
    this.height = Math.max(1, Math.floor(cssHeight));
    const pw = Math.floor(this.width * this.dpr);
    const ph = Math.floor(this.height * this.dpr);
    this.canvas.width = pw;
    this.canvas.height = ph;
    this.sceneCanvas.width = pw;
    this.sceneCanvas.height = ph;
    this.layerCanvas.width = pw;
    this.layerCanvas.height = ph;
    this.strokeCanvas.width = pw;
    this.strokeCanvas.height = ph;
    this.sceneDirty = true;
  }

  getVisibleCanvasBounds(view) {
    const corners = [
      screenToCanvas(view, 0, 0),
      screenToCanvas(view, this.width, 0),
      screenToCanvas(view, this.width, this.height),
      screenToCanvas(view, 0, this.height),
    ];
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const [x, y] of corners) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
    return { minX, minY, maxX, maxY };
  }

  renderSceneToCache(state, transparentBg = false) {
    const ctx = this.sceneCtx;
    const { view, layers } = state;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // 1. Background
    if (transparentBg) {
      ctx.clearRect(0, 0, this.width, this.height);
    } else {
      const bg = view.backgroundColor || [1, 1, 1];
      ctx.fillStyle = `rgb(${Math.round(bg[0] * 255)}, ${Math.round(bg[1] * 255)}, ${Math.round(bg[2] * 255)})`;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    // 2. Optional grid
    if (state.gridEnabled) {
      this.drawGrid(ctx, view, state.gridSize, state.gridType);
    }

    const visBounds = this.getVisibleCanvasBounds(view);

    // Build map for group & attached-layer inheritance (visibility & alpha)
    const byId = new Map(layers.map((l) => [l.id, l]));
    const getEffective = (layer) => {
      let vis = layer.visible !== false;
      let alpha = layer.alpha ?? 1;
      if (layer.attachedLayerId != null) {
        const owner = byId.get(layer.attachedLayerId);
        if (!owner) return { vis: false, alpha: 0 };
        const ownerEff = getEffective(owner);
        if (!ownerEff.vis) return { vis: false, alpha: 0 };
        return { vis, alpha: alpha * ownerEff.alpha };
      }
      let cur = layer.parentId != null ? byId.get(layer.parentId) : null;
      let guard = 0;
      while (cur && guard++ < 16) {
        if (!cur.visible) { vis = false; break; }
        alpha *= cur.alpha ?? 1;
        cur = cur.parentId != null ? byId.get(cur.parentId) : null;
      }
      return { vis, alpha };
    };

    // 3. Layers bottom-to-top
    for (const layer of layers) {
      if (layer.type === 'group') continue;
      const eff = getEffective(layer);
      if (!eff.vis || eff.alpha <= 0.001) continue;
      if (layer.type === 'image') {
        this.drawImageLayer(ctx, view, layer, eff.alpha);
      } else {
        this.drawVectorLayer(ctx, view, layer, visBounds, state, eff.alpha);
      }
    }

    ctx.restore();
    this.sceneDirty = false;
  }

  render(state) {
    if (this.sceneDirty) {
      this.renderSceneToCache(state);
    }

    const ctx = this.ctx;
    const { view } = state;

    // Fast blit of cached static scene (0.2ms!)
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.sceneCanvas, 0, 0);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // 4. Active drawing preview (working stroke, smudge preview, or shape preview)
    if (state.smudgePreview && state.smudgePreview.canvas) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(state.smudgePreview.canvas, 0, 0, this.canvas.width, this.canvas.height);
      ctx.restore();
    }
    if (state.workingStroke && state.workingStroke.points.length > 0) {
      this.drawStrokeOnCtx(ctx, view, state.workingStroke);
    }
    if (state.previewStrokes && state.previewStrokes.length > 0) {
      for (const s of state.previewStrokes) {
        this.drawStrokeOnCtx(ctx, view, s);
      }
    }

    // 5. Free polygon & interactive Bezier curve handles
    if (state.freePolyPoints && state.freePolyPoints.length > 0) {
      this.drawFreePolyPreview(ctx, view, state.freePolyPoints, state.hoverCanvasPos);
    }
    if (state.bezierState) {
      this.drawBezierHandles(ctx, view, state.bezierState);
    }
    if (state.gradientPreview) {
      this.drawGradientPreview(ctx, view, state.gradientPreview, state);
    }

    // 6. Ruler & Symmetry interactive guides
    if (state.ruler && state.ruler.active) {
      this.drawRulerGuide(ctx, view, state.ruler);
    }
    if (state.symmetry && state.symmetry.active) {
      this.drawSymmetryGuide(ctx, view, state.symmetry);
    }

    // 7. Selection marquee / lasso & transform gizmo
    if (state.marquee) {
      this.drawMarquee(ctx, view, state.marquee);
    }
    if (state.selection && state.selection.bounds) {
      if (state.selection.distortQuad) {
        this.drawDistortGizmo(ctx, view, state.selection.distortQuad);
      } else {
        this.drawSelectionGizmo(ctx, view, state.selection);
      }
    }

    // 7. Brush cursor ring (also anchored during Shift sizing or Alt opacity)
    if (state.isShiftSizing && state.shiftAnchorPos) {
      this.drawBrushCursor(ctx, state, state.shiftAnchorPos, 'size');
    } else if (state.isAltOpacity && state.altAnchorPos) {
      this.drawBrushCursor(ctx, state, state.altAnchorPos, 'opacity');
    } else if (state.cursorScreenPos && (state.tool === 'brush' || state.tool === 'eraser' || state.tool === 'smudge')) {
      this.drawBrushCursor(ctx, state, state.cursorScreenPos, false);
    }

    ctx.restore();
  }

  drawGrid(ctx, view, gridSizeCanvas, gridType = 'square') {
    if (!isFinite(gridSizeCanvas) || gridSizeCanvas <= 0 || !isFinite(view.scale) || view.scale <= 0) return;
    const vis = this.getVisibleCanvasBounds(view);
    let step = gridSizeCanvas;
    let guard = 0;
    while (step / view.scale < 14 && guard++ < 128) step *= 2;
    guard = 0;
    while (step / view.scale > 400 && guard++ < 128) step /= 2;
    if (!isFinite(step) || step <= 0) return;

    const bg = view.backgroundColor || [1, 1, 1];
    const lum = bg[0] * 0.299 + bg[1] * 0.587 + bg[2] * 0.114;
    ctx.save();
    ctx.strokeStyle = lum > 0.5 ? 'rgba(30, 41, 59, 0.14)' : 'rgba(226, 232, 240, 0.14)';
    ctx.lineWidth = 1;

    if (gridType === 'hex') {
      const r = step * 0.58;
      const dx = r * 1.5;
      const dy = r * Math.sqrt(3);
      const colStart = Math.floor(vis.minX / dx) - 1;
      const colEnd = Math.ceil(vis.maxX / dx) + 1;
      const rowStart = Math.floor(vis.minY / dy) - 1;
      const rowEnd = Math.ceil(vis.maxY / dy) + 1;
      if ((colEnd - colStart) * (rowEnd - rowStart) < 2500) {
        ctx.beginPath();
        for (let col = colStart; col <= colEnd; col++) {
          for (let row = rowStart; row <= rowEnd; row++) {
            const cx = col * dx;
            const cy = row * dy + (col & 1 ? dy / 2 : 0);
            for (let i = 0; i < 6; i++) {
              const a = (i * Math.PI) / 3;
              const [sx, sy] = canvasToScreen(view, cx + Math.cos(a) * r, cy + Math.sin(a) * r);
              if (i === 0) ctx.moveTo(sx, sy);
              else ctx.lineTo(sx, sy);
            }
            ctx.closePath();
          }
        }
        ctx.stroke();
      }
    } else {
      const startX = Math.floor(vis.minX / step) * step;
      const startY = Math.floor(vis.minY / step) * step;
      const countX = Math.ceil((vis.maxX - startX) / step);
      const countY = Math.ceil((vis.maxY - startY) / step);
      if (countX <= 400 && countY <= 400) {
        ctx.beginPath();
        for (let i = 0; i <= countX + 1; i++) {
          const x = startX + i * step;
          const [sx0, sy0] = canvasToScreen(view, x, vis.minY - step);
          const [sx1, sy1] = canvasToScreen(view, x, vis.maxY + step);
          const cl = clipSegmentToRect(sx0, sy0, sx1, sy1, -32, -32, this.width + 32, this.height + 32);
          if (cl) { ctx.moveTo(cl[0], cl[1]); ctx.lineTo(cl[2], cl[3]); }
        }
        for (let j = 0; j <= countY + 1; j++) {
          const y = startY + j * step;
          const [sx0, sy0] = canvasToScreen(view, vis.minX - step, y);
          const [sx1, sy1] = canvasToScreen(view, vis.maxX + step, y);
          const cl = clipSegmentToRect(sx0, sy0, sx1, sy1, -32, -32, this.width + 32, this.height + 32);
          if (cl) { ctx.moveTo(cl[0], cl[1]); ctx.lineTo(cl[2], cl[3]); }
        }
        ctx.stroke();
      }
    }

    const [ox, oy] = canvasToScreen(view, 0, 0);
    ctx.strokeStyle = 'rgba(104, 151, 207, 0.35)';
    ctx.beginPath();
    ctx.moveTo(ox - 10, oy); ctx.lineTo(ox + 10, oy);
    ctx.moveTo(ox, oy - 10); ctx.lineTo(ox, oy + 10);
    ctx.stroke();
    ctx.restore();
  }

  drawImageLayer(ctx, view, layer, effectiveAlpha = null) {
    const isCanvas = layer._img instanceof HTMLCanvasElement;
    if (!layer._img || (!isCanvas && !layer._img.complete)) return;
    const imgW = layer._img.naturalWidth || layer._img.width;
    const imgH = layer._img.naturalHeight || layer._img.height;
    if (!imgW || !imgH || !layer.width || !layer.height) return;

    // Fast AABB cull against visible canvas bounds
    const vis = this.getVisibleCanvasBounds(view);
    const lb = getImageLayerBounds(layer);
    if (lb.maxX < vis.minX || lb.minX > vis.maxX || lb.maxY < vis.minY || lb.minY > vis.maxY) return;

    const cx = layer.x + layer.width / 2;
    const cy = layer.y + layer.height / 2;
    const [sx, sy] = canvasToScreen(view, cx, cy);
    const sw = layer.width / view.scale;
    const sh = layer.height / view.scale;
    if (!isFinite(sw) || !isFinite(sh) || sw < 0.25 || sh < 0.25) return;

    const rot = (layer.rotation || 0) - view.angle;
    const fx = layer.flipX ? -1 : 1;
    const fy = layer.flipY ? -1 : 1;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, effectiveAlpha ?? layer.alpha ?? 1));

    // At extreme zoom-in, never pass a 100,000px+ destination rect to Skia's drawImage (causes GPU OOM/crash).
    // Instead, crop the source image to only the visible viewport slice!
    if (sw > 4096 || sh > 4096) {
      const cosR = Math.cos(-rot);
      const sinR = Math.sin(-rot);
      const vCorners = [
        [0, 0],
        [this.width, 0],
        [this.width, this.height],
        [0, this.height],
      ];
      let uMin = Infinity, uMax = -Infinity, vMin = Infinity, vMax = -Infinity;
      for (const [vx, vy] of vCorners) {
        const dx = vx - sx;
        const dy = vy - sy;
        const lx = (dx * cosR - dy * sinR) * fx;
        const ly = (dy * cosR + dx * sinR) * fy;
        const u = lx / sw + 0.5;
        const v = ly / sh + 0.5;
        if (u < uMin) uMin = u;
        if (u > uMax) uMax = u;
        if (v < vMin) vMin = v;
        if (v > vMax) vMax = v;
      }
      // Pad by 2 source pixels for smooth bilinear sampling at edges
      const padU = 2 / imgW;
      const padV = 2 / imgH;
      uMin = Math.max(0, uMin - padU);
      uMax = Math.min(1, uMax + padU);
      vMin = Math.max(0, vMin - padV);
      vMax = Math.min(1, vMax + padV);
      if (uMax <= uMin || vMax <= vMin) {
        ctx.restore();
        return;
      }
      const srcX = uMin * imgW;
      const srcY = vMin * imgH;
      const srcW = Math.max(1e-4, (uMax - uMin) * imgW);
      const srcH = Math.max(1e-4, (vMax - vMin) * imgH);
      // Compute center of the visible slice in screen space so translate() stays near the viewport!
      const uMid = (uMin + uMax) * 0.5;
      const vMid = (vMin + vMax) * 0.5;
      const localMidX = (uMid - 0.5) * sw * fx;
      const localMidY = (vMid - 0.5) * sh * fy;
      const cosF = Math.cos(rot);
      const sinF = Math.sin(rot);
      const sliceSx = sx + localMidX * cosF - localMidY * sinF;
      const sliceSy = sy + localMidY * cosF + localMidX * sinF;
      const dstW = (uMax - uMin) * sw;
      const dstH = (vMax - vMin) * sh;

      ctx.translate(sliceSx, sliceSy);
      ctx.rotate(rot);
      ctx.scale(fx, fy);
      ctx.drawImage(layer._img, srcX, srcY, srcW, srcH, -dstW / 2, -dstH / 2, dstW, dstH);
    } else {
      ctx.translate(sx, sy);
      ctx.rotate(rot);
      ctx.scale(fx, fy);
      ctx.drawImage(layer._img, -sw / 2, -sh / 2, sw, sh);
    }
    ctx.restore();
  }

  drawVectorLayer(ctx, view, layer, visBounds, state, effectiveAlpha = null) {
    const strokes = layer.strokes || [];
    if (strokes.length === 0) return;

    const layerAlpha = effectiveAlpha ?? layer.alpha ?? 1;
    const hasEraser = strokes.some((s) => (s.flags & StrokeFlag.ERASER) !== 0);
    const blurEff = (layer.effects || []).find((e) => e.type === LayerEffectType.BLUR && e.enabled);
    const needsOffscreen = hasEraser || layerAlpha < 0.999 || !!blurEff;

    const targetCtx = needsOffscreen ? this.layerCtx : ctx;
    if (needsOffscreen) {
      targetCtx.save();
      targetCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      targetCtx.clearRect(0, 0, this.width, this.height);
    }

    const minSizeCanvas = view.scale * 0.35;
    const selSet = state.selection?.strokeIds;

    for (let i = 0; i < strokes.length; i++) {
      const s = strokes[i];
      if (!s._bounds) s._bounds = getStrokeBounds(s);
      const b = s._bounds;
      if (b.maxX < visBounds.minX || b.minX > visBounds.maxX || b.maxY < visBounds.minY || b.minY > visBounds.maxY) {
        continue;
      }
      // Skip microscopic strokes when zoomed far out
      if (b.maxX - b.minX < minSizeCanvas && b.maxY - b.minY < minSizeCanvas) {
        continue;
      }
      this.drawStrokeOnCtx(targetCtx, view, s, selSet ? selSet.has(s.id) : false);
    }

    if (needsOffscreen) {
      targetCtx.restore();
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, layerAlpha));
      if (blurEff) {
        const pxBlur = Math.max(0.5, Math.min(40, ((blurEff.kernelSize * blurEff.originalScale) / view.scale) * 0.25));
        ctx.filter = `blur(${pxBlur.toFixed(1)}px)`;
      }
      ctx.drawImage(this.layerCanvas, 0, 0, this.width, this.height);
      ctx.restore();
    }
  }

  drawStrokeOnCtx(ctx, view, stroke, highlight = false) {
    const pts = stroke.points;
    if (!pts || pts.length === 0) return;

    const isEraser = (stroke.flags & StrokeFlag.ERASER) !== 0;
    const baseRadiusPx = (stroke.brush.radius || 1024) / view.scale;
    const rawDiamPx = baseRadiusPx * 2;
    if (rawDiamPx < 0.06 && !isEraser) return;

    const pressures = stroke.pressures;
    const col = unpackMiltonBrushColor(stroke.brush);
    if (!isEraser && col.a <= 0.002) return;

    // Sub-pixel alpha attenuation so zoomed-out fine strokes match Milton's GPU rendering
    const subpixelFade = rawDiamPx < 1.0 ? Math.max(0.12, rawDiamPx) : 1.0;
    const finalAlpha = isEraser ? 1.0 : col.a * subpixelFade;

    // Precompute transform constants for fast inline projection
    const panX = view.panCenter[0];
    const panY = view.panCenter[1];
    const invScale = 1 / view.scale;
    const zcX = view.zoomCenter[0];
    const zcY = view.zoomCenter[1];
    const hasAngle = Math.abs(view.angle) > 1e-6;
    const cosA = hasAngle ? Math.cos(-view.angle) : 1;
    const sinA = hasAngle ? Math.sin(-view.angle) : 0;

    // Fast LOD projection: skip intermediate points < 1.4px apart on screen
    const screenPts = [];
    const screenPress = [];
    const lodSq = 1.4 * 1.4;
    let lastSx = 1e9, lastSy = 1e9;
    const lastIdx = pts.length - 1;

    for (let i = 0; i < pts.length; i++) {
      const dx = pts[i][0] - panX;
      const dy = pts[i][1] - panY;
      const sx = (hasAngle ? dx * cosA - dy * sinA : dx) * invScale + zcX;
      const sy = (hasAngle ? dy * cosA + dx * sinA : dy) * invScale + zcY;
      if (i === 0 || i === lastIdx || (sx - lastSx) * (sx - lastSx) + (sy - lastSy) * (sy - lastSy) >= lodSq) {
        screenPts.push(sx, sy);
        screenPress.push(pressures ? normPressure(pressures[i]) : 1.0);
        lastSx = sx;
        lastSy = sy;
      }
    }

    const nPts = screenPress.length;

    // Check if pressure varies significantly
    let variesPressure = false;
    if (nPts > 1 && rawDiamPx >= 1.8) {
      const p0 = screenPress[0];
      for (let i = 1; i < nPts; i++) {
        if (Math.abs(screenPress[i] - p0) > 0.08) {
          variesPressure = true;
          break;
        }
      }
    }

    ctx.save();
    if (isEraser) {
      ctx.globalCompositeOperation = 'destination-out';
    }
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // EXTREME ZOOM-IN SAFETY:
    // Passing huge lineWidth (>4096px) or huge offscreen coordinates to Skia's GPU 2D path stroker
    // causes GPU OOM / renderer crashes. Render giant-radius strokes with exact viewport-clipped capsules!
    if (rawDiamPx > 4096) {
      this.drawGiantStrokeSafe(ctx, screenPts, screenPress, baseRadiusPx, col, finalAlpha, isEraser);
      ctx.restore();
      return;
    }

    const pad = Math.ceil(rawDiamPx * 0.8) + 64;
    const minX = -pad, minY = -pad, maxX = this.width + pad, maxY = this.height + pad;

    if (stroke.brushPreset && stroke.brushPreset !== 'round') {
      this.drawStyledStroke(ctx, screenPts, screenPress, rawDiamPx, col, finalAlpha, stroke, isEraser);
    } else if (nPts === 1) {
      const r = Math.max(0.5, baseRadiusPx * screenPress[0]);
      if (screenPts[0] >= -r - 8 && screenPts[0] <= this.width + r + 8 && screenPts[1] >= -r - 8 && screenPts[1] <= this.height + r + 8) {
        ctx.fillStyle = isEraser ? 'rgba(0,0,0,1)' : `rgba(${col.r},${col.g},${col.b},${finalAlpha})`;
        ctx.beginPath();
        ctx.arc(screenPts[0], screenPts[1], r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (!variesPressure) {
      ctx.strokeStyle = isEraser ? 'rgba(0,0,0,1)' : `rgba(${col.r},${col.g},${col.b},${finalAlpha})`;
      ctx.lineWidth = Math.max(0.75, rawDiamPx * screenPress[0]);
      this.strokeClippedPolyline(ctx, screenPts, minX, minY, maxX, maxY);
    } else if (!isEraser && finalAlpha < 0.98) {
      // Composite variable-pressure translucent stroke ONCE via strokeCanvas so segments never self-darken!
      const sctx = this.strokeCtx;
      sctx.save();
      sctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      sctx.clearRect(0, 0, this.width, this.height);
      sctx.lineCap = 'round';
      sctx.lineJoin = 'round';
      sctx.strokeStyle = `rgb(${col.r},${col.g},${col.b})`;
      this.strokeVariableSegments(sctx, screenPts, screenPress, rawDiamPx, minX, minY, maxX, maxY);
      sctx.restore();

      ctx.globalAlpha *= finalAlpha;
      ctx.drawImage(this.strokeCanvas, 0, 0, this.width, this.height);
    } else {
      ctx.strokeStyle = isEraser ? 'rgba(0,0,0,1)' : `rgb(${col.r},${col.g},${col.b})`;
      this.strokeVariableSegments(ctx, screenPts, screenPress, rawDiamPx, minX, minY, maxX, maxY);
    }

    if (highlight && !isEraser) {
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(104, 151, 207, 0.55)';
      ctx.lineWidth = Math.max(2, Math.min(2048, rawDiamPx + 3));
      this.strokeClippedPolyline(ctx, screenPts, minX, minY, maxX, maxY);
    }

    ctx.restore();
  }

  strokeClippedPolyline(ctx, screenPts, minX, minY, maxX, maxY) {
    ctx.beginPath();
    let hasSeg = false;
    let penX = NaN, penY = NaN;
    for (let i = 2; i < screenPts.length; i += 2) {
      const cl = clipSegmentToRect(
        screenPts[i - 2], screenPts[i - 1],
        screenPts[i], screenPts[i + 1],
        minX, minY, maxX, maxY
      );
      if (!cl) {
        penX = NaN;
        continue;
      }
      if (Number.isNaN(penX) || Math.abs(cl[0] - penX) > 0.01 || Math.abs(cl[1] - penY) > 0.01) {
        ctx.moveTo(cl[0], cl[1]);
      }
      ctx.lineTo(cl[2], cl[3]);
      penX = cl[2];
      penY = cl[3];
      hasSeg = true;
    }
    if (hasSeg) ctx.stroke();
  }

  drawGiantStrokeSafe(ctx, screenPts, screenPress, baseRadiusPx, col, finalAlpha, isEraser) {
    const W = this.width;
    const H = this.height;
    const vcx = W * 0.5;
    const vcy = H * 0.5;
    const vRad = Math.hypot(vcx, vcy) + 8;
    const nPts = screenPress.length;
    const fillCss = isEraser ? 'rgba(0,0,0,1)' : `rgba(${col.r},${col.g},${col.b},${finalAlpha})`;

    // Pass 1: fast full-viewport-cover check & collect visible segments/caps
    const visibleSegs = [];
    for (let i = 1; i < nPts; i++) {
      const x0 = screenPts[(i - 1) * 2];
      const y0 = screenPts[(i - 1) * 2 + 1];
      const x1 = screenPts[i * 2];
      const y1 = screenPts[i * 2 + 1];
      const segR = baseRadiusPx * ((screenPress[i - 1] + screenPress[i]) * 0.5);
      const vx = x1 - x0;
      const vy = y1 - y0;
      const lenSq = vx * vx + vy * vy;
      let t = 0;
      if (lenSq > 1e-6) {
        t = Math.max(0, Math.min(1, ((vcx - x0) * vx + (vcy - y0) * vy) / lenSq));
      }
      const px = x0 + t * vx;
      const py = y0 + t * vy;
      const dist = Math.hypot(vcx - px, vcy - py);
      if (dist + vRad <= segR) {
        ctx.fillStyle = fillCss;
        ctx.fillRect(0, 0, W, H);
        return;
      }
      if (dist <= segR + vRad && lenSq > 1e-6) {
        visibleSegs.push({ x0, y0, x1, y1, segR, len: Math.sqrt(lenSq) });
      }
    }

    const visibleCaps = [];
    for (let i = 0; i < nPts; i++) {
      const px = screenPts[i * 2];
      const py = screenPts[i * 2 + 1];
      const r = baseRadiusPx * screenPress[i];
      const dx = vcx - px;
      const dy = vcy - py;
      const d = Math.hypot(dx, dy);
      if (d + vRad <= r) {
        ctx.fillStyle = fillCss;
        ctx.fillRect(0, 0, W, H);
        return;
      }
      if (d <= r + vRad) {
        visibleCaps.push({ px, py, r, dx, dy, d });
      }
    }

    if (visibleSegs.length === 0 && visibleCaps.length === 0) return;

    const useOffscreen = !isEraser && finalAlpha < 0.98;
    const target = useOffscreen ? this.strokeCtx : ctx;
    if (useOffscreen) {
      target.save();
      target.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      target.clearRect(0, 0, W, H);
      target.fillStyle = `rgb(${col.r},${col.g},${col.b})`;
    } else {
      target.fillStyle = fillCss;
    }

    const fillClippedPoly = (poly) => {
      const clipped = clipPolygonToRect(poly, -2, -2, W + 2, H + 2);
      if (clipped.length < 3) return;
      target.beginPath();
      target.moveTo(clipped[0][0], clipped[0][1]);
      for (let k = 1; k < clipped.length; k++) {
        target.lineTo(clipped[k][0], clipped[k][1]);
      }
      target.closePath();
      target.fill();
    };

    // Exact viewport-clipped body quad for each visible segment
    for (const seg of visibleSegs) {
      const nx = -(seg.y1 - seg.y0) / seg.len;
      const ny = (seg.x1 - seg.x0) / seg.len;
      const ox = nx * seg.segR;
      const oy = ny * seg.segR;
      fillClippedPoly([
        [seg.x0 + ox, seg.y0 + oy],
        [seg.x1 + ox, seg.y1 + oy],
        [seg.x1 - ox, seg.y1 - oy],
        [seg.x0 - ox, seg.y0 - oy],
      ]);
    }

    // Exact viewport-clipped round cap/join circle for each visible vertex
    for (const cap of visibleCaps) {
      const ang0 = Math.atan2(cap.dy, cap.dx);
      const halfAng = cap.d <= vRad
        ? Math.PI
        : Math.min(Math.PI, Math.asin(Math.min(1, vRad / cap.d)) + 0.08);
      const steps = 28;
      const poly = [];
      if (halfAng < Math.PI - 0.01) {
        poly.push([cap.px, cap.py]);
      }
      for (let k = 0; k <= steps; k++) {
        const a = ang0 - halfAng + (halfAng * 2 * k) / steps;
        poly.push([cap.px + Math.cos(a) * cap.r, cap.py + Math.sin(a) * cap.r]);
      }
      fillClippedPoly(poly);
    }

    if (useOffscreen) {
      target.restore();
      ctx.globalAlpha *= finalAlpha;
      ctx.drawImage(this.strokeCanvas, 0, 0, W, H);
    }
  }

  strokeVariableSegments(ctx, screenPts, screenPress, rawDiamPx, minX = -2048, minY = -2048, maxX = this.width + 2048, maxY = this.height + 2048) {
    // Batch consecutive visible clipped segments with similar quantized width
    let i = 1;
    const n = screenPress.length;
    while (i < n) {
      const cl0 = clipSegmentToRect(
        screenPts[(i - 1) * 2], screenPts[(i - 1) * 2 + 1],
        screenPts[i * 2], screenPts[i * 2 + 1],
        minX, minY, maxX, maxY
      );
      if (!cl0) { i++; continue; }
      const w = Math.max(0.75, Math.round(rawDiamPx * ((screenPress[i - 1] + screenPress[i]) * 0.5) * 2) / 2);
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(cl0[0], cl0[1]);
      ctx.lineTo(cl0[2], cl0[3]);
      let penX = cl0[2], penY = cl0[3];
      i++;
      while (i < n) {
        const nw = Math.max(0.75, Math.round(rawDiamPx * ((screenPress[i - 1] + screenPress[i]) * 0.5) * 2) / 2);
        if (Math.abs(nw - w) > 0.6) break;
        const cl = clipSegmentToRect(
          screenPts[(i - 1) * 2], screenPts[(i - 1) * 2 + 1],
          screenPts[i * 2], screenPts[i * 2 + 1],
          minX, minY, maxX, maxY
        );
        if (!cl) {
          penX = NaN;
          i++;
          continue;
        }
        if (Number.isNaN(penX) || Math.abs(cl[0] - penX) > 0.01 || Math.abs(cl[1] - penY) > 0.01) {
          ctx.moveTo(cl[0], cl[1]);
        }
        ctx.lineTo(cl[2], cl[3]);
        penX = cl[2];
        penY = cl[3];
        i++;
      }
      ctx.stroke();
    }
  }

  drawStyledStroke(ctx, screenPts, screenPress, rawDiamPx, col, finalAlpha, stroke, isEraser = false) {
    const preset = findBrushById(stroke.brushPreset);
    const kind = preset?.kind || 'round';
    const rgbCss = isEraser ? 'rgb(0,0,0)' : `rgb(${col.r},${col.g},${col.b})`;
    const rgbaCss = isEraser ? `rgba(0,0,0,${finalAlpha})` : `rgba(${col.r},${col.g},${col.b},${finalAlpha})`;
    const nPts = screenPress.length;

    const pad = Math.ceil(rawDiamPx * 1.4) + 64;
    const minX = -pad, minY = -pad, maxX = this.width + pad, maxY = this.height + pad;

    if (kind === 'dashed') {
      ctx.strokeStyle = rgbaCss;
      ctx.lineWidth = Math.max(0.9, rawDiamPx * (screenPress[0] || 1));
      ctx.setLineDash([Math.max(4, rawDiamPx * 2.0), Math.max(4, rawDiamPx * 1.6)]);
      this.strokeClippedPolyline(ctx, screenPts, minX, minY, maxX, maxY);
      ctx.setLineDash([]);
      return;
    }

    const spacing = Math.max(0.05, preset.spacing || 0.14);
    const scatter = preset.scatter || 0;
    const step = Math.max(1.2, rawDiamPx * spacing);
    const rng = mulberry32((stroke.id || 1) * 2654435761);

    // Pre-fetch tinted GPU tip canvases (128x128 procedural for built-ins, or uploaded SVG/PNG for custom)
    let tipCanvas = null;
    let tipVariants = null;
    if (kind === 'custom' && preset.tipDataUrl) {
      tipCanvas = getTintedTipCanvas(preset.tipDataUrl, rgbCss);
    } else if (kind === 'spray') {
      tipVariants = [
        getBuiltinTipCanvas('spray', rgbCss, 0),
        getBuiltinTipCanvas('spray', rgbCss, 1),
        getBuiltinTipCanvas('spray', rgbCss, 2),
        getBuiltinTipCanvas('spray', rgbCss, 3),
      ];
    } else if (kind === 'pencil' || kind === 'charcoal' || kind === 'watercolor') {
      tipVariants = [
        getBuiltinTipCanvas(kind, rgbCss, 0),
        getBuiltinTipCanvas(kind, rgbCss, 1),
      ];
    } else {
      tipCanvas = getBuiltinTipCanvas(kind, rgbCss, 0);
    }

    // For watercolor & translucent flat calligraphy (non-eraser), composite into strokeCtx ONCE so overlapping stamps form a unified wash
    const useOffscreenWash = !isEraser && (kind === 'watercolor' || (kind === 'flat' && finalAlpha < 0.98));
    const target = useOffscreenWash ? this.strokeCtx : ctx;
    if (useOffscreenWash) {
      target.save();
      target.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      target.clearRect(0, 0, this.width, this.height);
    }

    // Per-stamp flow / scale tuned per medium so each built-in brush feels authentic and responsive
    const strengthMult = stroke.strength !== undefined ? Math.max(0.15, Math.min(1.5, stroke.strength)) : 1.0;
    const stampFlow =
      kind === 'soft' ? Math.min(1, finalAlpha * 0.34 * strengthMult)
      : kind === 'watercolor' ? Math.min(1, 0.42 * strengthMult)
      : kind === 'pencil' ? Math.min(1, finalAlpha * 0.64 * strengthMult)
      : kind === 'charcoal' ? Math.min(1, finalAlpha * 0.74 * strengthMult)
      : kind === 'spray' ? Math.min(1, finalAlpha * 0.82 * strengthMult)
      : kind === 'flat' ? (useOffscreenWash ? 1.0 : finalAlpha)
      : finalAlpha;

    const diamMult =
      kind === 'spray' ? 2.1
      : kind === 'soft' ? 1.35
      : kind === 'watercolor' ? 1.3
      : kind === 'flat' ? 1.25
      : kind === 'charcoal' ? 1.2
      : 1.0;

    const randomRotate = kind === 'pencil' || kind === 'charcoal' || kind === 'spray' || kind === 'watercolor';

    let carry = 0;

    const stampAt = (x, y, rawD, angle) => {
      const tip = tipVariants ? tipVariants[(rng() * tipVariants.length) | 0] : tipCanvas;
      if (!tip) return;
      const d = Math.max(1.5, rawD * diamMult);
      const ox = scatter > 0 ? (rng() - 0.5) * d * scatter * 2 : 0;
      const oy = scatter > 0 ? (rng() - 0.5) * d * scatter * 2 : 0;
      const rot = randomRotate ? rng() * Math.PI * 2 : (preset.angleFollow ? angle : 0);

      target.save();
      target.globalAlpha = stampFlow;
      if (rot !== 0) {
        target.translate(x + ox, y + oy);
        target.rotate(rot);
        target.drawImage(tip, -d / 2, -d / 2, d, d);
      } else {
        target.drawImage(tip, x + ox - d / 2, y + oy - d / 2, d, d);
      }
      target.restore();
    };

    if (screenPts[0] >= minX && screenPts[0] <= maxX && screenPts[1] >= minY && screenPts[1] <= maxY) {
      stampAt(screenPts[0], screenPts[1], Math.max(1, rawDiamPx * (screenPress[0] || 1)), 0);
    }
    let totalStamps = 0;
    const maxStamps = 4000;
    for (let i = 1; i < nPts && totalStamps < maxStamps; i++) {
      const cl = clipSegmentToRect(
        screenPts[(i - 1) * 2], screenPts[(i - 1) * 2 + 1],
        screenPts[i * 2], screenPts[i * 2 + 1],
        minX, minY, maxX, maxY
      );
      if (!cl) { carry = 0; continue; }
      const x0 = cl[0], y0 = cl[1], x1 = cl[2], y1 = cl[3];
      const segLen = Math.hypot(x1 - x0, y1 - y0);
      if (segLen < 0.01) continue;
      const angle = Math.atan2(y1 - y0, x1 - x0);
      const p0 = (screenPress[i - 1] || 1) + ((screenPress[i] || 1) - (screenPress[i - 1] || 1)) * cl[4];
      const p1 = (screenPress[i - 1] || 1) + ((screenPress[i] || 1) - (screenPress[i - 1] || 1)) * cl[5];
      let d = step - carry;
      while (d <= segLen && totalStamps < maxStamps) {
        const t = d / segLen;
        const p = p0 + (p1 - p0) * t;
        stampAt(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, Math.max(1, rawDiamPx * p), angle);
        d += step;
        totalStamps++;
      }
      carry = segLen - (d - step);
    }

    if (useOffscreenWash) {
      target.restore();
      ctx.globalAlpha *= kind === 'watercolor' ? finalAlpha * 0.72 : finalAlpha;
      ctx.drawImage(this.strokeCanvas, 0, 0, this.width, this.height);
    }
  }

  drawGradientPreview(ctx, view, gp, state = null) {
    const [sx0, sy0] = canvasToScreen(view, gp.p0[0], gp.p0[1]);
    const [sx1, sy1] = canvasToScreen(view, gp.p1[0], gp.p1[1]);
    ctx.save();
    let grad;
    if (gp.type === 'radial') {
      const r = Math.max(4, Math.hypot(sx1 - sx0, sy1 - sy0));
      grad = ctx.createRadialGradient(sx0, sy0, 0, sx0, sy0, r);
    } else {
      grad = ctx.createLinearGradient(sx0, sy0, sx1, sy1);
    }
    const sorted = [...gp.stops].sort((a, b) => a.pos - b.pos);
    for (const st of sorted) {
      grad.addColorStop(Math.max(0, Math.min(1, st.pos)), st.rgba);
    }

    if (gp.lockAlpha && state) {
      // Render mask of selected objects (or active layer if no selection) into strokeCanvas, then clip gradient with source-in!
      const sctx = this.strokeCtx;
      sctx.save();
      sctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      sctx.clearRect(0, 0, this.width, this.height);

      const sel = state.selection;
      const hasSel = sel && (sel.strokeIds.size > 0 || sel.imageLayerIds.size > 0);
      for (const layer of state.layers || []) {
        if (layer.type === 'group') continue;
        if (hasSel) {
          if (layer.type === 'image') {
            if (sel.imageLayerIds.has(layer.id)) this.drawImageLayer(sctx, view, layer, 1);
          } else if (layer.type === 'vector') {
            for (const s of layer.strokes || []) {
              if (sel.strokeIds.has(s.id)) this.drawStrokeOnCtx(sctx, view, s, false);
            }
          }
        } else {
          if (layer.id === state.activeLayerId || layer.attachedLayerId === state.activeLayerId) {
            if (layer.type === 'image') this.drawImageLayer(sctx, view, layer, 1);
            else if (layer.type === 'vector') {
              for (const s of layer.strokes || []) this.drawStrokeOnCtx(sctx, view, s, false);
            }
          }
        }
      }

      sctx.globalCompositeOperation = 'source-in';
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, this.width, this.height);
      sctx.restore();

      ctx.globalAlpha = gp.opacity ?? 1;
      ctx.drawImage(this.strokeCanvas, 0, 0, this.width, this.height);
    } else {
      ctx.globalAlpha = gp.opacity ?? 1;
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    // Illustrator-style gradient annotator line + stop handles
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sx0, sy0);
    ctx.lineTo(sx1, sy1);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(sx0, sy0);
    ctx.lineTo(sx1, sy1);
    ctx.stroke();

    for (const st of sorted) {
      const hx = sx0 + (sx1 - sx0) * st.pos;
      const hy = sy0 + (sy1 - sy0) * st.pos;
      ctx.beginPath();
      ctx.arc(hx, hy, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = st.color;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
    ctx.restore();
  }

  drawBezierHandles(ctx, view, bz) {
    const sp0 = canvasToScreen(view, bz.p0[0], bz.p0[1]);
    const sp3 = canvasToScreen(view, bz.p3[0], bz.p3[1]);
    const sc1 = canvasToScreen(view, bz.c1[0], bz.c1[1]);
    const sc2 = canvasToScreen(view, bz.c2[0], bz.c2[1]);

    ctx.save();
    ctx.strokeStyle = 'rgba(104, 151, 207, 0.75)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(sp0[0], sp0[1]); ctx.lineTo(sc1[0], sc1[1]);
    ctx.moveTo(sp3[0], sp3[1]); ctx.lineTo(sc2[0], sc2[1]);
    ctx.stroke();
    ctx.setLineDash([]);

    const dot = (p, fill, r = 4.5) => {
      ctx.fillStyle = fill;
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(p[0], p[1], r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    };
    dot(sp0, '#ffffff', 4);
    dot(sp3, '#ffffff', 4);
    dot(sc1, bz.stage === 1 ? '#e0a24b' : '#6897cf', 5.5);
    dot(sc2, bz.stage === 2 ? '#e0a24b' : '#6897cf', 5.5);
    ctx.restore();
  }

  drawFreePolyPreview(ctx, view, points, hoverPos) {
    ctx.save();
    ctx.strokeStyle = '#6897cf';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    points.forEach(([x, y], idx) => {
      const [sx, sy] = canvasToScreen(view, x, y);
      if (idx === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    });
    if (hoverPos) {
      const [hx, hy] = canvasToScreen(view, hoverPos[0], hoverPos[1]);
      ctx.lineTo(hx, hy);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    points.forEach(([x, y], idx) => {
      const [sx, sy] = canvasToScreen(view, x, y);
      ctx.fillStyle = idx === 0 ? '#c95858' : '#6897cf';
      ctx.beginPath();
      ctx.arc(sx, sy, idx === 0 ? 4.5 : 3, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  drawMarquee(ctx, view, marquee) {
    ctx.save();
    ctx.strokeStyle = marquee.crop ? '#e0a24b' : '#6897cf';
    ctx.fillStyle = marquee.crop ? 'rgba(224, 162, 75, 0.12)' : 'rgba(104, 151, 207, 0.12)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 4]);

    if (marquee.type === 'lasso' && marquee.points.length > 1) {
      ctx.beginPath();
      marquee.points.forEach(([x, y], idx) => {
        const [sx, sy] = canvasToScreen(view, x, y);
        if (idx === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (marquee.type === 'rect') {
      const corners = [
        canvasToScreen(view, marquee.x0, marquee.y0),
        canvasToScreen(view, marquee.x1, marquee.y0),
        canvasToScreen(view, marquee.x1, marquee.y1),
        canvasToScreen(view, marquee.x0, marquee.y1),
      ];
      const flat = [
        corners[0][0], corners[0][1],
        corners[1][0], corners[1][1],
        corners[2][0], corners[2][1],
        corners[3][0], corners[3][1],
        corners[0][0], corners[0][1],
      ];
      this.strokeClippedPolyline(ctx, flat, -64, -64, this.width + 64, this.height + 64);
    }
    ctx.restore();
  }

  drawDistortGizmo(ctx, view, quad) {
    const sc = quad.map(([x, y]) => canvasToScreen(view, x, y));
    ctx.save();
    ctx.strokeStyle = '#e0a24b';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 3]);
    this.strokeClippedPolyline(ctx, [
      sc[0][0], sc[0][1],
      sc[1][0], sc[1][1],
      sc[2][0], sc[2][1],
      sc[3][0], sc[3][1],
      sc[0][0], sc[0][1],
    ], -64, -64, this.width + 64, this.height + 64);
    ctx.setLineDash([]);

    // Draw subtle interior cross-grid lines so warp feels like Photoshop Free Distort
    ctx.strokeStyle = 'rgba(224, 162, 75, 0.32)';
    ctx.lineWidth = 1;
    const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    ctx.beginPath();
    const topM = lerp(sc[0], sc[1], 0.5);
    const botM = lerp(sc[3], sc[2], 0.5);
    const leftM = lerp(sc[0], sc[3], 0.5);
    const rightM = lerp(sc[1], sc[2], 0.5);
    ctx.moveTo(topM[0], topM[1]); ctx.lineTo(botM[0], botM[1]);
    ctx.moveTo(leftM[0], leftM[1]); ctx.lineTo(rightM[0], rightM[1]);
    ctx.stroke();

    // 4 free-distort corner handles
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.rect(sc[i][0] - 5, sc[i][1] - 5, 10, 10);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  getDistortHandlesScreen(view, quad) {
    return quad.map(([cx, cy], idx) => {
      const [sx, sy] = canvasToScreen(view, cx, cy);
      return { id: `distort_${idx}`, index: idx, sx, sy, cx, cy };
    });
  }

  drawSelectionGizmo(ctx, view, selection) {
    const b = selection.bounds;
    const corners = [
      canvasToScreen(view, b.minX, b.minY),
      canvasToScreen(view, b.maxX, b.minY),
      canvasToScreen(view, b.maxX, b.maxY),
      canvasToScreen(view, b.minX, b.maxY),
    ];

    ctx.save();
    ctx.strokeStyle = '#6897cf';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 3]);
    const gizmoFlat = [
      corners[0][0], corners[0][1],
      corners[1][0], corners[1][1],
      corners[2][0], corners[2][1],
      corners[3][0], corners[3][1],
      corners[0][0], corners[0][1],
    ];
    this.strokeClippedPolyline(ctx, gizmoFlat, -64, -64, this.width + 64, this.height + 64);
    ctx.setLineDash([]);

    const topMid = [(corners[0][0] + corners[1][0]) / 2, (corners[0][1] + corners[1][1]) / 2];
    const ux = corners[1][0] - corners[0][0];
    const uy = corners[1][1] - corners[0][1];
    const len = Math.hypot(ux, uy) || 1;
    const rotHandle = [topMid[0] + (uy / len) * 24, topMid[1] - (ux / len) * 24];

    const rotCl = clipSegmentToRect(topMid[0], topMid[1], rotHandle[0], rotHandle[1], -64, -64, this.width + 64, this.height + 64);
    if (rotCl) {
      ctx.beginPath();
      ctx.moveTo(rotCl[0], rotCl[1]);
      ctx.lineTo(rotCl[2], rotCl[3]);
      ctx.stroke();
    }

    const handles = this.getSelectionHandlesScreen(view, b);
    for (const h of handles) {
      if (h.sx < -24 || h.sx > this.width + 24 || h.sy < -24 || h.sy > this.height + 24) continue;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#3b6ea5';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      if (h.id === 'rotate') {
        ctx.arc(h.sx, h.sy, 5, 0, Math.PI * 2);
      } else {
        ctx.rect(h.sx - 4, h.sy - 4, 8, 8);
      }
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  getSelectionHandlesScreen(view, b) {
    const midX = (b.minX + b.maxX) / 2;
    const midY = (b.minY + b.maxY) / 2;
    const pts = [
      { id: 'nw', c: [b.minX, b.minY] },
      { id: 'n', c: [midX, b.minY] },
      { id: 'ne', c: [b.maxX, b.minY] },
      { id: 'e', c: [b.maxX, midY] },
      { id: 'se', c: [b.maxX, b.maxY] },
      { id: 's', c: [midX, b.maxY] },
      { id: 'sw', c: [b.minX, b.maxY] },
      { id: 'w', c: [b.minX, midY] },
    ];
    const out = pts.map((p) => {
      const [sx, sy] = canvasToScreen(view, p.c[0], p.c[1]);
      return { id: p.id, sx, sy, cx: p.c[0], cy: p.c[1] };
    });

    const nw = out[0], ne = out[2];
    const topMid = [(nw.sx + ne.sx) / 2, (nw.sy + ne.sy) / 2];
    const ux = ne.sx - nw.sx;
    const uy = ne.sy - nw.sy;
    const len = Math.hypot(ux, uy) || 1;
    out.push({
      id: 'rotate',
      sx: topMid[0] + (uy / len) * 24,
      sy: topMid[1] - (ux / len) * 24,
    });
    return out;
  }

  drawRulerGuide(ctx, view, ruler) {
    const [sx, sy] = canvasToScreen(view, ruler.cx, ruler.cy);
    const screenAngle = ruler.angle - view.angle;
    const dx = Math.cos(screenAngle);
    const dy = Math.sin(screenAngle);
    const halfLen = Math.max(this.width, this.height) * 1.2;

    ctx.save();
    // Main straightedge line
    ctx.strokeStyle = 'rgba(104, 151, 207, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(sx - dx * halfLen, sy - dy * halfLen);
    ctx.lineTo(sx + dx * halfLen, sy + dy * halfLen);
    ctx.stroke();

    // Subtle ruler tick marks every 24px
    const nx = -dy, ny = dx;
    ctx.strokeStyle = 'rgba(104, 151, 207, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let d = -600; d <= 600; d += 24) {
      const tx = sx + dx * d;
      const ty = sy + dy * d;
      const tick = d % 120 === 0 ? 10 : 5;
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx + nx * tick, ty + ny * tick);
    }
    ctx.stroke();

    // Center move handle
    ctx.fillStyle = '#232323';
    ctx.strokeStyle = '#6897cf';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(sx, sy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rotate handle 110px along ruler
    const rx = sx + dx * 110;
    const ry = sy + dy * 110;
    ctx.fillStyle = '#6897cf';
    ctx.beginPath();
    ctx.arc(rx, ry, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawSymmetryGuide(ctx, view, sym) {
    const [sx, sy] = canvasToScreen(view, sym.cx, sym.cy);
    const len = Math.max(this.width, this.height) * 1.4;

    ctx.save();
    ctx.strokeStyle = 'rgba(224, 162, 75, 0.78)';
    ctx.lineWidth = 1.3;
    ctx.setLineDash([6, 4]);

    const drawAxis = (ang) => {
      const a = ang - view.angle;
      const dx = Math.cos(a), dy = Math.sin(a);
      ctx.beginPath();
      ctx.moveTo(sx - dx * len, sy - dy * len);
      ctx.lineTo(sx + dx * len, sy + dy * len);
      ctx.stroke();
    };

    if (sym.mode === 'vertical') {
      drawAxis(Math.PI / 2);
    } else if (sym.mode === 'horizontal') {
      drawAxis(0);
    } else if (sym.mode === 'quad') {
      drawAxis(Math.PI / 2);
      drawAxis(0);
    } else if (sym.mode === 'radial6') {
      for (let i = 0; i < 6; i++) drawAxis((i * Math.PI) / 6);
    } else if (sym.mode === 'radial8') {
      for (let i = 0; i < 8; i++) drawAxis((i * Math.PI) / 8);
    }

    ctx.setLineDash([]);
    // Draggable center pivot
    ctx.fillStyle = '#232323';
    ctx.strokeStyle = '#e0a24b';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(sx, sy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  drawBrushCursor(ctx, state, pos, labelMode = false) {
    const [sx, sy] = pos;
    const r = Math.max(2, state.tool === 'eraser' || state.tool === 'smudge' ? state.eraserSize : state.brushSize);
    const ringR = labelMode === 'opacity' ? Math.max(10, r) : r;
    ctx.save();

    if (labelMode === 'opacity') {
      ctx.globalAlpha = state.opacity ?? 1;
      ctx.fillStyle = state.color || '#ffffff';
      ctx.beginPath();
      ctx.arc(sx, sy, ringR, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    ctx.strokeStyle = state.tool === 'eraser' ? '#c95858' : 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(sx, sy, ringR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.beginPath();
    ctx.arc(sx, sy, ringR + 1, 0, Math.PI * 2);
    ctx.stroke();

    if (labelMode) {
      const pctVal = state.tool === 'smudge' ? (state.toolStrength ?? 0.7) : (state.opacity ?? 1);
      const label = labelMode === 'opacity'
        ? `${Math.round(pctVal * 100)}%`
        : `${Math.round(r)} px`;
      ctx.font = '11px Segoe UI, sans-serif';
      const tw = ctx.measureText(label).width;
      const lx = sx - tw / 2;
      const ly = sy + ringR + 15;
      ctx.fillStyle = 'rgba(28,28,28,0.85)';
      ctx.fillRect(lx - 4, ly - 11, tw + 8, 15);
      ctx.fillStyle = '#e5e5e5';
      ctx.fillText(label, lx, ly);
    }
    ctx.restore();
  }
}
