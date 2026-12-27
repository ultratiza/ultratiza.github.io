// Milliton - Milton (.mlt) Binary Format Parser & Serializer (v1 - v10)
// Compatible with serge-rgb/milton (MILTON_MAGIC_NUMBER = 0x11DECAF3, v10)
// Plus optional Milliton extension chunk ('MLLT') for embedded image layers & metadata.

export const MILTON_MAGIC_NUMBER = 0x11DECAF3;
export const MILTON_LATEST_VERSION = 10;
export const MILLITON_EXT_MAGIC = 0x544C4C4D; // 'MLLT' little-endian
export const MILLITON_EXT_VERSION = 1;

export const LayerFlags = {
  VISIBLE: 1 << 0,
};

export const StrokeFlag = {
  PRESSURE_TO_OPACITY: 1 << 0,
  DISTANCE_TO_OPACITY: 1 << 1,
  ERASER: 1 << 2,
  RELATIVE_TO_CANVAS: 1 << 3,
};

export const LayerEffectType = {
  BLUR: 0,
};

export const MILTON_DEFAULT_SCALE = 1024; // 1 << 10
const CANVAS_VIEW_SIZE = 64;
const BRUSH_STRUCT_SIZE = 32;
const STROKE_MAX_POINTS = 2048;

class BinaryReader {
  constructor(arrayBuffer) {
    this.buf = arrayBuffer;
    this.view = new DataView(arrayBuffer);
    this.bytes = new Uint8Array(arrayBuffer);
    this.offset = 0;
  }

  remaining() {
    return this.buf.byteLength - this.offset;
  }

  ensure(n) {
    if (this.offset + n > this.buf.byteLength) {
      throw new Error(`Unexpected EOF at offset ${this.offset} (needed ${n} bytes, total ${this.buf.byteLength})`);
    }
  }

  u8() { this.ensure(1); const v = this.view.getUint8(this.offset); this.offset += 1; return v; }
  u16() { this.ensure(2); const v = this.view.getUint16(this.offset, true); this.offset += 2; return v; }
  u32() { this.ensure(4); const v = this.view.getUint32(this.offset, true); this.offset += 4; return v; }
  i32() { this.ensure(4); const v = this.view.getInt32(this.offset, true); this.offset += 4; return v; }
  f32() { this.ensure(4); const v = this.view.getFloat32(this.offset, true); this.offset += 4; return v; }

  // Read signed 64-bit integer as JS Number (safe up to 2^53)
  i64() {
    this.ensure(8);
    const v = this.view.getBigInt64(this.offset, true);
    this.offset += 8;
    return Number(v);
  }

  bytesSlice(len) {
    this.ensure(len);
    const out = this.bytes.subarray(this.offset, this.offset + len);
    this.offset += len;
    return out;
  }

  skip(len) {
    this.ensure(len);
    this.offset += len;
  }
}

class BinaryWriter {
  constructor(initialCapacity = 65536) {
    this.buf = new ArrayBuffer(initialCapacity);
    this.view = new DataView(this.buf);
    this.bytes = new Uint8Array(this.buf);
    this.offset = 0;
  }

  ensure(n) {
    if (this.offset + n <= this.buf.byteLength) return;
    let newCap = this.buf.byteLength * 2;
    while (newCap < this.offset + n) newCap *= 2;
    const next = new ArrayBuffer(newCap);
    new Uint8Array(next).set(this.bytes.subarray(0, this.offset));
    this.buf = next;
    this.view = new DataView(this.buf);
    this.bytes = new Uint8Array(this.buf);
  }

  u16(v) { this.ensure(2); this.view.setUint16(this.offset, v & 0xffff, true); this.offset += 2; }
  u32(v) { this.ensure(4); this.view.setUint32(this.offset, v >>> 0, true); this.offset += 4; }
  i32(v) { this.ensure(4); this.view.setInt32(this.offset, v | 0, true); this.offset += 4; }
  f32(v) { this.ensure(4); this.view.setFloat32(this.offset, v, true); this.offset += 4; }

