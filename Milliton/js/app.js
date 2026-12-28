// Milliton - Main Application Controller
import {
  parseMlt,
  serializeMlt,
  buildMillitonExtension,
  MILTON_DEFAULT_SCALE,
  StrokeFlag,
  LayerFlags,
} from './mlt-format.js?v=20261227t';
import {
  CanvasRenderer,
  canvasToScreen,
  screenToCanvas,
  getStrokeBounds,
  getImageLayerBounds,
} from './renderer.js?v=20261228c';
import {
  getAllShapes,
  findShapeById,
  generateShapePaths,
  generateFilledShapePaths,
  sampleCubicBezier,
  strokesToCustomShape,
  loadCustomShapes,
  saveCustomShapes,
  renderShapeSvg,
} from './shapes.js?v=20261227ae';
import { ShapeEditorModal } from './shape-editor.js?v=20261227ag';
import { PanelManager } from './panels.js?v=20261228d';
import { t, getShapeLabel } from './i18n.js?v=20261228e';
import { ToolbarManager } from './toolbar.js?v=20261228d';
import { getAllBrushes, renderBrushPreviewIcon, getBuiltinTipCanvas } from './brushes.js?v=20261227ah';
import { BrushEditorModal } from './brush-editor.js?v=20261227ah';
import {
  generateBattleGridPaths,
  drawExportBattleGrid,
  applyInkSaverFilter,
} from './battlegrid.js';
import { generateVectorTextPaths } from './vector-font.js';

const SVG_ICONS = {
  eyeOn: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeOff: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c6.5 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.53 13.53 0 0 0 2 12s3.5 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/></svg>',
  lockOn: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
  lockOff: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>',
  link: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
  up: '<svg width="10" height="10" viewBox="0 0 10 10"><path d="M2 6.5L5 3.5L8 6.5" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>',
  down: '<svg width="10" height="10" viewBox="0 0 10 10"><path d="M2 3.5L5 6.5L8 3.5" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>',
  close: '<svg width="10" height="10" viewBox="0 0 10 10"><path d="M2 2l6 6M8 2L2 8" stroke="currentColor" stroke-width="1.4"/></svg>',
  folder: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/></svg>',
  chevRight: '<svg width="10" height="10" viewBox="0 0 10 10"><path d="M3.5 2L6.5 5L3.5 8" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>',
  chevDown: '<svg width="10" height="10" viewBox="0 0 10 10"><path d="M2 3.5L5 6.5L8 3.5" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>',
};

const SETTINGS_KEY = 'milliton_settings_v1';
const PALETTE_KEY = 'milliton_palette_v1';
const VIEW_STATE_KEY = 'milliton_last_view_v1';
const IDB_NAME = 'milliton_storage_v1';
const IDB_STORE = 'kv';
const MAX_PERSISTED_HISTORY = 25;

const DEFAULT_PALETTE = [
  '#111827', '#4b5563', '#9ca3af', '#ffffff',
  '#ef4444', '#f97316', '#eab308', '#22c55e',
  '#15803d', '#06b6d4', '#3b82f6', '#1e3a8a',
  '#8b5cf6', '#ec4899', '#d6c39c', '#78350f',
];

const DEFAULT_RECENT = ['#1e293b', '#ef4444', '#22c55e', '#3b82f6', '#eab308', '#ffffff'];

let _cachedDb = null;

function openMillitonDb() {
  if (_cachedDb) return Promise.resolve(_cachedDb);
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(IDB_STORE)) {
        req.result.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => {
      _cachedDb = req.result;
      _cachedDb.onclose = () => { _cachedDb = null; };
      resolve(_cachedDb);
    };
    req.onerror = () => reject(req.error);
  });
}

async function idbSaveLastCanvas(record) {
  try {
    const db = await openMillitonDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(record, 'last_canvas');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('No se pudo guardar último lienzo en IndexedDB:', err);
  }
}

async function idbLoadLastCanvas() {
  try {
    const db = await openMillitonDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get('last_canvas');
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function idbClearLastCanvas() {
  try {
    localStorage.removeItem(VIEW_STATE_KEY);
    const db = await openMillitonDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete('last_canvas');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
}

async function idbLoadImportedFonts() {
  try {
    const db = await openMillitonDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get('imported_fonts_v1');
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

async function idbSaveImportedFonts(fonts) {
  try {
    const db = await openMillitonDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(fonts, 'imported_fonts_v1');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('Could not save imported fonts:', err);
  }
}
const DEFAULT_SWATCHES = [
  '#1e293b', '#ffffff', '#ef4444', '#f97316', '#eab308', '#22c55e',
  '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899', '#78350f', '#64748b',
];

function hexToRgb01(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function rgb01ToHex(rgb) {
  const toHex = (v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0');
  return `#${toHex(rgb[0])}${toHex(rgb[1])}${toHex(rgb[2])}`;
}

function pointInPolygon(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1];
    const xj = poly[j][0], yj = poly[j][1];
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function rectsIntersect(a, b) {
  return !(a.maxX < b.minX || a.minX > b.maxX || a.maxY < b.minY || a.minY > b.maxY);
}

/**
 * Liang-Barsky segment-to-rect clipping.
 * Returns [t0, t1] within [0, 1] if segment (x0,y0)->(x1,y1) intersects rect, else null.
 */
function clipSegmentToRect(x0, y0, x1, y1, rect) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  let t0 = 0;
  let t1 = 1;
  const checks = [
    [-dx, x0 - rect.minX],
    [dx, rect.maxX - x0],
    [-dy, y0 - rect.minY],
    [dy, rect.maxY - y0],
  ];
  for (const [p, q] of checks) {
    if (Math.abs(p) < 1e-12) {
      if (q < 0) return null;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return null;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return null;
        if (r < t1) t1 = r;
      }
    }
  }
  return t0 <= t1 ? [t0, t1] : null;
}

/**
 * Splits a vector stroke along a rectangular boundary (Paint-style crop).
 * Returns { inside: Stroke[], outside: Stroke[], changed: boolean }
 */
function splitStrokeByRect(stroke, rect, nextIdFn) {
  const pts = stroke.points;
  const prs = stroke.pressures;
  if (!pts || pts.length === 0) return { inside: [], outside: [], changed: false };

  const ptIn = (x, y) => x >= rect.minX && x <= rect.maxX && y >= rect.minY && y <= rect.maxY;

  if (pts.length === 1) {
    if (ptIn(pts[0][0], pts[0][1])) return { inside: [stroke], outside: [], changed: false };
    return { inside: [], outside: [stroke], changed: false };
  }

  // Fast reject if completely inside or outside
  let allIn = true;
  let anyIn = false;
  for (let i = 0; i < pts.length; i++) {
    if (ptIn(pts[i][0], pts[i][1])) anyIn = true;
    else allIn = false;
  }
  if (allIn) return { inside: [stroke], outside: [], changed: false };
  if (!anyIn && stroke._bounds && !rectsIntersect(stroke._bounds, rect)) {
    return { inside: [], outside: [stroke], changed: false };
  }

  const insideRuns = [];
  const outsideRuns = [];
  let curIn = null;
  let curOut = null;

  const pushPt = (run, x, y, p) => {
    if (run.pts.length > 0) {
      const last = run.pts[run.pts.length - 1];
      if (Math.abs(last[0] - x) < 1e-4 && Math.abs(last[1] - y) < 1e-4) return;
    }
    run.pts.push([x, y]);
    run.prs.push(p);
  };

  const closeIn = () => {
    if (curIn && curIn.pts.length >= 2) insideRuns.push(curIn);
    curIn = null;
  };
  const closeOut = () => {
    if (curOut && curOut.pts.length >= 2) outsideRuns.push(curOut);
    curOut = null;
  };

  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    const p0 = prs ? (prs[i] ?? 1.0) : 1.0;
    const p1 = prs ? (prs[i + 1] ?? 1.0) : 1.0;

    const hit = clipSegmentToRect(x0, y0, x1, y1, rect);
    if (!hit) {
      closeIn();
      if (!curOut) curOut = { pts: [], prs: [] };
      pushPt(curOut, x0, y0, p0);
      pushPt(curOut, x1, y1, p1);
      continue;
    }

    const [t0, t1] = hit;
    const ix0 = x0 + (x1 - x0) * t0;
    const iy0 = y0 + (y1 - y0) * t0;
    const ip0 = p0 + (p1 - p0) * t0;
    const ix1 = x0 + (x1 - x0) * t1;
    const iy1 = y0 + (y1 - y0) * t1;
    const ip1 = p0 + (p1 - p0) * t1;

    // Outside prefix before entering rect
    if (t0 > 1e-6) {
      if (!curOut) curOut = { pts: [], prs: [] };
      pushPt(curOut, x0, y0, p0);
      pushPt(curOut, ix0, iy0, ip0);
      closeOut();
      closeIn();
    }

    // Inside portion
    if (!curIn) curIn = { pts: [], prs: [] };
    pushPt(curIn, ix0, iy0, ip0);
    pushPt(curIn, ix1, iy1, ip1);

    // Outside suffix after leaving rect
    if (t1 < 1 - 1e-6) {
      closeIn();
      curOut = { pts: [], prs: [] };
      pushPt(curOut, ix1, iy1, ip1);
      pushPt(curOut, x1, y1, p1);
    }
  }
  closeIn();
  closeOut();

  if (insideRuns.length === 0) return { inside: [], outside: [stroke], changed: false };
  if (outsideRuns.length === 0) return { inside: [stroke], outside: [], changed: false };

  const makeSub = (run) => {
    const s = {
      id: nextIdFn(),
      brush: { ...stroke.brush, color: [...stroke.brush.color] },
      flags: stroke.flags,
      points: run.pts,
      pressures: run.prs,
      layerId: stroke.layerId,
    };
    s._bounds = getStrokeBounds(s);
    return s;
  };

  return {
    inside: insideRuns.map(makeSub),
    outside: outsideRuns.map(makeSub),
    changed: true,
  };
}

class MillitonApp {
  constructor() {
    this.canvasEl = document.getElementById('main-canvas');
    this.stageEl = document.getElementById('canvas-stage');
    this.renderer = new CanvasRenderer(this.canvasEl);

    this.settings = this.loadSettings();
    this.docName = 'Untitled.mlt';
    this.fileHandle = null;
    this.nativeFilePath = null;
    this.desktopToken = new URLSearchParams(window.location.search).get('token') || null;
    this.nextLayerId = 2;
    this.nextStrokeId = 1;

    this.state = {
      view: {
        screenSize: [1280, 720],
        scale: MILTON_DEFAULT_SCALE,
        zoomCenter: [640, 360],
        panCenter: [0, 0],
        backgroundColor: [1, 1, 1],
        workingLayerId: 1,
        angle: 0,
      },
      layers: [],
      activeLayerId: 1,
      selectedLayerIds: new Set([1]),
      tool: 'brush', // brush | eraser | select-rect | select-lasso | select-crop | shape | battlegrid | bucket | eyedropper | pan
      shapeId: 'rect',
      shapeCategory: 'paint',
      shapeFilled: false,
      shapeAngleDeg: 0,
      mobLockShapeRatio: false,
      mobLockSelRatio: false,
      battleGridType: 'square',
      battleGridCellSize: 60,
      battleGridCellUnit: 'px',
      ruler: { active: false, cx: 0, cy: 0, angle: 0 },
      symmetry: { active: false, cx: 0, cy: 0, mode: 'vertical' },
      quickSlidersHidden: false,
      color: '#1e293b',
      secondaryColor: '#ffffff',
      activeColorSlot: 1, // 1 = primary, 2 = secondary
      brushSize: 8,
      brushPreset: 'round',
      eraserSize: 28,
      eraserPreset: 'round', // 'round' | 'soft' | 'flat' | 'charcoal' | 'stroke'
      smudgePreview: null,
      opacity: 1.0,
      toolStrength: 0.7, // Photoshop-style Strength (Intensidad) for Smudge & textured/soft brushes/erasers
      strokeSmoothing: 35, // Photoshop-style Smoothing (0-100%) for Brush stabilizer
      gradientPreview: null,
      gradientConfig: {
        type: 'linear',
        lockAlpha: true,
        stops: [
          { pos: 0, color: '#1e293b', opacity: 100 },
          { pos: 1, color: '#3b82f6', opacity: 100 },
        ],
        activeStopIdx: 0,
      },
      usePressure: true,
      useSmoothing: true,
      palette: this.loadPalette(),
      recentColors: [...DEFAULT_RECENT],
      paletteDeleteMode: false,
      gridEnabled: false,
      zoomUnlocked: false,
      gridType: 'square', // off -> square -> hex
      gridSize: MILTON_DEFAULT_SCALE * 48,
      workingStroke: null,
      previewStrokes: [],
      freePolyPoints: [],
      bezierState: null, // { stage: 0|1|2, p0, c1, c2, p3 }
      hoverCanvasPos: null,
      cursorScreenPos: null,
      isShiftSizing: false,
      shiftAnchorPos: null,
      marquee: null,
      selection: null, // { strokeIds: Set, imageLayerIds: Set, bounds: {minX,minY,maxX,maxY} }
    };

    this.clipboard = null;
    this.undoStack = [];
    this.redoStack = [];
    this.maxHistory = 1000; // Copy-on-write structural sharing -> virtually unlimited undo with zero lag
    this.autoSaveWorker = null;
    this._autoSaveToken = 0;
    this._workerSyncedStrokeKeys = new Set();
    this._workerSyncedImageKeys = new Set();
    try {
      this.autoSaveWorker = new Worker(new URL('./autosave-worker.js?v=20261227aa', import.meta.url), { type: 'module' });
    } catch {
      this.autoSaveWorker = null;
    }

    // Interaction flags
    this.isSpaceDown = false;
    this.isShiftBrushSizing = false;
    this.shiftSizeOriginX = 0;
    this.shiftSizeStart = 8;
    this.isAltOpacitySizing = false;
    this.altOpacityOriginX = 0;
    this.altOpacityStart = 1.0;
    this.peekOutSavedView = null;
    this.pointerMode = null; // 'pan' | 'rotate' | 'drag-zoom' | 'draw' | 'shape' | 'marquee' | 'transform'
    this.dragOriginScreen = null;
    this.dragOriginCanvas = null;
    this.panStartCenter = null;
    this.rotateStartAngle = 0;
    this.dragZoomStartScale = MILTON_DEFAULT_SCALE;
    this.transformCtx = null;
    this.distortCtx = null;
    this.activeTouches = new Map();
    this.pinchCtx = null;
    this.smoothPos = null;
    this.needsRender = true;

    this.initDesktopHeartbeat();

    this.statusTimer = null;
    this.autoSaveTimer = null;
    this.panelManager = new PanelManager();
    this.toolbar = new ToolbarManager(this);
    this.shapeEditor = new ShapeEditorModal(() => {
      this.renderShapesGrid();
      this.setStatus('Formas actualizadas.');
    });
    this.brushEditor = new BrushEditorModal((newId) => {
      if (newId) this.state.brushPreset = newId;
      this.renderBrushPresetsGrid();
      this.setStatus('Pinceles actualizados.');
    });

    this.initNewDocument(false);
    this.bindUI();
    this.bindCanvasEvents();
    this.bindKeyboardAndPaste();
    this.bindDragDrop();
    this.handleResize();
    window.addEventListener('resize', () => this.handleResize());

    this.applyOptionsToUI();
    this.renderSwatches();
    this.renderShapesGrid();
    this.renderLayersList();
    this.syncQuickSliders();
    this.startLoop();
    this.restoreLastCanvas();

    // Flush temporary autosave if the user switches tabs or accidentally hits F5
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden' && this.autoSaveTimer) {
        clearTimeout(this.autoSaveTimer);
        this.autoSaveTimer = null;
        this.saveTempStateToIdb();
      }
    });
    window.addEventListener('pagehide', () => {
      if (this.autoSaveTimer) {
        clearTimeout(this.autoSaveTimer);
        this.autoSaveTimer = null;
        this.saveTempStateToIdb();
      }
    });
  }

  saveCameraStateSync() {
    try {
      localStorage.setItem(
        VIEW_STATE_KEY,
        JSON.stringify({
          scale: this.state.view.scale,
          panCenter: this.state.view.panCenter,
          angle: this.state.view.angle,
          backgroundColor: this.state.view.backgroundColor,
        })
      );
    } catch {}
  }

  restoreCameraStateSync() {
    try {
      const raw = localStorage.getItem(VIEW_STATE_KEY);
      if (!raw) return;
      const v = JSON.parse(raw);
      if (typeof v.scale === 'number' && v.scale > 0) this.state.view.scale = v.scale;
      if (Array.isArray(v.panCenter) && v.panCenter.length === 2) this.state.view.panCenter = v.panCenter;
      if (typeof v.angle === 'number') this.state.view.angle = v.angle;
      if (Array.isArray(v.backgroundColor) && v.backgroundColor.length === 3) {
        this.state.view.backgroundColor = v.backgroundColor;
        document.getElementById('bg-color-input').value = rgb01ToHex(v.backgroundColor);
      }
      this.updateViewStatus();
      this.requestRender(true);
    } catch {}
  }

  scheduleAutoSave() {
    this.saveCameraStateSync();
    if (!this.settings.autoSave) return;
    clearTimeout(this.autoSaveTimer);
    this.autoSaveTimer = setTimeout(() => {
      this.autoSaveTimer = null;
      if (window.requestIdleCallback) {
        window.requestIdleCallback(() => this.saveTempStateToIdb(), { timeout: 3000 });
      } else {
        this.saveTempStateToIdb();
      }
    }, 3000);
  }

  resetAutoSaveWorkerCache() {
    this._workerSyncedStrokeKeys.clear();
    this._workerSyncedImageKeys.clear();
    if (this.autoSaveWorker) {
      try { this.autoSaveWorker.postMessage({ type: 'reset-cache' }); } catch {}
    }
  }

  saveTempStateToIdb() {
    if (!this.settings.autoSave) return;
    if (this.pointerMode) return; // Never interrupt active drawing/dragging
    try {
      const saveImages = this.settings.saveImages;

      // Offload .mlt serialization + deduplicated Undo/Redo + IndexedDB write to background Web Worker.
      // Send ONLY incremental delta strokes & images so postMessage structuredClone takes <1ms even on 50MB maps!
      if (this.autoSaveWorker) {
        const newStrokes = [];
        const newImages = [];
        const syncedS = this._workerSyncedStrokeKeys;
        const syncedI = this._workerSyncedImageKeys;

        const keyStroke = (s) => {
          const n = s.points ? s.points.length : 0;
          const p0 = n > 0 ? s.points[0] : [0, 0];
          const pLast = n > 0 ? s.points[n - 1] : [0, 0];
          const c = s.brush?.color || [0, 0, 0, 1];
          const k = `${s.id}|${s.layerId}|${n}|${p0[0]}|${p0[1]}|${pLast[0]}|${pLast[1]}|${s.brush?.radius}|${s.brushPreset || ''}|${c[0]}|${c[1]}|${c[2]}|${c[3]}`;
          if (!syncedS.has(k)) {
            syncedS.add(k);
            newStrokes.push([k, {
              id: s.id,
              flags: s.flags,
              layerId: s.layerId,
              brush: s.brush,
              brushPreset: s.brushPreset,
              points: s.points,
              pressures: s.pressures,
            }]);
          }
          return k;
        };

        const keyImage = (l) => {
          const url = l.dataUrl || '';
          const k = `${l.id}|${url.length}|${url.slice(-24)}`;
          if (!syncedI.has(k)) {
            syncedI.add(k);
            newImages.push([k, url]);
          }
          return k;
        };

        const packLayerMeta = (l) => {
          if (l.type === 'image') {
            const { _img, dataUrl, ...rest } = l;
            return { ...rest, imageKey: keyImage(l) };
          }
          if (l.type === 'group') return { ...l };
          return {
            id: l.id,
            type: l.type,
            name: l.name,
            visible: l.visible,
            flags: l.flags,
            alpha: l.alpha,
            locked: l.locked,
            linked: l.linked,
            parentId: l.parentId,
            strokeKeys: (l.strokes || []).map(keyStroke),
            effects: l.effects,
          };
        };

        const docMeta = {
          view: this.state.view,
          layerGuid: this.nextLayerId,
          layers: this.state.layers.map(packLayerMeta),
          pickerRgb: hexToRgb01(this.state.color),
          colorButtons: this.state.recentColors.map((hex) => [...hexToRgb01(hex), 1.0]),
          brushes: [this.makeBrush(false), this.makeBrush(true), this.makeBrush(false)],
          brushSizes: [this.state.brushSize, this.state.eraserSize, this.state.brushSize],
          gridRows: 4,
          gridColumns: 4,
        };

        const packSnapMeta = (snap) => ({
          activeLayerId: snap.activeLayerId,
          selectedLayerIds: snap.selectedLayerIds,
          nextLayerId: snap.nextLayerId,
          nextStrokeId: snap.nextStrokeId,
          backgroundColor: snap.backgroundColor,
          layers: (snap.layers || []).map(packLayerMeta),
        });

        this._autoSaveToken += 1;
        this.autoSaveWorker.postMessage({
          type: 'autosave',
          token: this._autoSaveToken,
          newStrokes,
          newImages,
          docMeta,
          name: this.docName,
          nativeFilePath: this.nativeFilePath || null,
          saveImages,
          zoomUnlocked: !!this.state.zoomUnlocked,
          undoMetas: this.undoStack.slice(-MAX_PERSISTED_HISTORY).map(packSnapMeta),
          redoMetas: this.redoStack.slice(-MAX_PERSISTED_HISTORY).map(packSnapMeta),
        });
        return;
      }

      const doc = {
        view: this.state.view,
        layerGuid: this.nextLayerId,
        layers: this.state.layers.map((l) => {
          if (l.type === 'image') {
            const { _img, ...rest } = l;
            return rest;
          }
          if (l.type === 'group') return { ...l };
          return {
            id: l.id,
            type: l.type,
            name: l.name,
            visible: l.visible,
            flags: l.flags,
            alpha: l.alpha,
            locked: l.locked,
            linked: l.linked,
            parentId: l.parentId,
            strokes: l.strokes,
            effects: l.effects,
          };
        }),
        pickerRgb: hexToRgb01(this.state.color),
        colorButtons: this.state.recentColors.map((hex) => [...hexToRgb01(hex), 1.0]),
        brushes: [this.makeBrush(false), this.makeBrush(true), this.makeBrush(false)],
        brushSizes: [this.state.brushSize, this.state.eraserSize, this.state.brushSize],
        gridRows: 4,
        gridColumns: 4,
      };

      const extData = (saveImages || this.state.zoomUnlocked)
        ? buildMillitonExtension(this.state.layers, { zoomUnlocked: !!this.state.zoomUnlocked })
        : null;
      const mltBytes = serializeMlt(doc, {
        embedExtension: !!extData,
        extensionData: extData,
      });
      idbSaveLastCanvas({
        name: this.docName,
        bytes: new Uint8Array(mltBytes),
        handle: this.fileHandle || null,
        nativeFilePath: this.nativeFilePath || null,
        undoStack: [],
        redoStack: [],
      });
    } catch (err) {
      console.warn('Autosave temporal falló:', err);
    }
  }

  b64EncodeUtf8(str) {
    const bytes = new TextEncoder().encode(str || '');
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  b64DecodeUtf8(b64) {
    if (!b64) return '';
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder('utf-8').decode(bytes);
  }

  async restoreLastCanvas() {
    // 1. If launched via double-clicking a .mlt file with Milliton.exe, open that file first
    if (this.desktopToken) {
      try {
        const res = await fetch('/__api/initial', {
          headers: { 'X-Milliton-Token': this.desktopToken },
          cache: 'no-store',
        });
        if (res.status === 200) {
          const buf = await res.arrayBuffer();
          this.nativeFilePath = this.b64DecodeUtf8(res.headers.get('X-File-Path'));
          const fname = this.b64DecodeUtf8(res.headers.get('X-File-Name')) || 'Sin título.mlt';
          await this.loadMltBuffer(buf, fname, true);
          return;
        }
      } catch {}
    }

    // 2. Otherwise restore last opened/saved canvas + recent undo/redo history from IndexedDB
    const rec = await idbLoadLastCanvas();
    if (rec && rec.bytes) {
      try {
        const buf = rec.bytes instanceof Uint8Array
          ? rec.bytes.buffer.slice(rec.bytes.byteOffset, rec.bytes.byteOffset + rec.bytes.byteLength)
          : rec.bytes;
        if (rec.nativeFilePath) this.nativeFilePath = rec.nativeFilePath;
        await this.loadMltBuffer(buf, rec.name || 'Untitled.mlt', false);
        if (rec.handle) {
          this.fileHandle = rec.handle;
        }
        if (rec.historyBundle && Array.isArray(rec.historyBundle.strokePool)) {
          const pool = rec.historyBundle.strokePool;
          const unpackSnap = (snap) => ({
            ...snap,
            layers: (snap.layers || []).map((l) => {
              if (l.type === 'vector' && Array.isArray(l.strokeRefs)) {
                const { strokeRefs, ...rest } = l;
                return {
                  ...rest,
                  strokes: strokeRefs.map((idx) => pool[idx]).filter(Boolean),
                };
              }
              return l;
            }),
          });
          this.undoStack = (rec.historyBundle.undoPacked || []).map(unpackSnap);
          this.redoStack = (rec.historyBundle.redoPacked || []).map(unpackSnap);
        } else {
          if (Array.isArray(rec.undoStack)) this.undoStack = rec.undoStack;
          if (Array.isArray(rec.redoStack)) this.redoStack = rec.redoStack;
        }
        this.setStatus(`Restored: ${this.docName}`);
      } catch (err) {
        console.warn('No se pudo restaurar último lienzo:', err);
      }
    }
    // Restore exact last camera zoom/pan/rotation even if user zoomed/panned right before F5
    this.restoreCameraStateSync();
  }

  initDesktopHeartbeat() {
    const params = new URLSearchParams(window.location.search);
    if (params.get('app') !== '1') return;
    setInterval(() => {
      fetch('/__ping', { cache: 'no-store' }).catch(() => {});
    }, 2000);
    window.addEventListener('beforeunload', () => {
      try {
        navigator.sendBeacon('/__bye');
      } catch {}
    });
  }

  loadPalette() {
    try {
      const saved = JSON.parse(localStorage.getItem(PALETTE_KEY) || 'null');
      if (Array.isArray(saved) && saved.length > 0) return saved;
    } catch {}
    return [...DEFAULT_PALETTE];
  }

  savePalette() {
    try {
      localStorage.setItem(PALETTE_KEY, JSON.stringify(this.state.palette));
    } catch {}
  }

  pushRecentColor(hex) {
    if (!hex) return;
    const norm = hex.toLowerCase();
    const list = this.state.recentColors.filter((c) => c.toLowerCase() !== norm);
    list.unshift(norm);
    this.state.recentColors = list.slice(0, 12);
    this.renderSwatches();
  }

  loadSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
      return {
        lang: ['es', 'en', 'pt'].includes(saved.lang) ? saved.lang : 'en',
        saveImages: saved.saveImages !== false,
        saveMode: saved.saveMode === 'sidecar' ? 'sidecar' : 'embedded',
        showDndShapes: !!saved.showDndShapes,
        autoSave: saved.autoSave !== false,
      };
    } catch {
      return { lang: 'en', saveImages: true, saveMode: 'embedded', showDndShapes: false, autoSave: true };
    }
  }

  persistSettings() {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
  }

  initNewDocument(pushUndo = true) {
    if (pushUndo) this.pushHistory();
    this.docName = 'Untitled.mlt';
    this.fileHandle = null;
    this.nativeFilePath = null;
    this.nextLayerId = 2;
    this.nextStrokeId = 1;
    this.state.layers = [
      {
        id: 1,
        type: 'vector',
        name: 'Capa 1',
        visible: true,
        flags: LayerFlags.VISIBLE,
        alpha: 1.0,
        locked: false,
        parentId: null,
        strokes: [],
        effects: [],
      },
    ];
    this.state.activeLayerId = 1;
    this.state.selectedLayerIds = new Set([1]);
    this.state.view = {
      screenSize: [this.renderer.width, this.renderer.height],
      scale: MILTON_DEFAULT_SCALE,
      zoomCenter: [this.renderer.width / 2, this.renderer.height / 2],
      panCenter: [0, 0],
      backgroundColor: [1, 1, 1],
      workingLayerId: 1,
      angle: 0,
    };
    this.state.selection = null;
    this.state.freePolyPoints = [];
    this.state.zoomUnlocked = false;
    document.getElementById('zoom-unlock-toast')?.classList.add('hidden');
    this.undoStack = [];
    this.redoStack = [];
    this.resetAutoSaveWorkerCache();
    document.getElementById('doc-name').textContent = this.docName;
    document.getElementById('bg-color-input').value = '#ffffff';
    this.renderLayersList();
    this.updateSelectionBar();
    this.requestRender();
  }

  // ==================== HISTORY (COPY-ON-WRITE UNLIMITED UNDO/REDO) ====================

  cloneStroke(s) {
    return {
      id: s.id,
      flags: s.flags,
      layerId: s.layerId,
      brushPreset: s.brushPreset,
      brush: { ...s.brush, color: [...s.brush.color] },
      points: s.points.map((p) => [p[0], p[1]]),
      pressures: s.pressures ? [...s.pressures] : undefined,
      _bounds: s._bounds ? { ...s._bounds } : undefined,
    };
  }

  detachStrokesForMutation(strokeEntries) {
    // Copy-on-write: clone only the specific strokes about to be mutated so shared history snapshots stay untouched
    for (const entry of strokeEntries) {
      const layer = entry.layer;
      if (!layer || !layer.strokes) continue;
      const idx = layer.strokes.indexOf(entry.stroke);
      if (idx >= 0) {
        const fresh = this.cloneStroke(entry.stroke);
        layer.strokes[idx] = fresh;
        entry.stroke = fresh;
      }
    }
  }

  snapshotDocument() {
    return {
      activeLayerId: this.state.activeLayerId,
      selectedLayerIds: Array.from(this.state.selectedLayerIds),
      nextLayerId: this.nextLayerId,
      nextStrokeId: this.nextStrokeId,
      backgroundColor: [...this.state.view.backgroundColor],
      layers: this.state.layers.map((l) => {
        if (l.type === 'image') {
          const { _img, ...rest } = l;
          return { ...rest, textMeta: l.textMeta ? { ...l.textMeta } : null };
        }
        if (l.type === 'group') {
          return { ...l };
        }
        // Structural sharing: share immutable stroke references -> O(numStrokes) shallow copy (<0.2ms even on 21MB maps!)
        return {
          ...l,
          strokes: [...l.strokes],
          effects: (l.effects || []).map((e) => ({ ...e })),
        };
      }),
    };
  }

  restoreSnapshot(snap) {
    this.state.activeLayerId = snap.activeLayerId;
    this.state.selectedLayerIds = new Set(snap.selectedLayerIds || [snap.activeLayerId]);
    this.nextLayerId = snap.nextLayerId;
    this.nextStrokeId = snap.nextStrokeId;
    this.state.view.backgroundColor = [...snap.backgroundColor];
    document.getElementById('bg-color-input').value = rgb01ToHex(snap.backgroundColor);

    const imgCache = new Map();
    for (const l of this.state.layers) {
      if (l.type === 'image' && l._img) imgCache.set(l.dataUrl, l._img);
    }

    this.state.layers = snap.layers.map((l) => {
      if (l.type === 'image') {
        const clone = { ...l, textMeta: l.textMeta ? { ...l.textMeta } : null };
        if (imgCache.has(l.dataUrl)) {
          clone._img = imgCache.get(l.dataUrl);
        } else {
          this.hydrateImageLayer(clone);
        }
        return clone;
      }
      if (l.type === 'group') {
        return { ...l };
      }
      return {
        ...l,
        strokes: [...l.strokes],
        effects: (l.effects || []).map((e) => ({ ...e })),
      };
    });

    this.state.selection = null;
    this.updateSelectionBar();
    this.renderLayersList();
    this.requestRender(true);
  }

  pushHistory() {
    this.undoStack.push(this.snapshotDocument());
    if (this.undoStack.length > this.maxHistory) this.undoStack.shift();
    this.redoStack = [];
    this.scheduleAutoSave();
  }

  undo() {
    if (this.undoStack.length === 0) return;
    this.redoStack.push(this.snapshotDocument());
    const prev = this.undoStack.pop();
    this.restoreSnapshot(prev);
    this.scheduleAutoSave();
    this.setStatus('Deshacer');
  }

  redo() {
    if (this.redoStack.length === 0) return;
    this.undoStack.push(this.snapshotDocument());
    const next = this.redoStack.pop();
    this.restoreSnapshot(next);
    this.scheduleAutoSave();
    this.setStatus('Rehacer');
  }

  // ==================== LOOP & RESIZE ====================

  handleResize() {
    const rect = this.stageEl.getBoundingClientRect();
    this.renderer.resize(rect.width, rect.height);
    this.state.view.screenSize = [this.renderer.width, this.renderer.height];
    this.state.view.zoomCenter = [this.renderer.width / 2, this.renderer.height / 2];
    this.requestRender();
  }

  requestRender(sceneChanged = true) {
    if (sceneChanged) this.renderer.invalidateScene();
    this.needsRender = true;
  }

  startLoop() {
    const tick = () => {
      if (this.needsRender) {
        this.renderer.render(this.state);
        this.needsRender = false;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  // ==================== UI BINDINGS ====================

  bindUI() {
    // Topbar
    document.getElementById('btn-new').addEventListener('click', () => {
      if (confirm('¿Crear un lienzo nuevo? Se perderán los cambios no guardados.')) {
        idbClearLastCanvas();
        this.initNewDocument(false);
        this.setStatus('Nuevo lienzo creado.');
      }
    });
    document.getElementById('btn-open').addEventListener('click', () => this.openMltDialog());
    document.getElementById('btn-save').addEventListener('click', () => this.saveMltDialog(false));
    document.getElementById('btn-save-as').addEventListener('click', () => this.saveMltDialog(true));
    document.getElementById('btn-export-png').addEventListener('click', () => this.openExportPngModal());
    document.getElementById('btn-import-img').addEventListener('click', () => {
      document.getElementById('file-import-img').click();
    });

    // Export PNG modal (A4 preview + battle grid + ink saver)
    const pngModal = document.getElementById('export-png-modal');
    const pngW = document.getElementById('png-width');
    const pngH = document.getElementById('png-height');
    const pngMult = document.getElementById('png-quality-mult');
    const expGridType = document.getElementById('exp-grid-type');
    const expGridOpts = document.getElementById('exp-grid-opts');
    const expGridSize = document.getElementById('exp-grid-size');
    const expGridUnit = document.getElementById('exp-grid-unit');
    const expGridColor = document.getElementById('exp-grid-color');
    const expGridWidth = document.getElementById('exp-grid-width');
    const expGridOpacity = document.getElementById('exp-grid-opacity');
    const pngInkSaver = document.getElementById('png-ink-saver');
    const pngTransparent = document.getElementById('png-transparent');

    const syncExpGridUI = () => {
      expGridOpts.classList.toggle('disabled', expGridType.value === 'none');
      this.updateA4ExportPreview();
    };

    this.exportFormatMode = 'free'; // 'free' | 'a4v' | 'a4h'
    this.exportRegion = null; // { cx, cy, canvasW, canvasH, screenW, screenH }
    this.exportUnlockLimit = false;

    const btnUnlockLimit = document.getElementById('btn-png-unlock-limit');
    if (btnUnlockLimit) {
      btnUnlockLimit.addEventListener('click', () => {
        this.exportUnlockLimit = !this.exportUnlockLimit;
        btnUnlockLimit.textContent = this.exportUnlockLimit
          ? t(this.settings.lang, 'png_lock_limit_btn')
          : t(this.settings.lang, 'png_unlock_limit_btn');
        btnUnlockLimit.classList.toggle('active', this.exportUnlockLimit);
        this.updateA4ExportPreview();
      });
    }

    const syncPresetBtns = () => {
      pngModal.querySelectorAll('[data-png-preset]').forEach((b) => {
        const p = b.dataset.pngPreset;
        b.classList.toggle('active', p === this.exportFormatMode);
      });
      const curM = parseFloat(pngMult?.value) || 1;
      pngModal.querySelectorAll('[data-png-mult]').forEach((b) => {
        b.classList.toggle('active', Math.abs(parseFloat(b.dataset.pngMult) - curM) < 0.01);
      });
      const clearBtn = document.getElementById('btn-exp-clear-region');
      if (clearBtn) clearBtn.classList.toggle('hidden', !this.exportRegion);
    };
    this._syncExportPresetBtns = syncPresetBtns;

    document.getElementById('btn-close-export-png').addEventListener('click', () => pngModal.classList.add('hidden'));
    pngModal.querySelectorAll('[data-png-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = btn.dataset.pngPreset;
        const baseW = this.exportRegion ? this.exportRegion.screenW : this.renderer.width;
        const baseH = this.exportRegion ? this.exportRegion.screenH : this.renderer.height;
        if (p === '1x') {
          this.exportFormatMode = 'free';
          pngW.value = Math.max(64, Math.round(baseW));
          pngH.value = Math.max(64, Math.round(baseH));
          if (pngMult) pngMult.value = '1';
        } else if (p === '2x') {
          this.exportFormatMode = 'free';
          pngW.value = Math.max(64, Math.round(baseW));
          pngH.value = Math.max(64, Math.round(baseH));
          if (pngMult) pngMult.value = '2';
        } else if (p === 'a4v') {
          this.exportFormatMode = 'a4v';
          pngW.value = 2480;
          pngH.value = 3508;
        } else if (p === 'a4h') {
          this.exportFormatMode = 'a4h';
          pngW.value = 3508;
          pngH.value = 2480;
        }
        syncPresetBtns();
        this.updateA4ExportPreview();
      });
    });

    pngModal.querySelectorAll('[data-png-mult]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (pngMult) pngMult.value = btn.dataset.pngMult;
        syncPresetBtns();
        this.updateA4ExportPreview();
      });
    });

    if (pngMult) {
      pngMult.addEventListener('input', () => {
        syncPresetBtns();
        this.updateA4ExportPreview();
      });
    }

    [pngW, pngH].forEach((el) => {
      el.addEventListener('input', () => {
        this.exportFormatMode = 'free';
        syncPresetBtns();
      });
    });

    [pngW, pngH, expGridType, expGridSize, expGridUnit, expGridColor, expGridWidth, expGridOpacity, pngInkSaver, pngTransparent].forEach((el) => {
      el.addEventListener('input', syncExpGridUI);
      el.addEventListener('change', syncExpGridUI);
    });

    document.getElementById('btn-exp-snap-region')?.addEventListener('click', () => this.startExportSnapRegion());
    document.getElementById('btn-exp-clear-region')?.addEventListener('click', () => {
      this.exportRegion = null;
      if (this.exportFormatMode === 'free') {
        pngW.value = Math.round(this.renderer.width);
        pngH.value = Math.round(this.renderer.height);
      }
      syncPresetBtns();
      this.updateA4ExportPreview();
    });

    // Click export preview -> open fullscreen lightbox with interactive zoom & pan
    const expFsModal = document.getElementById('exp-fullscreen-modal');
    const expFsStage = document.getElementById('exp-fs-stage');
    const expFsCanvas = document.getElementById('exp-fullscreen-canvas');
    const expFsResetBtn = document.getElementById('exp-fs-zoom-reset');
    this._expFsView = { zoom: 1, tx: 0, ty: 0 };

    const applyExpFsTransform = () => {
      if (!expFsCanvas) return;
      const { zoom, tx, ty } = this._expFsView;
      expFsCanvas.style.transform = `translate(${tx}px, ${ty}px) scale(${zoom})`;
      if (expFsResetBtn) expFsResetBtn.textContent = `${Math.round(zoom * 100)}%`;
    };
    this._applyExpFsTransform = applyExpFsTransform;

    const closeExpFs = () => expFsModal?.classList.add('hidden');
    document.getElementById('a4-preview-canvas')?.addEventListener('click', () => this.openExportFullscreenPreview());
    document.getElementById('btn-close-exp-fs')?.addEventListener('click', closeExpFs);
    document.getElementById('exp-fs-zoom-in')?.addEventListener('click', () => {
      this._expFsView.zoom = Math.min(8, this._expFsView.zoom * 1.25);
      applyExpFsTransform();
    });
    document.getElementById('exp-fs-zoom-out')?.addEventListener('click', () => {
      this._expFsView.zoom = Math.max(0.25, this._expFsView.zoom / 1.25);
      applyExpFsTransform();
    });
    expFsResetBtn?.addEventListener('click', () => {
      this._expFsView = { zoom: 1, tx: 0, ty: 0 };
      applyExpFsTransform();
    });

    if (expFsStage) {
      expFsStage.addEventListener('wheel', (e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
        this._expFsView.zoom = Math.max(0.25, Math.min(8, this._expFsView.zoom * factor));
        applyExpFsTransform();
      }, { passive: false });

      let fsPanning = false;
      let fsStartX = 0, fsStartY = 0, fsOrigTx = 0, fsOrigTy = 0;
      let fsMoved = false;
      expFsStage.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 && e.button !== 1) return;
        fsPanning = true;
        fsMoved = false;
        fsStartX = e.clientX;
        fsStartY = e.clientY;
        fsOrigTx = this._expFsView.tx;
        fsOrigTy = this._expFsView.ty;
        expFsStage.classList.add('panning');
      });
      window.addEventListener('pointermove', (e) => {
        if (!fsPanning) return;
        const dx = e.clientX - fsStartX;
        const dy = e.clientY - fsStartY;
        if (Math.hypot(dx, dy) > 4) fsMoved = true;
        this._expFsView.tx = fsOrigTx + dx;
        this._expFsView.ty = fsOrigTy + dy;
        applyExpFsTransform();
      });
      window.addEventListener('pointerup', (e) => {
        if (!fsPanning) return;
        fsPanning = false;
        expFsStage.classList.remove('panning');
        // Clicking empty backdrop without dragging closes lightbox
        if (!fsMoved && e.target === expFsStage) closeExpFs();
      });
    }

    document.getElementById('btn-confirm-export-png').addEventListener('click', () => {
      const opts = this.readExportPngOptions();
      pngModal.classList.add('hidden');
      this.exportPng(opts);
    });

    // Battle Grid floating panel controls
    document.getElementById('bg-type-tabs').querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.state.battleGridType = btn.dataset.bgType;
        document.getElementById('bg-type-tabs').querySelectorAll('.tab-btn').forEach((b) =>
          b.classList.toggle('active', b === btn)
        );
      });
    });
    document.getElementById('bg-cell-size').addEventListener('input', (e) => {
      this.state.battleGridCellSize = Math.max(0.5, parseFloat(e.target.value) || 60);
    });
    document.getElementById('bg-cell-unit').addEventListener('change', (e) => {
      this.state.battleGridCellUnit = e.target.value;
      const inp = document.getElementById('bg-cell-size');
      if (e.target.value === 'cm' && parseFloat(inp.value) > 20) {
        inp.value = '2.54';
        this.state.battleGridCellSize = 2.54;
      } else if (e.target.value === 'px' && parseFloat(inp.value) < 10) {
        inp.value = '60';
        this.state.battleGridCellSize = 60;
      }
    });

    document.getElementById('btn-undo').addEventListener('click', () => this.undo());
    document.getElementById('btn-redo').addEventListener('click', () => this.redo());
    document.getElementById('mob-undo').addEventListener('click', () => this.undo());
    document.getElementById('mob-redo').addEventListener('click', () => this.redo());

    // Brush & Color panel 2-tab switcher (Color | Brush)
    const setBrushPanelTab = (tabName) => {
      const isBrush = tabName === 'brush';
      document.getElementById('bp-tab-color')?.classList.toggle('hidden', isBrush);
      document.getElementById('bp-tab-brush')?.classList.toggle('hidden', !isBrush);
      document.querySelectorAll('#brush-panel-tabs [data-bp-tab]').forEach((b) => {
        b.classList.toggle('active', b.dataset.bpTab === (isBrush ? 'brush' : 'color'));
      });
    };
    this.setBrushPanelTab = setBrushPanelTab;
    document.querySelectorAll('#brush-panel-tabs [data-bp-tab]').forEach((btn) => {
      btn.addEventListener('click', () => setBrushPanelTab(btn.dataset.bpTab));
    });

    // Mobile adaptive dock tabs (bottom in portrait, side in landscape) — essentials in 1 tap!
    const mobDockBtns = Array.from(document.querySelectorAll('.mob-dock-btn'));
    const isMobileViewport = () =>
      window.matchMedia('(max-width: 900px), (pointer: coarse) and (max-width: 1024px)').matches;
    this.isMobileViewport = isMobileViewport;

    const syncMobDockUI = () => {
      const hasOpen = !!document.querySelector('.float-panel.mob-open');
      document.body.classList.toggle('mob-drawer-open', hasOpen);
      const colorDot = document.getElementById('mob-dock-color-dot');
      if (colorDot) colorDot.style.background = this.state.color || '#1e293b';
      mobDockBtns.forEach((b) => {
        if (b.dataset.mobTool) {
          b.classList.toggle('active', !hasOpen && this.state.tool === b.dataset.mobTool);
        } else if (b.dataset.mobPanel) {
          const p = document.getElementById(b.dataset.mobPanel);
          b.classList.toggle('active', !!(p && p.classList.contains('mob-open')));
        }
      });
      document.querySelectorAll('#mob-tools-grid [data-mob-pick-tool]').forEach((tbtn) => {
        tbtn.classList.toggle('active', tbtn.dataset.mobPickTool === this.state.tool);
      });
    };
    this.syncMobDockUI = syncMobDockUI;

    const closeAllMobPanels = () => {
      document.querySelectorAll('.float-panel.mob-open').forEach((p) => p.classList.remove('mob-open'));
      syncMobDockUI();
    };
    this.closeAllMobPanels = closeAllMobPanels;

    const openMobilePanel = (panelId) => {
      const panel = document.getElementById(panelId);
      if (!panel) return;
      document.querySelectorAll('.float-panel.mob-open').forEach((p) => p.classList.remove('mob-open'));
      panel.classList.remove('hidden', 'collapsed');
      panel.classList.add('mob-open');
      syncMobDockUI();
    };
    this.openMobilePanel = openMobilePanel;

    // Mobile double-tap on Color dock button -> swap Primary/Secondary colors (X)
    (() => {
      let lastColorTap = 0;
      const colBtn = document.querySelector('.mob-dock-btn[data-mob-panel="panel-brush"]');
      colBtn?.addEventListener('pointerdown', () => {
        const now = Date.now();
        if (now - lastColorTap < 320) {
          lastColorTap = 0;
          this.swapPrimarySecondaryColors?.();
          this.setStatus('Colors swapped');
        } else {
          lastColorTap = now;
        }
      });
    })();

    // Top bar Find button: jump camera to a random visible stroke/image and fit it on screen
    document.getElementById('btn-find-drawing')?.addEventListener('click', () => this.findRandomDrawing());

    // QoL double-click shortcuts on status bar, sliders & quick controls
    document.getElementById('status-zoom')?.addEventListener('dblclick', () => this.resetView());
    document.getElementById('status-coords')?.addEventListener('dblclick', () => {
      this.state.view.panCenter = [0, 0];
      this.updateViewStatus();
      this.requestRender();
    });
    document.getElementById('doc-name')?.addEventListener('dblclick', () => this.saveMltDialog(true));
    document.getElementById('qs-color-btn')?.addEventListener('dblclick', (e) => {
      e.stopPropagation();
      this.swapPrimarySecondaryColors?.();
    });
    document.getElementById('val-opacity')?.addEventListener('dblclick', () => {
      this.state.opacity = 1.0;
      this.syncQuickSliders();
    });
    document.getElementById('val-strength')?.addEventListener('dblclick', () => {
      this.state.toolStrength = 0.7;
      this.syncQuickSliders();
    });
    document.getElementById('val-smoothing')?.addEventListener('dblclick', () => {
      this.state.strokeSmoothing = 35;
      this.state.useSmoothing = true;
      this.syncQuickSliders();
    });
    document.getElementById('shape-angle')?.addEventListener('dblclick', () => {
      this.state.shapeAngleDeg = 0;
      const inp = document.getElementById('shape-angle');
      if (inp) inp.value = '0';
    });

    mobDockBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.mobTool) {
          const toolId = btn.dataset.mobTool;
          const alreadyActive = this.state.tool === toolId;
          const brushesPanel = document.getElementById('panel-brushes');
          if ((toolId === 'brush' || toolId === 'eraser') && alreadyActive && brushesPanel) {
            // Tapping Brush or Eraser again opens/closes its presets drawer!
            const wasOpen = brushesPanel.classList.contains('mob-open');
            closeAllMobPanels();
            if (!wasOpen) {
              this.syncBrushesPanelMode?.(toolId === 'eraser');
              openMobilePanel('panel-brushes');
            }
            return;
          }
          closeAllMobPanels();
          this.setTool(toolId);
          syncMobDockUI();
          return;
        }
        const panelId = btn.dataset.mobPanel;
        const panel = document.getElementById(panelId);
        if (!panel) return;
        const wasOpen = panel.classList.contains('mob-open');
        closeAllMobPanels();
        if (!wasOpen) {
          if (btn.dataset.mobBpTab) setBrushPanelTab(btn.dataset.mobBpTab);
          openMobilePanel(panelId);
        }
      });
    });

    document.querySelectorAll('#mob-tools-grid [data-mob-pick-tool]').forEach((tbtn) => {
      tbtn.addEventListener('click', () => {
        const toolId = tbtn.dataset.mobPickTool;
        const openAfter = tbtn.dataset.mobOpenAfter;
        closeAllMobPanels();
        this.setTool(toolId);
        if (openAfter) openMobilePanel(openAfter);
        syncMobDockUI();
      });
    });

    document.querySelectorAll('.float-panel [data-close]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const panel = btn.closest('.float-panel');
        if (panel) panel.classList.remove('mob-open');
        syncMobDockUI();
      });
    });
    document.getElementById('btn-cut').addEventListener('click', () => this.cutSelection());
    document.getElementById('btn-copy').addEventListener('click', () => this.copySelection());
    document.getElementById('btn-paste').addEventListener('click', () => this.pasteClipboard());
    document.getElementById('btn-dup').addEventListener('click', () => this.duplicateSelection());
    document.getElementById('btn-del').addEventListener('click', () => this.deleteSelection());

    document.getElementById('btn-grid').addEventListener('click', () => this.cycleGrid());
    document.getElementById('btn-reset-view').addEventListener('click', () => this.resetView());
    document.getElementById('btn-canvas-rot-l').addEventListener('click', () => {
      this.state.view.angle -= Math.PI / 12;
      this.updateViewStatus();
      this.requestRender(true);
    });
    document.getElementById('btn-canvas-rot-r').addEventListener('click', () => {
      this.state.view.angle += Math.PI / 12;
      this.updateViewStatus();
      this.requestRender(true);
    });
    document.getElementById('btn-canvas-rot-reset').addEventListener('click', () => {
      this.state.view.angle = 0;
      this.updateViewStatus();
      this.requestRender(true);
    });
    document.getElementById('btn-toggle-hud').addEventListener('click', () => {
      document.getElementById('app').classList.toggle('hud-hidden');
    });

    // Zoom limit unlock prompt (per-.mlt)
    const zoomToast = document.getElementById('zoom-unlock-toast');
    document.getElementById('btn-unlock-zoom')?.addEventListener('click', () => {
      this.state.zoomUnlocked = true;
      zoomToast?.classList.add('hidden');
      this.scheduleAutoSave();
      this.setStatus(t(this.settings.lang, 'zoom_unlocked_status'));
    });
    document.getElementById('btn-dismiss-zoom-unlock')?.addEventListener('click', () => {
      zoomToast?.classList.add('hidden');
    });

    // Fullscreen toggle (works on desktop & mobile browsers)
    const btnFullscreen = document.getElementById('btn-fullscreen');
    const fsEnterSvg = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>';
    const fsExitSvg = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14h6v6m10-10h-6V4m0 6 7-7M3 21l7-7"/></svg>';
    const syncFullscreenIcon = () => {
      if (!btnFullscreen) return;
      const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
      btnFullscreen.innerHTML = isFs ? fsExitSvg : fsEnterSvg;
      btnFullscreen.classList.toggle('active', isFs);
    };
    if (btnFullscreen) {
      btnFullscreen.addEventListener('click', async () => {
        try {
          const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
          if (!isFs) {
            const el = document.documentElement;
            if (el.requestFullscreen) await el.requestFullscreen();
            else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
          } else {
            if (document.exitFullscreen) await document.exitFullscreen();
            else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
          }
        } catch (err) {
          console.warn('Fullscreen toggle failed:', err);
        }
      });
      document.addEventListener('fullscreenchange', () => {
        syncFullscreenIcon();
        setTimeout(() => this.handleResize(), 60);
      });
      document.addEventListener('webkitfullscreenchange', () => {
        syncFullscreenIcon();
        setTimeout(() => this.handleResize(), 60);
      });
    }

    // About modal
    const aboutModal = document.getElementById('about-modal');
    document.getElementById('btn-about').addEventListener('click', () => aboutModal.classList.remove('hidden'));
    document.getElementById('btn-close-about').addEventListener('click', () => aboutModal.classList.add('hidden'));
    document.getElementById('btn-ok-about').addEventListener('click', () => aboutModal.classList.add('hidden'));
    aboutModal.addEventListener('click', (e) => {
      if (e.target === aboutModal) aboutModal.classList.add('hidden');
    });
    const copyEmailBtn = document.getElementById('btn-copy-feedback-email');
    if (copyEmailBtn) {
      copyEmailBtn.addEventListener('click', async () => {
        const email = 'ultratiza@gmail.com';
        try {
          await navigator.clipboard.writeText(email);
        } catch {
          const ta = document.createElement('textarea');
          ta.value = email;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          try { document.execCommand('copy'); } catch {}
          document.body.removeChild(ta);
        }
        this.setStatus(t('about_email_copied'));
      });
    }

    // Floating Text Panel (live non-destructive editing + transform + outline + shadow + custom imported fonts)
    const textPanel = document.getElementById('panel-text');
    const textEditBadge = document.getElementById('text-editing-badge');
    const textInput = document.getElementById('text-tool-input');
    const textFontSel = document.getElementById('text-tool-font');
    const textImportedGroup = document.getElementById('text-imported-fonts-group');
    const btnImportFont = document.getElementById('btn-import-font');
    const btnDelImportedFont = document.getElementById('btn-del-imported-font');
    const fileImportFont = document.getElementById('file-import-font');
    const textCustomFont = document.getElementById('text-tool-custom-font');
    const textColorInput = document.getElementById('text-tool-color');
    const textSizeInput = document.getElementById('text-tool-size');
    const textBoldBtn = document.getElementById('text-tool-bold');
    const textItalicBtn = document.getElementById('text-tool-italic');
    const textNewLayerChk = document.getElementById('text-tool-new-layer');
    const textEffectsBar = document.getElementById('text-tool-effects');
    const textSpacingSlider = document.getElementById('text-tool-spacing');
    const textSpacingVal = document.getElementById('text-tool-spacing-val');
    const textCurveSlider = document.getElementById('text-tool-curve');
    const textCurveVal = document.getElementById('text-tool-curve-val');
    const textStrokeChk = document.getElementById('text-tool-stroke');
    const textStrokeColor = document.getElementById('text-tool-stroke-color');
    const textStrokeWidthWrap = document.getElementById('text-tool-stroke-width-wrap');
    const textStrokeWidth = document.getElementById('text-tool-stroke-width');
    const textStrokeOpWrap = document.getElementById('text-tool-stroke-op-wrap');
    const textStrokeOpacity = document.getElementById('text-tool-stroke-opacity');
    const textShadowChk = document.getElementById('text-tool-shadow');
    const textShadowColor = document.getElementById('text-tool-shadow-color');
    const textShadowBlurWrap = document.getElementById('text-tool-shadow-blur-wrap');
    const textShadowBlur = document.getElementById('text-tool-shadow-blur');
    const textShadowOffWrap = document.getElementById('text-tool-shadow-off-wrap');
    const textShadowOffset = document.getElementById('text-tool-shadow-offset');
    const textShadowOpWrap = document.getElementById('text-tool-shadow-op-wrap');
    const textShadowOpacity = document.getElementById('text-tool-shadow-opacity');

    this._importedFonts = [];
    this._editingTextLayerId = null;
    this._textEditHistoryId = null;
    this._textRenderToken = 0;

    this._textPrefs = {
      font: textFontSel?.value || 'Arial, Helvetica, sans-serif',
      customFont: '',
      color: this.state.color || '#1e293b',
      fontPx: 36,
      bold: false,
      italic: false,
      newLayer: textNewLayerChk ? textNewLayerChk.checked : false,
      spacing: 0,
      curve: 0,
      stroke: false,
      strokeColor: '#000000',
      strokeWidth: 3,
      strokeOpacity: 100,
      shadow: false,
      shadowColor: '#000000',
      shadowBlur: 4,
      shadowOffset: 2,
      shadowOpacity: 75,
    };
    if (textColorInput) textColorInput.value = this._textPrefs.color;

    const rebuildImportedFontsDropdown = () => {
      if (!textImportedGroup) return;
      textImportedGroup.innerHTML = '';
      for (const f of this._importedFonts) {
        const opt = document.createElement('option');
        opt.value = `__imported__:${f.name}`;
        opt.textContent = f.name;
        textImportedGroup.appendChild(opt);
      }
      textImportedGroup.classList.toggle('hidden', this._importedFonts.length === 0);
      if (btnDelImportedFont) {
        btnDelImportedFont.classList.toggle('hidden', !textFontSel.value.startsWith('__imported__:'));
      }
    };

    const registerFontFace = async (name, dataUrl) => {
      try {
        const safeName = name.replace(/['"\\]/g, '');
        const face = new FontFace(safeName, `url(${dataUrl})`);
        await face.load();
        document.fonts.add(face);
        return true;
      } catch (err) {
        console.warn('Failed to load font:', name, err);
        return false;
      }
    };

    // Load previously imported custom fonts from IndexedDB
    (async () => {
      const saved = await idbLoadImportedFonts();
      for (const item of saved) {
        if (item?.name && item?.dataUrl) {
          const ok = await registerFontFace(item.name, item.dataUrl);
          if (ok) this._importedFonts.push(item);
        }
      }
      rebuildImportedFontsDropdown();
    })();

    if (btnImportFont && fileImportFont) {
      btnImportFont.addEventListener('click', () => fileImportFont.click());
      fileImportFont.addEventListener('change', async (e) => {
        const files = Array.from(e.target.files || []);
        fileImportFont.value = '';
        let lastAdded = null;
        for (const file of files) {
          const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/['"\\]/g, '').trim() || `Font_${Date.now()}`;
          const dataUrl = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(file);
          });
          if (!dataUrl) continue;
          const ok = await registerFontFace(cleanName, dataUrl);
          if (ok) {
            this._importedFonts = this._importedFonts.filter((f) => f.name !== cleanName);
            this._importedFonts.push({ name: cleanName, dataUrl });
            lastAdded = cleanName;
          }
        }
        if (lastAdded) {
          await idbSaveImportedFonts(this._importedFonts);
          rebuildImportedFontsDropdown();
          textFontSel.value = `__imported__:${lastAdded}`;
          this._textPrefs.font = textFontSel.value;
          syncTextControlsUI();
          applyLiveTextEdit();
          this.setStatus(`Font imported: ${lastAdded}`);
        }
      });
    }

    if (btnDelImportedFont) {
      btnDelImportedFont.addEventListener('click', async () => {
        if (!textFontSel.value.startsWith('__imported__:')) return;
        const name = textFontSel.value.slice('__imported__:'.length);
        this._importedFonts = this._importedFonts.filter((f) => f.name !== name);
        await idbSaveImportedFonts(this._importedFonts);
        textFontSel.value = 'Arial, Helvetica, sans-serif';
        this._textPrefs.font = textFontSel.value;
        rebuildImportedFontsDropdown();
        syncTextControlsUI();
        applyLiveTextEdit();
        this.setStatus(`Font removed: ${name}`);
      });
    }

    const getResolvedFontFamily = (fontKey = textFontSel.value, customVal = textCustomFont.value) => {
      if (fontKey === '__vector__') return '__vector__';
      if (fontKey.startsWith('__imported__:')) {
        const name = fontKey.slice('__imported__:'.length);
        return `"${name}", sans-serif`;
      }
      if (fontKey === '__custom__') {
        const custom = (customVal || '').trim();
        if (!custom) return 'sans-serif';
        return custom.includes(',') ? custom : `"${custom.replace(/"/g, '')}", sans-serif`;
      }
      return fontKey;
    };

    const renderTextCanvas = (text, opts) => {
      const {
        fontFamily,
        fontPx,
        bold,
        italic,
        colorHex,
        spacing = 0,
        curve = 0,
        stroke = false,
        strokeColor = '#000000',
        strokeWidth = 3,
        strokeOpacity = 100,
        shadow = false,
        shadowColor = '#000000',
        shadowBlur = 4,
        shadowOffset = 2,
        shadowOpacity = 75,
      } = opts;

      const hexToRgba = (hex, pct) => {
        const [r, g, b] = hexToRgb01(hex || '#000000');
        const a = Math.max(0.05, Math.min(1, (pct ?? 100) / 100));
        return `rgba(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)}, ${a.toFixed(3)})`;
      };
      const resolvedStrokeColor = hexToRgba(strokeColor, strokeOpacity);
      const resolvedShadowColor = hexToRgba(shadowColor, shadowOpacity);

      const lines = text.split(/\r?\n/);
      // Supersample at 2x-4x so text stays razor-sharp when zooming & transforming
      const renderScale = Math.max(2, Math.min(4, Math.ceil(144 / Math.max(12, fontPx))));
      let px = fontPx * renderScale;
      const spacingRatio = spacing / Math.max(12, fontPx);
      const spPx = spacingRatio * px;
      const lineHeightRatio = 1.24;
      const stylePrefix = `${italic ? 'italic ' : ''}${bold ? 'bold ' : ''}`;

      const measureCanvas = document.createElement('canvas');
      const mctx = measureCanvas.getContext('2d');
      mctx.font = `${stylePrefix}${px}px ${fontFamily}`;

      const lineData = lines.map((line) => {
        const chars = Array.from(line);
        const widths = chars.map((ch) => mctx.measureText(ch).width);
        const totalW =
          widths.reduce((acc, w) => acc + w, 0) +
          Math.max(0, chars.length - 1) * spPx;
        const m = mctx.measureText(line || ' ');
        return { line, chars, widths, totalW, m };
      });

      let maxAscent = px * 0.85;
      let maxDescent = px * 0.28;
      let maxLeft = 0;
      for (const ld of lineData) {
        if (Number.isFinite(ld.m.actualBoundingBoxAscent)) maxAscent = Math.max(maxAscent, ld.m.actualBoundingBoxAscent);
        if (Number.isFinite(ld.m.actualBoundingBoxDescent)) maxDescent = Math.max(maxDescent, ld.m.actualBoundingBoxDescent);
        if (Number.isFinite(ld.m.actualBoundingBoxLeft)) maxLeft = Math.max(maxLeft, ld.m.actualBoundingBoxLeft);
      }

      const shScale = px / Math.max(12, fontPx);
      const strokePx = stroke ? Math.max(0.5, strokeWidth) * 2 * shScale : 0;
      const strokeMargin = stroke ? Math.ceil(strokePx * 0.65) : 0;
      const shBlurPx = shadow ? shadowBlur * shScale : 0;
      const shOffPx = shadow ? shadowOffset * shScale : 0;
      const shMargin = shadow ? Math.ceil(shBlurPx * 2.2 + Math.abs(shOffPx) + 4) : 0;
      const pad = Math.ceil(px * 0.24) + strokeMargin + shMargin;
      const lineStep = px * lineHeightRatio;

      const isCurved = Math.abs(curve) >= 0.5;
      let rawW, rawH;
      let arcMeta = null;

      if (!isCurved) {
        const maxW = Math.max(px * 0.5, ...lineData.map((ld) => Math.max(ld.totalW, (ld.m.actualBoundingBoxRight || 0) + maxLeft)));
        rawW = Math.ceil(maxW + pad * 2);
        rawH = Math.ceil(maxAscent + maxDescent + (lines.length - 1) * lineStep + pad * 2);
      } else {
        const sign = curve > 0 ? 1 : -1;
        const longestW = Math.max(px * 2, ...lineData.map((ld) => ld.totalW));
        const totalAngle = (Math.abs(curve) / 100) * Math.PI * 1.15;
        const R0 = Math.max(px * 1.35, longestW / Math.max(0.05, totalAngle));
        const glyphPad = Math.max(maxAscent, maxDescent, px) * 0.95 + strokeMargin;

        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        const placements = [];
        for (let i = 0; i < lineData.length; i++) {
          const ld = lineData[i];
          const Ri = sign > 0 ? Math.max(px * 0.85, R0 - i * lineStep) : (R0 + i * lineStep);
          let cursor = 0;
          const row = [];
          for (let j = 0; j < ld.chars.length; j++) {
            const w = ld.widths[j];
            const xRel = cursor + w / 2 - ld.totalW / 2;
            const theta = (xRel / Ri) * sign;
            const gx = sign > 0 ? Ri * Math.sin(theta) : -Ri * Math.sin(theta);
            const gy = sign > 0 ? -Ri * Math.cos(theta) : Ri * Math.cos(theta);
            row.push({ ch: ld.chars[j], gx, gy, theta });
            minX = Math.min(minX, gx - glyphPad);
            maxX = Math.max(maxX, gx + glyphPad);
            minY = Math.min(minY, gy - glyphPad);
            maxY = Math.max(maxY, gy + glyphPad);
            cursor += w + spPx;
          }
          placements.push(row);
        }
        if (!Number.isFinite(minX)) {
          minX = -px; maxX = px; minY = -px; maxY = px;
        }
        rawW = Math.ceil(maxX - minX + pad * 2);
        rawH = Math.ceil(maxY - minY + pad * 2);
        arcMeta = { minX, minY, placements };
      }

      // Clamp to safe GPU texture size (max 4096px)
      const maxDim = 4096;
      let effScale = renderScale;
      let shrink = 1;
      if (rawW > maxDim || rawH > maxDim) {
        shrink = maxDim / Math.max(rawW, rawH);
        effScale *= shrink;
        rawW = Math.max(2, Math.ceil(rawW * shrink));
        rawH = Math.max(2, Math.ceil(rawH * shrink));
      }

      const c = document.createElement('canvas');
      c.width = Math.max(2, rawW);
      c.height = Math.max(2, rawH);
      const ctx = c.getContext('2d');
      ctx.save();
      if (shrink < 1) ctx.scale(shrink, shrink);
      ctx.font = `${stylePrefix}${px}px ${fontFamily}`;
      ctx.fillStyle = colorHex;
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;

      const drawGlyphAt = (str, x, y) => {
        if (stroke) {
          if (shadow) {
            ctx.shadowColor = resolvedShadowColor;
            ctx.shadowBlur = shBlurPx * shrink;
            ctx.shadowOffsetX = shOffPx * shrink;
            ctx.shadowOffsetY = shOffPx * shrink;
          }
          ctx.strokeStyle = resolvedStrokeColor;
          ctx.lineWidth = strokePx;
          ctx.strokeText(str, x, y);
          // Clear shadow before filling so inner fill stays crisp
          ctx.shadowColor = 'transparent';
          ctx.shadowBlur = 0;
          ctx.shadowOffsetX = 0;
          ctx.shadowOffsetY = 0;
          ctx.fillText(str, x, y);
        } else {
          if (shadow) {
            ctx.shadowColor = resolvedShadowColor;
            ctx.shadowBlur = shBlurPx * shrink;
            ctx.shadowOffsetX = shOffPx * shrink;
            ctx.shadowOffsetY = shOffPx * shrink;
          }
          ctx.fillText(str, x, y);
        }
      };

      if (!isCurved) {
        ctx.textBaseline = 'alphabetic';
        ctx.textAlign = 'left';
        for (let i = 0; i < lineData.length; i++) {
          const ld = lineData[i];
          const y = pad + maxAscent + i * lineStep;
          if (Math.abs(spPx) < 0.01) {
            drawGlyphAt(ld.line, pad + maxLeft, y);
          } else {
            let x = pad + maxLeft;
            for (let j = 0; j < ld.chars.length; j++) {
              drawGlyphAt(ld.chars[j], x, y);
              x += ld.widths[j] + spPx;
            }
          }
        }
      } else {
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'center';
        const ox = pad - arcMeta.minX;
        const oy = pad - arcMeta.minY;
        for (const row of arcMeta.placements) {
          for (const item of row) {
            ctx.save();
            ctx.translate(ox + item.gx, oy + item.gy);
            ctx.rotate(item.theta);
            drawGlyphAt(item.ch, 0, 0);
            ctx.restore();
          }
        }
      }
      ctx.restore();

      return {
        dataUrl: c.toDataURL('image/png'),
        cssWidth: c.width / effScale,
        cssHeight: c.height / effScale,
      };
    };

    const syncTextControlsUI = () => {
      const fontKey = textFontSel.value;
      const fam = getResolvedFontFamily(fontKey, textCustomFont.value);
      textCustomFont.classList.toggle('hidden', fontKey !== '__custom__');
      if (btnDelImportedFont) {
        btnDelImportedFont.classList.toggle('hidden', !fontKey.startsWith('__imported__:'));
      }
      const isVec = fam === '__vector__';
      textBoldBtn.disabled = isVec;
      textItalicBtn.disabled = isVec;
      if (textEffectsBar) textEffectsBar.classList.toggle('hidden', isVec);

      const stOn = !isVec && this._textPrefs.stroke;
      if (textStrokeColor) textStrokeColor.classList.toggle('hidden', !stOn);
      if (textStrokeWidthWrap) textStrokeWidthWrap.classList.toggle('hidden', !stOn);
      if (textStrokeOpWrap) textStrokeOpWrap.classList.toggle('hidden', !stOn);

      const shOn = !isVec && this._textPrefs.shadow;
      if (textShadowColor) textShadowColor.classList.toggle('hidden', !shOn);
      if (textShadowBlurWrap) textShadowBlurWrap.classList.toggle('hidden', !shOn);
      if (textShadowOffWrap) textShadowOffWrap.classList.toggle('hidden', !shOn);
      if (textShadowOpWrap) textShadowOpWrap.classList.toggle('hidden', !shOn);

      textInput.style.fontFamily = isVec ? 'var(--font)' : fam;
      textInput.style.fontWeight = !isVec && this._textPrefs.bold ? 'bold' : 'normal';
      textInput.style.fontStyle = !isVec && this._textPrefs.italic ? 'italic' : 'normal';

      if (textEditBadge) {
        textEditBadge.classList.toggle('hidden', this._editingTextLayerId == null);
      }
    };
    this._syncTextInputPreview = syncTextControlsUI;

    const buildCurrentTextMeta = () => ({
      text: textInput.value,
      fontKey: textFontSel.value,
      customFont: textCustomFont.value,
      fontPx: Math.max(8, Math.min(400, parseInt(textSizeInput.value, 10) || 36)),
      color: textColorInput ? textColorInput.value : this.state.color,
      bold: !!this._textPrefs.bold,
      italic: !!this._textPrefs.italic,
      spacing: this._textPrefs.spacing || 0,
      curve: this._textPrefs.curve || 0,
      stroke: !!this._textPrefs.stroke,
      strokeColor: this._textPrefs.strokeColor || '#000000',
      strokeWidth: this._textPrefs.strokeWidth ?? 3,
      strokeOpacity: this._textPrefs.strokeOpacity ?? 100,
      shadow: !!this._textPrefs.shadow,
      shadowColor: this._textPrefs.shadowColor || '#000000',
      shadowBlur: this._textPrefs.shadowBlur ?? 4,
      shadowOffset: this._textPrefs.shadowOffset ?? 2,
      shadowOpacity: this._textPrefs.shadowOpacity ?? 75,
    });

    const applyLiveTextEdit = () => {
      const meta = buildCurrentTextMeta();
      const fontFamily = getResolvedFontFamily(meta.fontKey, meta.customFont);
      if (fontFamily === '__vector__') return; // Vector mode commits on Done/Enter
      if (!meta.text || !meta.text.trim()) return;

      const existing = this._editingTextLayerId != null ? this.getLayerById(this._editingTextLayerId) : null;
      const rendered = renderTextCanvas(meta.text, {
        fontFamily,
        fontPx: meta.fontPx,
        bold: meta.bold,
        italic: meta.italic,
        colorHex: meta.color,
        spacing: meta.spacing,
        curve: meta.curve,
        stroke: meta.stroke,
        strokeColor: meta.strokeColor,
        strokeWidth: meta.strokeWidth,
        strokeOpacity: meta.strokeOpacity,
        shadow: meta.shadow,
        shadowColor: meta.shadowColor,
        shadowBlur: meta.shadowBlur,
        shadowOffset: meta.shadowOffset,
        shadowOpacity: meta.shadowOpacity,
      });

      const token = ++this._textRenderToken;
      const img = new Image();
      img.onload = () => {
        if (token !== this._textRenderToken) return;
        const cleanSnippet = meta.text.trim().replace(/\s+/g, ' ').slice(0, 18);

        if (existing && existing.type === 'image') {
          if (this._textEditHistoryId !== existing.id) {
            this.pushHistory();
            this._textEditHistoryId = existing.id;
          }
          // Preserve current center, rotation, flip, and user scale factor from transform handles!
          const cx = existing.x + existing.width / 2;
          const cy = existing.y + existing.height / 2;
          const baseScale = existing._baseViewScale || this.state.view.scale;
          const prevBaseW = (existing._baseCssWidth || rendered.cssWidth) * baseScale;
          const prevBaseH = (existing._baseCssHeight || rendered.cssHeight) * baseScale;
          const userScaleX = prevBaseW > 0 ? existing.width / prevBaseW : 1;
          const userScaleY = prevBaseH > 0 ? existing.height / prevBaseH : 1;

          const newW = rendered.cssWidth * baseScale * userScaleX;
          const newH = rendered.cssHeight * baseScale * userScaleY;
          existing.x = cx - newW / 2;
          existing.y = cy - newH / 2;
          existing.width = newW;
          existing.height = newH;
          existing._baseCssWidth = rendered.cssWidth;
          existing._baseCssHeight = rendered.cssHeight;
          existing._baseViewScale = baseScale;
          existing.name = `Text: ${cleanSnippet}`;
          existing.dataUrl = rendered.dataUrl;
          existing._img = img;
          existing.textMeta = { ...meta };

          if (this.state.selection?.imageLayerIds?.has(existing.id)) {
            this.recomputeSelectionBounds();
          }
          this.renderLayersList();
          this.requestRender(true);
          return;
        }

        // Create new live-editable text layer at anchor (or viewport center if none)
        const anchor = this._textAnchorCanvas || screenToCanvas(this.state.view, this.renderer.width / 2, this.renderer.height / 2);
        const scale = this.state.view.scale;
        const viewAngle = this.state.view.angle || 0;
        const createNewLayer = textNewLayerChk ? textNewLayerChk.checked : this._textPrefs.newLayer;

        this.pushHistory();
        const id = this.nextLayerId++;
        const cw = rendered.cssWidth * scale;
        const ch = rendered.cssHeight * scale;
        const active = this.getActiveLayer();

        let parentId = active && active.type === 'group' ? active.id : (active?.parentId ?? null);
        let attachedLayerId = null;
        if (!createNewLayer) {
          let target = active;
          if (!target || target.type === 'group' || this.isLayerEffectivelyLocked(target)) {
            target = this.ensureActiveVectorLayer();
          }
          if (target.attachedLayerId != null) {
            target = this.getLayerById(target.attachedLayerId) || target;
          }
          attachedLayerId = target.id;
          parentId = target.parentId ?? null;
        }

        const layer = {
          id,
          type: 'image',
          name: `Text: ${cleanSnippet}`,
          visible: true,
          alpha: this.state.opacity,
          locked: false,
          parentId,
          attachedLayerId,
          textMeta: { ...meta },
          _baseCssWidth: rendered.cssWidth,
          _baseCssHeight: rendered.cssHeight,
          _baseViewScale: scale,
          x: anchor[0],
          y: anchor[1] - ch * 0.5,
          width: cw,
          height: ch,
          rotation: viewAngle,
          flipX: false,
          flipY: false,
          dataUrl: rendered.dataUrl,
          _img: img,
        };
        this.state.layers.push(layer);
        this._editingTextLayerId = id;
        this._textEditHistoryId = id;
        if (createNewLayer) {
          this.state.activeLayerId = id;
          this.state.selectedLayerIds = new Set([id]);
        }
        this.pushRecentColor(meta.color);
        this.state.selection = {
          strokeIds: new Set(),
          imageLayerIds: new Set([id]),
          bounds: getImageLayerBounds(layer),
        };
        syncTextControlsUI();
        this.updateSelectionBar();
        this.renderLayersList();
        this.requestRender(true);
      };
      img.src = rendered.dataUrl;
    };

    const loadTextLayerIntoPanel = (layer) => {
      if (!layer || !layer.textMeta) return;
      const m = layer.textMeta;
      this._editingTextLayerId = layer.id;
      this._textEditHistoryId = null;
      textInput.value = m.text || '';
      if (m.fontKey && Array.from(textFontSel.options).some((o) => o.value === m.fontKey)) {
        textFontSel.value = m.fontKey;
      } else {
        textFontSel.value = 'Arial, Helvetica, sans-serif';
      }
      textCustomFont.value = m.customFont || '';
      textSizeInput.value = String(m.fontPx || 36);
      if (textColorInput) textColorInput.value = m.color || '#1e293b';

      this._textPrefs.font = textFontSel.value;
      this._textPrefs.customFont = m.customFont || '';
      this._textPrefs.color = m.color || '#1e293b';
      this._textPrefs.fontPx = m.fontPx || 36;
      this._textPrefs.bold = !!m.bold;
      this._textPrefs.italic = !!m.italic;
      this._textPrefs.spacing = m.spacing || 0;
      this._textPrefs.curve = m.curve || 0;
      this._textPrefs.stroke = !!m.stroke;
      this._textPrefs.strokeColor = m.strokeColor || '#000000';
      this._textPrefs.strokeWidth = m.strokeWidth ?? 3;
      this._textPrefs.strokeOpacity = m.strokeOpacity ?? 100;
      this._textPrefs.shadow = !!m.shadow;
      this._textPrefs.shadowColor = m.shadowColor || '#000000';
      this._textPrefs.shadowBlur = m.shadowBlur ?? 4;
      this._textPrefs.shadowOffset = m.shadowOffset ?? 2;
      this._textPrefs.shadowOpacity = m.shadowOpacity ?? 75;

      textBoldBtn.classList.toggle('active', this._textPrefs.bold);
      textItalicBtn.classList.toggle('active', this._textPrefs.italic);
      if (textSpacingSlider) textSpacingSlider.value = String(this._textPrefs.spacing);
      if (textSpacingVal) textSpacingVal.textContent = String(this._textPrefs.spacing);
      if (textCurveSlider) textCurveSlider.value = String(this._textPrefs.curve);
      if (textCurveVal) textCurveVal.textContent = String(this._textPrefs.curve);
      if (textStrokeChk) textStrokeChk.checked = this._textPrefs.stroke;
      if (textStrokeColor) textStrokeColor.value = this._textPrefs.strokeColor;
      if (textStrokeWidth) textStrokeWidth.value = String(this._textPrefs.strokeWidth);
      if (textStrokeOpacity) textStrokeOpacity.value = String(this._textPrefs.strokeOpacity);
      if (textShadowChk) textShadowChk.checked = this._textPrefs.shadow;
      if (textShadowColor) textShadowColor.value = this._textPrefs.shadowColor;
      if (textShadowBlur) textShadowBlur.value = String(this._textPrefs.shadowBlur);
      if (textShadowOffset) textShadowOffset.value = String(this._textPrefs.shadowOffset);
      if (textShadowOpacity) textShadowOpacity.value = String(this._textPrefs.shadowOpacity);

      syncTextControlsUI();
      if (textPanel) {
        if (this.isMobileViewport && this.isMobileViewport()) {
          this.openMobilePanel('panel-text');
        } else {
          textPanel.classList.remove('hidden', 'collapsed');
          this.panelManager?.bringToFront(textPanel);
        }
      }
    };
    this._loadTextLayerIntoPanel = loadTextLayerIntoPanel;

    const startFreshTextAt = (anchorCanvas) => {
      this._editingTextLayerId = null;
      this._textEditHistoryId = null;
      this._textAnchorCanvas = anchorCanvas;
      textInput.value = '';
      if (textColorInput) {
        textColorInput.value = this.state.color;
        this._textPrefs.color = this.state.color;
      }
      syncTextControlsUI();
      if (textPanel) {
        if (this.isMobileViewport && this.isMobileViewport()) {
          this.openMobilePanel('panel-text');
        } else {
          textPanel.classList.remove('hidden', 'collapsed');
          this.panelManager?.bringToFront(textPanel);
        }
      }
      setTimeout(() => textInput.focus(), 10);
    };
    this._startFreshTextAt = startFreshTextAt;

    const commitVectorOrFinishText = () => {
      const val = textInput.value;
      const fontFamily = getResolvedFontFamily();
      if (fontFamily === '__vector__') {
        if (!val || !val.trim()) return;
        const anchor = this._textAnchorCanvas || screenToCanvas(this.state.view, this.renderer.width / 2, this.renderer.height / 2);
        const fontPx = Math.max(8, Math.min(400, parseInt(textSizeInput.value, 10) || 36));
        const paths = generateVectorTextPaths(val, anchor[0], anchor[1], fontPx * this.state.view.scale);
        if (paths.length === 0) return;
        const createNewLayer = textNewLayerChk ? textNewLayerChk.checked : this._textPrefs.newLayer;
        const cleanSnippet = val.trim().replace(/\s+/g, ' ').slice(0, 18);
        let layer;
        if (createNewLayer) {
          this.pushHistory();
          const id = this.nextLayerId++;
          const active = this.getActiveLayer();
          const parentId = active && active.type === 'group' ? active.id : (active?.parentId ?? null);
          layer = {
            id,
            type: 'vector',
            name: `Text: ${cleanSnippet}`,
            visible: true,
            flags: LayerFlags.VISIBLE,
            alpha: 1.0,
            locked: false,
            parentId,
            strokes: [],
            effects: [],
          };
          this.state.layers.push(layer);
          this.state.activeLayerId = id;
          this.state.selectedLayerIds = new Set([id]);
        } else {
          layer = this.ensureActiveVectorLayer();
          this.pushHistory();
        }
        const colHex = textColorInput ? textColorInput.value : this.state.color;
        const rgb = hexToRgb01(colHex);
        const a = this.state.opacity;
        const strokeRad = Math.max(1, Math.round(Math.max(1.2, this.state.brushSize * 0.45) * this.state.view.scale));
        const brush = {
          radius: strokeRad,
          color: [rgb[0] * a, rgb[1] * a, rgb[2] * a, a],
          alpha: a,
          pressureOpacityMin: 0.0,
          hardness: 10.0,
        };
        const createdIds = new Set();
        for (const pts of paths) {
          const s = {
            id: this.nextStrokeId++,
            brush: { ...brush, color: [...brush.color] },
            flags: 0,
            points: pts,
            pressures: pts.map(() => 1.0),
            layerId: layer.id,
          };
          s._bounds = getStrokeBounds(s);
          layer.strokes.push(s);
          createdIds.add(s.id);
        }
        this.pushRecentColor(colHex);
        this.state.selection = { strokeIds: createdIds, imageLayerIds: new Set(), bounds: null };
        this.recomputeSelectionBounds();
        this.renderLayersList();
        this.requestRender(true);
        textInput.value = '';
        return;
      }

      // Real font: ensure latest text is created, then finish editing, deselect and close panel
      if (val && val.trim() && this._editingTextLayerId == null) {
        applyLiveTextEdit();
      }
      this._editingTextLayerId = null;
      this._textEditHistoryId = null;
      this.state.selection = null;
      this.updateSelectionBar();
      if (textPanel) {
        textPanel.classList.add('hidden');
        textPanel.classList.remove('mob-open');
      }
      textInput.blur();
      this.requestRender(true);
    };

    if (textNewLayerChk) {
      textNewLayerChk.addEventListener('change', () => {
        this._textPrefs.newLayer = textNewLayerChk.checked;
      });
    }
    textFontSel.addEventListener('change', () => {
      this._textPrefs.font = textFontSel.value;
      syncTextControlsUI();
      applyLiveTextEdit();
      if (textFontSel.value === '__custom__') textCustomFont.focus();
    });
    textCustomFont.addEventListener('input', () => {
      this._textPrefs.customFont = textCustomFont.value;
      syncTextControlsUI();
      applyLiveTextEdit();
    });
    if (textColorInput) {
      textColorInput.addEventListener('input', () => {
        this._textPrefs.color = textColorInput.value;
        applyLiveTextEdit();
      });
    }
    textSizeInput.addEventListener('input', () => {
      this._textPrefs.fontPx = Math.max(8, Math.min(400, parseInt(textSizeInput.value, 10) || 36));
      applyLiveTextEdit();
    });
    textBoldBtn.addEventListener('click', () => {
      this._textPrefs.bold = !this._textPrefs.bold;
      textBoldBtn.classList.toggle('active', this._textPrefs.bold);
      syncTextControlsUI();
      applyLiveTextEdit();
    });
    textItalicBtn.addEventListener('click', () => {
      this._textPrefs.italic = !this._textPrefs.italic;
      textItalicBtn.classList.toggle('active', this._textPrefs.italic);
      syncTextControlsUI();
      applyLiveTextEdit();
    });
    if (textSpacingSlider) {
      textSpacingSlider.addEventListener('input', () => {
        this._textPrefs.spacing = parseFloat(textSpacingSlider.value) || 0;
        if (textSpacingVal) textSpacingVal.textContent = String(this._textPrefs.spacing);
        applyLiveTextEdit();
      });
      textSpacingSlider.addEventListener('dblclick', () => {
        textSpacingSlider.value = '0';
        this._textPrefs.spacing = 0;
        if (textSpacingVal) textSpacingVal.textContent = '0';
        applyLiveTextEdit();
      });
    }
    if (textCurveSlider) {
      textCurveSlider.addEventListener('input', () => {
        this._textPrefs.curve = parseFloat(textCurveSlider.value) || 0;
        if (textCurveVal) textCurveVal.textContent = String(this._textPrefs.curve);
        applyLiveTextEdit();
      });
      textCurveSlider.addEventListener('dblclick', () => {
        textCurveSlider.value = '0';
        this._textPrefs.curve = 0;
        if (textCurveVal) textCurveVal.textContent = '0';
        applyLiveTextEdit();
      });
    }
    if (textStrokeChk) {
      textStrokeChk.addEventListener('change', () => {
        this._textPrefs.stroke = textStrokeChk.checked;
        syncTextControlsUI();
        applyLiveTextEdit();
      });
    }
    if (textStrokeColor) {
      textStrokeColor.addEventListener('input', () => {
        this._textPrefs.strokeColor = textStrokeColor.value;
        applyLiveTextEdit();
      });
    }
    if (textStrokeWidth) {
      textStrokeWidth.addEventListener('input', () => {
        this._textPrefs.strokeWidth = Math.max(1, Math.min(24, parseFloat(textStrokeWidth.value) || 1));
        applyLiveTextEdit();
      });
    }
    if (textStrokeOpacity) {
      textStrokeOpacity.addEventListener('input', () => {
        this._textPrefs.strokeOpacity = Math.max(5, Math.min(100, parseFloat(textStrokeOpacity.value) || 100));
        applyLiveTextEdit();
      });
    }
    if (textShadowChk) {
      textShadowChk.addEventListener('change', () => {
        this._textPrefs.shadow = textShadowChk.checked;
        syncTextControlsUI();
        applyLiveTextEdit();
      });
    }
    if (textShadowColor) {
      textShadowColor.addEventListener('input', () => {
        this._textPrefs.shadowColor = textShadowColor.value;
        applyLiveTextEdit();
      });
    }
    if (textShadowBlur) {
      textShadowBlur.addEventListener('input', () => {
        this._textPrefs.shadowBlur = Math.max(0, Math.min(24, parseFloat(textShadowBlur.value) || 0));
        applyLiveTextEdit();
      });
    }
    if (textShadowOffset) {
      textShadowOffset.addEventListener('input', () => {
        this._textPrefs.shadowOffset = Math.max(0, Math.min(24, parseFloat(textShadowOffset.value) || 0));
        applyLiveTextEdit();
      });
    }
    if (textShadowOpacity) {
      textShadowOpacity.addEventListener('input', () => {
        this._textPrefs.shadowOpacity = Math.max(5, Math.min(100, parseFloat(textShadowOpacity.value) || 75));
        applyLiveTextEdit();
      });
    }

    textInput.addEventListener('input', () => applyLiveTextEdit());
    textInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        commitVectorOrFinishText();
      } else if (e.key === 'Escape') {
        textInput.blur();
      }
    });

    document.getElementById('text-tool-ok').addEventListener('click', commitVectorOrFinishText);
    const newTextBtn = document.getElementById('text-tool-new-btn');
    if (newTextBtn) {
      newTextBtn.addEventListener('click', () => {
        this.state.selection = null;
        this.updateSelectionBar();
        this.requestRender(false);
        const center = screenToCanvas(this.state.view, this.renderer.width / 2, this.renderer.height / 2);
        startFreshTextAt(center);
      });
    }

    // Shortcuts modal
    const scModal = document.getElementById('shortcuts-modal');
    document.getElementById('btn-shortcuts').addEventListener('click', () => {
      this.renderShortcutsModal();
      scModal.classList.remove('hidden');
    });
    document.getElementById('btn-close-shortcuts').addEventListener('click', () => {
      scModal.classList.add('hidden');
    });
    scModal.addEventListener('click', (e) => {
      if (e.target === scModal) scModal.classList.add('hidden');
    });

    // Options modal
    const optionsModal = document.getElementById('options-modal');
    const optLang = document.getElementById('opt-lang');
    const optShowDnd = document.getElementById('opt-show-dnd');
    const optAutoSave = document.getElementById('opt-autosave');
    const optSaveImages = document.getElementById('opt-save-images');
    const optModeGroup = document.getElementById('opt-mode-group');

    const syncModalControls = () => {
      optLang.value = this.settings.lang || 'en';
      optShowDnd.checked = !!this.settings.showDndShapes;
      optAutoSave.checked = !!this.settings.autoSave;
      optSaveImages.checked = this.settings.saveImages;
      optModeGroup.classList.toggle('disabled', !optSaveImages.checked);
      optionsModal.querySelectorAll('input[name="mlt-save-mode"]').forEach((r) => {
        r.checked = r.value === this.settings.saveMode;
      });
    };

    document.getElementById('btn-options').addEventListener('click', () => {
      syncModalControls();
      optionsModal.classList.remove('hidden');
    });
    optSaveImages.addEventListener('change', () => {
      optModeGroup.classList.toggle('disabled', !optSaveImages.checked);
    });
    document.getElementById('btn-close-options').addEventListener('click', () => {
      optionsModal.classList.add('hidden');
    });
    document.getElementById('btn-apply-options').addEventListener('click', () => {
      this.settings.lang = optLang.value || 'en';
      this.settings.showDndShapes = optShowDnd.checked;
      this.settings.autoSave = optAutoSave.checked;
      this.settings.saveImages = optSaveImages.checked;
      const checked = optionsModal.querySelector('input[name="mlt-save-mode"]:checked');
      if (checked) this.settings.saveMode = checked.value;
      this.persistSettings();
      this.applyOptionsToUI();
      optionsModal.classList.add('hidden');
      this.setStatus(this.settings.lang === 'en' ? 'Options saved.' : this.settings.lang === 'pt' ? 'Opções salvas.' : 'Opciones guardadas.');
    });
    document.getElementById('btn-load-sidecar').addEventListener('click', () => {
      document.getElementById('file-open-sidecar').click();
      optionsModal.classList.add('hidden');
    });

    // File inputs
    document.getElementById('file-open-mlt').addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (f) await this.loadMltFile(f);
      e.target.value = '';
    });
    document.getElementById('file-open-sidecar').addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (f) await this.loadSidecarFile(f);
      e.target.value = '';
    });
    document.getElementById('file-import-img').addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      for (const f of files) await this.importImageFile(f);
      e.target.value = '';
    });

    // Quick bottom sliders (windowless)
    document.getElementById('qs-color-btn').addEventListener('click', () => {
      const p = document.getElementById('panel-brush');
      if (!p) return;
      p.classList.toggle('hidden');
      if (!p.classList.contains('hidden')) {
        p.classList.remove('collapsed');
        this.panelManager.bringToFront(p);
      }
    });
    document.getElementById('qs-size').addEventListener('input', (e) => {
      const v = parseInt(e.target.value, 10);
      if (this.state.tool === 'eraser' || this.state.tool === 'smudge') this.state.eraserSize = v;
      else this.state.brushSize = v;
      this.syncQuickSliders();
      this.requestRender(false);
    });
    document.getElementById('qs-opacity').addEventListener('input', (e) => {
      const v = parseInt(e.target.value, 10);
      if (this.state.tool === 'smudge') this.state.toolStrength = v / 100;
      else this.state.opacity = v / 100;
      this.syncQuickSliders();
    });
    document.getElementById('qs-hide').addEventListener('click', () => {
      this.state.quickSlidersHidden = true;
      this.syncQuickSliders();
    });
    document.getElementById('btn-show-sliders').addEventListener('click', () => {
      this.state.quickSlidersHidden = false;
      this.syncQuickSliders();
    });
    document.getElementById('qs-sym-mode').addEventListener('click', () => {
      const modes = ['vertical', 'horizontal', 'quad', 'radial6', 'radial8'];
      const nextIdx = (modes.indexOf(this.state.symmetry.mode) + 1) % modes.length;
      this.state.symmetry.mode = modes[nextIdx];
      this.syncQuickSliders();
      this.requestRender(false);
    });

    document.getElementById('btn-open-shape-editor').addEventListener('click', () => this.shapeEditor.open());
    const btnShapeFill = document.getElementById('btn-shape-fill');
    btnShapeFill.addEventListener('click', () => {
      this.state.shapeFilled = !this.state.shapeFilled;
      btnShapeFill.textContent = t(this.settings.lang, this.state.shapeFilled ? 'fill_on' : 'fill_off');
      btnShapeFill.classList.toggle('active', this.state.shapeFilled);
    });
    document.getElementById('mob-shape-ratio').addEventListener('click', (e) => {
      this.state.mobLockShapeRatio = !this.state.mobLockShapeRatio;
      e.currentTarget.classList.toggle('active', this.state.mobLockShapeRatio);
    });

    const shapeAngleInput = document.getElementById('shape-angle');
    const setShapeAngle = (deg) => {
      let n = Math.round(deg) % 360;
      if (n < 0) n += 360;
      this.state.shapeAngleDeg = n;
      shapeAngleInput.value = String(n);
    };
    shapeAngleInput.addEventListener('input', () => {
      this.state.shapeAngleDeg = parseFloat(shapeAngleInput.value) || 0;
    });
    document.getElementById('btn-shape-rot-l').addEventListener('click', () => setShapeAngle(this.state.shapeAngleDeg - 15));
    document.getElementById('btn-shape-rot-r').addEventListener('click', () => setShapeAngle(this.state.shapeAngleDeg + 15));

    // Selection floating bar
    const selColorInput = document.getElementById('sel-color');
    if (selColorInput) {
      let selColorUndoPushed = false;
      selColorInput.addEventListener('input', () => {
        this.recolorSelection(selColorInput.value, !selColorUndoPushed);
        selColorUndoPushed = true;
      });
      selColorInput.addEventListener('change', () => {
        if (selColorUndoPushed) {
          this.pushRecentColor(selColorInput.value);
          selColorUndoPushed = false;
        }
      });
    }
    document.getElementById('mob-sel-ratio').addEventListener('click', (e) => {
      this.state.mobLockSelRatio = !this.state.mobLockSelRatio;
      e.currentTarget.classList.toggle('active', this.state.mobLockSelRatio);
    });
    document.getElementById('sel-distort').addEventListener('click', () => this.toggleDistortMode());
    document.getElementById('sel-copy').addEventListener('click', () => this.copySelection());
    document.getElementById('sel-dup').addEventListener('click', () => this.duplicateSelection());
    document.getElementById('sel-flip-h').addEventListener('click', () => this.flipSelection(true, false));
    document.getElementById('sel-flip-v').addEventListener('click', () => this.flipSelection(false, true));
    document.getElementById('sel-to-shape').addEventListener('click', () => this.saveSelectionAsCustomShape());
    document.getElementById('sel-delete').addEventListener('click', () => this.deleteSelection());

    // Brush & color controls + Dual Primary/Secondary slots + fast inline touch HSV picker + Brush presets + Illustrator Gradient panel
    const colorInput = document.getElementById('color-input');
    const secColorInput = document.getElementById('color-secondary-input');
    const slotPrimary = document.getElementById('color-slot-primary');
    const slotSecondary = document.getElementById('color-slot-secondary');
    const swapBtn = document.getElementById('btn-swap-colors');
    this._hsv = { h: 215, s: 0.49, v: 0.23 };

    const setActiveColorSlot = (slot) => {
      this.state.activeColorSlot = slot === 2 ? 2 : 1;
      slotPrimary?.classList.toggle('active', this.state.activeColorSlot === 1);
      slotSecondary?.classList.toggle('active', this.state.activeColorSlot === 2);
      const curHex = this.state.activeColorSlot === 2 ? this.state.secondaryColor : this.state.color;
      this.syncHsvFromHex?.(curHex);
      this.renderSwatches();
    };
    this.setActiveColorSlot = setActiveColorSlot;

    this.swapPrimarySecondaryColors = () => {
      const tmp = this.state.color;
      this.state.color = this.state.secondaryColor;
      this.state.secondaryColor = tmp;
      if (colorInput) colorInput.value = this.state.color;
      if (secColorInput) secColorInput.value = this.state.secondaryColor;
      const curHex = this.state.activeColorSlot === 2 ? this.state.secondaryColor : this.state.color;
      this.syncHsvFromHex?.(curHex);
      this.syncQuickSliders();
      this.renderSwatches();
    };

    slotPrimary?.addEventListener('pointerdown', () => setActiveColorSlot(1));
    slotSecondary?.addEventListener('pointerdown', () => setActiveColorSlot(2));
    swapBtn?.addEventListener('click', () => this.swapPrimarySecondaryColors());

    secColorInput?.addEventListener('input', () => {
      this.state.secondaryColor = secColorInput.value;
      setActiveColorSlot(2);
    });
    secColorInput?.addEventListener('change', () => {
      this.pushRecentColor(this.state.secondaryColor);
    });

    const rgbToHsv = (r, g, b) => {
      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      const d = max - min;
      let h = 0;
      if (d > 0) {
        if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
        else if (max === g) h = ((b - r) / d + 2) * 60;
        else h = ((r - g) / d + 4) * 60;
      }
      return { h, s: max === 0 ? 0 : d / max, v: max };
    };
    const hsvToHex = (h, s, v) => {
      const c = v * s;
      const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
      const m = v - c;
      let r = 0, g = 0, b = 0;
      if (h < 60) [r, g, b] = [c, x, 0];
      else if (h < 120) [r, g, b] = [x, c, 0];
      else if (h < 180) [r, g, b] = [0, c, x];
      else if (h < 240) [r, g, b] = [0, x, c];
      else if (h < 300) [r, g, b] = [x, 0, c];
      else [r, g, b] = [c, 0, x];
      return rgb01ToHex([r + m, g + m, b + m]);
    };

    const svBox = document.getElementById('hsv-sv-box');
    const svThumb = document.getElementById('hsv-sv-thumb');
    const hueBar = document.getElementById('hsv-hue-bar');
    const hueThumb = document.getElementById('hsv-hue-thumb');

    const syncHsvUI = () => {
      if (!svBox || !hueBar) return;
      svBox.style.backgroundColor = `hsl(${Math.round(this._hsv.h)}, 100%, 50%)`;
      if (svThumb) {
        svThumb.style.left = `${(this._hsv.s * 100).toFixed(1)}%`;
        svThumb.style.top = `${((1 - this._hsv.v) * 100).toFixed(1)}%`;
      }
      if (hueThumb) {
        hueThumb.style.left = `${((this._hsv.h / 360) * 100).toFixed(1)}%`;
      }
    };
    this.syncHsvFromHex = (hex) => {
      const [r, g, b] = hexToRgb01(hex || '#1e293b');
      this._hsv = rgbToHsv(r, g, b);
      syncHsvUI();
    };
    this.syncHsvFromHex(this.state.color);

    const isSelectionMode = () => !!this.state.selection;

    let hsvRecolorUndoPushed = false;
    const applyHsvColor = () => {
      const hex = hsvToHex(this._hsv.h, this._hsv.s, this._hsv.v);
      if (this.state.activeColorSlot === 2) {
        this.state.secondaryColor = hex;
        if (secColorInput) secColorInput.value = hex;
      } else {
        this.state.color = hex;
        colorInput.value = hex;
        this.syncQuickSliders();
        if (isSelectionMode()) {
          this.recolorSelection(hex, !hsvRecolorUndoPushed);
          hsvRecolorUndoPushed = true;
        }
      }
      syncHsvUI();
    };

    if (svBox) {
      let draggingSv = false;
      const updateSv = (e) => {
        const r = svBox.getBoundingClientRect();
        this._hsv.s = Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width)));
        this._hsv.v = Math.max(0, Math.min(1, 1 - (e.clientY - r.top) / Math.max(1, r.height)));
        applyHsvColor();
      };
      svBox.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        draggingSv = true;
        hsvRecolorUndoPushed = false;
        svBox.setPointerCapture(e.pointerId);
        updateSv(e);
      });
      svBox.addEventListener('pointermove', (e) => { if (draggingSv) updateSv(e); });
      const endSv = () => { if (draggingSv) { draggingSv = false; hsvRecolorUndoPushed = false; this.pushRecentColor(this.state.color); } };
      svBox.addEventListener('pointerup', endSv);
      svBox.addEventListener('pointercancel', endSv);
    }

    if (hueBar) {
      let draggingHue = false;
      const updateHue = (e) => {
        const r = hueBar.getBoundingClientRect();
        this._hsv.h = Math.max(0, Math.min(359.9, ((e.clientX - r.left) / Math.max(1, r.width)) * 360));
        applyHsvColor();
      };
      hueBar.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        draggingHue = true;
        hsvRecolorUndoPushed = false;
        hueBar.setPointerCapture(e.pointerId);
        updateHue(e);
      });
      hueBar.addEventListener('pointermove', (e) => { if (draggingHue) updateHue(e); });
      const endHue = () => { if (draggingHue) { draggingHue = false; hsvRecolorUndoPushed = false; this.pushRecentColor(this.state.color); } };
      hueBar.addEventListener('pointerup', endHue);
      hueBar.addEventListener('pointercancel', endHue);
    }

    document.getElementById('btn-open-brush-editor')?.addEventListener('click', () => this.brushEditor?.open());
    this.renderBrushPresetsGrid();
    this.renderEraserPresetsGrid();
    this.bindGradientPanel();

    let colorInputRecolorUndoPushed = false;
    colorInput.addEventListener('input', () => {
      this.state.color = colorInput.value;
      setActiveColorSlot(1);
      this.syncQuickSliders();
      if (isSelectionMode()) {
        this.recolorSelection(this.state.color, !colorInputRecolorUndoPushed);
        colorInputRecolorUndoPushed = true;
      }
    });
    colorInput.addEventListener('change', () => {
      if (colorInputRecolorUndoPushed) {
        this.pushRecentColor(this.state.color);
        colorInputRecolorUndoPushed = false;
      }
    });

    document.getElementById('btn-palette-add').addEventListener('click', () => {
      const norm = this.state.color.toLowerCase();
      if (!this.state.palette.some((c) => c.toLowerCase() === norm)) {
        this.state.palette.push(norm);
        this.savePalette();
        this.renderSwatches();
      }
    });

    const btnPalDel = document.getElementById('btn-palette-del');
    btnPalDel.addEventListener('click', () => {
      this.state.paletteDeleteMode = !this.state.paletteDeleteMode;
      btnPalDel.classList.toggle('active', this.state.paletteDeleteMode);
      document.getElementById('palette-swatches').classList.toggle('delete-mode', this.state.paletteDeleteMode);
    });
    document.getElementById('bg-color-input').addEventListener('input', (e) => {
      this.state.view.backgroundColor = hexToRgb01(e.target.value);
      this.saveCameraStateSync();
      this.scheduleAutoSave();
      this.requestRender(true);
    });

    const sliderSize = document.getElementById('slider-size');
    sliderSize.addEventListener('input', () => {
      const v = parseInt(sliderSize.value, 10);
      if (this.state.tool === 'eraser' || this.state.tool === 'smudge') this.state.eraserSize = v;
      else this.state.brushSize = v;
      this.syncQuickSliders();
      this.requestRender(false);
    });

    const sliderOpacity = document.getElementById('slider-opacity');
    sliderOpacity.addEventListener('input', () => {
      const v = parseInt(sliderOpacity.value, 10);
      this.state.opacity = v / 100;
      this.syncQuickSliders();
    });

    const sliderStrength = document.getElementById('slider-strength');
    if (sliderStrength) {
      sliderStrength.addEventListener('input', () => {
        this.state.toolStrength = Math.max(0.05, Math.min(1, parseInt(sliderStrength.value, 10) / 100));
        this.syncQuickSliders();
      });
    }
    const sliderSmoothing = document.getElementById('slider-smoothing');
    if (sliderSmoothing) {
      sliderSmoothing.addEventListener('input', () => {
        const v = Math.max(0, Math.min(100, parseInt(sliderSmoothing.value, 10) || 0));
        this.state.strokeSmoothing = v;
        this.state.useSmoothing = v > 0;
        const valEl = document.getElementById('val-smoothing');
        if (valEl) valEl.textContent = `${v}%`;
      });
    }
    document.getElementById('chk-pressure').addEventListener('change', (e) => {
      this.state.usePressure = e.target.checked;
    });
    document.getElementById('chk-smooth').addEventListener('change', (e) => {
      this.state.useSmoothing = e.target.checked;
    });

    // Shape category tabs
    document.getElementById('shape-tabs').querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.state.shapeCategory = btn.dataset.cat;
        document.getElementById('shape-tabs').querySelectorAll('.tab-btn').forEach((b) =>
          b.classList.toggle('active', b === btn)
        );
        this.renderShapesGrid();
      });
    });

    // Layers buttons
    document.getElementById('btn-add-group-layer').addEventListener('click', () => this.addGroupLayer());
    document.getElementById('btn-add-vector-layer').addEventListener('click', () => this.addVectorLayer());
    document.getElementById('btn-add-img-layer').addEventListener('click', () => {
      document.getElementById('file-import-img').click();
    });
    document.getElementById('btn-group-selected').addEventListener('click', () => this.groupSelectedLayers());
    document.getElementById('btn-ungroup-selected').addEventListener('click', () => this.ungroupSelectedLayers());
    document.getElementById('btn-merge-down')?.addEventListener('click', () => this.mergeLayerDown());
    document.getElementById('btn-select-layers-canvas').addEventListener('click', () => this.selectSelectedLayersOnCanvas());
  }

  syncQuickSliders() {
    const isDrawingTool = ['brush', 'eraser', 'smudge', 'shape', 'battlegrid', 'ruler', 'symmetry', 'text', 'bucket'].includes(this.state.tool);
    const sz = this.state.tool === 'eraser' || this.state.tool === 'smudge' ? this.state.eraserSize : this.state.brushSize;
    const isSmudge = this.state.tool === 'smudge';
    const op = Math.round(this.state.opacity * 100);
    const strPct = Math.round((this.state.toolStrength ?? 0.7) * 100);
    const lang = this.settings.lang || 'en';

    document.getElementById('slider-size').value = sz;
    document.getElementById('val-size').textContent = `${sz} px`;
    document.getElementById('slider-opacity').value = op;
    document.getElementById('val-opacity').textContent = `${op}%`;
    const slStr = document.getElementById('slider-strength');
    const valStr = document.getElementById('val-strength');
    if (slStr) slStr.value = strPct;
    if (valStr) valStr.textContent = `${strPct}%`;
    const slSm = document.getElementById('slider-smoothing');
    const valSm = document.getElementById('val-smoothing');
    if (slSm) slSm.value = this.state.strokeSmoothing ?? 35;
    if (valSm) valSm.textContent = `${this.state.strokeSmoothing ?? 35}%`;

    const qsBar = document.getElementById('quick-sliders');
    const qsRestore = document.getElementById('btn-show-sliders');
    document.getElementById('qs-size').value = sz;
    document.getElementById('qs-size-val').textContent = `${sz}`;
    document.getElementById('qs-opacity').value = isSmudge ? strPct : op;
    document.getElementById('qs-opacity-val').textContent = `${isSmudge ? strPct : op}%`;
    const qsOpLbl = document.getElementById('qs-opacity-lbl');
    if (qsOpLbl) qsOpLbl.textContent = t(lang, isSmudge ? 'lbl_strength' : 'lbl_opacity');
    document.getElementById('qs-color-btn').style.background = this.state.color;
    const mobColorDot = document.getElementById('mob-dock-color-dot');
    if (mobColorDot) mobColorDot.style.background = this.state.color;

    const symBtn = document.getElementById('qs-sym-mode');
    if (symBtn) {
      symBtn.classList.toggle('hidden', !this.state.symmetry.active);
      const modeNames = { vertical: 'Sim: V', horizontal: 'Sim: H', quad: 'Sim: 4x', radial6: 'Sim: 6x', radial8: 'Sim: 8x' };
      symBtn.textContent = modeNames[this.state.symmetry.mode] || 'Sim: V';
    }

    if (!isDrawingTool) {
      qsBar.classList.add('hidden');
      qsRestore.classList.add('hidden');
    } else if (this.state.quickSlidersHidden) {
      qsBar.classList.add('hidden');
      qsRestore.classList.remove('hidden');
    } else {
      qsBar.classList.remove('hidden');
      qsRestore.classList.add('hidden');
    }
  }

  setTool(tool) {
    this.finishFreePolygon();
    this.commitBezierCurve();

    // Ruler & Symmetry act as interactive guides that toggle on/off and draw with brush
    if (tool === 'ruler') {
      const wasActive = this.state.ruler.active && this.state.tool === 'ruler';
      if (wasActive) {
        this.state.ruler.active = false;
        tool = 'brush';
      } else {
        if (!this.state.ruler.active) {
          const [cx, cy] = screenToCanvas(this.state.view, this.renderer.width / 2, this.renderer.height / 2);
          this.state.ruler.cx = cx;
          this.state.ruler.cy = cy;
          this.state.ruler.angle = this.state.view.angle;
        }
        this.state.ruler.active = true;
      }
    } else if (tool === 'symmetry') {
      const wasActive = this.state.symmetry.active && this.state.tool === 'symmetry';
      if (wasActive) {
        this.state.symmetry.active = false;
        tool = 'brush';
      } else {
        if (!this.state.symmetry.active) {
          const [cx, cy] = screenToCanvas(this.state.view, this.renderer.width / 2, this.renderer.height / 2);
          this.state.symmetry.cx = cx;
          this.state.symmetry.cy = cy;
        }
        this.state.symmetry.active = true;
      }
    }

    this.state.tool = tool;
    this.toolbar?.onToolActivated(tool);

    // Contextual auto-open/close of Shapes, BattleGrid, Text & Gradient panels
    const isMobile = this.isMobileViewport ? this.isMobileViewport() : window.matchMedia('(max-width: 900px)').matches;
    if (isMobile) {
      if (tool === 'text') {
        this.openMobilePanel?.('panel-text');
      } else if (tool === 'gradient') {
        this.openMobilePanel?.('panel-gradient');
      } else {
        if (this._editingTextLayerId == null) document.getElementById('panel-text')?.classList.remove('mob-open');
        document.getElementById('panel-gradient')?.classList.remove('mob-open');
      }
    } else {
      const shapesPanel = document.getElementById('panel-shapes');
      const brushesPanel = document.getElementById('panel-brushes');
      const bgPanel = document.getElementById('panel-battlegrid');
      const txtPanel = document.getElementById('panel-text');
      const gradPanel = document.getElementById('panel-gradient');
      if (tool === 'brush' || tool === 'eraser' || tool === 'smudge' || tool === 'ruler' || tool === 'symmetry') {
        this.syncBrushesPanelMode(tool === 'eraser' ? 'eraser' : tool === 'smudge' ? 'smudge' : 'brush');
        brushesPanel?.classList.remove('hidden', 'collapsed');
        if (brushesPanel) this.panelManager.bringToFront(brushesPanel);
        shapesPanel?.classList.add('hidden');
        bgPanel?.classList.add('hidden');
        gradPanel?.classList.add('hidden');
        if (this._editingTextLayerId == null) txtPanel?.classList.add('hidden');
      } else if (tool === 'shape') {
        shapesPanel?.classList.remove('hidden', 'collapsed');
        if (shapesPanel) this.panelManager.bringToFront(shapesPanel);
        brushesPanel?.classList.add('hidden');
        bgPanel?.classList.add('hidden');
        gradPanel?.classList.add('hidden');
      } else if (tool === 'battlegrid') {
        bgPanel?.classList.remove('hidden', 'collapsed');
        if (bgPanel) this.panelManager.bringToFront(bgPanel);
        brushesPanel?.classList.add('hidden');
        shapesPanel?.classList.add('hidden');
        gradPanel?.classList.add('hidden');
      } else if (tool === 'text') {
        txtPanel?.classList.remove('hidden', 'collapsed');
        if (txtPanel) this.panelManager.bringToFront(txtPanel);
        brushesPanel?.classList.add('hidden');
        shapesPanel?.classList.add('hidden');
        bgPanel?.classList.add('hidden');
        gradPanel?.classList.add('hidden');
      } else if (tool === 'gradient') {
        gradPanel?.classList.remove('hidden', 'collapsed');
        if (gradPanel) this.panelManager.bringToFront(gradPanel);
        brushesPanel?.classList.add('hidden');
        shapesPanel?.classList.add('hidden');
        bgPanel?.classList.add('hidden');
        txtPanel?.classList.add('hidden');
      } else {
        brushesPanel?.classList.add('hidden');
        shapesPanel?.classList.add('hidden');
        bgPanel?.classList.add('hidden');
        gradPanel?.classList.add('hidden');
        if (this._editingTextLayerId == null) {
          txtPanel?.classList.add('hidden');
        }
      }
    }

    if (tool === 'pan') this.canvasEl.style.cursor = 'grab';
    else if (tool === 'eyedropper') this.canvasEl.style.cursor = 'copy';
    else if (tool === 'pointer' || tool === 'select-rect' || tool === 'select-lasso') this.canvasEl.style.cursor = 'default';
    else this.canvasEl.style.cursor = 'crosshair';

    this.syncQuickSliders();
    this.syncMobDockUI?.();
    this.requestRender(false);
  }

  renderShortcutsModal() {
    const lang = this.settings.lang || 'es';
    const data = {
      es: [
        {
          title: 'Herramientas',
          items: [
            ['1 – 9, 0', 'Cambiar entre las 10 primeras herramientas'],
            ['V', 'Puntero (ir a capa / rotar solapadas)'],
            ['B / E / I', 'Pincel / Borrador / Cuentagotas'],
            ['S / K', 'Selección rect. / Lazo (capa actual)'],
            ['C', 'Recorte / Snap (todas las capas)'],
            ['U / L / R', 'Formas / Línea / Rectángulo'],
            ['T / A / F / H', 'Texto / Grilla batalla / Bote pintura / Mano'],
            ['W / Y', 'Regla / Simetría'],
          ],
        },
        {
          title: 'Navegación y Vista',
          items: [
            ['Espacio + Arrastrar', 'Mover lienzo'],
            ['Rueda / Ctrl + Arrastrar', 'Zoom'],
            ['Ctrl + = / Ctrl + -', 'Acercar / Alejar'],
            ['Alt + Arrastrar / Alt + Rueda', 'Rotar lienzo'],
            ['` (mantener)', 'Peek Out (alejar temporalmente)'],
            ['Ctrl + 0', 'Restablecer vista (100%, 0°)'],
            ['G / M / Tab', 'Grilla / Menú / Ocultar HUD'],
          ],
        },
        {
          title: 'Pincel y Formas',
          items: [
            ['Shift + Mover mouse', 'Tamaño de pincel/forma (anclado)'],
            ['[ / ]', 'Reducir / aumentar tamaño'],
            ['Alt + Mover mouse', 'Opacidad de pincel/herramienta (anclado)'],
            ['Ctrl (al arrastrar)', 'Bloquear proporción / 15°'],
            ['Rueda (al arrastrar forma)', 'Rotar forma ±15° en vivo'],
            ['Enter / Doble click', 'Cerrar polígono libre'],
          ],
        },
        {
          title: 'Edición, Capas y Archivo',
          items: [
            ['Ctrl + Z / Ctrl + Y', 'Deshacer / Rehacer'],
            ['Ctrl + C / X / V / D', 'Copiar / Cortar / Pegar / Duplicar'],
            ['Supr / Esc', 'Eliminar selección / Deseleccionar'],
            ['Ctrl + G', 'Agrupar capas seleccionadas'],
            ['Ctrl / Shift + Click (Capas)', 'Selección múltiple de capas'],
            ['Ctrl + N / O / S / Shift+S', 'Nuevo / Abrir / Guardar / Como'],
            ['Ctrl + E / Ctrl + Shift + I', 'Exportar PNG (A4) / Importar imagen'],
          ],
        },
      ],
      en: [
        {
          title: 'Tools',
          items: [
            ['1 – 9, 0', 'Switch between first 10 toolbar tools'],
            ['V', 'Pointer (pick layer / cycle overlapping)'],
            ['B / E / I', 'Brush / Eraser / Eyedropper'],
            ['S / K', 'Rect / Lasso select (active layer)'],
            ['C', 'Crop / Snap (all layers)'],
            ['U / L / R', 'Shapes / Line / Rectangle'],
            ['T / A / F / H', 'Text / Battle Grid / Bucket Fill / Pan'],
            ['W / Y', 'Ruler / Symmetry'],
          ],
        },
        {
          title: 'View & Navigation',
          items: [
            ['Space + Drag', 'Pan canvas'],
            ['Wheel / Ctrl + Drag', 'Zoom'],
            ['Ctrl + = / Ctrl + -', 'Zoom in / out'],
            ['Alt + Drag / Alt + Wheel', 'Rotate canvas'],
            ['` (hold)', 'Peek Out'],
            ['Ctrl + 0', 'Reset view (100%, 0°)'],
            ['G / M / Tab', 'Grid / Menu bar / Hide HUD'],
          ],
        },
        {
          title: 'Brush & Shapes',
          items: [
            ['Shift + Move mouse', 'Resize brush/shape (anchored)'],
            ['[ / ]', 'Decrease / increase size'],
            ['Alt + Move mouse', 'Adjust brush/tool opacity (anchored)'],
            ['Ctrl (while dragging)', 'Lock aspect ratio / 15°'],
            ['Wheel (dragging shape)', 'Rotate shape ±15° live'],
            ['Enter / Double-click', 'Finish free polygon'],
          ],
        },
        {
          title: 'Edit, Layers & File',
          items: [
            ['Ctrl + Z / Ctrl + Y', 'Undo / Redo'],
            ['Ctrl + C / X / V / D', 'Copy / Cut / Paste / Duplicate'],
            ['Del / Esc', 'Delete selection / Deselect'],
            ['Ctrl + G', 'Group selected layers'],
            ['Ctrl / Shift + Click (Layers)', 'Multi-select layers'],
            ['Ctrl + N / O / S / Shift+S', 'New / Open / Save / Save As'],
            ['Ctrl + E / Ctrl + Shift + I', 'Export PNG (A4) / Import image'],
          ],
        },
      ],
      pt: [
        {
          title: 'Ferramentas',
          items: [
            ['1 – 9, 0', 'Alternar entre as 10 primeiras ferramentas'],
            ['V', 'Ponteiro (ir para camada / alternar sobrepostas)'],
            ['B / E / I', 'Pincel / Borracha / Conta-gotas'],
            ['S / K', 'Seleção ret. / Laço (camada atual)'],
            ['C', 'Recorte / Snap (todas as camadas)'],
            ['U / L / R', 'Formas / Linha / Retângulo'],
            ['T / A / F / H', 'Texto / Grade batalha / Balde / Mão'],
            ['W / Y', 'Régua / Simetria'],
          ],
        },
        {
          title: 'Navegação e Visualização',
          items: [
            ['Espaço + Arrastar', 'Mover tela'],
            ['Roda / Ctrl + Arrastar', 'Zoom'],
            ['Ctrl + = / Ctrl + -', 'Aproximar / Afastar'],
            ['Alt + Arrastar / Alt + Roda', 'Girar tela'],
            ['` (segurar)', 'Peek Out'],
            ['Ctrl + 0', 'Redefinir vista (100%, 0°)'],
            ['G / M / Tab', 'Grade / Menu / Ocultar HUD'],
          ],
        },
        {
          title: 'Pincel e Formas',
          items: [
            ['Shift + Mover mouse', 'Tamanho do pincel/forma (ancorado)'],
            ['[ / ]', 'Diminuir / aumentar tamanho'],
            ['Alt + Mover mouse', 'Opacidade do pincel/ferramenta (ancorado)'],
            ['Ctrl (ao arrastar)', 'Travar proporção / 15°'],
            ['Roda (arrastando forma)', 'Girar forma ±15° ao vivo'],
            ['Enter / Clique duplo', 'Fechar polígono livre'],
          ],
        },
        {
          title: 'Edição, Camadas e Arquivo',
          items: [
            ['Ctrl + Z / Ctrl + Y', 'Desfazer / Refazer'],
            ['Ctrl + C / X / V / D', 'Copiar / Recortar / Colar / Duplicar'],
            ['Del / Esc', 'Excluir seleção / Desmarcar'],
            ['Ctrl + G', 'Agrupar camadas selecionadas'],
            ['Ctrl / Shift + Clique (Camadas)', 'Seleção múltipla de camadas'],
            ['Ctrl + N / O / S / Shift+S', 'Novo / Abrir / Salvar / Como'],
            ['Ctrl + E / Ctrl + Shift + I', 'Exportar PNG (A4) / Importar imagem'],
          ],
        },
      ],
    };
    const cats = data[lang] || data.es;
    const container = document.getElementById('shortcuts-content');
    if (!container) return;
    container.innerHTML = cats
      .map(
        (cat) => `
      <div class="sc-cat">
        <div class="sc-cat-title">${cat.title}</div>
        ${cat.items
          .map(
            ([k, desc]) => `
          <div class="sc-row">
            <span class="sc-key">${k}</span>
            <span class="sc-desc">${desc}</span>
          </div>`
          )
          .join('')}
      </div>`
      )
      .join('');
  }

  applyLanguage() {
    const lang = this.settings.lang || 'en';
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = t(lang, el.dataset.i18n);
    });
    document.querySelectorAll('[data-i18n-title]').forEach((el) => {
      el.title = t(lang, el.dataset.i18nTitle);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      el.placeholder = t(lang, el.dataset.i18nPlaceholder);
    });
    const btnFill = document.getElementById('btn-shape-fill');
    if (btnFill) btnFill.textContent = t(lang, this.state.shapeFilled ? 'fill_on' : 'fill_off');
    const lblGrid = document.getElementById('lbl-grid');
    if (lblGrid) {
      lblGrid.textContent = t(lang, !this.state.gridEnabled ? 'grid_off' : this.state.gridType === 'hex' ? 'grid_hex' : 'grid_square');
    }
  }

  applyOptionsToUI() {
    const dndTab = document.getElementById('tab-dnd');
    if (dndTab) {
      dndTab.classList.toggle('hidden', !this.settings.showDndShapes);
    }
    if (!this.settings.showDndShapes && this.state.shapeCategory === 'dnd') {
      this.state.shapeCategory = 'paint';
      document.getElementById('shape-tabs').querySelectorAll('.tab-btn').forEach((b) =>
        b.classList.toggle('active', b.dataset.cat === 'paint')
      );
    }
    this.applyLanguage();
    this.toolbar?.render();
    this.renderShapesGrid();
  }

  setStatus(msg) {
    const el = document.getElementById('status-msg');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('visible');
    clearTimeout(this.statusTimer);
    this.statusTimer = setTimeout(() => el.classList.remove('visible'), 2600);
  }

  renderSwatches() {
    const recentEl = document.getElementById('recent-swatches');
    const paletteEl = document.getElementById('palette-swatches');
    const activeHex = (this.state.activeColorSlot === 2 ? this.state.secondaryColor : this.state.color).toLowerCase();
    const applySwatchColor = (hex) => {
      if (this.state.activeColorSlot === 2) {
        this.state.secondaryColor = hex;
        const secEl = document.getElementById('color-secondary-input');
        if (secEl) secEl.value = hex;
        this.syncHsvFromHex?.(hex);
        this.renderSwatches();
      } else {
        this.state.color = hex;
        document.getElementById('color-input').value = hex;
        this.syncHsvFromHex?.(hex);
        this.syncQuickSliders();
        this.renderSwatches();
        if (this.state.selection) {
          this.recolorSelection(hex, true);
        }
      }
    };
    if (recentEl) {
      recentEl.innerHTML = '';
      this.state.recentColors.forEach((hex) => {
        const btn = document.createElement('button');
        btn.className = `swatch${activeHex === hex.toLowerCase() ? ' active' : ''}`;
        btn.style.background = hex;
        btn.title = hex;
        btn.addEventListener('click', () => applySwatchColor(hex));
        recentEl.appendChild(btn);
      });
    }

    if (paletteEl) {
      paletteEl.innerHTML = '';
      this.state.palette.forEach((hex, idx) => {
        const btn = document.createElement('button');
        btn.className = `swatch${activeHex === hex.toLowerCase() ? ' active' : ''}`;
        btn.style.background = hex;
        btn.title = `${hex}`;
        btn.addEventListener('click', () => {
          if (this.state.paletteDeleteMode) {
            this.state.palette.splice(idx, 1);
            this.savePalette();
            this.renderSwatches();
            return;
          }
          applySwatchColor(hex);
        });
        btn.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          this.state.palette.splice(idx, 1);
          this.savePalette();
          this.renderSwatches();
        });
        paletteEl.appendChild(btn);
      });
    }
  }

  renderBrushPresetsGrid() {
    const grid = document.getElementById('brush-presets-grid');
    if (!grid) return;
    const lang = this.settings.lang || 'en';
    const all = getAllBrushes();
    const editTip = t(lang, 'tip_edit_shape');
    grid.innerHTML = '';
    for (const b of all) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.brushId = b.id;
      btn.className = `brush-preset-btn${this.state.brushPreset === b.id ? ' active' : ''}`;
      const label = b.nameKey ? t(lang, b.nameKey) : b.name;
      btn.title = label;
      btn.innerHTML = `<span class="shape-edit-btn" title="${editTip}"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg></span>${renderBrushPreviewIcon(b)}<span>${label}</span>`;
      btn.querySelector('.shape-edit-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.brushEditor?.open(b);
      });
      btn.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        this.brushEditor?.open(b);
      });
      btn.addEventListener('dblclick', (e) => {
        e.preventDefault();
        this.brushEditor?.open(b);
      });
      // Mobile long-press (~450ms) opens Brush Editor cleanly
      let lpTimer = null;
      btn.addEventListener('pointerdown', (e) => {
        if (e.pointerType !== 'touch') return;
        lpTimer = setTimeout(() => {
          lpTimer = null;
          this.brushEditor?.open(b);
        }, 460);
      });
      const cancelLp = () => { if (lpTimer) { clearTimeout(lpTimer); lpTimer = null; } };
      btn.addEventListener('pointerup', cancelLp);
      btn.addEventListener('pointermove', cancelLp);
      btn.addEventListener('pointercancel', cancelLp);
      btn.addEventListener('click', () => {
        this.state.brushPreset = b.id;
        grid.querySelectorAll('.brush-preset-btn').forEach((el) => {
          el.classList.toggle('active', el.dataset.brushId === b.id);
        });
        if (this.state.tool !== 'brush' && this.state.tool !== 'ruler' && this.state.tool !== 'symmetry') {
          this.setTool('brush');
        } else {
          this.syncBrushesPanelMode('brush');
        }
      });
      grid.appendChild(btn);
    }
    const newBtn = document.createElement('button');
    newBtn.type = 'button';
    newBtn.className = 'brush-preset-btn brush-new-tile';
    newBtn.title = t(lang, 'btn_new_brush');
    newBtn.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg><span>${t(lang, 'btn_new_shape_short')}</span>`;
    newBtn.addEventListener('click', () => this.brushEditor?.open());
    grid.appendChild(newBtn);
  }

  syncBrushesPanelMode(mode) {
    const m = mode === true ? 'eraser' : mode === false ? 'brush' : (mode || 'brush');
    const lang = this.settings.lang || 'en';
    const titleEl = document.getElementById('panel-brushes-title');
    const newBtn = document.getElementById('btn-open-brush-editor');
    const brushGrid = document.getElementById('brush-presets-grid');
    const eraserGrid = document.getElementById('eraser-presets-grid');
    const strengthRow = document.getElementById('strength-row');
    const smoothingRow = document.getElementById('smoothing-row');

    if (titleEl) {
      titleEl.textContent = t(lang, m === 'eraser' ? 'lbl_erasers' : m === 'smudge' ? 'tool_smudge' : 'lbl_brushes');
    }
    newBtn?.classList.toggle('hidden', m !== 'brush');
    brushGrid?.classList.toggle('hidden', m !== 'brush');
    eraserGrid?.classList.toggle('hidden', m !== 'eraser');

    const showStrength =
      m === 'smudge' ||
      (m === 'brush' && ['soft', 'pencil', 'charcoal', 'spray', 'watercolor'].includes(this.state.brushPreset)) ||
      (m === 'eraser' && ['soft', 'charcoal'].includes(this.state.eraserPreset));
    strengthRow?.classList.toggle('hidden', !showStrength);
    smoothingRow?.classList.toggle('hidden', m === 'smudge');
  }

  renderEraserPresetsGrid() {
    const grid = document.getElementById('eraser-presets-grid');
    if (!grid) return;
    const lang = this.settings.lang || 'en';
    const defs = [
      { id: 'round', key: 'eraser_hard', svg: '<svg width="20" height="20" viewBox="0 0 24 24"><circle cx="12" cy="12" r="7" fill="currentColor"/></svg>' },
      { id: 'soft', key: 'eraser_soft', svg: '<svg width="20" height="20" viewBox="0 0 24 24"><defs><radialGradient id="eg-soft"><stop offset="0%" stop-color="currentColor" stop-opacity="1"/><stop offset="100%" stop-color="currentColor" stop-opacity="0"/></radialGradient></defs><circle cx="12" cy="12" r="9" fill="url(#eg-soft)"/></svg>' },
      { id: 'flat', key: 'eraser_flat', svg: '<svg width="20" height="20" viewBox="0 0 24 24"><rect x="4" y="9" width="16" height="6" rx="1" fill="currentColor" transform="rotate(-30 12 12)"/></svg>' },
      { id: 'charcoal', key: 'eraser_textured', svg: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><circle cx="8" cy="14" r="2.2" opacity="0.8"/><circle cx="12" cy="11" r="2.6" opacity="0.65"/><circle cx="16" cy="10" r="2" opacity="0.85"/><circle cx="15" cy="15" r="1.5" opacity="0.55"/></svg>' },
      { id: 'stroke', key: 'eraser_stroke', svg: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 17 Q12 7 20 14" stroke-dasharray="3 2.5"/><path d="M9 9l6 6M15 9l-6 6" stroke="#c95858" stroke-width="2"/></svg>' },
    ];
    grid.innerHTML = '';
    for (const d of defs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.eraserId = d.id;
      btn.className = `brush-preset-btn${this.state.eraserPreset === d.id ? ' active' : ''}`;
      const label = t(lang, d.key);
      btn.title = label;
      btn.innerHTML = `${d.svg}<span>${label}</span>`;
      btn.addEventListener('click', () => {
        this.state.eraserPreset = d.id;
        grid.querySelectorAll('.brush-preset-btn').forEach((el) => {
          el.classList.toggle('active', el.dataset.eraserId === d.id);
        });
        if (this.state.tool !== 'eraser') this.setTool('eraser');
        else this.syncBrushesPanelMode('eraser');
      });
      grid.appendChild(btn);
    }
  }

  bindGradientPanel() {
    const cfg = this.state.gradientConfig;
    const bar = document.getElementById('grad-stops-bar');
    const track = document.getElementById('grad-stops-track');
    const colInp = document.getElementById('grad-stop-color');
    const opInp = document.getElementById('grad-stop-opacity');
    const posInp = document.getElementById('grad-stop-pos');
    const delBtn = document.getElementById('btn-grad-del-stop');

    const stopToRgba = (st) => {
      const [r, g, b] = hexToRgb01(st.color || '#000000');
      const a = Math.max(0, Math.min(1, (st.opacity ?? 100) / 100));
      return `rgba(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)},${a.toFixed(3)})`;
    };
    this._gradStopToRgba = stopToRgba;

    let lastPinTap = { idx: -1, time: 0 };

    const renderGradUI = () => {
      if (!bar || !track) return;
      const sorted = [...cfg.stops].sort((a, b) => a.pos - b.pos);
      const cssStops = sorted.map((s) => `${stopToRgba(s)} ${Math.round(s.pos * 100)}%`).join(', ');
      bar.style.background = `linear-gradient(to right, ${cssStops}), repeating-conic-gradient(#333 0% 25%, #242428 0% 50%) 50% / 10px 10px`;

      track.innerHTML = '';
      cfg.stops.forEach((st, idx) => {
        const pin = document.createElement('div');
        pin.className = `grad-stop-pin${idx === cfg.activeStopIdx ? ' active' : ''}`;
        pin.style.left = `${(st.pos * 100).toFixed(1)}%`;
        pin.style.backgroundColor = st.color;
        pin.title = 'Drag to move · Double-click to edit color';
        pin.addEventListener('pointerdown', (e) => {
          e.stopPropagation();
          e.preventDefault();
          const now = Date.now();
          const isDblTap = lastPinTap.idx === idx && now - lastPinTap.time < 340;
          lastPinTap = { idx, time: now };

          cfg.activeStopIdx = idx;
          renderGradUI();

          if (isDblTap) {
            lastPinTap = { idx: -1, time: 0 };
            colInp?.click();
            return;
          }

          let moved = false;
          const startX = e.clientX;
          const onMove = (ev) => {
            if (Math.abs(ev.clientX - startX) > 3) moved = true;
            const r = track.getBoundingClientRect();
            st.pos = Math.max(0, Math.min(1, (ev.clientX - r.left) / Math.max(1, r.width)));
            renderGradUI();
          };
          const onUp = () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            if (moved) lastPinTap = { idx: -1, time: 0 };
          };
          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
        });
        track.appendChild(pin);
      });

      const active = cfg.stops[cfg.activeStopIdx] || cfg.stops[0];
      if (active) {
        if (colInp) colInp.value = active.color;
        if (opInp) opInp.value = String(Math.round(active.opacity ?? 100));
        if (posInp) posInp.value = String(Math.round((active.pos ?? 0) * 100));
      }
      if (delBtn) delBtn.disabled = cfg.stops.length <= 2;
    };
    this._renderGradientUI = renderGradUI;

    document.getElementById('grad-type-tabs')?.querySelectorAll('[data-grad-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        cfg.type = btn.dataset.gradType;
        document.getElementById('grad-type-tabs').querySelectorAll('[data-grad-type]').forEach((b) =>
          b.classList.toggle('active', b === btn)
        );
      });
    });

    document.getElementById('btn-grad-reverse')?.addEventListener('click', () => {
      cfg.stops.forEach((s) => { s.pos = 1 - s.pos; });
      renderGradUI();
    });

    bar?.addEventListener('click', (e) => {
      if (cfg.stops.length >= 6) return;
      const r = bar.getBoundingClientRect();
      const pos = Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width)));
      cfg.stops.push({ pos, color: this.state.color || '#ffffff', opacity: 100 });
      cfg.activeStopIdx = cfg.stops.length - 1;
      renderGradUI();
    });

    colInp?.addEventListener('input', () => {
      const active = cfg.stops[cfg.activeStopIdx];
      if (active) { active.color = colInp.value; renderGradUI(); }
    });
    opInp?.addEventListener('input', () => {
      const active = cfg.stops[cfg.activeStopIdx];
      if (active) { active.opacity = Math.max(0, Math.min(100, parseFloat(opInp.value) || 0)); renderGradUI(); }
    });
    posInp?.addEventListener('input', () => {
      const active = cfg.stops[cfg.activeStopIdx];
      if (active) { active.pos = Math.max(0, Math.min(1, (parseFloat(posInp.value) || 0) / 100)); renderGradUI(); }
    });
    delBtn?.addEventListener('click', () => {
      if (cfg.stops.length <= 2) return;
      cfg.stops.splice(cfg.activeStopIdx, 1);
      cfg.activeStopIdx = Math.max(0, cfg.activeStopIdx - 1);
      renderGradUI();
    });

    const lockAlphaChk = document.getElementById('grad-lock-alpha');
    if (lockAlphaChk) {
      lockAlphaChk.checked = !!cfg.lockAlpha;
      lockAlphaChk.addEventListener('change', () => {
        cfg.lockAlpha = lockAlphaChk.checked;
      });
    }

    renderGradUI();
  }

  commitGradientLayer(gp) {
    const sel = this.state.selection;
    const hasSel = !!(sel && (sel.strokeIds.size > 0 || sel.imageLayerIds.size > 0));

    // Clipped gradient (Opaque areas only): tightly wrap the selection (e.g. text letters) or active layer!
    if (gp.lockAlpha) {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      const maskImages = [];
      const maskStrokes = [];
      let inheritedAttachedId = null;

      for (const layer of this.state.layers) {
        if (layer.type === 'group') continue;
        if (hasSel) {
          if (layer.type === 'image' && sel.imageLayerIds.has(layer.id)) {
            maskImages.push(layer);
            if (layer.attachedLayerId != null) inheritedAttachedId = layer.attachedLayerId;
            const b = getImageLayerBounds(layer);
            minX = Math.min(minX, b.minX); minY = Math.min(minY, b.minY);
            maxX = Math.max(maxX, b.maxX); maxY = Math.max(maxY, b.maxY);
          } else if (layer.type === 'vector') {
            for (const s of layer.strokes || []) {
              if (sel.strokeIds.has(s.id)) {
                maskStrokes.push(s);
                const b = s._bounds || getStrokeBounds(s);
                minX = Math.min(minX, b.minX); minY = Math.min(minY, b.minY);
                maxX = Math.max(maxX, b.maxX); maxY = Math.max(maxY, b.maxY);
              }
            }
          }
        } else if (layer.id === this.state.activeLayerId || layer.attachedLayerId === this.state.activeLayerId) {
          if (layer.type === 'image') {
            maskImages.push(layer);
            const b = getImageLayerBounds(layer);
            minX = Math.min(minX, b.minX); minY = Math.min(minY, b.minY);
            maxX = Math.max(maxX, b.maxX); maxY = Math.max(maxY, b.maxY);
          } else if (layer.type === 'vector') {
            for (const s of layer.strokes || []) {
              maskStrokes.push(s);
              const b = s._bounds || getStrokeBounds(s);
              minX = Math.min(minX, b.minX); minY = Math.min(minY, b.minY);
              maxX = Math.max(maxX, b.maxX); maxY = Math.max(maxY, b.maxY);
            }
          }
        }
      }

      if (!Number.isFinite(minX) || maxX <= minX || maxY <= minY) {
        this.setStatus('No opaque area selected to clip gradient.');
        this.requestRender(false);
        return;
      }

      const cw = maxX - minX;
      const ch = maxY - minY;
      const cx = (minX + maxX) / 2;
      const cy = (minY + maxY) / 2;
      // Supersample at 2x current screen resolution (clamped to 2400px) so text/edges stay crisp
      const screenW = cw / this.state.view.scale;
      const screenH = ch / this.state.view.scale;
      const mult = Math.min(2.5, 2400 / Math.max(1, screenW, screenH));
      const outW = Math.max(16, Math.round(screenW * mult));
      const outH = Math.max(16, Math.round(screenH * mult));

      const outCanvas = document.createElement('canvas');
      outCanvas.width = outW;
      outCanvas.height = outH;
      const octx = outCanvas.getContext('2d', { alpha: true });
      octx.clearRect(0, 0, outW, outH);

      const localView = {
        ...this.state.view,
        angle: 0,
        panCenter: [cx, cy],
        screenSize: [outW, outH],
        zoomCenter: [outW / 2, outH / 2],
        scale: cw / outW,
      };
      for (const imgL of maskImages) this.renderer.drawImageLayer(octx, localView, imgL, 1);
      for (const s of maskStrokes) this.renderer.drawStrokeOnCtx(octx, localView, s, false);

      // Clip gradient strictly inside opaque pixels using source-in!
      const [gx0, gy0] = canvasToScreen(localView, gp.p0[0], gp.p0[1]);
      const [gx1, gy1] = canvasToScreen(localView, gp.p1[0], gp.p1[1]);
      let grad;
      if (gp.type === 'radial') {
        const r = Math.max(4, Math.hypot(gx1 - gx0, gy1 - gy0));
        grad = octx.createRadialGradient(gx0, gy0, 0, gx0, gy0, r);
      } else {
        grad = octx.createLinearGradient(gx0, gy0, gx1, gy1);
      }
      const sorted = [...gp.stops].sort((a, b) => a.pos - b.pos);
      for (const st of sorted) {
        grad.addColorStop(Math.max(0, Math.min(1, st.pos)), st.rgba);
      }
      octx.globalCompositeOperation = 'source-in';
      octx.fillStyle = grad;
      octx.fillRect(0, 0, outW, outH);
      octx.globalCompositeOperation = 'source-over';

      const dataUrl = outCanvas.toDataURL('image/png');
      const opacity = this.state.opacity;
      const img = new Image();
      img.onload = () => {
        this.pushHistory();
        const id = this.nextLayerId++;
        const active = this.getActiveLayer();
        const parentId = active && active.type === 'group' ? active.id : (active?.parentId ?? null);
        const layer = {
          id,
          type: 'image',
          name: 'Gradient (Clipped)',
          visible: true,
          alpha: opacity,
          locked: false,
          parentId,
          attachedLayerId: inheritedAttachedId,
          x: minX,
          y: minY,
          width: cw,
          height: ch,
          rotation: 0,
          flipX: false,
          flipY: false,
          dataUrl,
          _img: img,
        };
        this.state.layers.push(layer);
        if (inheritedAttachedId == null) {
          this.state.activeLayerId = id;
          this.state.selectedLayerIds = new Set([id]);
        }
        this.state.selection = {
          strokeIds: new Set(),
          imageLayerIds: new Set([id]),
          bounds: getImageLayerBounds(layer),
        };
        this.updateSelectionBar();
        this.renderLayersList();
        this.requestRender(true);
      };
      img.src = dataUrl;
      return;
    }

    const w = Math.max(64, Math.round(this.renderer.width));
    const h = Math.max(64, Math.round(this.renderer.height));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    const [sx0, sy0] = canvasToScreen(this.state.view, gp.p0[0], gp.p0[1]);
    const [sx1, sy1] = canvasToScreen(this.state.view, gp.p1[0], gp.p1[1]);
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
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const dataUrl = c.toDataURL('image/png');
    const [cx, cy] = screenToCanvas(this.state.view, w / 2, h / 2);
    const cw = w * this.state.view.scale;
    const ch = h * this.state.view.scale;
    const viewAngle = this.state.view.angle || 0;
    const opacity = this.state.opacity;
    const img = new Image();
    img.onload = () => {
      this.pushHistory();
      const id = this.nextLayerId++;
      const active = this.getActiveLayer();
      const parentId = active && active.type === 'group' ? active.id : (active?.parentId ?? null);
      const layer = {
        id,
        type: 'image',
        name: gp.type === 'radial' ? 'Gradient (Radial)' : 'Gradient (Linear)',
        visible: true,
        alpha: opacity,
        locked: false,
        parentId,
        x: cx - cw / 2,
        y: cy - ch / 2,
        width: cw,
        height: ch,
        rotation: viewAngle,
        flipX: false,
        flipY: false,
        dataUrl,
        _img: img,
      };
      this.state.layers.push(layer);
      this.state.activeLayerId = id;
      this.state.selectedLayerIds = new Set([id]);
      this.state.selection = {
        strokeIds: new Set(),
        imageLayerIds: new Set([id]),
        bounds: getImageLayerBounds(layer),
      };
      this.updateSelectionBar();
      this.renderLayersList();
      this.requestRender(true);
    };
    img.src = dataUrl;
  }

  renderShapesGrid() {
    const grid = document.getElementById('shapes-grid');
    const lang = this.settings.lang || 'es';
    const shapes = getAllShapes().filter((s) => s.category === this.state.shapeCategory);
    const isCustomTab = this.state.shapeCategory === 'custom';
    const newTileHtml = `
      <button type="button" class="shape-item shape-new-tile" id="btn-grid-new-shape" title="${t(lang, 'btn_create_shape_cta')}">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>
        <span class="shape-item-label">${t(lang, 'btn_new_shape_short')}</span>
      </button>`;

    if (shapes.length === 0) {
      grid.innerHTML = `<div class="shapes-empty-box">
        <div>${t(lang, 'shapes_empty')}</div>
        ${isCustomTab ? `<button type="button" id="btn-empty-new-shape" class="flat-btn primary sm">${t(lang, 'btn_create_shape_cta')}</button>` : ''}
      </div>`;
      document.getElementById('btn-empty-new-shape')?.addEventListener('click', () => this.shapeEditor.open());
      return;
    }

    const editTip = t(lang, 'tip_edit_shape');
    grid.innerHTML =
      shapes
        .map((s) => {
          const label = getShapeLabel(s, lang);
          const canEdit = Array.isArray(s.paths) && s.paths.length > 0 && !s.isFreePolygon && !s.isBezier;
          const editBtn = canEdit
            ? `<span class="shape-edit-btn" data-edit-shape-id="${s.id}" title="${editTip}"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg></span>`
            : '';
          return `
      <button class="shape-item ${this.state.shapeId === s.id ? 'active' : ''}" data-shape-id="${s.id}" title="${label}">
        ${editBtn}
        ${renderShapeSvg(s, 24)}
        <span class="shape-item-label">${label}</span>
      </button>`;
        })
        .join('') + (isCustomTab ? newTileHtml : '');

    document.getElementById('btn-grid-new-shape')?.addEventListener('click', () => this.shapeEditor.open());

    grid.querySelectorAll('.shape-edit-btn').forEach((eb) => {
      eb.addEventListener('click', (e) => {
        e.stopPropagation();
        const sh = findShapeById(eb.dataset.editShapeId);
        if (sh) this.shapeEditor.open(sh);
      });
    });

    grid.querySelectorAll('.shape-item[data-shape-id]').forEach((btn) => {
      const openEditableShape = () => {
        const sh = findShapeById(btn.dataset.shapeId);
        if (sh && Array.isArray(sh.paths) && sh.paths.length > 0 && !sh.isFreePolygon && !sh.isBezier) {
          this.shapeEditor.open(sh);
          return true;
        }
        return false;
      };
      btn.addEventListener('contextmenu', (e) => {
        if (openEditableShape()) e.preventDefault();
      });
      btn.addEventListener('dblclick', (e) => {
        if (openEditableShape()) e.preventDefault();
      });
      let lpTimer = null;
      btn.addEventListener('pointerdown', (e) => {
        if (e.pointerType !== 'touch') return;
        lpTimer = setTimeout(() => {
          lpTimer = null;
          openEditableShape();
        }, 460);
      });
      const cancelLp = () => { if (lpTimer) { clearTimeout(lpTimer); lpTimer = null; } };
      btn.addEventListener('pointerup', cancelLp);
      btn.addEventListener('pointermove', cancelLp);
      btn.addEventListener('pointercancel', cancelLp);
      btn.addEventListener('click', () => {
        this.state.shapeId = btn.dataset.shapeId;
        this.setTool('shape');
        this.renderShapesGrid();
        const sh = findShapeById(this.state.shapeId);
        const label = getShapeLabel(sh, lang);
        this.setStatus(
          sh.isFreePolygon
            ? (lang === 'en' ? 'Free polygon: click vertices, double-click or Enter to finish.' : lang === 'pt' ? 'Polígono livre: clique nos vértices, clique duplo ou Enter para fechar.' : 'Polígono libre: click por vértice, doble click o Enter para cerrar.')
            : `${label} — ${t(lang, 'hint_ctrl_ratio')}`
        );
      });
    });
  }

  // ==================== LAYERS & GROUPS ====================

  getLayerById(id) {
    return this.state.layers.find((l) => l.id === id) || null;
  }

  getActiveLayer() {
    return this.getLayerById(this.state.activeLayerId) || this.state.layers[0];
  }

  getLayerDepth(layer) {
    let depth = 0;
    let cur = layer.parentId != null ? this.getLayerById(layer.parentId) : null;
    while (cur && depth < 12) {
      depth++;
      cur = cur.parentId != null ? this.getLayerById(cur.parentId) : null;
    }
    return depth;
  }

  isLayerHiddenByCollapsedAncestor(layer) {
    let cur = layer.parentId != null ? this.getLayerById(layer.parentId) : null;
    let guard = 0;
    while (cur && guard++ < 12) {
      if (cur.collapsed) return true;
      cur = cur.parentId != null ? this.getLayerById(cur.parentId) : null;
    }
    return false;
  }

  isLayerEffectivelyVisible(layer) {
    if (!layer || !layer.visible) return false;
    if (layer.attachedLayerId != null) {
      const owner = this.getLayerById(layer.attachedLayerId);
      if (!owner || !this.isLayerEffectivelyVisible(owner)) return false;
    }
    let cur = layer.parentId != null ? this.getLayerById(layer.parentId) : null;
    let guard = 0;
    while (cur && guard++ < 12) {
      if (!cur.visible) return false;
      cur = cur.parentId != null ? this.getLayerById(cur.parentId) : null;
    }
    return true;
  }

  isLayerEffectivelyLocked(layer) {
    if (!layer) return true;
    if (layer.locked) return true;
    if (layer.attachedLayerId != null) {
      const owner = this.getLayerById(layer.attachedLayerId);
      if (owner && this.isLayerEffectivelyLocked(owner)) return true;
    }
    let cur = layer.parentId != null ? this.getLayerById(layer.parentId) : null;
    let guard = 0;
    while (cur && guard++ < 12) {
      if (cur.locked) return true;
      cur = cur.parentId != null ? this.getLayerById(cur.parentId) : null;
    }
    return false;
  }

  isLayerEffectivelyLinked(layer) {
    if (!layer) return false;
    if (layer.linked) return true;
    if (layer.attachedLayerId != null) {
      const owner = this.getLayerById(layer.attachedLayerId);
      if (owner && this.isLayerEffectivelyLinked(owner)) return true;
    }
    let cur = layer.parentId != null ? this.getLayerById(layer.parentId) : null;
    let guard = 0;
    while (cur && guard++ < 12) {
      if (cur.linked) return true;
      cur = cur.parentId != null ? this.getLayerById(cur.parentId) : null;
    }
    return false;
  }

  isDescendant(candidateId, ancestorId) {
    if (candidateId === ancestorId) return true;
    let cur = this.getLayerById(candidateId);
    let guard = 0;
    while (cur && cur.parentId != null && guard++ < 16) {
      if (cur.parentId === ancestorId) return true;
      cur = this.getLayerById(cur.parentId);
    }
    return false;
  }

  getExpandedLeafLayerIds(idSet) {
    const out = new Set();
    const visit = (id) => {
      const l = this.getLayerById(id);
      if (!l) return;
      if (l.type === 'group') {
        for (const child of this.state.layers) {
          if (child.parentId === l.id) visit(child.id);
        }
      } else {
        out.add(l.id);
        for (const att of this.state.layers) {
          if (att.attachedLayerId === l.id) out.add(att.id);
        }
      }
    };
    for (const id of idSet) visit(id);
    return out;
  }

  ensureActiveVectorLayer() {
    const cur = this.getActiveLayer();
    if (cur && cur.type === 'vector' && !this.isLayerEffectivelyLocked(cur)) return cur;
    for (let i = this.state.layers.length - 1; i >= 0; i--) {
      const l = this.state.layers[i];
      if (l.type === 'vector' && !this.isLayerEffectivelyLocked(l)) {
        this.state.activeLayerId = l.id;
        this.state.selectedLayerIds = new Set([l.id]);
        this.renderLayersList();
        return l;
      }
    }
    return this.addVectorLayer();
  }

  addGroupLayer(name = null) {
    this.pushHistory();
    const id = this.nextLayerId++;
    const active = this.getActiveLayer();
    const parentId = active && active.type === 'group' ? active.id : (active?.parentId ?? null);
    const group = {
      id,
      type: 'group',
      name: name || `Grupo ${id}`,
      visible: true,
      alpha: 1.0,
      locked: false,
      collapsed: false,
      parentId,
    };
    this.state.layers.push(group);
    this.state.activeLayerId = id;
    this.state.selectedLayerIds = new Set([id]);
    this.renderLayersList();
    this.setStatus(`Creado ${group.name}.`);
    return group;
  }

  groupSelectedLayers() {
    const ids = Array.from(this.state.selectedLayerIds).filter((id) => this.getLayerById(id));
    if (ids.length === 0) return;
    this.pushHistory();
    const groupId = this.nextLayerId++;
    const first = this.getLayerById(ids[0]);
    const group = {
      id: groupId,
      type: 'group',
      name: `Grupo ${groupId}`,
      visible: true,
      alpha: 1.0,
      locked: false,
      collapsed: false,
      parentId: first?.parentId ?? null,
    };
    this.state.layers.push(group);
    for (const id of ids) {
      const l = this.getLayerById(id);
      if (l && !this.isDescendant(groupId, l.id)) {
        l.parentId = groupId;
      }
    }
    this.state.activeLayerId = groupId;
    this.state.selectedLayerIds = new Set([groupId]);
    this.renderLayersList();
    this.requestRender(true);
    this.setStatus(`Agrupadas ${ids.length} capa(s) en ${group.name}.`);
  }

  ungroupSelectedLayers() {
    const ids = Array.from(this.state.selectedLayerIds).filter((id) => this.getLayerById(id));
    if (ids.length === 0) return;
    this.pushHistory();
    const groupsToDelete = new Set();
    for (const id of ids) {
      const l = this.getLayerById(id);
      if (!l) continue;
      if (l.type === 'group') {
        for (const child of this.state.layers) {
          if (child.parentId === l.id) child.parentId = l.parentId ?? null;
        }
        groupsToDelete.add(l.id);
      } else if (l.parentId != null) {
        const parent = this.getLayerById(l.parentId);
        l.parentId = parent ? (parent.parentId ?? null) : null;
      }
    }
    if (groupsToDelete.size > 0) {
      this.state.layers = this.state.layers.filter((l) => !groupsToDelete.has(l.id));
    }
    const remaining = this.state.layers[this.state.layers.length - 1];
    if (remaining && !this.getLayerById(this.state.activeLayerId)) {
      this.state.activeLayerId = remaining.id;
      this.state.selectedLayerIds = new Set([remaining.id]);
    }
    this.renderLayersList();
    this.requestRender(true);
    this.setStatus('Capas sacadas del grupo.');
  }

  mergeLayerDown() {
    const mergeTwoIntoLower = (upper, lower) => {
      if (!upper || !lower || upper.id === lower.id) return lower;
      // Case 1: Vector into Vector
      if (upper.type === 'vector' && lower.type === 'vector') {
        const upAlpha = upper.alpha ?? 1;
        for (const orig of upper.strokes || []) {
          const s = this.cloneStroke(orig);
          if (upAlpha < 0.999) {
            const c = s.brush.color;
            s.brush.color = [c[0] * upAlpha, c[1] * upAlpha, c[2] * upAlpha, c[3] * upAlpha];
            s.brush.alpha = (s.brush.alpha ?? 1) * upAlpha;
          }
          s.layerId = lower.id;
          lower.strokes.push(s);
        }
        for (const l of this.state.layers) {
          if (l.attachedLayerId === upper.id) {
            l.attachedLayerId = lower.id;
            l.parentId = lower.parentId ?? null;
          }
        }
        this.state.layers = this.state.layers.filter((l) => l.id !== upper.id);
        return lower;
      }
      // Case 2: Image/Text into Vector or Image -> attach non-destructively into lower layer
      if (upper.type === 'image') {
        upper.attachedLayerId = lower.id;
        upper.parentId = lower.parentId ?? null;
        for (const l of this.state.layers) {
          if (l.attachedLayerId === upper.id) {
            l.attachedLayerId = lower.id;
            l.parentId = lower.parentId ?? null;
          }
        }
        return lower;
      }
      // Case 3: Vector over Image -> attach lower image under upper vector so vectors stay native
      if (upper.type === 'vector' && lower.type === 'image') {
        lower.attachedLayerId = upper.id;
        lower.parentId = upper.parentId ?? null;
        for (const l of this.state.layers) {
          if (l.attachedLayerId === lower.id) {
            l.attachedLayerId = upper.id;
            l.parentId = upper.parentId ?? null;
          }
        }
        upper.name = lower.name;
        return upper;
      }
      return lower;
    };

    const selIds = Array.from(this.state.selectedLayerIds || []).filter((id) => this.getLayerById(id));
    const active = this.getActiveLayer();

    // Case A: Multiple layers/groups selected -> merge all selected into one layer
    if (selIds.length >= 2) {
      const leafIds = this.getExpandedLeafLayerIds(new Set(selIds));
      const leaves = this.state.layers.filter((l) => leafIds.has(l.id) && l.attachedLayerId == null && l.type !== 'group');
      if (leaves.length < 2) {
        this.setStatus('Selecciona al menos 2 capas para combinar.');
        return;
      }
      this.pushHistory();
      // Prefer lowest vector layer as merge target if available
      let target = leaves.find((l) => l.type === 'vector') || leaves[0];
      for (const l of leaves) {
        if (l.id === target.id) continue;
        target = mergeTwoIntoLower(l, target);
      }
      // Remove any selected groups that became empty
      for (const sid of selIds) {
        const g = this.getLayerById(sid);
        if (g && g.type === 'group') {
          const hasChildren = this.state.layers.some((x) => x.parentId === g.id && x.attachedLayerId == null);
          if (!hasChildren) this.state.layers = this.state.layers.filter((x) => x.id !== g.id);
        }
      }
      this.state.activeLayerId = target.id;
      this.state.selectedLayerIds = new Set([target.id]);
      this.state.selection = null;
      this.updateSelectionBar();
      this.renderLayersList();
      this.requestRender(true);
      this.setStatus(`Capas combinadas en "${target.name}".`);
      return;
    }

    if (!active) return;

    // Case B: Single Group selected -> flatten/merge group into a single layer
    if (active.type === 'group') {
      const leafIds = this.getExpandedLeafLayerIds(new Set([active.id]));
      const leaves = this.state.layers.filter((l) => leafIds.has(l.id) && l.attachedLayerId == null && l.type !== 'group');
      if (leaves.length === 0) {
        this.setStatus('El grupo está vacío.');
        return;
      }
      this.pushHistory();
      let target = leaves.find((l) => l.type === 'vector') || leaves[0];
      for (const l of leaves) {
        if (l.id === target.id) continue;
        target = mergeTwoIntoLower(l, target);
      }
      target.parentId = active.parentId ?? null;
      target.name = active.name;
      // Remove nested sub-groups & active group
      const groupsToRemove = new Set([active.id]);
      for (const l of this.state.layers) {
        if (l.type === 'group' && this.isDescendant(l.id, active.id)) groupsToRemove.add(l.id);
      }
      this.state.layers = this.state.layers.filter((l) => !groupsToRemove.has(l.id));
      this.state.activeLayerId = target.id;
      this.state.selectedLayerIds = new Set([target.id]);
      this.state.selection = null;
      this.updateSelectionBar();
      this.renderLayersList();
      this.requestRender(true);
      this.setStatus(`Grupo combinado en "${target.name}".`);
      return;
    }

    // Case C: Single layer selected -> merge down into the layer immediately below it
    const idx = this.state.layers.indexOf(active);
    let below = null;
    for (let k = idx - 1; k >= 0; k--) {
      const cand = this.state.layers[k];
      if (cand.attachedLayerId != null || cand.type === 'group') continue;
      below = cand;
      break;
    }
    if (!below) {
      this.setStatus('No hay una capa debajo para combinar.');
      return;
    }
    this.pushHistory();
    const result = mergeTwoIntoLower(active, below);
    this.state.activeLayerId = result.id;
    this.state.selectedLayerIds = new Set([result.id]);
    this.state.selection = null;
    this.updateSelectionBar();
    this.renderLayersList();
    this.requestRender(true);
    this.setStatus(`Combinado hacia abajo en "${result.name}".`);
  }

  selectSelectedLayersOnCanvas() {
    const leafIds = this.getExpandedLeafLayerIds(this.state.selectedLayerIds);
    const strokeIds = new Set();
    const imageLayerIds = new Set();

    for (const id of leafIds) {
      const layer = this.getLayerById(id);
      if (!layer || !this.isLayerEffectivelyVisible(layer) || this.isLayerEffectivelyLocked(layer)) continue;
      if (layer.type === 'image') {
        imageLayerIds.add(layer.id);
      } else if (layer.type === 'vector') {
        for (const s of layer.strokes || []) strokeIds.add(s.id);
      }
    }

    if (strokeIds.size === 0 && imageLayerIds.size === 0) {
      this.setStatus('Las capas seleccionadas están vacías, ocultas o bloqueadas.');
      return;
    }

    this.state.selection = { strokeIds, imageLayerIds, bounds: null };
    this.recomputeSelectionBounds();
    this.setTool('select-rect');
    this.requestRender(true);
    this.setStatus(`Selección multicapa activa (${leafIds.size} capa(s)).`);
  }

  addVectorLayer(name = null) {
    this.pushHistory();
    const id = this.nextLayerId++;
    const active = this.getActiveLayer();
    const parentId = active && active.type === 'group' ? active.id : (active?.parentId ?? null);
    const layer = {
      id,
      type: 'vector',
      name: name || `Capa ${id}`,
      visible: true,
      flags: LayerFlags.VISIBLE,
      alpha: 1.0,
      locked: false,
      parentId,
      strokes: [],
      effects: [],
    };
    this.state.layers.push(layer);
    this.state.activeLayerId = id;
    this.state.selectedLayerIds = new Set([id]);
    this.renderLayersList();
    this.requestRender();
    return layer;
  }

  hydrateImageLayer(layer) {
    const img = new Image();
    img.onload = () => {
      layer._img = img;
      this.requestRender();
    };
    img.src = layer.dataUrl;
    layer._img = img;
  }

  async importImageFile(file) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result;
        const img = new Image();
        img.onload = () => {
          this.pushHistory();
          const id = this.nextLayerId++;
          // Fit nicely inside current viewport (max 55% of viewport)
          const maxPxW = this.renderer.width * 0.55;
          const maxPxH = this.renderer.height * 0.55;
          const ratio = Math.min(1, maxPxW / img.naturalWidth, maxPxH / img.naturalHeight);
          const cw = img.naturalWidth * ratio * this.state.view.scale;
          const ch = img.naturalHeight * ratio * this.state.view.scale;
          const [cx, cy] = screenToCanvas(this.state.view, this.renderer.width / 2, this.renderer.height / 2);

          const active = this.getActiveLayer();
          const parentId = active && active.type === 'group' ? active.id : (active?.parentId ?? null);
          const layer = {
            id,
            type: 'image',
            name: file.name ? file.name.replace(/\.[^.]+$/, '') : `Imagen ${id}`,
            visible: true,
            alpha: 1.0,
            locked: false,
            parentId,
            x: cx - cw / 2,
            y: cy - ch / 2,
            width: cw,
            height: ch,
            rotation: 0,
            flipX: false,
            flipY: false,
            dataUrl,
            _img: img,
          };
          this.state.layers.push(layer);
          this.state.activeLayerId = id;
          this.state.selectedLayerIds = new Set([id]);
          this.state.selection = {
            strokeIds: new Set(),
            imageLayerIds: new Set([id]),
            bounds: getImageLayerBounds(layer),
          };
          this.setTool('select-rect');
          this.updateSelectionBar();
          this.renderLayersList();
          this.requestRender();
          this.setStatus(`Imagen "${layer.name}" importada como capa separada.`);
          resolve(layer);
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    });
  }

  syncAttachedLayersOrder() {
    const attached = this.state.layers.filter((l) => l.attachedLayerId != null);
    if (attached.length === 0) return;
    const byOwner = new Map();
    for (const a of attached) {
      if (!byOwner.has(a.attachedLayerId)) byOwner.set(a.attachedLayerId, []);
      byOwner.get(a.attachedLayerId).push(a);
    }
    const base = this.state.layers.filter((l) => l.attachedLayerId == null);
    const ordered = [];
    for (const l of base) {
      ordered.push(l);
      const list = byOwner.get(l.id);
      if (list) {
        for (const a of list) ordered.push(a);
        byOwner.delete(l.id);
      }
    }
    this.state.layers = ordered;
  }

  getDisplayOrderedLayers() {
    // Hierarchical top-to-bottom ordering: top-level items (reversed) with children indented right underneath their group
    const out = [];
    const byParent = new Map();
    for (const l of this.state.layers) {
      if (l.attachedLayerId != null) continue;
      const pid = l.parentId != null && this.getLayerById(l.parentId) ? l.parentId : null;
      if (!byParent.has(pid)) byParent.set(pid, []);
      byParent.get(pid).push(l);
    }
    const visit = (pid, depth) => {
      const list = byParent.get(pid) || [];
      for (let i = list.length - 1; i >= 0; i--) {
        const l = list[i];
        out.push({ layer: l, depth });
        if (l.type === 'group' && !l.collapsed) {
          visit(l.id, depth + 1);
        }
      }
    };
    visit(null, 0);
    return out;
  }

  renderLayersList() {
    this.syncAttachedLayersOrder();
    const list = document.getElementById('layers-list');
    const displayRows = this.getDisplayOrderedLayers();
    list.innerHTML = '';

    displayRows.forEach(({ layer, depth }, dispIdx) => {
      const idx = this.state.layers.indexOf(layer);
      const isSelected = this.state.selectedLayerIds.has(layer.id);
      const isActive = layer.id === this.state.activeLayerId;

      const row = document.createElement('div');
      row.className = `layer-row${layer.type === 'group' ? ' group-row' : ''}${isSelected ? ' multi-selected' : ''}${isActive ? ' active' : ''}`;
      row.style.marginLeft = `${depth * 14}px`;
      row.draggable = true;

      row.addEventListener('dragstart', (e) => {
        if (e.target.closest('input, button')) {
          e.preventDefault();
          return;
        }
        e.dataTransfer.setData('text/milliton-layer-id', String(layer.id));
      });
      row.addEventListener('dragover', (e) => {
        if (e.dataTransfer.types.includes('text/milliton-layer-id')) {
          e.preventDefault();
          row.classList.add('drag-over');
        }
      });
      row.addEventListener('dragleave', () => row.classList.remove('drag-over'));
      row.addEventListener('drop', (e) => {
        row.classList.remove('drag-over');
        const draggedId = parseInt(e.dataTransfer.getData('text/milliton-layer-id'), 10);
        if (!draggedId || draggedId === layer.id || this.isDescendant(layer.id, draggedId)) return;
        e.preventDefault();
        e.stopPropagation();
        const dragged = this.getLayerById(draggedId);
        if (!dragged) return;
        this.pushHistory();
        if (layer.type === 'group') {
          dragged.parentId = layer.id;
          layer.collapsed = false;
        } else {
          dragged.parentId = layer.parentId ?? null;
          const fromIdx = this.state.layers.indexOf(dragged);
          const toIdx = this.state.layers.indexOf(layer);
          if (fromIdx >= 0 && toIdx >= 0) {
            this.state.layers.splice(fromIdx, 1);
            this.state.layers.splice(toIdx, 0, dragged);
          }
        }
        this.renderLayersList();
        this.requestRender(true);
      });

      row.addEventListener('click', (e) => {
        if (e.target.closest('button') || e.target.closest('input')) return;
        if (e.ctrlKey || e.metaKey) {
          if (this.state.selectedLayerIds.has(layer.id) && this.state.selectedLayerIds.size > 1) {
            this.state.selectedLayerIds.delete(layer.id);
          } else {
            this.state.selectedLayerIds.add(layer.id);
            this.state.activeLayerId = layer.id;
          }
        } else if (e.shiftKey) {
          const anchorIdx = displayRows.findIndex((r) => r.layer.id === this.state.activeLayerId);
          if (anchorIdx >= 0) {
            const a = Math.min(anchorIdx, dispIdx);
            const b = Math.max(anchorIdx, dispIdx);
            for (let i = a; i <= b; i++) this.state.selectedLayerIds.add(displayRows[i].layer.id);
          } else {
            this.state.selectedLayerIds = new Set([layer.id]);
          }
          this.state.activeLayerId = layer.id;
        } else {
          this.state.activeLayerId = layer.id;
          this.state.selectedLayerIds = new Set([layer.id]);
          if (layer.type === 'image') {
            this.state.selection = {
              strokeIds: new Set(),
              imageLayerIds: new Set([layer.id]),
              bounds: getImageLayerBounds(layer),
            };
            this.updateSelectionBar();
          }
        }
        this.renderLayersList();
        this.requestRender();
      });

      const top = document.createElement('div');
      top.className = 'layer-top';

      if (layer.type === 'group') {
        const chevBtn = document.createElement('button');
        chevBtn.className = 'icon-btn';
        chevBtn.innerHTML = layer.collapsed ? SVG_ICONS.chevRight : SVG_ICONS.chevDown;
        chevBtn.title = layer.collapsed ? 'Expandir grupo' : 'Contraer grupo';
        chevBtn.addEventListener('click', () => {
          layer.collapsed = !layer.collapsed;
          this.renderLayersList();
        });
        top.append(chevBtn);
      }

      const eyeBtn = document.createElement('button');
      eyeBtn.className = `icon-btn ${layer.visible ? 'active-flag' : ''}`;
      eyeBtn.innerHTML = layer.visible ? SVG_ICONS.eyeOn : SVG_ICONS.eyeOff;
      eyeBtn.title = 'Mostrar / Ocultar';
      eyeBtn.addEventListener('click', () => {
        layer.visible = !layer.visible;
        layer.flags = layer.visible ? LayerFlags.VISIBLE : 0;
        this.renderLayersList();
        this.requestRender(true);
      });

      const badge = document.createElement('span');
      badge.className = 'layer-tag';
      if (layer.type === 'group') {
        badge.innerHTML = SVG_ICONS.folder;
        badge.style.border = 'none';
      } else {
        badge.textContent = layer.type === 'image' ? 'IMG' : 'VEC';
      }

      const nameEl = document.createElement('span');
      nameEl.className = 'layer-name';
      nameEl.textContent = layer.name;
      nameEl.title = 'Doble click para renombrar · Ctrl/Shift+Click para selección múltiple';
      nameEl.addEventListener('dblclick', () => {
        const next = prompt('Nuevo nombre:', layer.name);
        if (next && next.trim()) {
          layer.name = next.trim();
          this.renderLayersList();
        }
      });

      const linkBtn = document.createElement('button');
      linkBtn.className = `icon-btn ${layer.linked ? 'active-flag' : ''}`;
      linkBtn.innerHTML = SVG_ICONS.link;
      linkBtn.title = t('tip_link_layer');
      linkBtn.addEventListener('click', () => {
        layer.linked = !layer.linked;
        this.renderLayersList();
      });

      const lockBtn = document.createElement('button');
      lockBtn.className = `icon-btn ${layer.locked ? 'active-flag' : ''}`;
      lockBtn.innerHTML = layer.locked ? SVG_ICONS.lockOn : SVG_ICONS.lockOff;
      lockBtn.title = 'Bloquear / Desbloquear';
      lockBtn.addEventListener('click', () => {
        layer.locked = !layer.locked;
        this.renderLayersList();
      });

      let nextTopIdx = -1;
      for (let k = idx + 1; k < this.state.layers.length; k++) {
        if (this.state.layers[k].attachedLayerId == null) { nextTopIdx = k; break; }
      }
      let prevTopIdx = -1;
      for (let k = idx - 1; k >= 0; k--) {
        if (this.state.layers[k].attachedLayerId == null) { prevTopIdx = k; break; }
      }

      const upBtn = document.createElement('button');
      upBtn.className = 'icon-btn';
      upBtn.innerHTML = SVG_ICONS.up;
      upBtn.title = 'Subir';
      upBtn.disabled = nextTopIdx < 0;
      upBtn.addEventListener('click', () => {
        if (nextTopIdx >= 0) {
          this.pushHistory();
          [this.state.layers[idx], this.state.layers[nextTopIdx]] = [this.state.layers[nextTopIdx], this.state.layers[idx]];
          this.renderLayersList();
          this.requestRender(true);
        }
      });

      const downBtn = document.createElement('button');
      downBtn.className = 'icon-btn';
      downBtn.innerHTML = SVG_ICONS.down;
      downBtn.title = 'Bajar';
      downBtn.disabled = prevTopIdx < 0;
      downBtn.addEventListener('click', () => {
        if (prevTopIdx >= 0) {
          this.pushHistory();
          [this.state.layers[idx], this.state.layers[prevTopIdx]] = [this.state.layers[prevTopIdx], this.state.layers[idx]];
          this.renderLayersList();
          this.requestRender(true);
        }
      });

      const delBtn = document.createElement('button');
      delBtn.className = 'icon-btn danger';
      delBtn.innerHTML = SVG_ICONS.close;
      delBtn.title = 'Eliminar';
      delBtn.addEventListener('click', () => {
        const nonGroups = this.state.layers.filter((x) => x.type !== 'group' && x.attachedLayerId == null);
        if (layer.type !== 'group' && nonGroups.length <= 1) {
          alert('Debe existir al menos una capa.');
          return;
        }
        this.pushHistory();
        if (layer.type === 'group') {
          for (const child of this.state.layers) {
            if (child.parentId === layer.id) child.parentId = layer.parentId ?? null;
          }
        }
        const removedIds = new Set([layer.id]);
        for (const l of this.state.layers) {
          if (l.attachedLayerId === layer.id) removedIds.add(l.id);
        }
        this.state.layers = this.state.layers.filter((l) => !removedIds.has(l.id));
        this.state.selectedLayerIds.delete(layer.id);
        if (this.state.activeLayerId === layer.id) {
          const visibleLayers = this.state.layers.filter((l) => l.attachedLayerId == null);
          const next = visibleLayers[Math.max(0, visibleLayers.length - 1)];
          this.state.activeLayerId = next ? next.id : 1;
          if (next) this.state.selectedLayerIds.add(next.id);
        }
        if (this.state.selection?.imageLayerIds) {
          let changed = false;
          for (const rid of removedIds) {
            if (this.state.selection.imageLayerIds.delete(rid)) changed = true;
          }
          if (changed) this.recomputeSelectionBounds();
        }
        this.renderLayersList();
        this.requestRender(true);
      });

      top.append(eyeBtn, badge, nameEl, linkBtn, lockBtn, upBtn, downBtn, delBtn);

      const bottom = document.createElement('div');
      bottom.className = 'layer-bottom';
      const opLabel = document.createElement('span');
      opLabel.className = 'layer-op-val';
      opLabel.textContent = `${Math.round((layer.alpha ?? 1) * 100)}%`;

      const opSlider = document.createElement('input');
      opSlider.type = 'range';
      opSlider.min = '0';
      opSlider.max = '100';
      opSlider.value = String(Math.round((layer.alpha ?? 1) * 100));
      opSlider.draggable = false;
      opSlider.addEventListener('pointerdown', (e) => {
        row.draggable = false;
        e.stopPropagation();
        const restore = () => {
          row.draggable = true;
          window.removeEventListener('pointerup', restore);
          window.removeEventListener('pointercancel', restore);
        };
        window.addEventListener('pointerup', restore);
        window.addEventListener('pointercancel', restore);
      });
      opSlider.addEventListener('dragstart', (e) => {
        e.preventDefault();
        e.stopPropagation();
      });
      opSlider.addEventListener('input', () => {
        layer.alpha = parseInt(opSlider.value, 10) / 100;
        opLabel.textContent = `${opSlider.value}%`;
        this.requestRender(true);
      });

      bottom.append(opLabel, opSlider);
      row.append(top, bottom);
      list.appendChild(row);
    });
  }

  // ==================== VIEWPORT CONTROLS ====================

  cycleGrid() {
    const lbl = document.getElementById('lbl-grid');
    const lang = this.settings.lang || 'es';
    if (!this.state.gridEnabled) {
      this.state.gridEnabled = true;
      this.state.gridType = 'square';
      if (lbl) lbl.textContent = t(lang, 'grid_square');
    } else if (this.state.gridType === 'square') {
      this.state.gridType = 'hex';
      if (lbl) lbl.textContent = t(lang, 'grid_hex');
    } else {
      this.state.gridEnabled = false;
      if (lbl) lbl.textContent = t(lang, 'grid_off');
    }
    this.requestRender(true);
  }

  findRandomDrawing() {
    const byId = new Map(this.state.layers.map((l) => [l.id, l]));
    const isLayerVisible = (layer) => {
      if (layer.visible === false) return false;
      let cur = layer.attachedLayerId != null ? byId.get(layer.attachedLayerId) : (layer.parentId != null ? byId.get(layer.parentId) : null);
      let guard = 0;
      while (cur && guard++ < 16) {
        if (cur.visible === false) return false;
        cur = cur.attachedLayerId != null ? byId.get(cur.attachedLayerId) : (cur.parentId != null ? byId.get(cur.parentId) : null);
      }
      return true;
    };

    const candidates = [];
    for (const layer of this.state.layers) {
      if (layer.type === 'group' || !isLayerVisible(layer)) continue;
      if (layer.type === 'image') {
        if (layer.width > 0 && layer.height > 0) {
          candidates.push({
            key: `img_${layer.id}`,
            layerName: layer.name || 'Image',
            bounds: getImageLayerBounds(layer),
            minRadius: Math.max(layer.width, layer.height) * 0.2,
          });
        }
      } else if (layer.type === 'vector') {
        for (const s of layer.strokes || []) {
          if ((s.flags & StrokeFlag.ERASER) !== 0 || !s.points || s.points.length === 0) continue;
          if (!s._bounds) s._bounds = getStrokeBounds(s);
          candidates.push({
            key: `str_${s.id}`,
            layerName: layer.name || 'Layer',
            bounds: s._bounds,
            minRadius: s.brush?.radius || MILTON_DEFAULT_SCALE * 4,
          });
        }
      }
    }

    if (candidates.length === 0) {
      this.resetView();
      this.setStatus('Canvas is empty — centered at (0, 0).');
      return;
    }

    let pick = candidates[Math.floor(Math.random() * candidates.length)];
    if (candidates.length > 1 && pick.key === this._lastFoundKey) {
      pick = candidates[(candidates.indexOf(pick) + 1 + Math.floor(Math.random() * (candidates.length - 1))) % candidates.length];
    }
    this._lastFoundKey = pick.key;

    const b = pick.bounds;
    const cx = (b.minX + b.maxX) * 0.5;
    const cy = (b.minY + b.maxY) * 0.5;
    const bw = Math.max(pick.minRadius * 2, b.maxX - b.minX);
    const bh = Math.max(pick.minRadius * 2, b.maxY - b.minY);
    const vw = Math.max(200, this.renderer.width * 0.55);
    const vh = Math.max(200, this.renderer.height * 0.55);
    const desiredScale = Math.max(bw / vw, bh / vh);

    const minBound = this.state.zoomUnlocked ? 0.05 : 4;
    const maxBound = this.state.zoomUnlocked ? 1e10 : (1 << 23);
    this.state.view.panCenter = [cx, cy];
    this.state.view.scale = Math.max(minBound, Math.min(maxBound, desiredScale));
    this.updateViewStatus();
    this.requestRender(true);
    this.setStatus(`Found: "${pick.layerName}" (${candidates.length} items)`);
  }

  resetView() {
    this.state.view.scale = MILTON_DEFAULT_SCALE;
    this.state.view.panCenter = [0, 0];
    this.state.view.angle = 0;
    this.updateViewStatus();
    this.requestRender();
  }

  clampScaleWithPrompt(desiredScale) {
    const SAFE_MIN = 4;        // 25,600%
    const SAFE_MAX = 1 << 23;  // ~0.012%
    const UNLOCKED_MIN = 0.05; // ~2,000,000%
    const UNLOCKED_MAX = 1e10; // extreme zoom-out

    if (this.state.zoomUnlocked) {
      return Math.max(UNLOCKED_MIN, Math.min(UNLOCKED_MAX, desiredScale));
    }
    if (desiredScale < SAFE_MIN || desiredScale > SAFE_MAX) {
      document.getElementById('zoom-unlock-toast')?.classList.remove('hidden');
      return Math.max(SAFE_MIN, Math.min(SAFE_MAX, desiredScale));
    }
    return desiredScale;
  }

  zoomAtScreenPoint(sx, sy, factor) {
    const view = this.state.view;
    const [beforeX, beforeY] = screenToCanvas(view, sx, sy);
    const nextScale = this.clampScaleWithPrompt(view.scale * factor);
    view.scale = nextScale;
    const [afterX, afterY] = screenToCanvas(view, sx, sy);
    view.panCenter[0] += beforeX - afterX;
    view.panCenter[1] += beforeY - afterY;
    this.updateViewStatus();
    this.requestRender();
  }

  updateViewStatus() {
    const rawPct = (MILTON_DEFAULT_SCALE / this.state.view.scale) * 100;
    let pctStr;
    if (rawPct >= 100000) pctStr = `${Math.round(rawPct / 1000)}k%`;
    else if (rawPct >= 10) pctStr = `${Math.round(rawPct)}%`;
    else if (rawPct >= 0.1) pctStr = `${rawPct.toFixed(1)}%`;
    else pctStr = `${rawPct.toFixed(3)}%`;
    let deg = Math.round(((this.state.view.angle * 180) / Math.PI) % 360);
    if (deg < 0) deg += 360;
    if (deg === 360) deg = 0;
    document.getElementById('status-zoom').textContent = pctStr;
    const rotBtn = document.getElementById('btn-canvas-rot-reset');
    if (rotBtn) rotBtn.textContent = `${deg}°`;
    this.saveCameraStateSync();
  }

  // ==================== CANVAS POINTER INTERACTIONS ====================

  getScreenPos(e) {
    const rect = this.canvasEl.getBoundingClientRect();
    return [e.clientX - rect.left, e.clientY - rect.top];
  }

  bindCanvasEvents() {
    this.canvasEl.addEventListener('pointerdown', (e) => this.onPointerDown(e));
    this.canvasEl.addEventListener('pointermove', (e) => this.onPointerMove(e));
    window.addEventListener('pointerup', (e) => this.onPointerUp(e));
    window.addEventListener('pointercancel', (e) => this.onPointerUp(e));
    this.canvasEl.addEventListener('dblclick', (e) => {
      if (this.state.tool === 'shape' && findShapeById(this.state.shapeId).isFreePolygon) {
        this.finishFreePolygon();
        return;
      }
      // QoL: Double-click any text object while using Pointer tool -> open Text panel focused for immediate editing!
      if (this.state.tool === 'pointer') {
        const [sx, sy] = this.getScreenPos(e);
        const [cx, cy] = screenToCanvas(this.state.view, sx, sy);
        const hitText = this.findTextLayerAt(cx, cy);
        if (hitText && this._loadTextLayerIntoPanel) {
          this.state.selection = {
            strokeIds: new Set(),
            imageLayerIds: new Set([hitText.id]),
            bounds: getImageLayerBounds(hitText),
          };
          this._loadTextLayerIntoPanel(hitText);
          this.updateSelectionBar();
          this.requestRender(false);
          const tp = document.getElementById('panel-text');
          if (this.isMobileViewport && this.isMobileViewport()) {
            this.openMobilePanel?.('panel-text');
          } else {
            tp?.classList.remove('hidden', 'collapsed');
            if (tp) this.panelManager.bringToFront(tp);
          }
          setTimeout(() => document.getElementById('text-input')?.focus(), 40);
        }
      }
    });
    this.canvasEl.addEventListener('contextmenu', (e) => e.preventDefault());

    this.canvasEl.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const [sx, sy] = this.getScreenPos(e);
        if (this.pointerMode === 'bezier' && this.state.bezierState) {
      const bz = this.state.bezierState;
      if (bz.stage === 0) {
        let tx = cx, ty = cy;
        if (e.ctrlKey || this.state.mobLockShapeRatio) {
          const dx = cx - bz.p0[0], dy = cy - bz.p0[1];
          const len = Math.hypot(dx, dy);
          const ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 12)) * (Math.PI / 12);
          tx = bz.p0[0] + Math.cos(ang) * len;
          ty = bz.p0[1] + Math.sin(ang) * len;
        }
        bz.p3 = [tx, ty];
        bz.c1 = [bz.p0[0] + (tx - bz.p0[0]) / 3, bz.p0[1] + (ty - bz.p0[1]) / 3];
        bz.c2 = [bz.p0[0] + ((tx - bz.p0[0]) * 2) / 3, bz.p0[1] + ((ty - bz.p0[1]) * 2) / 3];
      } else if (bz.stage === 1) {
        bz.c1 = [cx, cy];
        bz.c2 = [cx, cy];
      } else if (bz.stage === 2) {
        bz.c2 = [cx, cy];
      }
      this.updateBezierPreview();
      return;
    }

    if (this.pointerMode === 'shape' && this.dragOriginCanvas) {
          // Rotate active shape live while dragging it!
          const step = e.deltaY > 0 ? 15 : -15;
          let next = Math.round(this.state.shapeAngleDeg + step) % 360;
          if (next < 0) next += 360;
          this.state.shapeAngleDeg = next;
          const inp = document.getElementById('shape-angle');
          if (inp) inp.value = String(next);
          if (this.state.hoverCanvasPos) {
            this.updateShapePreview(this.state.hoverCanvasPos[0], this.state.hoverCanvasPos[1], e.ctrlKey || e.shiftKey);
          }
          return;
        }
        if (e.altKey) {
          if (this.isAltOpacitySizing) {
            this.isAltOpacitySizing = false;
            this.state.isAltOpacity = false;
            this.state.altAnchorPos = null;
          }
          this.state.view.angle += (e.deltaY > 0 ? 1 : -1) * (Math.PI / 36);
          this.updateViewStatus();
          this.requestRender(true);
        } else {
          const factor = e.deltaY > 0 ? 1.14 : 1 / 1.14;
          this.zoomAtScreenPoint(sx, sy, factor);
        }
      },
      { passive: false }
    );
  }

  makeBrush(isEraser = false, colorHex = null) {
    const hex = colorHex || (this._useSecondaryDrawColor ? this.state.secondaryColor : this.state.color);
    const rgb = hexToRgb01(hex || '#1e293b');
    const sz = isEraser ? this.state.eraserSize : this.state.brushSize;
    const a = isEraser ? 1.0 : this.state.opacity;
    return {
      radius: Math.max(1, Math.round(sz * this.state.view.scale)),
      // Premultiplied RGBA to match original Milton .mlt specification
      color: [rgb[0] * a, rgb[1] * a, rgb[2] * a, a],
      alpha: a,
      pressureOpacityMin: 0.0,
      hardness: 10.0,
    };
  }

  onPointerDown(e) {
    const [sx, sy] = this.getScreenPos(e);
    const [cx, cy] = screenToCanvas(this.state.view, sx, sy);
    try { this.canvasEl.setPointerCapture(e.pointerId); } catch {}

    // Two-finger pinch-to-zoom & pan + Procreate-style 2-finger tap Undo / 3-finger tap Redo on touchscreens!
    if (e.pointerType === 'touch') {
      this.activeTouches.set(e.pointerId, [sx, sy]);
      if (this.activeTouches.size === 1) {
        this._touchGesture = { maxFingers: 1, startTime: Date.now(), startPts: new Map([[e.pointerId, [sx, sy]]]), moved: false };
      } else if (this._touchGesture) {
        this._touchGesture.maxFingers = Math.max(this._touchGesture.maxFingers, this.activeTouches.size);
        this._touchGesture.startPts.set(e.pointerId, [sx, sy]);
      }
      if (this.activeTouches.size === 2) {
        // Cancel any in-progress single-finger draw/marquee
        this.state.workingStroke = null;
        this.state.previewStrokes = [];
        this.state.gradientPreview = null;
        this.state.marquee = null;
        const pts = Array.from(this.activeTouches.values());
        this.pointerMode = 'pinch';
        this.pinchCtx = {
          startDist: Math.max(10, Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1])),
          startMid: [(pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2],
          startScale: this.state.view.scale,
          startPan: [...this.state.view.panCenter],
        };
        this.requestRender(false);
        return;
      }
      if (this.activeTouches.size > 2) return;
    }

    // Middle mouse or Space or Pan tool -> Pan
    if (e.button === 1 || this.isSpaceDown || this.state.tool === 'pan') {
      this.pointerMode = 'pan';
      this.dragOriginScreen = [sx, sy];
      this.panStartCenter = [...this.state.view.panCenter];
      this.canvasEl.style.cursor = 'grabbing';
      return;
    }

    // Alt + Drag -> Rotate Canvas (Milton Action_TRANSFORM); cancel Alt opacity sizing if user clicks to rotate
    if (e.altKey) {
      if (this.isAltOpacitySizing) {
        this.isAltOpacitySizing = false;
        this.state.isAltOpacity = false;
        this.state.altAnchorPos = null;
      }
      this.pointerMode = 'rotate';
      this.dragOriginScreen = [sx, sy];
      this.rotateStartAngle = this.state.view.angle;
      return;
    }

    // Ctrl + Drag (when in brush/eraser) -> Milton Action_DRAG_ZOOM
    if (e.ctrlKey && (this.state.tool === 'brush' || this.state.tool === 'eraser')) {
      this.pointerMode = 'drag-zoom';
      this.dragOriginScreen = [sx, sy];
      this.dragZoomStartScale = this.state.view.scale;
      return;
    }

    // Ignore clicks while Shift-resizing brush
    if (this.isShiftBrushSizing) return;

    const isRightClick = e.button === 2;
    if (e.button !== 0 && !isRightClick) return;
    if (
      isRightClick &&
      !['brush', 'ruler', 'symmetry', 'shape', 'battlegrid', 'bucket', 'eyedropper'].includes(this.state.tool)
    ) {
      return;
    }
    this._useSecondaryDrawColor = isRightClick;

    // Pointer tool (V): if selection exists -> transform handles or drag inside to move (click to cycle);
    // otherwise (no selection or clicked outside) -> drag pans the canvas, click picks/selects layer!
    if (this.state.tool === 'pointer') {
      if (this.state.selection && this.state.selection.bounds) {
        if (this.state.selection.distortQuad) {
          const dHandles = this.renderer.getDistortHandlesScreen(this.state.view, this.state.selection.distortQuad);
          const hitD = dHandles.find((h) => Math.hypot(h.sx - sx, h.sy - sy) <= 11);
          if (hitD) {
            this.beginDistortCorner(hitD.index, cx, cy);
            return;
          }
          if (pointInPolygon(cx, cy, this.state.selection.distortQuad)) {
            this.pointerMode = 'pointer-pending';
            this._pointerPending = { sx, sy, cx, cy };
            return;
          }
        } else {
          const handles = this.renderer.getSelectionHandlesScreen(this.state.view, this.state.selection.bounds);
          const hitHandle = handles.find((h) => Math.hypot(h.sx - sx, h.sy - sy) <= 11);
          if (hitHandle) {
            const cornerMap = { nw: 0, ne: 1, se: 2, sw: 3 };
            if (e.shiftKey && cornerMap[hitHandle.id] !== undefined && this.state.selection.strokeIds.size > 0) {
              this.enterDistortMode();
              this.beginDistortCorner(cornerMap[hitHandle.id], cx, cy);
              return;
            }
            this.beginTransform(hitHandle.id, cx, cy);
            return;
          }
          const b = this.state.selection.bounds;
          if (cx >= b.minX && cx <= b.maxX && cy >= b.minY && cy <= b.maxY) {
            this.pointerMode = 'pointer-pending';
            this._pointerPending = { sx, sy, cx, cy };
            return;
          }
        }
      }
      // No selection (or clicked outside selection): dragging pans the canvas; clicking picks layer
      this.pointerMode = 'pointer-pan-or-pick';
      this._pointerPending = { sx, sy, cx, cy };
      this.dragOriginScreen = [sx, sy];
      this.panStartCenter = [...this.state.view.panCenter];
      return;
    }

    // Gradient tool (J): Illustrator-style live drag gradient
    if (this.state.tool === 'gradient') {
      this.pointerMode = 'gradient';
      const cfg = this.state.gradientConfig;
      const lockAlphaEl = document.getElementById('grad-lock-alpha');
      const lockAlpha = lockAlphaEl ? lockAlphaEl.checked : !!cfg.lockAlpha;
      this.state.gradientPreview = {
        type: cfg.type,
        lockAlpha,
        p0: [cx, cy],
        p1: [cx, cy],
        opacity: this.state.opacity,
        stops: cfg.stops.map((s) => ({ ...s, rgba: this._gradStopToRgba ? this._gradStopToRgba(s) : s.color })),
      };
      this.requestRender(false);
      return;
    }

    // Bucket fill (F) — left-click uses primary color, right-click uses secondary color
    if (this.state.tool === 'bucket') {
      const fillHex = isRightClick ? this.state.secondaryColor : this.state.color;
      this._useSecondaryDrawColor = false;
      this.bucketFillAt(sx, sy, fillHex);
      return;
    }

    // Eyedropper — left-click sets primary color, right-click sets secondary color
    if (this.state.tool === 'eyedropper') {
      const px = Math.floor(sx * this.renderer.dpr);
      const py = Math.floor(sy * this.renderer.dpr);
      const data = this.renderer.ctx.getImageData(px, py, 1, 1).data;
      const hex = rgb01ToHex([data[0] / 255, data[1] / 255, data[2] / 255]);
      if (isRightClick) {
        this.state.secondaryColor = hex;
        const secEl = document.getElementById('color-secondary-input');
        if (secEl) secEl.value = hex;
      } else {
        this.state.color = hex;
        document.getElementById('color-input').value = hex;
        this.syncQuickSliders();
      }
      this._useSecondaryDrawColor = false;
      this.pushRecentColor(hex);
      this.setTool('brush');
      this.setStatus(`Color tomado: ${hex}`);
      return;
    }

    // Check Ruler / Symmetry guide handles before drawing
    if (this.state.ruler.active) {
      const [rsx, rsy] = canvasToScreen(this.state.view, this.state.ruler.cx, this.state.ruler.cy);
      const sa = this.state.ruler.angle - this.state.view.angle;
      const rotX = rsx + Math.cos(sa) * 110;
      const rotY = rsy + Math.sin(sa) * 110;
      if (Math.hypot(sx - rsx, sy - rsy) <= 13) {
        this.pointerMode = 'ruler-move';
        return;
      }
      if (Math.hypot(sx - rotX, sy - rotY) <= 13) {
        this.pointerMode = 'ruler-rotate';
        return;
      }
    }
    if (this.state.symmetry.active) {
      const [ssx, ssy] = canvasToScreen(this.state.view, this.state.symmetry.cx, this.state.symmetry.cy);
      if (Math.hypot(sx - ssx, sy - ssy) <= 13) {
        this.pointerMode = 'sym-move';
        return;
      }
    }

    // Blur / Smudge tool (D): live feathered Gaussian blur + directional smear committed as attached layer
    if (this.state.tool === 'smudge') {
      this.startSmudgeStroke(sx, sy);
      return;
    }

    // Vector Stroke Eraser (eraserPreset === 'stroke'): erases whole touched vector strokes cleanly!
    if (this.state.tool === 'eraser' && this.state.eraserPreset === 'stroke') {
      this.pointerMode = 'stroke-erase';
      this._strokeErasePushed = false;
      this.eraseVectorStrokesAt(cx, cy);
      return;
    }

    // Brush / Eraser / Ruler / Symmetry drawing
    if (
      this.state.tool === 'brush' ||
      this.state.tool === 'eraser' ||
      this.state.tool === 'ruler' ||
      this.state.tool === 'symmetry'
    ) {
      const isEraser = this.state.tool === 'eraser';
      const activeBefore = this.getActiveLayer();
      const eraserOnlyImage = isEraser && activeBefore && activeBefore.type === 'image' && !this.isLayerEffectivelyLocked(activeBefore);
      const layer = eraserOnlyImage ? activeBefore : this.ensureActiveVectorLayer();
      const pressure = this.state.usePressure && e.pointerType === 'pen' ? Math.max(0.1, e.pressure || 0.5) : 1.0;
      this.pointerMode = 'draw';
      const startPt = this.state.ruler.active ? this.projectOntoRuler(cx, cy, true) : [cx, cy];
      this.smoothPos = [...startPt];
      const brush = this.makeBrush(isEraser);
      this._liveImageErases = isEraser ? new Map() : null;
      this._eraserHistoryPushed = false;
      this._eraserTargetLayerId = activeBefore ? (activeBefore.attachedLayerId ?? activeBefore.id) : layer.id;
      this.state.workingStroke = {
        id: this.nextStrokeId++,
        brush,
        brushPreset: isEraser ? this.state.eraserPreset : this.state.brushPreset,
        strength: this.state.toolStrength ?? 0.7,
        flags: isEraser ? StrokeFlag.ERASER : 0,
        points: [startPt],
        pressures: [pressure],
        layerId: layer.id,
        _imageOnly: eraserOnlyImage,
      };
      if (isEraser) {
        this.eraseImageLayersSegment(startPt, startPt, brush.radius * pressure, this.state.eraserPreset);
      }
      this.updateSymmetryPreview();
      this.requestRender(isEraser && this._liveImageErases && this._liveImageErases.size > 0);
      return;
    }

    // Allow grabbing active selection handles (rotate, scale, distort, move) even while in shape/battlegrid tools!
    if (
      this.state.selection &&
      this.state.selection.bounds &&
      (this.state.tool === 'select-rect' ||
        this.state.tool === 'select-lasso' ||
        this.state.tool === 'select-crop' ||
        this.state.tool === 'shape' ||
        this.state.tool === 'battlegrid' ||
        this.state.tool === 'text')
    ) {
      if (this.state.selection.distortQuad) {
        const dHandles = this.renderer.getDistortHandlesScreen(this.state.view, this.state.selection.distortQuad);
        const hitD = dHandles.find((h) => Math.hypot(h.sx - sx, h.sy - sy) <= 11);
        if (hitD) {
          this.beginDistortCorner(hitD.index, cx, cy);
          return;
        }
        if (pointInPolygon(cx, cy, this.state.selection.distortQuad)) {
          this.beginTransform('move', cx, cy);
          return;
        }
      } else {
        const handles = this.renderer.getSelectionHandlesScreen(this.state.view, this.state.selection.bounds);
        const hitHandle = handles.find((h) => Math.hypot(h.sx - sx, h.sy - sy) <= 11);
        if (hitHandle) {
          // Shift + corner handle -> Photoshop Free Distort!
          const cornerMap = { nw: 0, ne: 1, se: 2, sw: 3 };
          if (e.shiftKey && cornerMap[hitHandle.id] !== undefined && this.state.selection.strokeIds.size > 0) {
            this.enterDistortMode();
            this.beginDistortCorner(cornerMap[hitHandle.id], cx, cy);
            return;
          }
          this.beginTransform(hitHandle.id, cx, cy);
          return;
        }
        const b = this.state.selection.bounds;
        if (cx >= b.minX && cx <= b.maxX && cy >= b.minY && cy <= b.maxY) {
          this.beginTransform('move', cx, cy);
          return;
        }
      }
      // Clicked outside active selection while in shape/battlegrid/text -> deselect and start new
      if (this.state.tool === 'shape' || this.state.tool === 'battlegrid' || this.state.tool === 'text') {
        this.state.selection = null;
        this.updateSelectionBar();
        this.requestRender(true);
      }
    }

    // Text tool (T): click an existing text object to edit/transform it, or click empty space to place new live text
    if (this.state.tool === 'text') {
      // Check if clicking an existing editable text layer (topmost first)
      for (let i = this.state.layers.length - 1; i >= 0; i--) {
        const l = this.state.layers[i];
        if (l.type === 'image' && l.textMeta && this.isLayerEffectivelyVisible(l) && !this.isLayerEffectivelyLocked(l)) {
          const b = getImageLayerBounds(l);
          if (cx >= b.minX && cx <= b.maxX && cy >= b.minY && cy <= b.maxY) {
            this.state.selection = {
              strokeIds: new Set(),
              imageLayerIds: new Set([l.id]),
              bounds: b,
            };
            this.updateSelectionBar();
            this.beginTransform('move', cx, cy);
            this.requestRender(false);
            return;
          }
        }
      }
      if (this._startFreshTextAt) this._startFreshTextAt([cx, cy]);
      return;
    }

    // Battle Grid tool (drag corner-to-corner)
    if (this.state.tool === 'battlegrid') {
      this.pointerMode = 'battlegrid';
      this.dragOriginCanvas = [cx, cy];
      this.state.previewStrokes = [];
      return;
    }

    // Shapes
    if (this.state.tool === 'shape') {
      const shape = findShapeById(this.state.shapeId);
      if (shape.isBezierCurve) {
        if (!this.state.bezierState) {
          // Stage 0: drag baseline P0 -> P3
          this.state.bezierState = { stage: 0, p0: [cx, cy], c1: [cx, cy], c2: [cx, cy], p3: [cx, cy] };
          this.pointerMode = 'bezier';
          this.updateBezierPreview();
          return;
        } else if (this.state.bezierState.stage === 1) {
          // Stage 1: click/drag first bend control point C1
          this.state.bezierState.c1 = [cx, cy];
          this.state.bezierState.c2 = [cx, cy];
          this.pointerMode = 'bezier';
          this.updateBezierPreview();
          return;
        } else if (this.state.bezierState.stage === 2) {
          // Stage 2: click/drag second bend control point C2
          this.state.bezierState.c2 = [cx, cy];
          this.pointerMode = 'bezier';
          this.updateBezierPreview();
          return;
        }
      }
      if (shape.isFreePolygon) {
        if (this.state.freePolyPoints.length >= 3) {
          const [fx, fy] = canvasToScreen(this.state.view, this.state.freePolyPoints[0][0], this.state.freePolyPoints[0][1]);
          if (Math.hypot(sx - fx, sy - fy) < 12) {
            this.state.freePolyPoints.push([...this.state.freePolyPoints[0]]);
            this.finishFreePolygon();
            return;
          }
        }
        this.state.freePolyPoints.push([cx, cy]);
        this.requestRender();
        return;
      }
      this.pointerMode = 'shape';
      this.dragOriginCanvas = [cx, cy];
      this.state.previewStrokes = [];
      return;
    }

    // Selection tools (Rect, Lasso, or Paint-style Crop)
    if (this.state.tool === 'select-rect' || this.state.tool === 'select-lasso' || this.state.tool === 'select-crop') {
      // 1. Check if clicking a transform handle on existing selection
      if (this.state.selection && this.state.selection.bounds) {
        const handles = this.renderer.getSelectionHandlesScreen(this.state.view, this.state.selection.bounds);
        const hitHandle = handles.find((h) => Math.hypot(h.sx - sx, h.sy - sy) <= 9);
        if (hitHandle) {
          this.beginTransform(hitHandle.id, cx, cy);
          return;
        }
        // 2. Check if clicking inside selection bounding box -> Move
        const b = this.state.selection.bounds;
        if (cx >= b.minX && cx <= b.maxX && cy >= b.minY && cy <= b.maxY) {
          this.beginTransform('move', cx, cy);
          return;
        }
      }

      // 3. Start new marquee, lasso, or crop-rect
      this.pointerMode = 'marquee';
      this.dragOriginCanvas = [cx, cy];
      if (this.state.tool === 'select-lasso') {
        this.state.marquee = { type: 'lasso', points: [[cx, cy]] };
      } else {
        this.state.marquee = {
          type: 'rect',
          crop: this.state.tool === 'select-crop',
          x0: cx,
          y0: cy,
          x1: cx,
          y1: cy,
        };
      }
      this.requestRender(false);
    }
  }

  onPointerMove(e) {
    const [sx, sy] = this.getScreenPos(e);
    if (e.pointerType === 'touch' && this.activeTouches.has(e.pointerId)) {
      this.activeTouches.set(e.pointerId, [sx, sy]);
      if (this._touchGesture && !this._touchGesture.moved) {
        const sp = this._touchGesture.startPts.get(e.pointerId);
        if (sp && Math.hypot(sx - sp[0], sy - sp[1]) > 14) {
          this._touchGesture.moved = true;
        }
      }
      if (this.pointerMode === 'pinch' && this.activeTouches.size === 2 && this.pinchCtx) {
        const pts = Array.from(this.activeTouches.values());
        const dist = Math.max(10, Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]));
        const mid = [(pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2];
        const ratio = this.pinchCtx.startDist / dist;
        this.state.view.scale = this.clampScaleWithPrompt(this.pinchCtx.startScale * ratio);
        const dx = mid[0] - this.pinchCtx.startMid[0];
        const dy = mid[1] - this.pinchCtx.startMid[1];
        const cosA = Math.cos(this.state.view.angle);
        const sinA = Math.sin(this.state.view.angle);
        this.state.view.panCenter[0] = this.pinchCtx.startPan[0] - (dx * cosA - dy * sinA) * this.state.view.scale;
        this.state.view.panCenter[1] = this.pinchCtx.startPan[1] - (dy * cosA + dx * sinA) * this.state.view.scale;
        this.updateViewStatus();
        this.requestRender(true);
        return;
      }
    }
    const [cx, cy] = screenToCanvas(this.state.view, sx, sy);
    this.state.cursorScreenPos = [sx, sy];
    this.state.hoverCanvasPos = [cx, cy];
    document.getElementById('status-coords').textContent = `${Math.round(cx / MILTON_DEFAULT_SCALE)}, ${Math.round(cy / MILTON_DEFAULT_SCALE)}`;

    // Milton Shift + mouse move: resize brush/eraser smoothly at cursor
    if (this.isShiftBrushSizing) {
      const dx = sx - this.shiftSizeOriginX;
      const nextSize = Math.max(1, Math.min(150, Math.round(this.shiftSizeStart + dx * 0.35)));
      if (this.state.tool === 'eraser' || this.state.tool === 'smudge') this.state.eraserSize = nextSize;
      else this.state.brushSize = nextSize;
      this.syncQuickSliders();
      this.requestRender(false);
      return;
    }

    // Alt + mouse move: adjust opacity (or Intensidad for smudge) smoothly at anchored cursor
    if (this.isAltOpacitySizing) {
      const dx = sx - this.altOpacityOriginX;
      const nextVal = Math.max(0.05, Math.min(1.0, Math.round((this.altOpacityStart + dx * 0.0045) * 100) / 100));
      if (this.state.tool === 'smudge') this.state.toolStrength = nextVal;
      else this.state.opacity = nextVal;
      this.syncQuickSliders();
      this.requestRender(false);
      return;
    }

    if (this.pointerMode === 'drag-zoom') {
      const dx = sx - this.dragOriginScreen[0];
      const dy = this.dragOriginScreen[1] - sy;
      const delta = (dx + dy) * 0.008;
      const targetScale = this.clampScaleWithPrompt(this.dragZoomStartScale * Math.exp(-delta));
      const factor = targetScale / this.state.view.scale;
      this.zoomAtScreenPoint(this.dragOriginScreen[0], this.dragOriginScreen[1], factor);
      return;
    }

    if (this.pointerMode === 'pan') {
      const dx = sx - this.dragOriginScreen[0];
      const dy = sy - this.dragOriginScreen[1];
      const cosA = Math.cos(this.state.view.angle);
      const sinA = Math.sin(this.state.view.angle);
      this.state.view.panCenter[0] = this.panStartCenter[0] - (dx * cosA - dy * sinA) * this.state.view.scale;
      this.state.view.panCenter[1] = this.panStartCenter[1] - (dy * cosA + dx * sinA) * this.state.view.scale;
      this.requestRender();
      return;
    }

    if (this.pointerMode === 'rotate') {
      const dx = sx - this.dragOriginScreen[0];
      this.state.view.angle = this.rotateStartAngle + dx * 0.008;
      this.updateViewStatus();
      this.requestRender();
      return;
    }

    if (this.pointerMode === 'smudge' && this._smudgeCtx) {
      this.stepSmudgeStroke(sx, sy);
      return;
    }

    if (this.pointerMode === 'stroke-erase') {
      this.eraseVectorStrokesAt(cx, cy);
      return;
    }

    if (this.pointerMode === 'ruler-move') {
      this.state.ruler.cx = cx;
      this.state.ruler.cy = cy;
      this.requestRender(false);
      return;
    }
    if (this.pointerMode === 'ruler-rotate') {
      let ang = Math.atan2(cy - this.state.ruler.cy, cx - this.state.ruler.cx);
      if (e.ctrlKey) ang = Math.round(ang / (Math.PI / 12)) * (Math.PI / 12);
      this.state.ruler.angle = ang;
      this.requestRender(false);
      return;
    }
    if (this.pointerMode === 'sym-move') {
      this.state.symmetry.cx = cx;
      this.state.symmetry.cy = cy;
      this.requestRender(false);
      return;
    }

    if (this.pointerMode === 'pointer-pending' && this._pointerPending) {
      if (Math.hypot(sx - this._pointerPending.sx, sy - this._pointerPending.sy) >= 4) {
        const start = this._pointerPending;
        this._pointerPending = null;
        this.beginTransform('move', start.cx, start.cy);
        this.applyTransformMove(cx, cy, e.ctrlKey || this.state.mobLockSelRatio);
        this.requestRender(true);
      }
      return;
    }

    if (this.pointerMode === 'pointer-pan-or-pick' && this._pointerPending) {
      if (Math.hypot(sx - this._pointerPending.sx, sy - this._pointerPending.sy) >= 4) {
        this._pointerPending = null;
        this.pointerMode = 'pan';
        this.canvasEl.style.cursor = 'grabbing';
        const dx = sx - this.dragOriginScreen[0];
        const dy = sy - this.dragOriginScreen[1];
        const cosA = Math.cos(this.state.view.angle);
        const sinA = Math.sin(this.state.view.angle);
        this.state.view.panCenter[0] = this.panStartCenter[0] - (dx * cosA - dy * sinA) * this.state.view.scale;
        this.state.view.panCenter[1] = this.panStartCenter[1] - (dy * cosA + dx * sinA) * this.state.view.scale;
        this.requestRender();
      }
      return;
    }

    if (this.pointerMode === 'gradient' && this.state.gradientPreview) {
      let tx = cx, ty = cy;
      if (e.ctrlKey) {
        const p0 = this.state.gradientPreview.p0;
        const dx = cx - p0[0], dy = cy - p0[1];
        const len = Math.hypot(dx, dy);
        const ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 12)) * (Math.PI / 12);
        tx = p0[0] + Math.cos(ang) * len;
        ty = p0[1] + Math.sin(ang) * len;
      }
      this.state.gradientPreview.p1 = [tx, ty];
      this.requestRender(false);
      return;
    }

    if (this.pointerMode === 'draw' && this.state.workingStroke) {
      let px = cx, py = cy;
      if (this.state.ruler.active) {
        [px, py] = this.projectOntoRuler(cx, cy, false);
      } else if (this.state.strokeSmoothing > 0 && this.smoothPos) {
        // Photoshop-style adjustable stroke smoothing (0% = raw, 100% = ultra-silky stabilizer)
        const k = Math.max(0.06, 1 - (this.state.strokeSmoothing / 100) * 0.92);
        px = this.smoothPos[0] + (cx - this.smoothPos[0]) * k;
        py = this.smoothPos[1] + (cy - this.smoothPos[1]) * k;
        this.smoothPos = [px, py];
      }
      const pts = this.state.workingStroke.points;
      const last = pts[pts.length - 1];
      const minStep = this.state.view.scale * 1.5;
      if (Math.hypot(px - last[0], py - last[1]) >= minStep) {
        const pressure = this.state.usePressure && e.pointerType === 'pen' ? Math.max(0.1, e.pressure || 0.5) : 1.0;
        const nextPt = [px, py];
        pts.push(nextPt);
        this.state.workingStroke.pressures.push(pressure);
        const isEraser = (this.state.workingStroke.flags & StrokeFlag.ERASER) !== 0;
        if (isEraser) {
          const hitImg = this.eraseImageLayersSegment(
            last,
            nextPt,
            (this.state.workingStroke.brush?.radius || 1024) * pressure,
            this.state.workingStroke.brushPreset || 'round'
          );
          if (hitImg) {
            this.requestRender(true);
            return;
          }
        }
        this.updateSymmetryPreview();
      }
      this.requestRender(false);
      return;
    }

    if (this.pointerMode === 'battlegrid' && this.dragOriginCanvas) {
      const cellPx =
        this.state.battleGridCellUnit === 'cm'
          ? this.state.battleGridCellSize * (96 / 2.54)
          : this.state.battleGridCellSize;
      const cellCanvas = Math.max(4, cellPx) * this.state.view.scale;
      const paths = generateBattleGridPaths(
        this.state.battleGridType,
        this.dragOriginCanvas[0],
        this.dragOriginCanvas[1],
        cx,
        cy,
        cellCanvas,
        e.ctrlKey || e.shiftKey
      );
      const brush = this.makeBrush(false);
      const layer = this.ensureActiveVectorLayer();
      this.state.previewStrokes = paths.map((pts) => ({
        id: -1,
        brush,
        flags: 0,
        points: pts,
        pressures: pts.map(() => 1.0),
        layerId: layer.id,
      }));
      this.requestRender(false);
      return;
    }

    if (this.pointerMode === 'bezier' && this.state.bezierState) {
      const bz = this.state.bezierState;
      if (bz.stage === 0) {
        let tx = cx, ty = cy;
        if (e.ctrlKey || this.state.mobLockShapeRatio) {
          const dx = cx - bz.p0[0], dy = cy - bz.p0[1];
          const len = Math.hypot(dx, dy);
          const ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 12)) * (Math.PI / 12);
          tx = bz.p0[0] + Math.cos(ang) * len;
          ty = bz.p0[1] + Math.sin(ang) * len;
        }
        bz.p3 = [tx, ty];
        bz.c1 = [bz.p0[0] + (tx - bz.p0[0]) / 3, bz.p0[1] + (ty - bz.p0[1]) / 3];
        bz.c2 = [bz.p0[0] + ((tx - bz.p0[0]) * 2) / 3, bz.p0[1] + ((ty - bz.p0[1]) * 2) / 3];
      } else if (bz.stage === 1) {
        bz.c1 = [cx, cy];
        bz.c2 = [cx, cy];
      } else if (bz.stage === 2) {
        bz.c2 = [cx, cy];
      }
      this.updateBezierPreview();
      return;
    }

    if (this.pointerMode === 'shape' && this.dragOriginCanvas) {
      this.updateShapePreview(cx, cy, e.ctrlKey || this.state.mobLockShapeRatio);
      return;
    }

    if (this.pointerMode === 'marquee' && this.state.marquee) {
      if (this.state.marquee.type === 'lasso') {
        this.state.marquee.points.push([cx, cy]);
      } else {
        this.state.marquee.x1 = cx;
        this.state.marquee.y1 = cy;
      }
      this.requestRender(false);
      return;
    }

    if (this.pointerMode === 'distort' && this.distortCtx) {
      this.applyDistortCornerMove(cx, cy);
      this.requestRender(true);
      return;
    }

    if (this.pointerMode === 'transform' && this.transformCtx) {
      // Ctrl (or mobile Proporción toggle) locks aspect ratio; Shift on corners is reserved for Free Distort
      const lockAspect = e.ctrlKey || this.state.mobLockSelRatio;
      this.applyTransformMove(cx, cy, lockAspect);
      this.requestRender(true);
      return;
    }

    // Just update brush/eraser/smudge cursor or free polygon hover (fast cached blit, no scene redraw!)
    if (
      this.state.tool === 'brush' ||
      this.state.tool === 'eraser' ||
      this.state.tool === 'smudge' ||
      this.state.freePolyPoints.length > 0
    ) {
      this.requestRender(false);
    }
  }

  onPointerUp(e) {
    if (e && e.pointerType === 'touch') {
      this.activeTouches.delete(e.pointerId);
      if (this.activeTouches.size === 0 && this._touchGesture) {
        const tg = this._touchGesture;
        this._touchGesture = null;
        const dur = Date.now() - tg.startTime;
        if (!tg.moved && dur < 270) {
          if (tg.maxFingers === 2) {
            this.pointerMode = null;
            this.pinchCtx = null;
            this.undo();
            return;
          }
          if (tg.maxFingers >= 3) {
            this.pointerMode = null;
            this.pinchCtx = null;
            this.redo();
            return;
          }
        }
      }
      if (this.pointerMode === 'pinch') {
        if (this.activeTouches.size < 2) {
          this.pointerMode = null;
          this.pinchCtx = null;
        }
        return;
      }
    }
    if (!this.pointerMode) return;
    const mode = this.pointerMode;
    this.pointerMode = null;

    if (mode === 'pan') {
      if (this.state.tool === 'pan') this.canvasEl.style.cursor = 'grab';
      else if (this.state.tool === 'pointer' || this.state.tool === 'select-rect' || this.state.tool === 'select-lasso') this.canvasEl.style.cursor = 'default';
      else if (this.state.tool === 'eyedropper') this.canvasEl.style.cursor = 'copy';
      else this.canvasEl.style.cursor = 'crosshair';
      this.saveCameraStateSync();
      return;
    }

    if (mode === 'rotate' || mode === 'drag-zoom') {
      this.saveCameraStateSync();
      return;
    }

    if ((mode === 'pointer-pending' || mode === 'pointer-pan-or-pick') && this._pointerPending) {
      // Clicked without dragging -> pick/select layer under cursor (or cycle overlapping layers / deselect empty)
      const p = this._pointerPending;
      this._pointerPending = null;
      this.pickLayerAt(p.sx, p.sy, p.cx, p.cy);
      return;
    }

    if (mode === 'smudge' && this._smudgeCtx) {
      this.commitSmudgeStroke();
      return;
    }

    if (mode === 'stroke-erase') {
      this._strokeErasePushed = false;
      this.scheduleAutoSave();
      return;
    }

    if (mode === 'gradient' && this.state.gradientPreview) {
      const gp = this.state.gradientPreview;
      this.state.gradientPreview = null;
      const dist = Math.hypot(gp.p1[0] - gp.p0[0], gp.p1[1] - gp.p0[1]);
      if (dist > this.state.view.scale * 6) {
        this.commitGradientLayer(gp);
      } else {
        this.requestRender(false);
      }
      return;
    }

    if (mode === 'draw' && this.state.workingStroke) {
      const s = this.state.workingStroke;
      const isEraser = (s.flags & StrokeFlag.ERASER) !== 0;
      const hadLiveImgErase = isEraser && this._liveImageErases && this._liveImageErases.size > 0;
      if (hadLiveImgErase) {
        this.commitLiveImageErases();
      }
      if (!s._imageOnly) {
        const layer = this.ensureActiveVectorLayer();
        if (!this._eraserHistoryPushed) this.pushHistory();
        s._bounds = getStrokeBounds(s);
        layer.strokes.push(s);
        // Commit any mirrored symmetry strokes alongside the main stroke
        if (this.state.symmetry.active && this.state.previewStrokes.length > 0) {
          for (const ms of this.state.previewStrokes) {
            const clone = { ...ms, id: this.nextStrokeId++, layerId: layer.id };
            clone._bounds = getStrokeBounds(clone);
            layer.strokes.push(clone);
          }
          this.state.previewStrokes = [];
        }
      }
      if (!isEraser) this.pushRecentColor(this._useSecondaryDrawColor ? this.state.secondaryColor : this.state.color);
      this.state.workingStroke = null;
      this._liveImageErases = null;
      this._eraserHistoryPushed = false;
      this._useSecondaryDrawColor = false;
      this.scheduleAutoSave();
      this.requestRender(true);
      return;
    }

    if (mode === 'bezier' && this.state.bezierState) {
      const bz = this.state.bezierState;
      if (bz.stage === 0) {
        if (Math.hypot(bz.p3[0] - bz.p0[0], bz.p3[1] - bz.p0[1]) < this.state.view.scale * 3) {
          this.state.bezierState = null;
          this.state.previewStrokes = [];
          this.requestRender(false);
          return;
        }
        bz.stage = 1;
        this.updateBezierPreview();
        this.setStatus(this.settings.lang === 'en' ? 'Click/drag 1st curve bend (Enter to finish)' : 'Click/arrastra 1ª curvatura (Enter para terminar)');
      } else if (bz.stage === 1) {
        bz.stage = 2;
        this.updateBezierPreview();
        this.setStatus(this.settings.lang === 'en' ? 'Click/drag 2nd curve bend (or Enter to finish)' : 'Click/arrastra 2ª curvatura (o Enter para terminar)');
      } else if (bz.stage === 2) {
        this.commitBezierCurve();
      }
      return;
    }

    if (mode === 'shape' || mode === 'battlegrid') {
      if (this.state.previewStrokes.length > 0) {
        const layer = this.ensureActiveVectorLayer();
        this.pushHistory();
        const createdIds = new Set();
        for (const ps of this.state.previewStrokes) {
          const stroke = {
            ...ps,
            id: this.nextStrokeId++,
            layerId: layer.id,
          };
          stroke._bounds = getStrokeBounds(stroke);
          layer.strokes.push(stroke);
          createdIds.add(stroke.id);
        }
        this.pushRecentColor(this.state.color);
        // Auto-select newly created shape/grid so user can immediately move, scale, rotate, or distort it!
        this.state.selection = { strokeIds: createdIds, imageLayerIds: new Set(), bounds: null };
        this.recomputeSelectionBounds();
        this.scheduleAutoSave();
      }
      this.state.previewStrokes = [];
      this.dragOriginCanvas = null;
      this.requestRender(true);
      return;
    }

    if (mode === 'marquee' && this.state.marquee) {
      if (this.state.marquee.crop) {
        this.finalizeCropSelection(this.state.marquee);
        this.scheduleAutoSave();
      } else {
        this.finalizeMarqueeSelection(this.state.marquee, e.shiftKey);
      }
      this.state.marquee = null;
      this.requestRender(true);
      return;
    }

    if (mode === 'transform') {
      this.transformCtx = null;
      this.recomputeSelectionBounds();
      this.scheduleAutoSave();
      this.requestRender(true);
    }
    if (mode === 'distort') {
      this.distortCtx = null;
      this.recomputeSelectionBounds();
      this.scheduleAutoSave();
      this.requestRender(true);
    }
  }

  projectOntoRuler(cx, cy, isStart) {
    const r = this.state.ruler;
    const dx = Math.cos(r.angle);
    const dy = Math.sin(r.angle);
    if (isStart) {
      // Lock offset parallel to the ruler so you can draw parallel ruled lines anywhere OR right on the ruler
      const nx = -dy;
      const ny = dx;
      const dist = (cx - r.cx) * nx + (cy - r.cy) * ny;
      // Snap directly onto the ruler line if clicked within 18px of it
      this._rulerOffset = Math.abs(dist) < this.state.view.scale * 18 ? 0 : dist;
    }
    const off = this._rulerOffset || 0;
    const tProj = (cx - r.cx) * dx + (cy - r.cy) * dy;
    return [r.cx + dx * tProj - dy * off, r.cy + dy * tProj + dx * off];
  }

  updateSymmetryPreview() {
    if (!this.state.symmetry.active || !this.state.workingStroke) {
      if (this.pointerMode === 'draw') this.state.previewStrokes = [];
      return;
    }
    const sym = this.state.symmetry;
    const base = this.state.workingStroke;
    const cx = sym.cx;
    const cy = sym.cy;
    const makeMirrored = (mapPt) => ({
      id: -1,
      brush: { ...base.brush, color: [...base.brush.color] },
      flags: base.flags,
      points: base.points.map(([x, y]) => mapPt(x, y)),
      pressures: base.pressures ? [...base.pressures] : undefined,
      layerId: base.layerId,
    });

    const out = [];
    if (sym.mode === 'vertical') {
      out.push(makeMirrored((x, y) => [cx * 2 - x, y]));
    } else if (sym.mode === 'horizontal') {
      out.push(makeMirrored((x, y) => [x, cy * 2 - y]));
    } else if (sym.mode === 'quad') {
      out.push(makeMirrored((x, y) => [cx * 2 - x, y]));
      out.push(makeMirrored((x, y) => [x, cy * 2 - y]));
      out.push(makeMirrored((x, y) => [cx * 2 - x, cy * 2 - y]));
    } else if (sym.mode === 'radial6' || sym.mode === 'radial8') {
      const n = sym.mode === 'radial8' ? 8 : 6;
      for (let k = 1; k < n; k++) {
        const ang = (k * Math.PI * 2) / n;
        const cos = Math.cos(ang), sin = Math.sin(ang);
        out.push(makeMirrored((x, y) => {
          const rx = x - cx, ry = y - cy;
          return [cx + rx * cos - ry * sin, cy + rx * sin + ry * cos];
        }));
      }
    }
    this.state.previewStrokes = out;
  }

  updateShapePreview(cx, cy, constrain) {
    const shape = findShapeById(this.state.shapeId);
    let paths = generateShapePaths(shape, this.dragOriginCanvas[0], this.dragOriginCanvas[1], cx, cy, constrain);
    const getPts = (entry) => (Array.isArray(entry) ? entry : entry.points);

    // Apply shape rotation (shapeAngleDeg) around shape center
    const rad = ((this.state.shapeAngleDeg || 0) * Math.PI) / 180;
    if (Math.abs(rad) > 1e-4 && paths.length > 0) {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const entry of paths) {
        for (const [px, py] of getPts(entry)) {
          if (px < minX) minX = px;
          if (py < minY) minY = py;
          if (px > maxX) maxX = px;
          if (py > maxY) maxY = py;
        }
      }
      const midX = (minX + maxX) / 2;
      const midY = (minY + maxY) / 2;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      paths = paths.map((entry) => {
        const rotPts = getPts(entry).map(([px, py]) => {
          const rx = px - midX;
          const ry = py - midY;
          return [midX + rx * cos - ry * sin, midY + rx * sin + ry * cos];
        });
        return Array.isArray(entry) ? rotPts : { ...entry, points: rotPts };
      });
    }

    const baseBrush = this.makeBrush(false);
    const hasPerPathFill = paths.some((e) => !Array.isArray(e) && e.filled);
    if (this.state.shapeFilled) {
      paths = generateFilledShapePaths(paths, baseBrush.radius, false);
    } else if (hasPerPathFill) {
      paths = generateFilledShapePaths(paths, baseBrush.radius, true);
    }

    const layer = this.ensureActiveVectorLayer();
    const alpha = this.state.opacity;
    this.state.previewStrokes = paths.map((entry) => {
      const pts = getPts(entry);
      const customHex = !Array.isArray(entry) && entry.color ? entry.color : null;
      let strokeBrush = baseBrush;
      if (customHex) {
        const [r, g, b] = hexToRgb01(customHex);
        strokeBrush = {
          ...baseBrush,
          color: [r * alpha, g * alpha, b * alpha, alpha],
          alpha,
        };
      }
      return {
        id: -1,
        brush: strokeBrush,
        flags: 0,
        points: pts,
        pressures: pts.map(() => 1.0),
        layerId: layer.id,
      };
    });
    this.requestRender(false);
  }

  updateBezierPreview() {
    const bz = this.state.bezierState;
    if (!bz) return;
    const pts = sampleCubicBezier(bz.p0, bz.c1, bz.c2, bz.p3, 48);
    const brush = this.makeBrush(false);
    const layer = this.ensureActiveVectorLayer();
    this.state.previewStrokes = [{
      id: -1,
      brush,
      flags: 0,
      points: pts,
      pressures: pts.map(() => 1.0),
      layerId: layer.id,
    }];
    this.requestRender(false);
  }

  commitBezierCurve() {
    const bz = this.state.bezierState;
    if (!bz) return;
    const pts = sampleCubicBezier(bz.p0, bz.c1, bz.c2, bz.p3, 48);
    if (pts.length >= 2) {
      const layer = this.ensureActiveVectorLayer();
      this.pushHistory();
      const stroke = {
        id: this.nextStrokeId++,
        brush: this.makeBrush(false),
        flags: 0,
        points: pts,
        pressures: pts.map(() => 1.0),
        layerId: layer.id,
      };
      stroke._bounds = getStrokeBounds(stroke);
      layer.strokes.push(stroke);
      this.pushRecentColor(this.state.color);
      this.state.selection = { strokeIds: new Set([stroke.id]), imageLayerIds: new Set(), bounds: null };
      this.recomputeSelectionBounds();
      this.scheduleAutoSave();
    }
    this.state.bezierState = null;
    this.state.previewStrokes = [];
    this.requestRender(true);
  }

  finishFreePolygon() {
    if (this.state.freePolyPoints.length >= 2) {
      const layer = this.ensureActiveVectorLayer();
      this.pushHistory();
      const brush = this.makeBrush(false);
      let paths = [this.state.freePolyPoints.map((p) => [p[0], p[1]])];
      if (this.state.shapeFilled && this.state.freePolyPoints.length >= 3) {
        const closed = [...paths[0], [...paths[0][0]]];
        paths = generateFilledShapePaths([closed], brush.radius);
      }
      const createdIds = new Set();
      for (const pts of paths) {
        const stroke = {
          id: this.nextStrokeId++,
          brush: { ...brush, color: [...brush.color] },
          flags: 0,
          points: pts,
          pressures: pts.map(() => 1.0),
          layerId: layer.id,
        };
        stroke._bounds = getStrokeBounds(stroke);
        layer.strokes.push(stroke);
        createdIds.add(stroke.id);
      }
      this.state.selection = { strokeIds: createdIds, imageLayerIds: new Set(), bounds: null };
      this.recomputeSelectionBounds();
    }
    this.state.freePolyPoints = [];
    this.requestRender(true);
  }

  /**
   * Paint Bucket flood-fill: samples the rendered scene at 1x CSS resolution,
   * flood-fills the contiguous region around (sx, sy), and emits native Milton scanline vector strokes.
   */
  pickLayerAt(sx, sy, cx, cy) {
    const distToSegment = (px, py, x1, y1, x2, y2) => {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len2 = dx * dx + dy * dy;
      if (len2 <= 1e-6) return Math.hypot(px - x1, py - y1);
      const tt = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
      return Math.hypot(px - (x1 + tt * dx), py - (y1 + tt * dy));
    };

    const hits = [];
    const seenLayerIds = new Set();
    const minTol = this.state.view.scale * 10;

    // Scan topmost-to-bottommost visible layers and record the exact hit vector stroke or image/text
    for (let i = this.state.layers.length - 1; i >= 0; i--) {
      const layer = this.state.layers[i];
      if (layer.type === 'group') continue;
      if (!this.isLayerEffectivelyVisible(layer)) continue;

      let hitStroke = null;
      let hitImage = null;
      if (layer.type === 'image') {
        const b = getImageLayerBounds(layer);
        if (cx >= b.minX && cx <= b.maxX && cy >= b.minY && cy <= b.maxY) {
          hitImage = layer;
        }
      } else if (layer.type === 'vector') {
        const strokes = layer.strokes || [];
        for (let si = strokes.length - 1; si >= 0; si--) {
          const s = strokes[si];
          if (!s._bounds) s._bounds = getStrokeBounds(s);
          const tol = Math.max(s.brush?.radius || 0, minTol);
          const b = s._bounds;
          if (cx < b.minX - tol || cx > b.maxX + tol || cy < b.minY - tol || cy > b.maxY + tol) continue;
          const pts = s.points;
          if (!pts || pts.length === 0) continue;
          if (pts.length === 1) {
            if (Math.hypot(cx - pts[0][0], cy - pts[0][1]) <= tol) { hitStroke = s; break; }
          } else {
            for (let j = 1; j < pts.length; j++) {
              if (distToSegment(cx, cy, pts[j - 1][0], pts[j - 1][1], pts[j][0], pts[j][1]) <= tol) {
                hitStroke = s;
                break;
              }
            }
            if (hitStroke) break;
          }
        }
      }

      if (hitStroke || hitImage) {
        const owner = layer.attachedLayerId != null ? (this.getLayerById(layer.attachedLayerId) || layer) : layer;
        if (!seenLayerIds.has(owner.id)) {
          seenLayerIds.add(owner.id);
          hits.push({
            owner,
            strokeId: hitStroke ? hitStroke.id : null,
            imageLayerId: hitImage ? hitImage.id : null,
          });
        }
      }
    }

    if (hits.length === 0) {
      this._pointerPickState = null;
      this.state.selection = null;
      this.updateSelectionBar();
      this.requestRender(false);
      this.setStatus('No layer under cursor.');
      return;
    }

    let nextIdx = 0;
    const prev = this._pointerPickState;
    if (
      prev &&
      Math.hypot(sx - prev.sx, sy - prev.sy) <= 12 &&
      prev.hitIds.length === hits.length &&
      prev.hitIds.every((id, k) => id === hits[k].owner.id)
    ) {
      nextIdx = (prev.index + 1) % hits.length;
    }

    this._pointerPickState = {
      sx,
      sy,
      hitIds: hits.map((h) => h.owner.id),
      index: nextIdx,
    };

    const chosen = hits[nextIdx];
    const picked = chosen.owner;
    // Expand any collapsed ancestor groups so the picked layer is visible in the panel
    let curParent = picked.parentId != null ? this.getLayerById(picked.parentId) : null;
    let guard = 0;
    while (curParent && guard++ < 12) {
      curParent.collapsed = false;
      curParent = curParent.parentId != null ? this.getLayerById(curParent.parentId) : null;
    }

    this.state.activeLayerId = picked.id;
    this.state.selectedLayerIds = new Set([picked.id]);

    // Also select the exact clicked vector stroke (or image/text) if layer is not locked
    if (!this.isLayerEffectivelyLocked(picked)) {
      const strokeIds = new Set();
      const imageLayerIds = new Set();
      if (chosen.strokeId != null) strokeIds.add(chosen.strokeId);
      if (chosen.imageLayerId != null) imageLayerIds.add(chosen.imageLayerId);
      if (strokeIds.size > 0 || imageLayerIds.size > 0) {
        this.state.selection = { strokeIds, imageLayerIds, bounds: null };
        this.recomputeSelectionBounds();
      } else {
        this.state.selection = null;
      }
    } else {
      this.state.selection = null;
    }

    this.updateSelectionBar();
    this.renderLayersList();
    this.requestRender(true);

    // Scroll active layer into view in the Layers panel
    const activeRow = document.querySelector('#layers-list .layer-row.active');
    if (activeRow) activeRow.scrollIntoView({ block: 'nearest' });

    if (hits.length > 1) {
      this.setStatus(`Layer ${nextIdx + 1}/${hits.length}: "${picked.name}"`);
    } else {
      this.setStatus(`Layer: "${picked.name}"`);
    }
  }

  getErasableImageLayers() {
    const targetId = this._eraserTargetLayerId ?? this.state.activeLayerId;
    const out = [];
    for (const l of this.state.layers) {
      if (l.type !== 'image' || !l._img || !l.visible || this.isLayerEffectivelyLocked(l)) continue;
      if (l.id === targetId || l.attachedLayerId === targetId || this.state.selectedLayerIds.has(l.id)) {
        out.push(l);
      }
    }
    return out;
  }

  eraseImageLayersSegment(p0, p1, radiusCanvas, preset = 'round') {
    if (!this._liveImageErases) return false;
    const targets = this.getErasableImageLayers();
    if (targets.length === 0) return false;

    const segMinX = Math.min(p0[0], p1[0]) - radiusCanvas;
    const segMaxX = Math.max(p0[0], p1[0]) + radiusCanvas;
    const segMinY = Math.min(p0[1], p1[1]) - radiusCanvas;
    const segMaxY = Math.max(p0[1], p1[1]) + radiusCanvas;
    let touchedAny = false;

    for (const layer of targets) {
      const lb = getImageLayerBounds(layer);
      if (lb.maxX < segMinX || lb.minX > segMaxX || lb.maxY < segMinY || lb.minY > segMaxY) continue;

      let entry = this._liveImageErases.get(layer.id);
      if (!entry) {
        const imgW = layer._img.naturalWidth || layer._img.width;
        const imgH = layer._img.naturalHeight || layer._img.height;
        if (!imgW || !imgH || !layer.width || !layer.height) continue;
        if (!this._eraserHistoryPushed) {
          this.pushHistory();
          this._eraserHistoryPushed = true;
        }
        const work = document.createElement('canvas');
        work.width = imgW;
        work.height = imgH;
        const wctx = work.getContext('2d', { alpha: true });
        wctx.drawImage(layer._img, 0, 0, imgW, imgH);
        layer._img = work;
        entry = { layer, work, wctx, imgW, imgH };
        this._liveImageErases.set(layer.id, entry);
      }

      // Transform canvas point into image layer's local pixel coordinates
      const cx = layer.x + layer.width / 2;
      const cy = layer.y + layer.height / 2;
      const cos = Math.cos(-(layer.rotation || 0));
      const sin = Math.sin(-(layer.rotation || 0));
      const fx = layer.flipX ? -1 : 1;
      const fy = layer.flipY ? -1 : 1;
      const toLocalPx = ([x, y]) => {
        const dx = x - cx;
        const dy = y - cy;
        const lx = (dx * cos - dy * sin) * fx;
        const ly = (dy * cos + dx * sin) * fy;
        return [
          (lx / layer.width + 0.5) * entry.imgW,
          (ly / layer.height + 0.5) * entry.imgH,
        ];
      };

      const a = toLocalPx(p0);
      const b = toLocalPx(p1);
      const scaleAvg = (entry.imgW / layer.width + entry.imgH / layer.height) * 0.5;
      const rPx = Math.max(1.5, radiusCanvas * scaleAvg);
      const wctx = entry.wctx;

      wctx.save();
      wctx.globalCompositeOperation = 'destination-out';
      if (preset === 'soft' || preset === 'flat' || preset === 'charcoal') {
        const tip = getBuiltinTipCanvas(preset, 'rgb(0,0,0)', 0);
        const diam = rPx * 2.3;
        const dist = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const step = Math.max(1.5, diam * (preset === 'flat' ? 0.08 : 0.16));
        const steps = Math.max(1, Math.min(80, Math.ceil(dist / step)));
        wctx.globalAlpha = preset === 'soft' ? 0.45 : 0.85;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const x = a[0] + (b[0] - a[0]) * t;
          const y = a[1] + (b[1] - a[1]) * t;
          wctx.drawImage(tip, x - diam / 2, y - diam / 2, diam, diam);
        }
      } else {
        wctx.strokeStyle = 'rgba(0,0,0,1)';
        wctx.fillStyle = 'rgba(0,0,0,1)';
        wctx.lineCap = 'round';
        wctx.lineJoin = 'round';
        wctx.lineWidth = rPx * 2;
        if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.5) {
          wctx.beginPath();
          wctx.arc(a[0], a[1], rPx, 0, Math.PI * 2);
          wctx.fill();
        } else {
          wctx.beginPath();
          wctx.moveTo(a[0], a[1]);
          wctx.lineTo(b[0], b[1]);
          wctx.stroke();
        }
      }
      wctx.restore();
      touchedAny = true;
    }
    return touchedAny;
  }

  commitLiveImageErases() {
    if (!this._liveImageErases) return;
    for (const { layer, work } of this._liveImageErases.values()) {
      const dataUrl = work.toDataURL('image/png');
      layer.dataUrl = dataUrl;
      layer.textMeta = null; // Custom-erased text is now rasterized so erased pixels persist!
      const img = new Image();
      img.onload = () => {
        layer._img = img;
        this.requestRender(true);
      };
      img.src = dataUrl;
    }
  }

  eraseVectorStrokesAt(cx, cy) {
    const active = this.getActiveLayer();
    if (!active || this.isLayerEffectivelyLocked(active)) return;
    const hitR = Math.max(4, this.state.eraserSize) * this.state.view.scale;
    let removed = false;

    // Also allow Vector Stroke Eraser to delete touched text / image layers belonging to the active layer!
    const targetId = active.attachedLayerId ?? active.id;
    const nextLayers = [];
    for (const l of this.state.layers) {
      if (
        l.type === 'image' &&
        l.visible &&
        !this.isLayerEffectivelyLocked(l) &&
        (l.id === targetId || l.attachedLayerId === targetId)
      ) {
        const lb = getImageLayerBounds(l);
        if (cx >= lb.minX - hitR && cx <= lb.maxX + hitR && cy >= lb.minY - hitR && cy <= lb.maxY + hitR) {
          if (!this._strokeErasePushed) {
            this.pushHistory();
            this._strokeErasePushed = true;
          }
          removed = true;
          continue;
        }
      }
      nextLayers.push(l);
    }
    if (removed) {
      this.state.layers = nextLayers;
      this.renderLayersList();
    }

    const layer = active.type === 'vector' ? active : null;
    if (layer && layer.strokes && layer.strokes.length > 0) {
      let strokeRemoved = false;
      const kept = [];
      for (const s of layer.strokes) {
        if ((s.flags & StrokeFlag.ERASER) !== 0) {
          kept.push(s);
          continue;
        }
        if (!s._bounds) s._bounds = getStrokeBounds(s);
        const b = s._bounds;
        if (cx < b.minX - hitR || cx > b.maxX + hitR || cy < b.minY - hitR || cy > b.maxY + hitR) {
          kept.push(s);
          continue;
        }
        let touched = false;
        const pts = s.points || [];
        const pad = hitR + (s.brush?.radius || 0);
        const padSq = pad * pad;
        for (let i = 0; i < pts.length; i++) {
          const dx = pts[i][0] - cx;
          const dy = pts[i][1] - cy;
          if (dx * dx + dy * dy <= padSq) {
            touched = true;
            break;
          }
        }
        if (touched) {
          strokeRemoved = true;
        } else {
          kept.push(s);
        }
      }
      if (strokeRemoved) {
        if (!this._strokeErasePushed) {
          this.pushHistory();
          this._strokeErasePushed = true;
        }
        layer.strokes = kept;
        removed = true;
      }
    }
    if (removed) {
      this.requestRender(true);
    }
  }

  startSmudgeStroke(sx, sy) {
    const w = this.renderer.width;
    const h = this.renderer.height;
    if (w < 2 || h < 2) return;
    if (this.renderer.sceneDirty) {
      this.renderer.renderSceneToCache(this.state);
    }

    // Live working buffer initialized with clean 1x scene snapshot (updates every dab for true Photoshop Smudge!)
    const bufCanvas = document.createElement('canvas');
    bufCanvas.width = w;
    bufCanvas.height = h;
    const bctx = bufCanvas.getContext('2d');
    bctx.drawImage(this.renderer.sceneCanvas, 0, 0, w, h);

    // Transparent delta overlay that accumulates ONLY the smudged stroke
    const workCanvas = document.createElement('canvas');
    workCanvas.width = w;
    workCanvas.height = h;
    const wctx = workCanvas.getContext('2d', { alpha: true });

    const radius = Math.max(6, this.state.eraserSize);
    const strength = Math.max(0.05, Math.min(1, this.state.toolStrength ?? 0.7));
    const dabSize = Math.max(16, Math.ceil(radius * 2.2));
    const dabCanvas = document.createElement('canvas');
    dabCanvas.width = dabSize;
    dabCanvas.height = dabSize;

    // Pre-build reusable soft Gaussian radial mask once per stroke
    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = dabSize;
    maskCanvas.height = dabSize;
    const mctx = maskCanvas.getContext('2d', { alpha: true });
    const half = dabSize / 2;
    const grad = mctx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.45, 'rgba(255,255,255,0.72)');
    grad.addColorStop(0.8, 'rgba(255,255,255,0.22)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    mctx.fillStyle = grad;
    mctx.fillRect(0, 0, dabSize, dabSize);

    this.pointerMode = 'smudge';
    this._smudgeCtx = {
      w,
      h,
      radius,
      strength,
      bufCanvas,
      bctx,
      workCanvas,
      wctx,
      dabCanvas,
      maskCanvas,
      dabSize,
      lastPt: [sx, sy],
      bounds: { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity },
      stamped: false,
    };
    this.state.smudgePreview = { canvas: workCanvas };
    this._stampSmudgeDab(sx, sy, sx, sy);
    this.requestRender(false);
  }

  _stampSmudgeDab(fromX, fromY, toX, toY) {
    const sc = this._smudgeCtx;
    if (!sc) return;
    const { w, h, dabCanvas, maskCanvas, dabSize, bufCanvas, bctx, wctx, strength } = sc;
    const dctx = dabCanvas.getContext('2d', { alpha: true });
    const half = dabSize / 2;

    // Safely clamp source sample rect inside [0..w, 0..h] so screen edges never artifact
    const sx0 = Math.max(0, Math.min(w - 1, fromX - half));
    const sy0 = Math.max(0, Math.min(h - 1, fromY - half));
    const sx1 = Math.max(sx0 + 1, Math.min(w, fromX + half));
    const sy1 = Math.max(sy0 + 1, Math.min(h, fromY + half));
    const sw = sx1 - sx0;
    const sh = sy1 - sy0;
    const dxOff = sx0 - (fromX - half);
    const dyOff = sy0 - (fromY - half);

    dctx.clearRect(0, 0, dabSize, dabSize);
    dctx.globalCompositeOperation = 'source-over';
    dctx.globalAlpha = 1;
    const blurPx = Math.max(1, Math.min(6, Math.round(sc.radius * 0.09 * (0.5 + strength))));
    dctx.filter = `blur(${blurPx}px)`;
    dctx.drawImage(bufCanvas, sx0, sy0, sw, sh, dxOff, dyOff, sw, sh);
    dctx.filter = 'none';

    // Apply soft Gaussian mask
    dctx.globalCompositeOperation = 'destination-in';
    dctx.drawImage(maskCanvas, 0, 0);
    dctx.globalCompositeOperation = 'source-over';

    // Stamp onto BOTH live buffer (carries pigment forward!) and transparent overlay
    const alpha = Math.max(0.08, Math.min(0.92, strength * 0.78));
    bctx.save();
    bctx.globalAlpha = alpha;
    bctx.drawImage(dabCanvas, toX - half, toY - half);
    bctx.restore();

    wctx.save();
    wctx.globalAlpha = alpha;
    wctx.drawImage(dabCanvas, toX - half, toY - half);
    wctx.restore();

    sc.stamped = true;
    sc.bounds.minX = Math.min(sc.bounds.minX, toX - half);
    sc.bounds.minY = Math.min(sc.bounds.minY, toY - half);
    sc.bounds.maxX = Math.max(sc.bounds.maxX, toX + half);
    sc.bounds.maxY = Math.max(sc.bounds.maxY, toY + half);
  }

  stepSmudgeStroke(sx, sy) {
    const sc = this._smudgeCtx;
    if (!sc) return;
    const [lx, ly] = sc.lastPt;
    const dx = sx - lx;
    const dy = sy - ly;
    const dist = Math.hypot(dx, dy);
    const step = Math.max(1.8, sc.radius * 0.18);
    if (dist < step) return;
    const steps = Math.min(60, Math.ceil(dist / step));
    let px = lx, py = ly;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const nx = lx + dx * t;
      const ny = ly + dy * t;
      this._stampSmudgeDab(px, py, nx, ny);
      px = nx;
      py = ny;
    }
    sc.lastPt = [sx, sy];
    this.requestRender(false);
  }

  commitSmudgeStroke() {
    const sc = this._smudgeCtx;
    this._smudgeCtx = null;
    this.state.smudgePreview = null;
    if (!sc || !sc.stamped) {
      this.requestRender(false);
      return;
    }

    const bx = Math.max(0, Math.floor(sc.bounds.minX));
    const by = Math.max(0, Math.floor(sc.bounds.minY));
    const ex = Math.min(sc.w, Math.ceil(sc.bounds.maxX));
    const ey = Math.min(sc.h, Math.ceil(sc.bounds.maxY));
    const bw = ex - bx;
    const bh = ey - by;
    if (bw < 2 || bh < 2) {
      this.requestRender(false);
      return;
    }

    const crop = document.createElement('canvas');
    crop.width = bw;
    crop.height = bh;
    crop.getContext('2d', { alpha: true }).drawImage(sc.workCanvas, bx, by, bw, bh, 0, 0, bw, bh);
    const dataUrl = crop.toDataURL('image/png');

    const [cxMid, cyMid] = screenToCanvas(this.state.view, bx + bw / 2, by + bh / 2);
    const cw = bw * this.state.view.scale;
    const ch = bh * this.state.view.scale;

    let owner = this.getActiveLayer();
    if (!owner || owner.type === 'group' || this.isLayerEffectivelyLocked(owner)) {
      owner = this.ensureActiveVectorLayer();
    }
    if (owner.attachedLayerId != null) {
      owner = this.getLayerById(owner.attachedLayerId) || owner;
    }

    const img = new Image();
    img.onload = () => {
      this.pushHistory();
      const id = this.nextLayerId++;
      const layer = {
        id,
        type: 'image',
        name: 'Smudge',
        visible: true,
        alpha: 1.0,
        locked: false,
        parentId: owner.parentId ?? null,
        attachedLayerId: owner.id,
        x: cxMid - cw / 2,
        y: cyMid - ch / 2,
        width: cw,
        height: ch,
        rotation: this.state.view.angle,
        flipX: false,
        flipY: false,
        dataUrl,
        _img: img,
      };
      // Insert right after the owner layer so it blends cleanly in layer order
      const ownerIdx = this.state.layers.findIndex((l) => l.id === owner.id);
      if (ownerIdx >= 0) this.state.layers.splice(ownerIdx + 1, 0, layer);
      else this.state.layers.push(layer);
      this.scheduleAutoSave();
      this.requestRender(true);
    };
    img.src = dataUrl;
  }

  bucketFillAt(sx, sy, fillColorHex = null) {
    const w = this.renderer.width;
    const h = this.renderer.height;
    const startX = Math.floor(sx);
    const startY = Math.floor(sy);
    if (startX < 0 || startX >= w || startY < 0 || startY >= h) return;

    // Ensure scene cache is fresh (without grid if grid is on? sample clean scene)
    const savedGrid = this.state.gridEnabled;
    if (savedGrid) {
      this.state.gridEnabled = false;
      this.renderer.renderSceneToCache(this.state);
      this.state.gridEnabled = true;
    } else if (this.renderer.sceneDirty) {
      this.renderer.renderSceneToCache(this.state);
    }

    // Downscale sceneCanvas to 1x CSS pixels for fast flood fill
    const sampleCanvas = document.createElement('canvas');
    sampleCanvas.width = w;
    sampleCanvas.height = h;
    const sctx = sampleCanvas.getContext('2d', { willReadFrequently: true });
    sctx.drawImage(this.renderer.sceneCanvas, 0, 0, w, h);
    const imgData = sctx.getImageData(0, 0, w, h).data;

    const idx0 = (startY * w + startX) * 4;
    const tr = imgData[idx0], tg = imgData[idx0 + 1], tb = imgData[idx0 + 2];
    const tol = 34;

    const matches = (px, py) => {
      const i = (py * w + px) * 4;
      return (
        Math.abs(imgData[i] - tr) <= tol &&
        Math.abs(imgData[i + 1] - tg) <= tol &&
        Math.abs(imgData[i + 2] - tb) <= tol
      );
    };

    const visited = new Uint8Array(w * h);
    const stack = [startX, startY];
    let filledCount = 0;

    // Fast horizontal scanline flood-fill
    while (stack.length > 0) {
      const y = stack.pop();
      let x = stack.pop();
      if (y < 0 || y >= h) continue;
      let rowOff = y * w;
      while (x >= 0 && !visited[rowOff + x] && matches(x, y)) x--;
      x++;
      let spanAbove = false;
      let spanBelow = false;
      while (x < w && !visited[rowOff + x] && matches(x, y)) {
        visited[rowOff + x] = 1;
        filledCount++;
        if (y > 0) {
          const up = !visited[(y - 1) * w + x] && matches(x, y - 1);
          if (!spanAbove && up) { stack.push(x, y - 1); spanAbove = true; }
          else if (spanAbove && !up) spanAbove = false;
        }
        if (y < h - 1) {
          const dn = !visited[(y + 1) * w + x] && matches(x, y + 1);
          if (!spanBelow && dn) { stack.push(x, y + 1); spanBelow = true; }
          else if (spanBelow && !dn) spanBelow = false;
        }
        x++;
      }
    }

    if (filledCount < 4) return;

    // Convert filled mask into clean horizontal Milton vector strokes
    const layer = this.ensureActiveVectorLayer();
    this.pushHistory();
    const stepPx = filledCount > 200000 ? 4 : filledCount > 50000 ? 3 : 2;
    const fillHex = fillColorHex || this.state.color;
    const rgb = hexToRgb01(fillHex);
    const a = this.state.opacity;
    const radiusCanvas = Math.max(1, Math.round(stepPx * 0.85 * this.state.view.scale));
    const brushTemplate = {
      radius: radiusCanvas,
      color: [rgb[0] * a, rgb[1] * a, rgb[2] * a, a],
      alpha: a,
      pressureOpacityMin: 0.0,
      hardness: 10.0,
    };

    let strokesAdded = 0;
    for (let y = 0; y < h; y += stepPx) {
      const rowOff = y * w;
      let x = 0;
      while (x < w) {
        while (x < w && !visited[rowOff + x]) x++;
        if (x >= w) break;
        const x0 = x;
        while (x < w && visited[rowOff + x]) x++;
        const x1 = x - 1;
        const p0 = screenToCanvas(this.state.view, Math.max(0, x0 - 0.5), y + 0.5);
        const p1 = screenToCanvas(this.state.view, Math.min(w, x1 + 0.5), y + 0.5);
        const s = {
          id: this.nextStrokeId++,
          brush: { ...brushTemplate, color: [...brushTemplate.color] },
          flags: 0,
          points: [p0, p1],
          pressures: [1.0, 1.0],
          layerId: layer.id,
        };
        s._bounds = getStrokeBounds(s);
        layer.strokes.push(s);
        strokesAdded++;
      }
    }

    this.pushRecentColor(fillHex);
    this.requestRender(true);
    this.setStatus(`Relleno aplicado (${strokesAdded} trazos).`);
  }

  // ==================== SELECTION & TRANSFORM ====================

  finalizeMarqueeSelection(marquee, additive = false) {
    const strokeIds = additive && this.state.selection ? new Set(this.state.selection.strokeIds) : new Set();
    const imageLayerIds = additive && this.state.selection ? new Set(this.state.selection.imageLayerIds) : new Set();

    const isClick =
      marquee.type === 'rect' &&
      Math.hypot(marquee.x1 - marquee.x0, marquee.y1 - marquee.y0) < this.state.view.scale * 6;

    const mRect =
      marquee.type === 'rect'
        ? {
            minX: Math.min(marquee.x0, marquee.x1),
            minY: Math.min(marquee.y0, marquee.y1),
            maxX: Math.max(marquee.x0, marquee.x1),
            maxY: Math.max(marquee.y0, marquee.y1),
          }
        : null;

    // Restrict normal selection (S / K) strictly to the active or multi-selected layer(s)/group(s)
    const targetIds =
      this.state.selectedLayerIds && this.state.selectedLayerIds.size > 0
        ? this.state.selectedLayerIds
        : new Set([this.state.activeLayerId]);
    const allowedLayerIds = this.getExpandedLeafLayerIds(targetIds);

    for (const layer of this.state.layers) {
      if (layer.type === 'group') continue;
      if (!allowedLayerIds.has(layer.id)) continue;
      if (!this.isLayerEffectivelyVisible(layer) || this.isLayerEffectivelyLocked(layer)) continue;

      if (layer.type === 'image') {
        const b = getImageLayerBounds(layer);
        if (isClick) {
          if (marquee.x0 >= b.minX && marquee.x0 <= b.maxX && marquee.y0 >= b.minY && marquee.y0 <= b.maxY) {
            imageLayerIds.add(layer.id);
          }
        } else if (marquee.type === 'rect' && rectsIntersect(b, mRect)) {
          imageLayerIds.add(layer.id);
        } else if (marquee.type === 'lasso') {
          const cx = (b.minX + b.maxX) / 2;
          const cy = (b.minY + b.maxY) / 2;
          if (pointInPolygon(cx, cy, marquee.points)) imageLayerIds.add(layer.id);
        }
      } else {
        for (const s of layer.strokes) {
          if (!s._bounds) s._bounds = getStrokeBounds(s);
          if (isClick) {
            const tol = Math.max(s.brush.radius, this.state.view.scale * 8);
            const hit = s.points.some(([px, py]) => Math.hypot(px - marquee.x0, py - marquee.y0) <= tol);
            if (hit) strokeIds.add(s.id);
          } else if (marquee.type === 'rect') {
            if (rectsIntersect(s._bounds, mRect)) {
              const hit = s.points.some(
                ([px, py]) => px >= mRect.minX && px <= mRect.maxX && py >= mRect.minY && py <= mRect.maxY
              );
              if (hit) strokeIds.add(s.id);
            }
          } else if (marquee.type === 'lasso') {
            const hit = s.points.some(([px, py]) => pointInPolygon(px, py, marquee.points));
            if (hit) strokeIds.add(s.id);
          }
        }
      }
    }

    if (strokeIds.size === 0 && imageLayerIds.size === 0) {
      this.state.selection = null;
    } else {
      this.state.selection = { strokeIds, imageLayerIds, bounds: null };
      this.recomputeSelectionBounds();
    }
    this.updateSelectionBar();
  }

  /**
   * Paint-style crop selection: geometrically splits vector strokes at the rectangle boundary
   * and slices intersecting image layers so only the region inside the box is selected/moved.
   */
  finalizeCropSelection(marquee) {
    const mRect = {
      minX: Math.min(marquee.x0, marquee.x1),
      minY: Math.min(marquee.y0, marquee.y1),
      maxX: Math.max(marquee.x0, marquee.x1),
      maxY: Math.max(marquee.y0, marquee.y1),
    };
    if (mRect.maxX - mRect.minX < this.state.view.scale * 3 || mRect.maxY - mRect.minY < this.state.view.scale * 3) {
      this.state.selection = null;
      this.updateSelectionBar();
      return;
    }

    let didMutate = false;
    const ensureHistory = () => {
      if (!didMutate) {
        this.pushHistory();
        didMutate = true;
      }
    };

    const strokeIds = new Set();
    const imageLayerIds = new Set();
    const newImageLayers = [];

    // Crop / Snap (C) acts across ALL visible, unlocked layers
    for (const layer of this.state.layers) {
      if (layer.type === 'group') continue;
      if (!this.isLayerEffectivelyVisible(layer) || this.isLayerEffectivelyLocked(layer)) continue;

      if (layer.type === 'vector') {
        const nextStrokes = [];
        for (const s of layer.strokes || []) {
          if (!s._bounds) s._bounds = getStrokeBounds(s);
          if (!rectsIntersect(s._bounds, mRect)) {
            nextStrokes.push(s);
            continue;
          }
          const res = splitStrokeByRect(s, mRect, () => this.nextStrokeId++);
          if (res.changed) ensureHistory();
          for (const outS of res.outside) nextStrokes.push(outS);
          for (const inS of res.inside) {
            nextStrokes.push(inS);
            strokeIds.add(inS.id);
          }
        }
        layer.strokes = nextStrokes;
      } else if (layer.type === 'image' && layer._img && layer._img.complete) {
        const b = getImageLayerBounds(layer);
        if (!rectsIntersect(b, mRect)) continue;
        // If completely inside or rotated, select whole image; otherwise raster-slice like Paint
        const isFullyInside = b.minX >= mRect.minX && b.maxX <= mRect.maxX && b.minY >= mRect.minY && b.maxY <= mRect.maxY;
        if (isFullyInside || Math.abs(layer.rotation || 0) > 0.01) {
          imageLayerIds.add(layer.id);
        } else {
          const ix0 = Math.max(layer.x, mRect.minX);
          const iy0 = Math.max(layer.y, mRect.minY);
          const ix1 = Math.min(layer.x + layer.width, mRect.maxX);
          const iy1 = Math.min(layer.y + layer.height, mRect.maxY);
          if (ix1 - ix0 > 1 && iy1 - iy0 > 1) {
            ensureHistory();
            const nw = layer._img.naturalWidth;
            const nh = layer._img.naturalHeight;
            const sx0 = Math.max(0, Math.floor(((ix0 - layer.x) / layer.width) * nw));
            const sy0 = Math.max(0, Math.floor(((iy0 - layer.y) / layer.height) * nh));
            const sx1 = Math.min(nw, Math.ceil(((ix1 - layer.x) / layer.width) * nw));
            const sy1 = Math.min(nh, Math.ceil(((iy1 - layer.y) / layer.height) * nh));
            const sw = Math.max(1, sx1 - sx0);
            const sh = Math.max(1, sy1 - sy0);

            // 1. Cut-out piece canvas
            const pieceCanvas = document.createElement('canvas');
            pieceCanvas.width = sw;
            pieceCanvas.height = sh;
            pieceCanvas.getContext('2d').drawImage(layer._img, sx0, sy0, sw, sh, 0, 0, sw, sh);
            const pieceUrl = pieceCanvas.toDataURL('image/png');

            // 2. Clear hole in original image
            const remCanvas = document.createElement('canvas');
            remCanvas.width = nw;
            remCanvas.height = nh;
            const rctx = remCanvas.getContext('2d');
            rctx.drawImage(layer._img, 0, 0);
            rctx.clearRect(sx0, sy0, sw, sh);
            layer.dataUrl = remCanvas.toDataURL('image/png');
            this.hydrateImageLayer(layer);

            const pieceId = this.nextLayerId++;
            const pieceLayer = {
              id: pieceId,
              type: 'image',
              name: `${layer.name} (recorte)`,
              visible: true,
              alpha: layer.alpha,
              locked: false,
              parentId: layer.parentId ?? null,
              x: ix0,
              y: iy0,
              width: ix1 - ix0,
              height: iy1 - iy0,
              rotation: 0,
              flipX: !!layer.flipX,
              flipY: !!layer.flipY,
              dataUrl: pieceUrl,
            };
            this.hydrateImageLayer(pieceLayer);
            newImageLayers.push(pieceLayer);
            imageLayerIds.add(pieceId);
          }
        }
      }
    }

    for (const nl of newImageLayers) {
      this.state.layers.push(nl);
    }

    if (strokeIds.size === 0 && imageLayerIds.size === 0) {
      this.state.selection = null;
    } else {
      this.state.selection = { strokeIds, imageLayerIds, bounds: null };
      this.recomputeSelectionBounds();
      this.setStatus('Recorte seleccionado (arrastra para mover, Ctrl+C para copiar).');
    }
    this.renderLayersList();
    this.updateSelectionBar();
  }

  getSelectedObjects() {
    const strokes = [];
    const imageLayers = [];
    if (!this.state.selection) return { strokes, imageLayers };
    for (const layer of this.state.layers) {
      if (layer.type === 'group') continue;
      if (layer.type === 'image') {
        if (this.state.selection.imageLayerIds.has(layer.id)) imageLayers.push(layer);
      } else if (layer.type === 'vector') {
        for (const s of layer.strokes || []) {
          if (this.state.selection.strokeIds.has(s.id)) strokes.push({ stroke: s, layer });
        }
      }
    }
    return { strokes, imageLayers };
  }

  recomputeSelectionBounds() {
    if (!this.state.selection) return;
    const { strokes, imageLayers } = this.getSelectedObjects();
    if (strokes.length === 0 && imageLayers.length === 0) {
      this.state.selection = null;
      this.updateSelectionBar();
      return;
    }
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const { stroke } of strokes) {
      stroke._bounds = getStrokeBounds(stroke);
      const b = stroke._bounds;
      if (b.minX < minX) minX = b.minX;
      if (b.minY < minY) minY = b.minY;
      if (b.maxX > maxX) maxX = b.maxX;
      if (b.maxY > maxY) maxY = b.maxY;
    }
    for (const imgL of imageLayers) {
      const b = getImageLayerBounds(imgL);
      if (b.minX < minX) minX = b.minX;
      if (b.minY < minY) minY = b.minY;
      if (b.maxX > maxX) maxX = b.maxX;
      if (b.maxY > maxY) maxY = b.maxY;
    }
    this.state.selection.bounds = { minX, minY, maxX, maxY };
    this.updateSelectionBar();
  }

  updateSelectionBar() {
    const bar = document.getElementById('selection-bar');
    if (!this.state.selection) {
      bar.classList.add('hidden');
      if (this._editingTextLayerId != null) {
        this._editingTextLayerId = null;
        this._textEditHistoryId = null;
        if (this._syncTextInputPreview) this._syncTextInputPreview();
        if (this.state.tool !== 'text') {
          const tp = document.getElementById('panel-text');
          tp?.classList.add('hidden');
          tp?.classList.remove('mob-open');
        }
      }
      return;
    }
    const sc = this.state.selection.strokeIds.size;
    const ic = this.state.selection.imageLayerIds.size;
    // If a single editable text layer is selected, keep the Text panel synced & open so you can transform + edit freely!
    if (sc === 0 && ic === 1) {
      const onlyId = Array.from(this.state.selection.imageLayerIds)[0];
      const l = this.getLayerById(onlyId);
      if (l && l.textMeta) {
        if (this._editingTextLayerId !== l.id && this._loadTextLayerIntoPanel) {
          this._loadTextLayerIntoPanel(l);
        }
      } else if (this._editingTextLayerId != null) {
        this._editingTextLayerId = null;
        this._textEditHistoryId = null;
        if (this._syncTextInputPreview) this._syncTextInputPreview();
      }
    } else if (this._editingTextLayerId != null) {
      this._editingTextLayerId = null;
      this._textEditHistoryId = null;
      if (this._syncTextInputPreview) this._syncTextInputPreview();
    }
    const parts = [];
    if (sc > 0) parts.push(`${sc} trazo${sc > 1 ? 's' : ''}`);
    if (ic > 0) parts.push(`${ic} imagen${ic > 1 ? 'es' : ''}`);
    document.getElementById('selection-info').textContent = parts.join(' + ');
    document.getElementById('sel-to-shape').classList.toggle('hidden', sc === 0);
    const selColorWrap = document.getElementById('sel-color-wrap');
    const selColorInput = document.getElementById('sel-color');
    if (selColorWrap && selColorInput) {
      const selHex = this.getSelectionPrimaryColor();
      selColorWrap.classList.toggle('hidden', !selHex);
      if (selHex) selColorInput.value = selHex;
    }
    const btnDist = document.getElementById('sel-distort');
    if (btnDist) {
      btnDist.classList.toggle('hidden', sc === 0);
      btnDist.classList.toggle('active', !!this.state.selection.distortQuad);
    }
    bar.classList.remove('hidden');
  }

  getSelectionPrimaryColor() {
    if (!this.state.selection) return null;
    const { strokeIds, imageLayerIds } = this.state.selection;
    if (strokeIds.size > 0) {
      for (const layer of this.state.layers) {
        if (layer.type !== 'vector') continue;
        for (const s of layer.strokes || []) {
          if (strokeIds.has(s.id) && (s.flags & StrokeFlag.ERASER) === 0 && s.brush?.color) {
            const c = s.brush.color;
            const a = c[3] > 1e-4 ? c[3] : (s.brush.alpha ?? 1);
            const r = a > 1e-4 && a < 0.9999 ? c[0] / a : c[0];
            const g = a > 1e-4 && a < 0.9999 ? c[1] / a : c[1];
            const b = a > 1e-4 && a < 0.9999 ? c[2] / a : c[2];
            return rgb01ToHex([
              Math.max(0, Math.min(1, r)),
              Math.max(0, Math.min(1, g)),
              Math.max(0, Math.min(1, b)),
            ]);
          }
        }
      }
    }
    if (imageLayerIds.size > 0) {
      for (const id of imageLayerIds) {
        const l = this.getLayerById(id);
        if (l && l.textMeta && l.textMeta.color) return l.textMeta.color;
      }
    }
    return null;
  }

  recolorSelection(hex, pushUndo = true) {
    if (!this.state.selection || !hex) return;
    const { strokeIds, imageLayerIds } = this.state.selection;
    const [r, g, b] = hexToRgb01(hex);
    let changed = false;

    if (strokeIds.size > 0) {
      if (pushUndo) this.pushHistory();
      for (const layer of this.state.layers) {
        if (layer.type !== 'vector' || !layer.strokes || layer.strokes.length === 0) continue;
        let layerHit = false;
        for (const s of layer.strokes) {
          if (strokeIds.has(s.id) && (s.flags & StrokeFlag.ERASER) === 0) {
            layerHit = true;
            break;
          }
        }
        if (!layerHit) continue;
        // Copy-on-Write: replace layer.strokes and matched stroke objects so undo snapshots keep original colors!
        layer.strokes = layer.strokes.map((s) => {
          if (!strokeIds.has(s.id) || (s.flags & StrokeFlag.ERASER) !== 0) return s;
          const a = s.brush?.color?.[3] > 0 ? s.brush.color[3] : (s.brush?.alpha ?? 1);
          changed = true;
          return {
            ...s,
            brush: {
              ...s.brush,
              color: [r * a, g * a, b * a, a],
              alpha: a,
            },
          };
        });
      }
    }

    // If a live editable text layer is selected, update its text color cleanly through the Text panel
    if (imageLayerIds.size > 0 && this._editingTextLayerId != null && imageLayerIds.has(this._editingTextLayerId)) {
      const txtColorEl = document.getElementById('text-color');
      if (txtColorEl && txtColorEl.value.toLowerCase() !== hex.toLowerCase()) {
        txtColorEl.value = hex;
        txtColorEl.dispatchEvent(new Event('input', { bubbles: true }));
        changed = true;
      }
    }

    const selColorInput = document.getElementById('sel-color');
    if (selColorInput && selColorInput.value.toLowerCase() !== hex.toLowerCase()) {
      selColorInput.value = hex;
    }

    if (changed) {
      this.requestRender(true);
      this.scheduleAutoSave();
    }
  }

  enterDistortMode() {
    if (!this.state.selection || !this.state.selection.bounds) return;
    if (this.state.selection.distortQuad) return;
    const b = this.state.selection.bounds;
    const w = Math.max(1, b.maxX - b.minX);
    const h = Math.max(1, b.maxY - b.minY);
    const { strokes } = this.getSelectedObjects();
    this.state.selection.distortQuad = [
      [b.minX, b.minY], // TL
      [b.maxX, b.minY], // TR
      [b.maxX, b.maxY], // BR
      [b.minX, b.maxY], // BL
    ];
    this.state.selection._distortBase = strokes.map(({ stroke }) => ({
      stroke,
      uvs: stroke.points.map(([x, y]) => [(x - b.minX) / w, (y - b.minY) / h]),
    }));
    this.updateSelectionBar();
  }

  toggleDistortMode() {
    if (!this.state.selection || !this.state.selection.bounds) return;
    if (this.state.selection.distortQuad) {
      delete this.state.selection.distortQuad;
      delete this.state.selection._distortBase;
    } else {
      this.enterDistortMode();
    }
    this.updateSelectionBar();
    this.requestRender(false);
  }

  beginDistortCorner(cornerIndex, cx, cy) {
    this.pushHistory();
    const sel = this.state.selection;
    if (sel && sel._distortBase) {
      for (const item of sel._distortBase) {
        const layer = this.getLayerById(item.stroke.layerId);
        if (layer && layer.strokes) {
          const idx = layer.strokes.indexOf(item.stroke);
          if (idx >= 0) {
            const fresh = this.cloneStroke(item.stroke);
            layer.strokes[idx] = fresh;
            item.stroke = fresh;
          }
        }
      }
    }
    this.pointerMode = 'distort';
    this.distortCtx = { cornerIndex, startX: cx, startY: cy };
  }

  applyDistortCornerMove(cx, cy) {
    const sel = this.state.selection;
    if (!sel || !sel.distortQuad || !sel._distortBase || !this.distortCtx) return;
    sel.distortQuad[this.distortCtx.cornerIndex] = [cx, cy];
    const [tl, tr, br, bl] = sel.distortQuad;

    for (const item of sel._distortBase) {
      item.stroke.points = item.uvs.map(([u, v]) => {
        const w00 = (1 - u) * (1 - v);
        const w10 = u * (1 - v);
        const w11 = u * v;
        const w01 = (1 - u) * v;
        return [
          w00 * tl[0] + w10 * tr[0] + w11 * br[0] + w01 * bl[0],
          w00 * tl[1] + w10 * tr[1] + w11 * br[1] + w01 * bl[1],
        ];
      });
      item.stroke._bounds = getStrokeBounds(item.stroke);
    }
  }

  beginTransform(handleId, cx, cy) {
    this.pushHistory();
    this.pointerMode = 'transform';
    const b = { ...this.state.selection.bounds };
    const { strokes, imageLayers } = this.getSelectedObjects();

    // If any selected object belongs to a linked layer/group, transform all other linked layers together!
    const hasLinked =
      strokes.some(({ layer }) => this.isLayerEffectivelyLinked(layer)) ||
      imageLayers.some((imgL) => this.isLayerEffectivelyLinked(imgL));
    if (hasLinked) {
      const seenStrokeIds = new Set(strokes.map(({ stroke }) => stroke.id));
      const seenImgIds = new Set(imageLayers.map((l) => l.id));
      for (const l of this.state.layers) {
        if (l.type === 'group') continue;
        if (!this.isLayerEffectivelyLinked(l)) continue;
        if (!this.isLayerEffectivelyVisible(l) || this.isLayerEffectivelyLocked(l)) continue;
        if (l.type === 'image') {
          if (!seenImgIds.has(l.id)) {
            seenImgIds.add(l.id);
            imageLayers.push(l);
          }
        } else if (l.type === 'vector') {
          for (const s of l.strokes || []) {
            if (!seenStrokeIds.has(s.id)) {
              seenStrokeIds.add(s.id);
              strokes.push({ layer: l, stroke: s });
            }
          }
        }
      }
    }

    // Copy-on-write: detach only the strokes being transformed so undo snapshots remain immutable
    this.detachStrokesForMutation(strokes);

    this.transformCtx = {
      handleId,
      startX: cx,
      startY: cy,
      origBounds: b,
      origQuad: this.state.selection.distortQuad
        ? this.state.selection.distortQuad.map((p) => [p[0], p[1]])
        : null,
      centerX: (b.minX + b.maxX) / 2,
      centerY: (b.minY + b.maxY) / 2,
      startAngle: Math.atan2(cy - (b.minY + b.maxY) / 2, cx - (b.minX + b.maxX) / 2),
      origStrokes: strokes.map(({ stroke }) => ({
        stroke,
        radius: stroke.brush.radius,
        points: stroke.points.map((p) => [p[0], p[1]]),
      })),
      origImages: imageLayers.map((l) => ({
        layer: l,
        x: l.x,
        y: l.y,
        width: l.width,
        height: l.height,
        rotation: l.rotation || 0,
      })),
    };
  }

  applyTransformMove(cx, cy, lockAspect = false) {
    const t = this.transformCtx;
    if (!t) return;

    if (t.handleId === 'move') {
      const dx = cx - t.startX;
      const dy = cy - t.startY;
      for (const os of t.origStrokes) {
        os.stroke.points = os.points.map(([x, y]) => [x + dx, y + dy]);
        os.stroke._bounds = getStrokeBounds(os.stroke);
      }
      for (const oi of t.origImages) {
        oi.layer.x = oi.x + dx;
        oi.layer.y = oi.y + dy;
      }
      if (this.state.selection.distortQuad && t.origQuad) {
        this.state.selection.distortQuad = t.origQuad.map(([x, y]) => [x + dx, y + dy]);
      }
      this.state.selection.bounds = {
        minX: t.origBounds.minX + dx,
        minY: t.origBounds.minY + dy,
        maxX: t.origBounds.maxX + dx,
        maxY: t.origBounds.maxY + dy,
      };
      return;
    }

    if (t.handleId === 'rotate') {
      const ang = Math.atan2(cy - t.centerY, cx - t.centerX) - t.startAngle;
      const snapped = lockAspect ? Math.round(ang / (Math.PI / 12)) * (Math.PI / 12) : ang;
      const cos = Math.cos(snapped);
      const sin = Math.sin(snapped);
      for (const os of t.origStrokes) {
        os.stroke.points = os.points.map(([x, y]) => {
          const rx = x - t.centerX;
          const ry = y - t.centerY;
          return [t.centerX + rx * cos - ry * sin, t.centerY + rx * sin + ry * cos];
        });
        os.stroke._bounds = getStrokeBounds(os.stroke);
      }
      for (const oi of t.origImages) {
        const icx = oi.x + oi.width / 2 - t.centerX;
        const icy = oi.y + oi.height / 2 - t.centerY;
        const ncx = t.centerX + icx * cos - icy * sin;
        const ncy = t.centerY + icx * sin + icy * cos;
        oi.layer.x = ncx - oi.width / 2;
        oi.layer.y = ncy - oi.height / 2;
        oi.layer.rotation = oi.rotation + snapped;
      }
      this.recomputeSelectionBounds();
      return;
    }

    // Scale handle
    const b = t.origBounds;
    const origW = Math.max(1, b.maxX - b.minX);
    const origH = Math.max(1, b.maxY - b.minY);
    let anchorX = b.minX, anchorY = b.minY;
    let newW = origW, newH = origH;

    if (t.handleId.includes('w')) { anchorX = b.maxX; newW = b.maxX - cx; }
    else if (t.handleId.includes('e')) { anchorX = b.minX; newW = cx - b.minX; }
    if (t.handleId.includes('n')) { anchorY = b.maxY; newH = b.maxY - cy; }
    else if (t.handleId.includes('s')) { anchorY = b.minY; newH = cy - b.minY; }

    let sx = t.handleId === 'n' || t.handleId === 's' ? 1 : newW / origW;
    let sy = t.handleId === 'e' || t.handleId === 'w' ? 1 : newH / origH;
    if (Math.abs(sx) < 0.05) sx = sx >= 0 ? 0.05 : -0.05;
    if (Math.abs(sy) < 0.05) sy = sy >= 0 ? 0.05 : -0.05;

    if (lockAspect && t.handleId.length === 2) {
      const uniform = Math.max(Math.abs(sx), Math.abs(sy));
      sx = uniform * Math.sign(sx || 1);
      sy = uniform * Math.sign(sy || 1);
    }

    const avgScale = (Math.abs(sx) + Math.abs(sy)) / 2;
    for (const os of t.origStrokes) {
      os.stroke.points = os.points.map(([x, y]) => [
        anchorX + (x - anchorX) * sx,
        anchorY + (y - anchorY) * sy,
      ]);
      os.stroke.brush.radius = Math.max(1, Math.round(os.radius * avgScale));
      os.stroke._bounds = getStrokeBounds(os.stroke);
    }
    for (const oi of t.origImages) {
      const nx0 = anchorX + (oi.x - anchorX) * sx;
      const ny0 = anchorY + (oi.y - anchorY) * sy;
      const nw = oi.width * Math.abs(sx);
      const nh = oi.height * Math.abs(sy);
      oi.layer.x = sx >= 0 ? nx0 : nx0 - nw;
      oi.layer.y = sy >= 0 ? ny0 : ny0 - nh;
      oi.layer.width = Math.max(10, nw);
      oi.layer.height = Math.max(10, nh);
    }
    this.recomputeSelectionBounds();
  }

  flipSelection(flipH, flipV) {
    if (!this.state.selection || !this.state.selection.bounds) return;
    this.pushHistory();
    const b = this.state.selection.bounds;
    const cx = (b.minX + b.maxX) / 2;
    const cy = (b.minY + b.maxY) / 2;
    const { strokes, imageLayers } = this.getSelectedObjects();
    this.detachStrokesForMutation(strokes);

    for (const { stroke } of strokes) {
      stroke.points = stroke.points.map(([x, y]) => [
        flipH ? cx * 2 - x : x,
        flipV ? cy * 2 - y : y,
      ]);
      stroke._bounds = getStrokeBounds(stroke);
    }
    for (const imgL of imageLayers) {
      const icx = imgL.x + imgL.width / 2;
      const icy = imgL.y + imgL.height / 2;
      const ncx = flipH ? cx * 2 - icx : icx;
      const ncy = flipV ? cy * 2 - icy : icy;
      imgL.x = ncx - imgL.width / 2;
      imgL.y = ncy - imgL.height / 2;
      if (flipH) imgL.flipX = !imgL.flipX;
      if (flipV) imgL.flipY = !imgL.flipY;
    }
    this.recomputeSelectionBounds();
    this.requestRender();
  }

  // ==================== COPY / CUT / PASTE / DUPLICATE / DELETE ====================

  copySelection() {
    if (!this.state.selection) return;
    const { strokes, imageLayers } = this.getSelectedObjects();
    const layerIdSet = new Set(strokes.map((x) => x.layer.id));
    this.clipboard = {
      multiLayer: layerIdSet.size > 1 || (layerIdSet.size >= 1 && imageLayers.length > 0),
      strokes: strokes.map(({ stroke, layer }) => ({
        origLayerId: layer.id,
        origLayerName: layer.name,
        origParentId: layer.parentId ?? null,
        brush: { ...stroke.brush, color: [...stroke.brush.color] },
        flags: stroke.flags,
        points: stroke.points.map((p) => [p[0], p[1]]),
        pressures: stroke.pressures ? [...stroke.pressures] : undefined,
      })),
      imageLayers: imageLayers.map((l) => {
        const { _img, ...rest } = l;
        return { ...rest };
      }),
    };
    this.setStatus(
      `Copiado: ${strokes.length} trazo(s), ${imageLayers.length} imagen(es)${
        this.clipboard.multiLayer ? ` (${layerIdSet.size + imageLayers.length} capas)` : ''
      }.`
    );
  }

  cutSelection() {
    if (!this.state.selection) return;
    this.copySelection();
    this.deleteSelection();
  }

  pasteClipboard(offsetSteps = 1) {
    if (!this.clipboard) return;
    this.pushHistory();
    const offset = this.state.view.scale * 24 * offsetSteps;
    const newStrokeIds = new Set();
    const newImageIds = new Set();

    if (this.clipboard.strokes.length > 0) {
      if (this.clipboard.multiLayer) {
        // Preserve multi-layer separation when pasting across multiple layers
        const recreatedByOrigId = new Map();
        for (const s of this.clipboard.strokes) {
          let targetLayer = this.getLayerById(s.origLayerId);
          if (!targetLayer || targetLayer.type !== 'vector' || this.isLayerEffectivelyLocked(targetLayer)) {
            if (!recreatedByOrigId.has(s.origLayerId)) {
              const id = this.nextLayerId++;
              const nl = {
                id,
                type: 'vector',
                name: `${s.origLayerName || 'Capa'} (copia)`,
                visible: true,
                flags: LayerFlags.VISIBLE,
                alpha: 1.0,
                locked: false,
                parentId: this.getLayerById(s.origParentId) ? s.origParentId : null,
                strokes: [],
                effects: [],
              };
              this.state.layers.push(nl);
              recreatedByOrigId.set(s.origLayerId, nl);
            }
            targetLayer = recreatedByOrigId.get(s.origLayerId);
          }
          const clone = {
            id: this.nextStrokeId++,
            brush: { ...s.brush, color: [...s.brush.color] },
            flags: s.flags,
            points: s.points.map(([x, y]) => [x + offset, y + offset]),
            pressures: s.pressures ? [...s.pressures] : undefined,
            layerId: targetLayer.id,
          };
          clone._bounds = getStrokeBounds(clone);
          targetLayer.strokes.push(clone);
          newStrokeIds.add(clone.id);
        }
      } else {
        const layer = this.ensureActiveVectorLayer();
        for (const s of this.clipboard.strokes) {
          const clone = {
            id: this.nextStrokeId++,
            brush: { ...s.brush, color: [...s.brush.color] },
            flags: s.flags,
            points: s.points.map(([x, y]) => [x + offset, y + offset]),
            pressures: s.pressures ? [...s.pressures] : undefined,
            layerId: layer.id,
          };
          clone._bounds = getStrokeBounds(clone);
          layer.strokes.push(clone);
          newStrokeIds.add(clone.id);
        }
      }
    }

    for (const imgData of this.clipboard.imageLayers) {
      const id = this.nextLayerId++;
      const clone = {
        ...imgData,
        id,
        name: `${imgData.name} (copia)`,
        parentId: this.getLayerById(imgData.parentId) ? imgData.parentId : null,
        x: imgData.x + offset,
        y: imgData.y + offset,
      };
      this.hydrateImageLayer(clone);
      this.state.layers.push(clone);
      newImageIds.add(id);
    }

    this.state.selection = { strokeIds: newStrokeIds, imageLayerIds: newImageIds, bounds: null };
    this.recomputeSelectionBounds();
    this.renderLayersList();
    this.requestRender(true);
    this.setStatus('Pegado en el lienzo.');
  }

  duplicateSelection() {
    if (!this.state.selection) return;
    this.copySelection();
    this.pasteClipboard(1);
  }

  deleteSelection() {
    if (!this.state.selection) return;
    this.pushHistory();
    const { strokeIds, imageLayerIds } = this.state.selection;
    for (const layer of this.state.layers) {
      if (layer.type === 'vector') {
        layer.strokes = layer.strokes.filter((s) => !strokeIds.has(s.id));
      }
    }
    if (imageLayerIds.size > 0) {
      this.state.layers = this.state.layers.filter((l) => !imageLayerIds.has(l.id));
      if (this.state.layers.length === 0) {
        this.addVectorLayer('Capa 1');
      } else if (!this.state.layers.some((l) => l.id === this.state.activeLayerId)) {
        this.state.activeLayerId = this.state.layers[this.state.layers.length - 1].id;
      }
    }
    this.state.selection = null;
    this.updateSelectionBar();
    this.renderLayersList();
    this.requestRender();
    this.setStatus('Selección eliminada.');
  }

  saveSelectionAsCustomShape() {
    if (!this.state.selection) return;
    const { strokes } = this.getSelectedObjects();
    if (strokes.length === 0) return;
    const name = prompt('Nombre para la nueva forma personalizada:', 'Mi Marcador');
    if (!name) return;
    const shape = strokesToCustomShape(
      strokes.map((x) => x.stroke),
      name,
      'custom'
    );
    const list = loadCustomShapes();
    list.push(shape);
    saveCustomShapes(list);
    this.state.shapeCategory = 'custom';
    this.state.shapeId = shape.id;
    document.getElementById('shape-tabs').querySelectorAll('.tab-btn').forEach((b) =>
      b.classList.toggle('active', b.dataset.cat === 'custom')
    );
    this.renderShapesGrid();
    this.setStatus(`Forma "${shape.name}" guardada en Propias.`);
  }

  // ==================== KEYBOARD & CLIPBOARD PASTE & DRAG-DROP ====================

  bindKeyboardAndPaste() {
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        // 1. Snap overlay has its own Escape handler
        const snapOv = document.getElementById('export-snap-overlay');
        if (snapOv && !snapOv.classList.contains('hidden')) return;

        // 2. Close topmost blocking modal / lightbox (even if an input inside it is focused)
        const blockingModals = [
          'exp-fullscreen-modal',
          'export-png-modal',
          'brush-editor-modal',
          'shape-editor-modal',
          'shortcuts-modal',
          'options-modal',
          'about-modal',
          'toolbar-customize-modal',
        ];
        for (const mid of blockingModals) {
          const el = document.getElementById(mid);
          if (el && !el.classList.contains('hidden')) {
            e.preventDefault();
            el.classList.add('hidden');
            return;
          }
        }

        // 3. Close open tool flyout or dropdown menus
        const flyout = document.getElementById('tool-flyout');
        if (flyout && !flyout.classList.contains('hidden')) {
          e.preventDefault();
          flyout.classList.add('hidden');
          return;
        }
        const openMenu = document.querySelector('.menu-dropdown.open');
        if (openMenu) {
          e.preventDefault();
          openMenu.classList.remove('open');
          return;
        }

        // 4. Blur active text/number input
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') {
          e.target.blur();
          return;
        }

        // 5. Cancel any active canvas operation & clear selection
        if (this.pointerMode === 'transform' || this.pointerMode === 'distort') {
          this.pointerMode = null;
          this.transformCtx = null;
          this.distortCtx = null;
          this.undo();
        } else {
          this.pointerMode = null;
        }
        this.isShiftBrushSizing = false;
        this.state.isShiftSizing = false;
        this.state.shiftAnchorPos = null;
        this.isAltOpacitySizing = false;
        this.state.isAltOpacity = false;
        this.state.altAnchorPos = null;
        this.state.workingStroke = null;
        this.state.previewStrokes = [];
        this.state.gradientPreview = null;
        this.state.marquee = null;
        this.state.freePolyPoints = [];
        this.state.bezierState = null;
        this.state.selection = null;
        this.updateSelectionBar();
        this.setTool('pointer');
        this.requestRender(true);
        return;
      }

      if (this.shapeEditor?.isOpen()) {
        this.shapeEditor.handleKeyDown(e);
        return;
      }
      if (this.brushEditor?.isOpen()) {
        this.brushEditor.handleKeyDown(e);
        return;
      }

      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') {
        return;
      }
      const ctrl = e.ctrlKey || e.metaKey;

      // Hold Alt + move mouse -> adjust opacity (or Intensidad for smudge) live, anchored in place
      if (
        e.key === 'Alt' &&
        !e.repeat &&
        !this.pointerMode &&
        !this.isAltOpacitySizing &&
        ['brush', 'eraser', 'smudge', 'shape', 'battlegrid', 'ruler', 'symmetry', 'text', 'bucket'].includes(this.state.tool)
      ) {
        e.preventDefault();
        const anchor = this.state.cursorScreenPos
          ? [...this.state.cursorScreenPos]
          : [this.renderer.width / 2, this.renderer.height / 2];
        this.isAltOpacitySizing = true;
        this.state.isAltOpacity = true;
        this.state.altAnchorPos = anchor;
        this.altOpacityOriginX = anchor[0];
        this.altOpacityStart = this.state.tool === 'smudge' ? (this.state.toolStrength ?? 0.7) : this.state.opacity;
        this.canvasEl.style.cursor = 'none';
        this.requestRender(false);
        return;
      }

      // Milton: Hold Shift + move mouse to resize brush/eraser/smudge/shape/battlegrid/ruler/symmetry width, anchored in place
      if (
        e.key === 'Shift' &&
        !e.repeat &&
        !this.pointerMode &&
        (this.state.tool === 'brush' ||
          this.state.tool === 'eraser' ||
          this.state.tool === 'smudge' ||
          this.state.tool === 'shape' ||
          this.state.tool === 'battlegrid' ||
          this.state.tool === 'ruler' ||
          this.state.tool === 'symmetry')
      ) {
        const anchor = this.state.cursorScreenPos
          ? [...this.state.cursorScreenPos]
          : [this.renderer.width / 2, this.renderer.height / 2];
        this.isShiftBrushSizing = true;
        this.state.isShiftSizing = true;
        this.state.shiftAnchorPos = anchor;
        this.shiftSizeOriginX = anchor[0];
        this.shiftSizeStart = (this.state.tool === 'eraser' || this.state.tool === 'smudge') ? this.state.eraserSize : this.state.brushSize;
        this.canvasEl.style.cursor = 'none';
        this.requestRender(false);
        return;
      }

      // Milton: Hold Backquote (`) for Peek Out
      if (e.code === 'Backquote' && !ctrl && !e.repeat && !this.peekOutSavedView) {
        this.peekOutSavedView = {
          scale: this.state.view.scale,
          panCenter: [...this.state.view.panCenter],
        };
        this.state.view.scale = Math.min(1 << 22, this.state.view.scale * 4);
        this.updateViewStatus();
        this.requestRender(true);
        return;
      }

      if (e.key === 'F1') {
        e.preventDefault();
        const scModal = document.getElementById('shortcuts-modal');
        if (scModal.classList.contains('hidden')) {
          this.renderShortcutsModal();
          scModal.classList.remove('hidden');
        } else {
          scModal.classList.add('hidden');
        }
        return;
      }

      if (e.code === 'Tab') {
        e.preventDefault();
        document.getElementById('app').classList.toggle('hud-hidden');
        return;
      }
      if (e.code === 'Space') {
        this.isSpaceDown = true;
        this.canvasEl.style.cursor = 'grab';
        e.preventDefault();
        return;
      }

      // Ctrl shortcuts (Milton + Milliton)
      if (ctrl) {
        const lk = e.key.toLowerCase();
        if (lk === 'z') { e.preventDefault(); e.shiftKey ? this.redo() : this.undo(); return; }
        if (lk === 'y') { e.preventDefault(); this.redo(); return; }
        if (lk === 'c') { e.preventDefault(); this.copySelection(); return; }
        if (lk === 'x') { e.preventDefault(); this.cutSelection(); return; }
        if (lk === 'd') { e.preventDefault(); this.duplicateSelection(); return; }
        if (lk === 'g') { e.preventDefault(); this.groupSelectedLayers(); return; }
        if (lk === 's') { e.preventDefault(); this.saveMltDialog(e.shiftKey); return; }
        if (lk === 'o') { e.preventDefault(); this.openMltDialog(); return; }
        if (lk === 'n') {
          e.preventDefault();
          if (confirm('¿Crear un lienzo nuevo? Se perderán los cambios no guardados.')) {
            this.initNewDocument(false);
          }
          return;
        }
        if (lk === 'e') { e.preventDefault(); this.openExportPngModal(); return; }
        if (lk === '0') { e.preventDefault(); this.resetView(); return; }
        if (e.key === '=' || e.key === '+') {
          e.preventDefault();
          this.zoomAtScreenPoint(this.renderer.width / 2, this.renderer.height / 2, 1 / 1.25);
          return;
        }
        if (e.key === '-') {
          e.preventDefault();
          this.zoomAtScreenPoint(this.renderer.width / 2, this.renderer.height / 2, 1.25);
          return;
        }
        if (e.shiftKey && lk === 'i') {
          e.preventDefault();
          document.getElementById('file-import-img').click();
          return;
        }
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (this.state.selection) { e.preventDefault(); this.deleteSelection(); }
        return;
      }
      if (e.key === 'Enter') {
        if (this.state.bezierState) {
          this.commitBezierCurve();
          return;
        }
        if (this.state.freePolyPoints.length > 0) {
          this.finishFreePolygon();
          return;
        }
      }

      // Number keys 1-9, 0 -> switch between first 10 toolbar tools
      if (e.key >= '0' && e.key <= '9') {
        const idx = e.key === '0' ? 9 : parseInt(e.key, 10) - 1;
        this.toolbar?.activateSlotByIndex(idx);
        return;
      }

      const k = e.key.toLowerCase();
      if (k === 'v') this.setTool('pointer');
      else if (k === 'b') this.setTool('brush');
      else if (k === 'e') this.setTool('eraser');
      else if (k === 'i') this.setTool('eyedropper');
      else if (k === 'l') {
        // Milton: L = Line primitive
        this.state.shapeId = 'line';
        this.setTool('shape');
        this.renderShapesGrid();
      } else if (k === 'r') {
        // Milton: R = Rectangle primitive
        this.state.shapeId = 'rect';
        this.setTool('shape');
        this.renderShapesGrid();
      } else if (k === 'g') this.cycleGrid();
      else if (k === 'm') {
        // Milton: M = Toggle top menu bar
        document.getElementById('menubar').classList.toggle('hidden');
      } else if (k === 's') this.setTool('select-rect');
      else if (k === 'k') this.setTool('select-lasso');
      else if (k === 'c') this.setTool('select-crop');
      else if (k === 'a') this.setTool('battlegrid');
      else if (k === 'w') this.setTool('ruler');
      else if (k === 'y') this.setTool('symmetry');
      else if (k === 't') this.setTool('text');
      else if (k === 'f') this.setTool('bucket');
      else if (k === 'j') this.setTool('gradient');
      else if (k === 'd') this.setTool('smudge');
      else if (k === 'u') this.setTool('shape');
      else if (k === 'h') this.setTool('pan');
      else if (k === 'x') this.swapPrimarySecondaryColors?.();
      else if (k === '[') this.adjustActiveBrushSize(-3);
      else if (k === ']') this.adjustActiveBrushSize(3);
    });

    window.addEventListener('keyup', (e) => {
      if (e.key === 'Shift' && this.isShiftBrushSizing) {
        this.isShiftBrushSizing = false;
        this.state.isShiftSizing = false;
        this.state.shiftAnchorPos = null;
        this.setTool(this.state.tool);
        this.requestRender(false);
      }
      if (e.key === 'Alt' && this.isAltOpacitySizing) {
        this.isAltOpacitySizing = false;
        this.state.isAltOpacity = false;
        this.state.altAnchorPos = null;
        this.setTool(this.state.tool);
        this.requestRender(false);
      }
      if (e.code === 'Backquote' && this.peekOutSavedView) {
        this.state.view.scale = this.peekOutSavedView.scale;
        this.state.view.panCenter = this.peekOutSavedView.panCenter;
        this.peekOutSavedView = null;
        this.updateViewStatus();
        this.requestRender(true);
      }
      if (e.code === 'Space') {
        this.isSpaceDown = false;
        this.setTool(this.state.tool);
      }
    });

    // System clipboard paste (supports pasting screenshots/images OR internal Milliton selection!)
    window.addEventListener('paste', async (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      const items = Array.from(e.clipboardData?.items || []);
      const imgItem = items.find((it) => it.type.startsWith('image/'));
      if (imgItem) {
        e.preventDefault();
        const file = imgItem.getAsFile();
        if (file) await this.importImageFile(file);
        return;
      }
      if (this.clipboard) {
        e.preventDefault();
        this.pasteClipboard(1);
      }
    });
  }

  adjustActiveBrushSize(delta) {
    if (this.state.tool === 'eraser' || this.state.tool === 'smudge') {
      this.state.eraserSize = Math.max(1, Math.min(150, this.state.eraserSize + delta));
    } else {
      this.state.brushSize = Math.max(1, Math.min(150, this.state.brushSize + delta));
    }
    this.syncQuickSliders();
    this.syncMobDockUI?.();
    this.requestRender(false);
  }

  bindDragDrop() {
    const overlay = document.getElementById('drop-overlay');
    let dragCounter = 0;
    const isFileDrag = (e) => {
      const types = e.dataTransfer?.types;
      return !!types && Array.from(types).includes('Files');
    };

    window.addEventListener('dragenter', (e) => {
      if (!isFileDrag(e)) return;
      e.preventDefault();
      dragCounter++;
      overlay.classList.remove('hidden');
    });
    window.addEventListener('dragover', (e) => {
      if (!isFileDrag(e)) return;
      e.preventDefault();
    });
    window.addEventListener('dragleave', (e) => {
      if (!isFileDrag(e)) return;
      dragCounter--;
      if (dragCounter <= 0) {
        dragCounter = 0;
        overlay.classList.add('hidden');
      }
    });
    window.addEventListener('drop', async (e) => {
      if (!isFileDrag(e)) return;
      e.preventDefault();
      dragCounter = 0;
      overlay.classList.add('hidden');
      const files = Array.from(e.dataTransfer?.files || []);
      for (const f of files) {
        if (f.name.toLowerCase().endsWith('.mlt')) {
          await this.loadMltFile(f);
        } else if (f.name.toLowerCase().endsWith('.json')) {
          await this.loadSidecarFile(f);
        } else if (f.type.startsWith('image/')) {
          await this.importImageFile(f);
        }
      }
    });
  }

  // ==================== FILE I/O (.MLT + SIDECAR + PNG) ====================

  async openMltDialog() {
    // Native Windows Open dialog when running inside Milliton.exe (zero browser permission prompts)
    if (this.desktopToken) {
      try {
        const res = await fetch('/__api/open', {
          method: 'POST',
          headers: { 'X-Milliton-Token': this.desktopToken },
        });
        if (res.status === 200) {
          const buf = await res.arrayBuffer();
          this.nativeFilePath = this.b64DecodeUtf8(res.headers.get('X-File-Path'));
          const fname = this.b64DecodeUtf8(res.headers.get('X-File-Name')) || 'Sin título.mlt';
          await this.loadMltBuffer(buf, fname, true);
        }
        return;
      } catch (err) {
        console.warn('Fallback a selector web:', err);
      }
    }

    if (window.showOpenFilePicker) {
      try {
        const [handle] = await window.showOpenFilePicker({
          types: [{ description: 'Archivo Milton (.mlt)', accept: { 'application/x-milton': ['.mlt'] } }],
        });
        this.fileHandle = handle;
        const file = await handle.getFile();
        await this.loadMltFile(file);
        return;
      } catch (err) {
        if (err.name === 'AbortError') return;
      }
    }
    document.getElementById('file-open-mlt').click();
  }

  async loadMltFile(file) {
    try {
      const buf = await file.arrayBuffer();
      await this.loadMltBuffer(buf, file.name, true);
    } catch (err) {
      alert('No se pudo abrir el archivo .mlt:\n' + err.message);
    }
  }

  async loadMltBuffer(buf, fileName, persistLast = true) {
    const doc = parseMlt(buf);
    this.docName = fileName;
    document.getElementById('doc-name').textContent = this.docName;

    this.state.view = {
      ...doc.view,
      screenSize: [this.renderer.width, this.renderer.height],
      zoomCenter: [this.renderer.width / 2, this.renderer.height / 2],
    };
    document.getElementById('bg-color-input').value = rgb01ToHex(doc.view.backgroundColor);

    this.state.layers = doc.layers;
    let maxId = doc.layerGuid || 1;
    let maxStrokeId = 1;
    for (const l of this.state.layers) {
      if (l.id >= maxId) maxId = l.id + 1;
      for (const s of l.strokes || []) {
        if (s.id >= maxStrokeId) maxStrokeId = s.id + 1;
      }
    }

    // Restore embedded Milliton image layers & groups if present
    if (doc.extension) {
      this.applyExtensionData(doc.extension);
      for (const l of this.state.layers) {
        if (l.id >= maxId) maxId = l.id + 1;
      }
    }

    this.nextLayerId = maxId;
    this.nextStrokeId = maxStrokeId;
    this.state.activeLayerId =
      this.state.layers.find((l) => l.id === doc.view.workingLayerId)?.id || this.state.layers[0]?.id || 1;
    this.state.selectedLayerIds = new Set([this.state.activeLayerId]);

    if (doc.colorButtons && doc.colorButtons.length > 0) {
      const loaded = doc.colorButtons
        .filter((rgba) => rgba && (rgba[3] ?? 1) > 0.01)
        .slice(0, 12)
        .map((rgba) => rgb01ToHex(rgba));
      if (loaded.length > 0) {
        this.state.recentColors = loaded;
        this.renderSwatches();
      }
    }

    this.state.selection = null;
    this.undoStack = [];
    this.redoStack = [];
    this.resetAutoSaveWorkerCache();
    this.updateSelectionBar();
    this.updateViewStatus();
    this.renderLayersList();
    this.requestRender(true);

    if (persistLast) {
      this.saveCameraStateSync();
      idbSaveLastCanvas({
        name: fileName,
        bytes: new Uint8Array(buf),
        handle: this.fileHandle || null,
        nativeFilePath: this.nativeFilePath || null,
        undoStack: [],
        redoStack: [],
      });
    }

    this.setStatus(
      `Abierto ${fileName} (Milton v${doc.version}, ${this.state.layers.length} capa(s)${
        doc.extension ? ' + extensión Milliton' : ''
      }).`
    );
  }

  applyExtensionData(ext) {
    if (!ext) return;
    const byId = new Map(this.state.layers.map((l) => [l.id, l]));
    if (Array.isArray(ext.groups)) {
      for (const g of ext.groups) {
        byId.set(g.id, { ...g, type: 'group' });
      }
    }
    if (Array.isArray(ext.imageLayers)) {
      for (const img of ext.imageLayers) {
        const layer = { ...img, type: 'image' };
        this.hydrateImageLayer(layer);
        byId.set(layer.id, layer);
      }
    }
    if (ext.zoomUnlocked) {
      this.state.zoomUnlocked = true;
    }
    if (ext.strokeStyles && typeof ext.strokeStyles === 'object') {
      for (const l of byId.values()) {
        if (l.type === 'vector' && Array.isArray(l.strokes)) {
          for (const s of l.strokes) {
            if (ext.strokeStyles[s.id]) s.brushPreset = ext.strokeStyles[s.id];
          }
        }
      }
    }
    if (ext.parentMap && typeof ext.parentMap === 'object') {
      for (const [idStr, parentId] of Object.entries(ext.parentMap)) {
        const l = byId.get(Number(idStr));
        if (l) l.parentId = parentId;
      }
    }
    if (Array.isArray(ext.layerOrder) && ext.layerOrder.length > 0) {
      const ordered = [];
      for (const id of ext.layerOrder) {
        if (byId.has(id)) {
          ordered.push(byId.get(id));
          byId.delete(id);
        }
      }
      for (const leftover of byId.values()) ordered.push(leftover);
      this.state.layers = ordered;
    } else {
      this.state.layers = Array.from(byId.values());
    }
  }

  async loadSidecarFile(file) {
    try {
      const ext = JSON.parse(await file.text());
      this.pushHistory();
      this.applyExtensionData(ext);
      this.renderLayersList();
      this.requestRender();
      this.setStatus(`Capas de imagen cargadas desde ${file.name}.`);
    } catch (err) {
      alert('Error cargando archivo adjunto: ' + err.message);
    }
  }

  async saveMltDialog(forceSaveAs = false) {
    const extData = (this.settings.saveImages || this.state.zoomUnlocked)
      ? buildMillitonExtension(this.state.layers, { zoomUnlocked: !!this.state.zoomUnlocked })
      : null;
    const embedExt = this.settings.saveImages && this.settings.saveMode === 'embedded';

    const doc = {
      view: this.state.view,
      layerGuid: this.nextLayerId,
      layers: this.state.layers,
      pickerRgb: hexToRgb01(this.state.color),
      colorButtons: this.state.recentColors.map((hex) => [...hexToRgb01(hex), 1.0]),
      brushes: [this.makeBrush(false), this.makeBrush(true), this.makeBrush(false)],
      brushSizes: [this.state.brushSize, this.state.eraserSize, this.state.brushSize],
      gridRows: 4,
      gridColumns: 4,
    };

    const mltBytes = serializeMlt(doc, {
      embedExtension: embedExt,
      extensionData: extData,
    });

    let savedName = /\.mlt$/i.test(this.docName) ? this.docName : `${this.docName}.mlt`;

    // Native desktop mode (Milliton.exe): silent direct save with ZERO browser permission popups!
    if (this.desktopToken) {
      try {
        if (!forceSaveAs && this.nativeFilePath) {
          const res = await fetch('/__api/save', {
            method: 'POST',
            headers: {
              'X-Milliton-Token': this.desktopToken,
              'X-File-Path': this.b64EncodeUtf8(this.nativeFilePath),
            },
            body: mltBytes,
          });
          if (res.ok) {
            savedName = this.b64DecodeUtf8(res.headers.get('X-File-Name')) || savedName;
            this.docName = savedName;
            document.getElementById('doc-name').textContent = this.docName;
            idbSaveLastCanvas({
              name: savedName,
              bytes: new Uint8Array(mltBytes),
              handle: null,
              nativeFilePath: this.nativeFilePath,
            });
            if (this.settings.saveImages && this.settings.saveMode === 'sidecar' && extData) {
              const sidecarName = `${savedName}.milliton.json`;
              this.downloadBlob(new Blob([JSON.stringify(extData, null, 2)], { type: 'application/json' }), sidecarName);
            }
            this.setStatus(`Guardado ${savedName} (${(mltBytes.byteLength / 1024).toFixed(1)} KB).`);
            return;
          }
        }

        const res = await fetch('/__api/save-as', {
          method: 'POST',
          headers: {
            'X-Milliton-Token': this.desktopToken,
            'X-Suggested-Name': this.b64EncodeUtf8(savedName),
          },
          body: mltBytes,
        });
        if (res.status === 204) return; // cancelled
        if (res.ok) {
          this.nativeFilePath = this.b64DecodeUtf8(res.headers.get('X-File-Path'));
          savedName = this.b64DecodeUtf8(res.headers.get('X-File-Name')) || savedName;
          this.docName = savedName;
          document.getElementById('doc-name').textContent = this.docName;
          idbSaveLastCanvas({
            name: savedName,
            bytes: new Uint8Array(mltBytes),
            handle: null,
            nativeFilePath: this.nativeFilePath,
          });
          if (this.settings.saveImages && this.settings.saveMode === 'sidecar' && extData) {
            const sidecarName = `${savedName}.milliton.json`;
            this.downloadBlob(new Blob([JSON.stringify(extData, null, 2)], { type: 'application/json' }), sidecarName);
          }
          this.setStatus(`Guardado ${savedName} (${(mltBytes.byteLength / 1024).toFixed(1)} KB).`);
          return;
        }
      } catch (err) {
        console.warn('Fallback a guardado web:', err);
      }
    }

    // Direct overwrite when Ctrl+S is pressed and we already have an open/saved file handle
    if (!forceSaveAs && this.fileHandle && this.fileHandle.createWritable) {
      try {
        if (this.fileHandle.queryPermission) {
          const perm = await this.fileHandle.queryPermission({ mode: 'readwrite' });
          if (perm !== 'granted' && this.fileHandle.requestPermission) {
            const req = await this.fileHandle.requestPermission({ mode: 'readwrite' });
            if (req !== 'granted') forceSaveAs = true;
          }
        }
        if (!forceSaveAs) {
          const writable = await this.fileHandle.createWritable();
          await writable.write(mltBytes);
          await writable.close();
          savedName = this.fileHandle.name || savedName;
          this.docName = savedName;
          document.getElementById('doc-name').textContent = this.docName;
        }
      } catch (err) {
        if (err.name === 'AbortError') return;
        forceSaveAs = true;
      }
    }

    if (forceSaveAs || !this.fileHandle || !this.fileHandle.createWritable) {
      if (window.showSaveFilePicker) {
        try {
          const handle = await window.showSaveFilePicker({
            suggestedName: savedName,
            types: [{ description: 'Archivo Milton (.mlt)', accept: { 'application/x-milton': ['.mlt'] } }],
          });
          this.fileHandle = handle;
          savedName = handle.name;
          this.docName = savedName;
          document.getElementById('doc-name').textContent = this.docName;
          const writable = await handle.createWritable();
          await writable.write(mltBytes);
          await writable.close();
        } catch (err) {
          if (err.name === 'AbortError') return;
          this.downloadBlob(new Blob([mltBytes], { type: 'application/octet-stream' }), savedName);
        }
      } else {
        this.downloadBlob(new Blob([mltBytes], { type: 'application/octet-stream' }), savedName);
      }
    }

    // Remember last saved canvas in IndexedDB for automatic reopen
    idbSaveLastCanvas({
      name: savedName,
      bytes: new Uint8Array(mltBytes),
      handle: this.fileHandle || null,
    });

    // If sidecar mode is active and there are image layers, also save the sidecar JSON
    if (this.settings.saveImages && this.settings.saveMode === 'sidecar' && extData) {
      const sidecarName = `${savedName}.milliton.json`;
      this.downloadBlob(new Blob([JSON.stringify(extData, null, 2)], { type: 'application/json' }), sidecarName);
      this.setStatus(`Guardado ${savedName} + adjunto ${sidecarName}.`);
    } else {
      this.setStatus(
        `Guardado ${savedName} (${(mltBytes.byteLength / 1024).toFixed(1)} KB${
          embedExt && extData ? ' · con imágenes embebidas' : ''
        }).`
      );
    }
  }

  downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  readExportPngOptions() {
    const SAFE_SIDE = 12000;
    const SAFE_PIXELS = 64_000_000; // 64 MP safe browser canvas ceiling
    const HARD_SIDE = 32767;
    const unlocked = !!this.exportUnlockLimit;

    const baseW = Math.max(64, Math.min(HARD_SIDE, parseInt(document.getElementById('png-width').value, 10) || 1920));
    const baseH = Math.max(64, Math.min(HARD_SIDE, parseInt(document.getElementById('png-height').value, 10) || 1080));
    const rawMult = parseFloat(document.getElementById('png-quality-mult')?.value) || 1;
    const mult = Math.max(0.25, Math.min(unlocked ? 32 : 16, rawMult));

    let width = Math.round(baseW * mult);
    let height = Math.round(baseH * mult);
    const exceedsSafe = width > SAFE_SIDE || height > SAFE_SIDE || width * height > SAFE_PIXELS;
    let clamped = false;

    if (!unlocked) {
      if (width > SAFE_SIDE || height > SAFE_SIDE) {
        const s = SAFE_SIDE / Math.max(width, height);
        width = Math.max(64, Math.round(width * s));
        height = Math.max(64, Math.round(height * s));
        clamped = true;
      }
      if (width * height > SAFE_PIXELS) {
        const s = Math.sqrt(SAFE_PIXELS / (width * height));
        width = Math.max(64, Math.round(width * s));
        height = Math.max(64, Math.round(height * s));
        clamped = true;
      }
    } else if (width > HARD_SIDE || height > HARD_SIDE) {
      const s = HARD_SIDE / Math.max(width, height);
      width = Math.max(64, Math.round(width * s));
      height = Math.max(64, Math.round(height * s));
      clamped = true;
    }

    const gridType = document.getElementById('exp-grid-type').value;
    const gridVal = Math.max(0.3, parseFloat(document.getElementById('exp-grid-size').value) || 2.54);
    const gridUnit = document.getElementById('exp-grid-unit').value;
    const gridColor = document.getElementById('exp-grid-color').value || '#1e293b';
    const gridLineWidth = Math.max(0.5, parseFloat(document.getElementById('exp-grid-width').value) || 2);
    const gridOpacity = Math.max(0.05, Math.min(1, (parseInt(document.getElementById('exp-grid-opacity').value, 10) || 55) / 100));
    const inkSaver = document.getElementById('png-ink-saver').checked;
    const transparentBg = document.getElementById('png-transparent').checked;

    const landscape = width >= height;
    const pageWcm = landscape ? 29.7 : 21.0;
    const pageHcm = landscape ? 21.0 : 29.7;
    const cellPx = gridUnit === 'cm' ? (gridVal / pageWcm) * width : gridVal * (width / baseW);

    const warnBox = document.getElementById('png-limit-warn');
    if (warnBox) {
      warnBox.classList.toggle('hidden', !exceedsSafe && !unlocked);
    }

    const finalResEl = document.getElementById('png-final-res');
    if (finalResEl) {
      const mp = ((width * height) / 1_000_000).toFixed(1);
      if (unlocked && exceedsSafe) {
        finalResEl.textContent = `Output: ${width}×${height} px (${mp} MP · ${mult}x — UNLOCKED)`;
        finalResEl.style.color = '#ef4444';
      } else if (clamped) {
        finalResEl.textContent = `Output: ${width}×${height} px (${mp} MP — capped at safe 64 MP / 12000 px max)`;
        finalResEl.style.color = '#d99a4e';
      } else {
        finalResEl.textContent = `Output: ${width}×${height} px (${mp} MP · ${mult}x)`;
        finalResEl.style.color = '';
      }
    }

    return {
      width, height, baseW, baseH, mult, clamped,
      gridType, gridVal, gridUnit, cellPx,
      gridColor, gridLineWidth: gridLineWidth * (width / baseW), gridOpacity, inkSaver, transparentBg,
      pageWcm, pageHcm,
    };
  }

  openExportPngModal() {
    const modal = document.getElementById('export-png-modal');
    if (!this.exportRegion && this.exportFormatMode === 'free') {
      document.getElementById('png-width').value = Math.round(this.renderer.width);
      document.getElementById('png-height').value = Math.round(this.renderer.height);
    }
    modal.classList.remove('hidden');
    document.getElementById('exp-grid-opts').classList.toggle(
      'disabled',
      document.getElementById('exp-grid-type').value === 'none'
    );
    if (this._syncExportPresetBtns) this._syncExportPresetBtns();
    this.updateA4ExportPreview();
  }

  startExportSnapRegion() {
    const modal = document.getElementById('export-png-modal');
    const overlay = document.getElementById('export-snap-overlay');
    const snapCanvas = document.getElementById('export-snap-canvas');
    const btnConfirm = document.getElementById('btn-snap-confirm');
    const btnCancel = document.getElementById('btn-snap-cancel');
    const btnZoomIn = document.getElementById('btn-snap-zin');
    const btnZoomOut = document.getElementById('btn-snap-zout');
    if (!overlay || !snapCanvas) return;

    const appEl = document.getElementById('app');
    const wasHudHidden = appEl?.classList.contains('hud-hidden');
    appEl?.classList.add('hud-hidden');

    modal.classList.add('hidden');
    overlay.classList.remove('hidden');
    snapCanvas.width = window.innerWidth;
    snapCanvas.height = window.innerHeight;
    const ctx = snapCanvas.getContext('2d');

    // Keep crop box in canvas coordinates so wheel zoom & pan keep it anchored to the artwork!
    let box = this.exportRegion
      ? {
          minX: this.exportRegion.cx - this.exportRegion.canvasW / 2,
          maxX: this.exportRegion.cx + this.exportRegion.canvasW / 2,
          minY: this.exportRegion.cy - this.exportRegion.canvasH / 2,
          maxY: this.exportRegion.cy + this.exportRegion.canvasH / 2,
        }
      : null;

    let mode = null; // 'draw' | 'move' | 'nw'|'n'|'ne'|'e'|'se'|'s'|'sw'|'w' | 'pan'
    let dragStartScreen = [0, 0];
    let dragStartCanvas = [0, 0];
    let origBox = null;
    let panOrigCenter = null;

    const getBoxScreen = () => {
      if (!box) return null;
      const rect = this.canvasEl.getBoundingClientRect();
      const [sx0, sy0] = canvasToScreen(this.state.view, box.minX, box.minY);
      const [sx1, sy1] = canvasToScreen(this.state.view, box.maxX, box.maxY);
      const x0 = Math.min(sx0, sx1) + rect.left;
      const y0 = Math.min(sy0, sy1) + rect.top;
      const x1 = Math.max(sx0, sx1) + rect.left;
      const y1 = Math.max(sy0, sy1) + rect.top;
      return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
    };

    const getHandles = (sr) => {
      if (!sr) return [];
      const mx = (sr.x0 + sr.x1) / 2;
      const my = (sr.y0 + sr.y1) / 2;
      return [
        { id: 'nw', x: sr.x0, y: sr.y0, cursor: 'nwse-resize' },
        { id: 'n', x: mx, y: sr.y0, cursor: 'ns-resize' },
        { id: 'ne', x: sr.x1, y: sr.y0, cursor: 'nesw-resize' },
        { id: 'e', x: sr.x1, y: my, cursor: 'ew-resize' },
        { id: 'se', x: sr.x1, y: sr.y1, cursor: 'nwse-resize' },
        { id: 's', x: mx, y: sr.y1, cursor: 'ns-resize' },
        { id: 'sw', x: sr.x0, y: sr.y1, cursor: 'nesw-resize' },
        { id: 'w', x: sr.x0, y: my, cursor: 'ew-resize' },
      ];
    };

    const syncConfirmBtn = () => {
      if (btnConfirm) btnConfirm.classList.toggle('hidden', !box);
    };

    const drawOverlay = () => {
      if (snapCanvas.width !== window.innerWidth || snapCanvas.height !== window.innerHeight) {
        snapCanvas.width = window.innerWidth;
        snapCanvas.height = window.innerHeight;
      }
      ctx.clearRect(0, 0, snapCanvas.width, snapCanvas.height);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.fillRect(0, 0, snapCanvas.width, snapCanvas.height);

      const sr = getBoxScreen();
      if (sr && sr.w > 2 && sr.h > 2) {
        ctx.clearRect(sr.x0, sr.y0, sr.w, sr.h);
        ctx.strokeStyle = '#6897cf';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 3]);
        ctx.strokeRect(sr.x0 + 0.5, sr.y0 + 0.5, sr.w - 1, sr.h - 1);
        ctx.setLineDash([]);

        // Draw 8 resize handles
        for (const h of getHandles(sr)) {
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#3b6ea5';
          ctx.lineWidth = 1.2;
          ctx.fillRect(h.x - 4, h.y - 4, 8, 8);
          ctx.strokeRect(h.x - 4, h.y - 4, 8, 8);
        }

        // Dimensions badge
        const pxW = Math.round(sr.w);
        const pxH = Math.round(sr.h);
        const label = `${pxW} × ${pxH} px`;
        ctx.font = '11px "Segoe UI", system-ui, sans-serif';
        const tw = ctx.measureText(label).width + 10;
        const lx = Math.max(6, Math.min(snapCanvas.width - tw - 6, sr.x0));
        const ly = sr.y0 > 26 ? sr.y0 - 20 : sr.y1 + 6;
        ctx.fillStyle = 'rgba(24, 24, 28, 0.88)';
        ctx.fillRect(lx, ly, tw, 17);
        ctx.fillStyle = '#e5e7eb';
        ctx.fillText(label, lx + 5, ly + 12);
      }
      syncConfirmBtn();
    };
    drawOverlay();

    const cleanup = () => {
      overlay.classList.add('hidden');
      if (!wasHudHidden) appEl?.classList.remove('hud-hidden');
      overlay.removeEventListener('pointerdown', onDown);
      overlay.removeEventListener('wheel', onSnapWheel);
      btnConfirm?.removeEventListener('click', confirmSnap);
      btnCancel?.removeEventListener('click', cancelSnap);
      btnZoomIn?.removeEventListener('click', onSnapZoomIn);
      btnZoomOut?.removeEventListener('click', onSnapZoomOut);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('keydown', onKey);
    };

    const onSnapZoomIn = () => {
      this.zoomAtScreenPoint(this.renderer.width / 2, this.renderer.height / 2, 1 / 1.25);
      drawOverlay();
    };
    const onSnapZoomOut = () => {
      this.zoomAtScreenPoint(this.renderer.width / 2, this.renderer.height / 2, 1.25);
      drawOverlay();
    };

    const confirmSnap = () => {
      if (box) {
        const cw = Math.abs(box.maxX - box.minX);
        const ch = Math.abs(box.maxY - box.minY);
        const screenW = cw / this.state.view.scale;
        const screenH = ch / this.state.view.scale;
        if (screenW >= 8 && screenH >= 8) {
          this.exportRegion = {
            cx: (box.minX + box.maxX) / 2,
            cy: (box.minY + box.maxY) / 2,
            canvasW: cw,
            canvasH: ch,
            screenW,
            screenH,
          };
          if (this.exportFormatMode === 'free') {
            document.getElementById('png-width').value = Math.max(64, Math.round(screenW));
            document.getElementById('png-height').value = Math.max(64, Math.round(screenH));
          }
        }
      }
      cleanup();
      modal.classList.remove('hidden');
      if (this._syncExportPresetBtns) this._syncExportPresetBtns();
      this.updateA4ExportPreview();
    };

    const cancelSnap = () => {
      cleanup();
      modal.classList.remove('hidden');
    };

    const onSnapWheel = (e) => {
      e.preventDefault();
      const [sx, sy] = this.getScreenPos(e);
      const factor = e.deltaY > 0 ? 1.14 : 1 / 1.14;
      this.zoomAtScreenPoint(sx, sy, factor);
      drawOverlay();
    };

    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        cancelSnap();
      } else if (e.key === 'Enter' && box) {
        e.preventDefault();
        confirmSnap();
      }
    };

    const clientToCanvas = (clientX, clientY) => {
      const rect = this.canvasEl.getBoundingClientRect();
      return screenToCanvas(this.state.view, clientX - rect.left, clientY - rect.top);
    };

    const onDown = (e) => {
      if (e.target.closest('.export-snap-banner')) return;
      if (e.button === 1 || this.isSpaceDown) {
        mode = 'pan';
        dragStartScreen = [e.clientX, e.clientY];
        panOrigCenter = [...this.state.view.panCenter];
        overlay.style.cursor = 'grabbing';
        return;
      }
      if (e.button !== 0) return;

      const sr = getBoxScreen();
      if (sr) {
        const hitH = getHandles(sr).find((h) => Math.hypot(h.x - e.clientX, h.y - e.clientY) <= 10);
        if (hitH) {
          mode = hitH.id;
          dragStartCanvas = clientToCanvas(e.clientX, e.clientY);
          origBox = { ...box };
          return;
        }
        if (e.clientX >= sr.x0 && e.clientX <= sr.x1 && e.clientY >= sr.y0 && e.clientY <= sr.y1) {
          mode = 'move';
          dragStartCanvas = clientToCanvas(e.clientX, e.clientY);
          origBox = { ...box };
          overlay.style.cursor = 'move';
          return;
        }
      }

      // Start drawing a fresh crop box
      mode = 'draw';
      const [cx, cy] = clientToCanvas(e.clientX, e.clientY);
      dragStartCanvas = [cx, cy];
      box = { minX: cx, maxX: cx, minY: cy, maxY: cy };
      drawOverlay();
    };

    const onMove = (e) => {
      if (!mode) {
        // Hover cursor feedback over handles / box
        const sr = getBoxScreen();
        if (sr) {
          const hitH = getHandles(sr).find((h) => Math.hypot(h.x - e.clientX, h.y - e.clientY) <= 10);
          if (hitH) overlay.style.cursor = hitH.cursor;
          else if (e.clientX >= sr.x0 && e.clientX <= sr.x1 && e.clientY >= sr.y0 && e.clientY <= sr.y1) overlay.style.cursor = 'move';
          else overlay.style.cursor = 'crosshair';
        } else {
          overlay.style.cursor = 'crosshair';
        }
        return;
      }

      if (mode === 'pan' && panOrigCenter) {
        const dx = e.clientX - dragStartScreen[0];
        const dy = e.clientY - dragStartScreen[1];
        const cos = Math.cos(this.state.view.angle);
        const sin = Math.sin(this.state.view.angle);
        const rdx = dx * cos - dy * sin;
        const rdy = dx * sin + dy * cos;
        this.state.view.panCenter = [
          panOrigCenter[0] - rdx * this.state.view.scale,
          panOrigCenter[1] - rdy * this.state.view.scale,
        ];
        this.requestRender(true);
        drawOverlay();
        return;
      }

      const [cx, cy] = clientToCanvas(e.clientX, e.clientY);
      if (mode === 'draw') {
        box = {
          minX: Math.min(dragStartCanvas[0], cx),
          maxX: Math.max(dragStartCanvas[0], cx),
          minY: Math.min(dragStartCanvas[1], cy),
          maxY: Math.max(dragStartCanvas[1], cy),
        };
      } else if (mode === 'move' && origBox) {
        const dx = cx - dragStartCanvas[0];
        const dy = cy - dragStartCanvas[1];
        box = {
          minX: origBox.minX + dx,
          maxX: origBox.maxX + dx,
          minY: origBox.minY + dy,
          maxY: origBox.maxY + dy,
        };
      } else if (origBox) {
        let { minX, maxX, minY, maxY } = origBox;
        if (mode.includes('w')) minX = cx;
        if (mode.includes('e')) maxX = cx;
        if (mode.includes('n')) minY = cy;
        if (mode.includes('s')) maxY = cy;
        box = {
          minX: Math.min(minX, maxX),
          maxX: Math.max(minX, maxX),
          minY: Math.min(minY, maxY),
          maxY: Math.max(minY, maxY),
        };
      }
      drawOverlay();
    };

    const onUp = () => {
      if (!mode) return;
      if (mode === 'draw' && box) {
        const sr = getBoxScreen();
        if (!sr || sr.w < 8 || sr.h < 8) box = null;
      }
      mode = null;
      origBox = null;
      overlay.style.cursor = 'crosshair';
      drawOverlay();
    };

    overlay.addEventListener('pointerdown', onDown);
    overlay.addEventListener('wheel', onSnapWheel, { passive: false });
    btnConfirm?.addEventListener('click', confirmSnap);
    btnCancel?.addEventListener('click', cancelSnap);
    btnZoomIn?.addEventListener('click', onSnapZoomIn);
    btnZoomOut?.addEventListener('click', onSnapZoomOut);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('keydown', onKey);
  }

  renderExportToCanvas(width, height, opts) {
    const outCanvas = document.createElement('canvas');
    const expRenderer = new CanvasRenderer(outCanvas);
    expRenderer.dpr = 1;
    expRenderer.width = width;
    expRenderer.height = height;
    outCanvas.width = width;
    outCanvas.height = height;
    expRenderer.sceneCanvas.width = width;
    expRenderer.sceneCanvas.height = height;
    expRenderer.sceneCtx = expRenderer.sceneCanvas.getContext('2d', { alpha: true });
    expRenderer.layerCanvas.width = width;
    expRenderer.layerCanvas.height = height;
    expRenderer.strokeCanvas.width = width;
    expRenderer.strokeCanvas.height = height;

    let exportView;
    if (this.exportRegion) {
      const regScale = Math.max(this.exportRegion.canvasW / width, this.exportRegion.canvasH / height);
      exportView = {
        ...this.state.view,
        panCenter: [this.exportRegion.cx, this.exportRegion.cy],
        screenSize: [width, height],
        zoomCenter: [width / 2, height / 2],
        scale: regScale,
      };
    } else {
      const scaleFactor = Math.min(width / this.renderer.width, height / this.renderer.height);
      exportView = {
        ...this.state.view,
        screenSize: [width, height],
        zoomCenter: [width / 2, height / 2],
        scale: this.state.view.scale / scaleFactor,
      };
    }

    const exportState = {
      ...this.state,
      view: exportView,
      gridEnabled: false,
      selection: null,
      workingStroke: null,
      previewStrokes: [],
      freePolyPoints: [],
      marquee: null,
      cursorScreenPos: null,
    };

    expRenderer.renderSceneToCache(exportState, opts.transparentBg && !opts.inkSaver);

    if (opts.inkSaver) {
      applyInkSaverFilter(expRenderer.sceneCtx, width, height);
    }

    if (opts.gridType && opts.gridType !== 'none') {
      const ratio = width / opts.width;
      drawExportBattleGrid(expRenderer.sceneCtx, width, height, {
        type: opts.gridType,
        cellPx: opts.cellPx * ratio,
        color: opts.inkSaver ? '#222222' : opts.gridColor,
        lineWidth: Math.max(0.7, opts.gridLineWidth * ratio),
        opacity: opts.gridOpacity,
      });
    }

    return expRenderer.sceneCanvas;
  }

  drawPreviewToTargetCanvas(targetCanvas, maxW, maxH) {
    const opts = this.readExportPngOptions();
    const isA4 = this.exportFormatMode === 'a4v' || this.exportFormatMode === 'a4h';
    const pctx = targetCanvas.getContext('2d');

    if (isA4) {
      const landscape = this.exportFormatMode === 'a4h' || opts.width >= opts.height;
      const a4Aspect = landscape ? 29.7 / 21.0 : 21.0 / 29.7;
      let a4W = maxW;
      let a4H = Math.round(maxW / a4Aspect);
      if (a4H > maxH) {
        a4H = maxH;
        a4W = Math.round(maxH * a4Aspect);
      }
      targetCanvas.width = Math.max(32, a4W);
      targetCanvas.height = Math.max(32, a4H);
      pctx.fillStyle = '#ffffff';
      pctx.fillRect(0, 0, targetCanvas.width, targetCanvas.height);

      const imgAspect = opts.width / opts.height;
      let drawW = targetCanvas.width, drawH = targetCanvas.height, ox = 0, oy = 0;
      if (imgAspect > a4Aspect) {
        drawH = Math.round(targetCanvas.width / imgAspect);
        oy = Math.round((targetCanvas.height - drawH) / 2);
      } else {
        drawW = Math.round(targetCanvas.height * imgAspect);
        ox = Math.round((targetCanvas.width - drawW) / 2);
      }
      const rendered = this.renderExportToCanvas(Math.max(32, drawW), Math.max(32, drawH), opts);
      pctx.drawImage(rendered, ox, oy);

      // Subtle A4 printable margin frame (5 mm)
      const m = Math.round((0.5 / opts.pageWcm) * targetCanvas.width);
      pctx.strokeStyle = 'rgba(200, 80, 80, 0.35)';
      pctx.setLineDash([3, 3]);
      pctx.strokeRect(m + 0.5, m + 0.5, targetCanvas.width - m * 2 - 1, targetCanvas.height - m * 2 - 1);
      pctx.setLineDash([]);
    } else {
      // General preview matching exact output aspect ratio (no forced A4 frame)
      const imgAspect = opts.width / opts.height;
      let drawW = maxW;
      let drawH = Math.round(maxW / imgAspect);
      if (drawH > maxH) {
        drawH = maxH;
        drawW = Math.round(maxH * imgAspect);
      }
      targetCanvas.width = Math.max(32, drawW);
      targetCanvas.height = Math.max(32, drawH);
      if (opts.transparentBg && !opts.inkSaver) {
        // Checkerboard background for transparent PNG preview
        const sq = 10;
        for (let y = 0; y < targetCanvas.height; y += sq) {
          for (let x = 0; x < targetCanvas.width; x += sq) {
            pctx.fillStyle = ((x / sq + y / sq) % 2 === 0) ? '#333338' : '#26262b';
            pctx.fillRect(x, y, sq, sq);
          }
        }
      } else {
        pctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
      }
      const rendered = this.renderExportToCanvas(targetCanvas.width, targetCanvas.height, opts);
      pctx.drawImage(rendered, 0, 0);
    }

    const cellsX = opts.cellPx > 0 ? (opts.width / opts.cellPx).toFixed(1) : '-';
    const cellsY = opts.cellPx > 0 ? (opts.height / opts.cellPx).toFixed(1) : '-';
    const cellCm = ((opts.cellPx / opts.width) * opts.pageWcm).toFixed(2);
    const snapTag = this.exportRegion ? ' · Snap' : '';
    const metaText = isA4
      ? (opts.gridType !== 'none'
          ? `A4 (${opts.pageWcm}×${opts.pageHcm} cm) · ${cellCm} cm (~${cellsX}×${cellsY})${snapTag}`
          : `A4 (${opts.pageWcm}×${opts.pageHcm} cm) · ${opts.width}×${opts.height} px${snapTag}`)
      : (opts.gridType !== 'none'
          ? `${opts.width}×${opts.height} px · ~${cellsX}×${cellsY}${snapTag}`
          : `${opts.width}×${opts.height} px${snapTag}`);
    return { isA4, metaText };
  }

  updateA4ExportPreview() {
    const previewCanvas = document.getElementById('a4-preview-canvas');
    if (!previewCanvas) return;
    const { isA4, metaText } = this.drawPreviewToTargetCanvas(previewCanvas, 265, 300);
    const heading = document.getElementById('exp-preview-heading');
    if (heading) heading.textContent = isA4 ? t('png_a4_preview') : t('png_preview');
    const meta = document.getElementById('a4-preview-meta');
    if (meta) meta.textContent = metaText;
  }

  openExportFullscreenPreview() {
    const fsModal = document.getElementById('exp-fullscreen-modal');
    const fsCanvas = document.getElementById('exp-fullscreen-canvas');
    const fsMeta = document.getElementById('exp-fs-meta');
    if (!fsModal || !fsCanvas) return;
    fsModal.classList.remove('hidden');

    // Render crisp high-res preview (2x viewport) so zooming in stays sharp
    const fitW = Math.max(320, window.innerWidth - 64);
    const fitH = Math.max(240, window.innerHeight - 100);
    const renderMaxW = Math.min(2400, Math.round(fitW * 2));
    const renderMaxH = Math.min(2400, Math.round(fitH * 2));
    const { metaText } = this.drawPreviewToTargetCanvas(fsCanvas, renderMaxW, renderMaxH);

    // Fit CSS display size to viewport at 100% zoom, then scale smoothly on zoom
    const fitScale = Math.min(fitW / fsCanvas.width, fitH / fsCanvas.height, 1);
    fsCanvas.style.width = `${Math.round(fsCanvas.width * fitScale)}px`;
    fsCanvas.style.height = `${Math.round(fsCanvas.height * fitScale)}px`;

    this._expFsView = { zoom: 1, tx: 0, ty: 0 };
    if (this._applyExpFsTransform) this._applyExpFsTransform();
    if (fsMeta) fsMeta.textContent = metaText;
  }

  exportPng(opts = null) {
    const o = opts || this.readExportPngOptions();
    const canvas = this.renderExportToCanvas(o.width, o.height, o);
    canvas.toBlob((blob) => {
      if (blob) {
        const pngName = this.docName.replace(/\.mlt$/i, '') + '.png';
        this.downloadBlob(blob, pngName);
        this.setStatus(`Exportado ${pngName} (${o.width}x${o.height} px).`);
      }
    }, 'image/png');
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.milliton = new MillitonApp();
});