  i64(v) {
    this.ensure(8);
    const big = BigInt(Math.round(v));
    this.view.setBigInt64(this.offset, big, true);
    this.offset += 8;
  }

  writeBytes(arr) {
    this.ensure(arr.byteLength);
    this.bytes.set(arr, this.offset);
    this.offset += arr.byteLength;
  }

  toUint8Array() {
    return this.bytes.subarray(0, this.offset);
  }
}

function defaultBrush() {
  return {
    radius: 10240,
    color: [0, 0, 0, 1],
    alpha: 1.0,
    pressureOpacityMin: 0.0,
    hardness: 10.0,
  };
}

function readBrushV7(r) {
  const radius = r.i32();
  const color = [r.f32(), r.f32(), r.f32(), r.f32()];
  const alpha = r.f32();
  return { radius, color, alpha, pressureOpacityMin: 0.0, hardness: 10.0 };
}

function readBrushV8(r) {
  const radius = r.i32();
  const color = [r.f32(), r.f32(), r.f32(), r.f32()];
  const alpha = r.f32();
  const pressureOpacityMin = r.f32();
  return { radius, color, alpha, pressureOpacityMin, hardness: 2.0 };
}

function readBrushesV8Plus(r, count) {
  const size = r.i32();
  if (size <= 0 || size > 256) {
    throw new Error(`Invalid brush struct size: ${size}`);
  }
  const brushes = [];
  for (let i = 0; i < count; i++) {
    const start = r.offset;
    const b = defaultBrush();
    if (size >= 4) b.radius = r.i32();
    if (size >= 20) b.color = [r.f32(), r.f32(), r.f32(), r.f32()];
    if (size >= 24) b.alpha = r.f32();
    if (size >= 28) b.pressureOpacityMin = r.f32();
    if (size >= 32) b.hardness = r.f32();
    const consumed = r.offset - start;
    if (size > consumed) r.skip(size - consumed);
    brushes.push(b);
  }
  return brushes;
}

function writeBrush(w, brush) {
  w.i32(Math.max(1, Math.round(brush.radius)));
  w.f32(brush.color[0] ?? 0);
  w.f32(brush.color[1] ?? 0);
  w.f32(brush.color[2] ?? 0);
  w.f32(brush.color[3] ?? brush.alpha ?? 1);
  w.f32(brush.alpha ?? 1);
  w.f32(brush.pressureOpacityMin ?? 0);
  w.f32(brush.hardness ?? 10.0);
}

/**
 * Parse a Milton .mlt binary ArrayBuffer into a Milliton document object.
 * Also reads any trailing Milliton 'MLLT' extension chunk if present.
 */
export function parseMlt(arrayBuffer) {
  const r = new BinaryReader(arrayBuffer);
  const magic = r.u32();
  if (magic !== MILTON_MAGIC_NUMBER) {
    throw new Error(`Archivo inválido: magic number 0x${magic.toString(16)} (esperado 0x11DECAF3)`);
  }

  const version = r.u32();
  if (version < 1 || version > MILTON_LATEST_VERSION) {
    throw new Error(`Versión de archivo .mlt no soportada: v${version} (soportadas v1–v${MILTON_LATEST_VERSION})`);
  }

  // CanvasView
  const view = {
    screenSize: [1280, 720],
    scale: MILTON_DEFAULT_SCALE,
    zoomCenter: [640, 360],
    panCenter: [0, 0],
    backgroundColor: [1, 1, 1],
    workingLayerId: 1,
    angle: 0.0,
  };

  if (version >= 9) {
    const structSize = r.u32();
    const bodyStart = r.offset;
    const bodyLen = structSize - 4;
    if (bodyLen >= 8) view.screenSize = [r.i32(), r.i32()];
    if (bodyLen >= 16) view.scale = r.i64();
    if (bodyLen >= 24) view.zoomCenter = [r.i32(), r.i32()];
    if (bodyLen >= 40) view.panCenter = [r.i64(), r.i64()];
    if (bodyLen >= 52) view.backgroundColor = [r.f32(), r.f32(), r.f32()];
    if (bodyLen >= 56) view.workingLayerId = r.i32();
    if (bodyLen >= 60) view.angle = r.f32();
    const consumed = r.offset - bodyStart;
    if (bodyLen > consumed) r.skip(bodyLen - consumed);
  } else if (version >= 4) {
    view.screenSize = [r.i32(), r.i32()];
    view.scale = r.i64();
    view.zoomCenter = [r.i32(), r.i32()];
    view.panCenter = [r.i64(), r.i64()];
    view.backgroundColor = [r.f32(), r.f32(), r.f32()];
    view.workingLayerId = r.i32();
    r.i32(); // legacy num_layers
    r.skip(4); // padding
    view.angle = 0.0;
  } else {
    view.screenSize = [r.i32(), r.i32()];
    view.scale = r.i32();
    view.zoomCenter = [r.i32(), r.i32()];
    view.panCenter = [-r.i32(), -r.i32()];
    r.i32(); // downsampling_factor
    r.i32(); // canvas_radius_limit
    view.backgroundColor = [r.f32(), r.f32(), r.f32()];
    view.workingLayerId = r.i32();
    r.i32(); // num_layers
    view.angle = 0.0;
  }

  if (!view.scale || view.scale <= 0) view.scale = MILTON_DEFAULT_SCALE;

  // Layers
  const numLayers = r.i32();
  const layerGuid = r.i32();
  const decoder = new TextDecoder('utf-8');
  const layers = [];
  let nextStrokeId = 1;

  for (let li = 0; li < numLayers; li++) {
    const nameLen = r.i32();
    if (nameLen < 0 || nameLen > 1024) {
      throw new Error(`Nombre de capa corrupto (len=${nameLen})`);
    }
    const rawName = r.bytesSlice(nameLen);
    let name = decoder.decode(rawName).replace(/\0+$/, '');
    if (!name) name = `Capa ${li + 1}`;

    const id = r.i32();
    const flags = r.i32();
    const numStrokes = r.i32();
    const strokes = [];

    for (let si = 0; si < numStrokes; si++) {
      let brush;
      let strokeFlags = 0;

      if (version < 7) {
        brush = readBrushV7(r);
        if (
          brush.color[0] === 23 &&
          brush.color[1] === 34 &&
          brush.color[2] === 45 &&
          brush.color[3] === 56
        ) {
          strokeFlags |= StrokeFlag.ERASER;
        }
      } else if (version < 8) {
        brush = readBrushV8(r);
        strokeFlags = r.u32();
      } else {
        brush = readBrushesV8Plus(r, 1)[0];
        strokeFlags = r.u32();
      }

      const numPoints = r.i32();
      if (numPoints <= 0 || numPoints > 1000000) {
        throw new Error(`Trazo inválido con ${numPoints} puntos`);
      }

      const points = new Array(numPoints);
      if (version >= 4) {
        for (let pi = 0; pi < numPoints; pi++) {
          points[pi] = [r.i64(), r.i64()];
        }
      } else {
        for (let pi = 0; pi < numPoints; pi++) {
          points[pi] = [r.i32(), r.i32()];
        }
      }

      const pressures = new Array(numPoints);
      for (let pi = 0; pi < numPoints; pi++) {
        pressures[pi] = r.f32();
      }

      const strokeLayerId = r.i32();

      strokes.push({
        id: nextStrokeId++,
        brush,
        flags: strokeFlags,
        points,
        pressures,
        layerId: strokeLayerId,
      });
    }

    const effects = [];
    if (version >= 4) {
      const numEffects = r.i64();
      for (let ei = 0; ei < numEffects; ei++) {
        const type = r.i32();
        const enabled = r.i32() !== 0;
        const eff = { type, enabled };
        if (type === LayerEffectType.BLUR) {
          eff.originalScale = r.i32();
          eff.kernelSize = r.i32();
        }
        effects.push(eff);
      }
    }

    layers.push({
      id,
      type: 'vector',
      name,
      visible: (flags & LayerFlags.VISIBLE) !== 0,
      flags,
      alpha: 1.0,
      locked: false,
      strokes,
      effects,
    });
  }

  // Color Picker
  let pickerRgb = [0, 0, 0];
  if (version >= 5) {
    pickerRgb = [r.f32(), r.f32(), r.f32()];
  } else {
    r.skip(36); // PickerData
  }

  // Color Buttons
  const buttonCount = r.i32();
  const colorButtons = [];
  for (let i = 0; i < buttonCount; i++) {
    colorButtons.push([r.f32(), r.f32(), r.f32(), r.f32()]);
  }

  // Brushes
  let brushes = [defaultBrush(), defaultBrush(), defaultBrush()];
  let brushSizes = [10, 40, 10];
  if (version >= 2 && version <= 5) {
    brushes = [readBrushV7(r), readBrushV7(r), defaultBrush()];
    brushSizes = [r.i32(), r.i32(), 10];
  } else if (version > 5) {
    const numBrushes = r.u16();
    if (version < 7) {
      brushes = [];
      for (let i = 0; i < numBrushes; i++) brushes.push(readBrushV7(r));
    } else if (version < 8) {
      brushes = [];
      for (let i = 0; i < numBrushes; i++) brushes.push(readBrushV8(r));
    } else {
      brushes = readBrushesV8Plus(r, numBrushes);
    }
    brushSizes = [];
    for (let i = 0; i < numBrushes; i++) brushSizes.push(r.i32());
  }

  // History
  const historyCount = r.i32();
  const history = [];
  for (let i = 0; i < historyCount; i++) {
    history.push({ type: r.i32(), layerId: r.i32() });
  }

  // Layer Alpha (v3+)
  if (version >= 3) {
    for (let i = 0; i < numLayers; i++) {
      layers[i].alpha = r.f32();
    }
  }

  // Grid sizes (v10+)
  let gridRows = 4;
  let gridColumns = 4;
  if (version >= 10 && r.remaining() >= 8) {
    gridRows = r.i32();
    gridColumns = r.i32();
  }

  // Optional Milliton trailing extension chunk ('MLLT')
  let extension = null;
  if (r.remaining() >= 12) {
    const savedOffset = r.offset;
    const extMagic = r.u32();
    if (extMagic === MILLITON_EXT_MAGIC) {
      const extVersion = r.u32();
      const jsonLen = r.u32();
      if (extVersion <= MILLITON_EXT_VERSION && jsonLen > 0 && r.remaining() >= jsonLen) {
        const jsonBytes = r.bytesSlice(jsonLen);
        try {
          extension = JSON.parse(decoder.decode(jsonBytes));
        } catch (err) {
          console.warn('No se pudo leer extensión Milliton:', err);
        }
      }
    } else {
      r.offset = savedOffset;
    }
  }

  return {
    version,
    view,
    layerGuid,
    layers,
    pickerRgb,
    colorButtons,
    brushes,
    brushSizes,
    history,
    gridRows,
    gridColumns,
    extension,
  };
}

/**
 * Split any stroke exceeding STROKE_MAX_POINTS (2048) so original Milton can always load it safely.
 */
function sanitizeStrokesForMilton(strokes, layerId) {
  const out = [];
  for (const s of strokes) {
    if (!s.points || s.points.length === 0) continue;
    if (s.points.length <= STROKE_MAX_POINTS) {
      out.push({ ...s, layerId });
    } else {
      for (let i = 0; i < s.points.length; i += STROKE_MAX_POINTS - 1) {
        const end = Math.min(s.points.length, i + STROKE_MAX_POINTS);
        const pts = s.points.slice(i, end);
        const prs = s.pressures ? s.pressures.slice(i, end) : pts.map(() => 1.0);
        if (pts.length > 0) {
          out.push({ ...s, points: pts, pressures: prs, layerId });
        }
        if (end >= s.points.length) break;
      }
    }
  }
  return out;
}

/**
 * Serialize a Milliton document to a standard Milton v10 .mlt binary Uint8Array.
 * If options.embedExtension is true and extensionData is provided, appends the 'MLLT' chunk
 * at the end (original Milton stops reading after grid_columns and ignores trailing bytes).
 */
export function serializeMlt(doc, options = {}) {
  const { embedExtension = true, extensionData = null } = options;
  const w = new BinaryWriter();
  const encoder = new TextEncoder();

  // Only vector layers go into the standard Milton layer list
  const vectorLayers = doc.layers.filter((l) => l.type !== 'image' && l.type !== 'group');
  if (vectorLayers.length === 0) {
    vectorLayers.push({
      id: 1,
      type: 'vector',
      name: 'Capa 1',
      visible: true,
      alpha: 1.0,
      strokes: [],
      effects: [],
    });
  }

  const workingVectorLayer =
    vectorLayers.find((l) => l.id === doc.view.workingLayerId) || vectorLayers[vectorLayers.length - 1];

  // Header
  w.u32(MILTON_MAGIC_NUMBER);
  w.u32(MILTON_LATEST_VERSION);

  // CanvasView (64 bytes packed)
  w.u32(CANVAS_VIEW_SIZE);
  w.i32(doc.view.screenSize?.[0] ?? 1280);
  w.i32(doc.view.screenSize?.[1] ?? 720);
  w.i64(Math.max(16, Math.round(doc.view.scale ?? MILTON_DEFAULT_SCALE)));
  w.i32(Math.round(doc.view.zoomCenter?.[0] ?? 640));
  w.i32(Math.round(doc.view.zoomCenter?.[1] ?? 360));
  w.i64(Math.round(doc.view.panCenter?.[0] ?? 0));
  w.i64(Math.round(doc.view.panCenter?.[1] ?? 0));
  w.f32(doc.view.backgroundColor?.[0] ?? 1);
  w.f32(doc.view.backgroundColor?.[1] ?? 1);
  w.f32(doc.view.backgroundColor?.[2] ?? 1);
  w.i32(workingVectorLayer.id);
  w.f32(doc.view.angle ?? 0);

  // Layers
  w.i32(vectorLayers.length);
  w.i32(doc.layerGuid ?? (vectorLayers.reduce((m, l) => Math.max(m, l.id), 0) + 1));

  const historyEntries = [];

  for (const layer of vectorLayers) {
    const cleanName = (layer.name || 'Capa').slice(0, 62);
    const nameBytes = encoder.encode(cleanName);
    const nameWithNull = new Uint8Array(nameBytes.length + 1);
    nameWithNull.set(nameBytes);
    nameWithNull[nameBytes.length] = 0;

    const flags = layer.visible ? LayerFlags.VISIBLE : 0;
    const strokes = sanitizeStrokesForMilton(layer.strokes || [], layer.id);

    w.i32(nameWithNull.length);
    w.writeBytes(nameWithNull);
    w.i32(layer.id);
    w.i32(flags);
    w.i32(strokes.length);

    for (const s of strokes) {
      w.i32(BRUSH_STRUCT_SIZE);
      writeBrush(w, s.brush);
      w.u32(s.flags ?? 0);
      w.i32(s.points.length);
      for (let i = 0; i < s.points.length; i++) {
        w.i64(s.points[i][0]);
        w.i64(s.points[i][1]);
      }
      for (let i = 0; i < s.points.length; i++) {
        w.f32(s.pressures ? (s.pressures[i] ?? 1.0) : 1.0);
      }
      w.i32(layer.id);
      historyEntries.push({ type: 0, layerId: layer.id });
    }

    const effects = layer.effects || [];
    w.i64(effects.length);
    for (const eff of effects) {
      w.i32(eff.type ?? 0);
      w.i32(eff.enabled ? 1 : 0);
      if ((eff.type ?? 0) === LayerEffectType.BLUR) {
        w.i32(eff.originalScale ?? MILTON_DEFAULT_SCALE);
        w.i32(eff.kernelSize ?? 10);
      }
    }
  }

  // Picker RGB
  const rgb = doc.pickerRgb || [0, 0, 0];
  w.f32(rgb[0]);
  w.f32(rgb[1]);
  w.f32(rgb[2]);

  // Color buttons
  const buttons = doc.colorButtons || [];
  w.i32(buttons.length);
  for (const b of buttons) {
    w.f32(b[0] ?? 0);
    w.f32(b[1] ?? 0);
    w.f32(b[2] ?? 0);
    w.f32(b[3] ?? 1);
  }

  // Brushes (3: pen, eraser, primitive)
  const brushes = [
    doc.brushes?.[0] || defaultBrush(),
    doc.brushes?.[1] || defaultBrush(),
    doc.brushes?.[2] || defaultBrush(),
  ];
  const brushSizes = [
    doc.brushSizes?.[0] ?? 10,
    doc.brushSizes?.[1] ?? 40,
    doc.brushSizes?.[2] ?? 10,
  ];
  w.u16(3);
  w.i32(BRUSH_STRUCT_SIZE);
  for (let i = 0; i < 3; i++) writeBrush(w, brushes[i]);
  for (let i = 0; i < 3; i++) w.i32(brushSizes[i]);

  // History
  w.i32(historyEntries.length);
  for (const h of historyEntries) {
    w.i32(h.type);
    w.i32(h.layerId);
  }

  // Layer alpha
  for (const layer of vectorLayers) {
    w.f32(layer.alpha ?? 1.0);
  }

  // Grid sizes (v10)
  w.i32(doc.gridRows ?? 4);
  w.i32(doc.gridColumns ?? 4);

  // Optional Milliton Extension Chunk ('MLLT')
  if (embedExtension && extensionData) {
    const jsonStr = JSON.stringify(extensionData);
    const jsonBytes = encoder.encode(jsonStr);
    w.u32(MILLITON_EXT_MAGIC);
    w.u32(MILLITON_EXT_VERSION);
    w.u32(jsonBytes.byteLength);
    w.writeBytes(jsonBytes);
  }

  return w.toUint8Array();
}

/**
 * Build the Milliton extension payload (used both for embedded MLLT chunk and sidecar JSON).
 */
export function buildMillitonExtension(layers, docMeta = null) {
  const imageLayers = layers
    .filter((l) => l.type === 'image')
    .map((l) => ({
      id: l.id,
      name: l.name,
      visible: l.visible,
      alpha: l.alpha,
      locked: !!l.locked,
      linked: !!l.linked,
      parentId: l.parentId ?? null,
      attachedLayerId: l.attachedLayerId ?? null,
      textMeta: l.textMeta || null,
      gradientMeta: l.gradientMeta || null,
      _baseCssWidth: l._baseCssWidth || null,
      _baseCssHeight: l._baseCssHeight || null,
      _baseViewScale: l._baseViewScale || null,
      x: l.x,
      y: l.y,
      width: l.width,
      height: l.height,
      rotation: l.rotation || 0,
      flipX: !!l.flipX,
      flipY: !!l.flipY,
      dataUrl: l.dataUrl,
    }));

  const groups = layers
    .filter((l) => l.type === 'group')
    .map((l) => ({
      id: l.id,
      name: l.name,
      visible: l.visible,
      alpha: l.alpha,
      locked: !!l.locked,
      linked: !!l.linked,
      collapsed: !!l.collapsed,
      parentId: l.parentId ?? null,
    }));

  const parentMap = {};
  for (const l of layers) {
    if (l.parentId != null) parentMap[l.id] = l.parentId;
  }

  const layerOrder = layers.map((l) => l.id);

  const strokeStyles = {};
  for (const l of layers) {
    if (l.type === 'vector' && Array.isArray(l.strokes)) {
      for (const s of l.strokes) {
        if (s.brushPreset && s.brushPreset !== 'round') {
          strokeStyles[s.id] = s.brushPreset;
        }
      }
    }
  }
  const hasStrokeStyles = Object.keys(strokeStyles).length > 0;

  const hasZoomUnlocked = !!(docMeta && docMeta.zoomUnlocked);

  if (imageLayers.length === 0 && groups.length === 0 && !hasStrokeStyles && !hasZoomUnlocked) {
    return null;
  }

  return {
    app: 'Milliton',
    formatVersion: MILLITON_EXT_VERSION,
    layerOrder,
    groups,
    parentMap,
    imageLayers,
    strokeStyles: hasStrokeStyles ? strokeStyles : undefined,
    zoomUnlocked: hasZoomUnlocked ? true : undefined,
  };
}
