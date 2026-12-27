// Milliton - Background Web Worker for TRUE zero-lag incremental .mlt serialization & Undo/Redo persistence
import { serializeMlt, buildMillitonExtension } from './mlt-format.js';

const IDB_NAME = 'milliton_storage_v1';
const IDB_STORE = 'kv';

// Persistent worker-side caches so main thread ONLY sends newly created/edited strokes & images (~1KB per stroke!)
const strokeCache = new Map(); // key -> stroke object
const imageCache = new Map();  // key -> dataUrl string

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(IDB_STORE)) {
        req.result.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveRecord(record) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(record, 'last_canvas');
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function hydrateLayers(layerMetas) {
  return (layerMetas || []).map((l) => {
    if (l.type === 'vector') {
      const strokes = [];
      for (const k of l.strokeKeys || []) {
        const s = strokeCache.get(k);
        if (s) strokes.push(s);
      }
      const { strokeKeys, ...rest } = l;
      return { ...rest, strokes };
    }
    if (l.type === 'image') {
      const { imageKey, ...rest } = l;
      return { ...rest, dataUrl: imageKey ? (imageCache.get(imageKey) || '') : (rest.dataUrl || '') };
    }
    return l;
  });
}

function packHistoryFromMeta(undoMetas, redoMetas) {
  const strokePool = [];
  const keyToPoolIdx = new Map();

  const internKey = (k) => {
    let idx = keyToPoolIdx.get(k);
    if (idx === undefined) {
      const s = strokeCache.get(k);
      if (!s) return -1;
      idx = strokePool.length;
      keyToPoolIdx.set(k, idx);
      strokePool.push({
        id: s.id,
        flags: s.flags,
        layerId: s.layerId,
        brush: s.brush,
        brushPreset: s.brushPreset,
        points: s.points,
        pressures: s.pressures,
      });
    }
    return idx;
  };

  const packSnap = (snap) => ({
    activeLayerId: snap.activeLayerId,
    selectedLayerIds: snap.selectedLayerIds,
    nextLayerId: snap.nextLayerId,
    nextStrokeId: snap.nextStrokeId,
    backgroundColor: snap.backgroundColor,
    layers: (snap.layers || []).map((l) => {
      if (l.type === 'vector') {
        const refs = [];
        for (const k of l.strokeKeys || []) {
          const idx = internKey(k);
          if (idx >= 0) refs.push(idx);
        }
        const { strokeKeys, ...rest } = l;
        return { ...rest, strokeRefs: refs };
      }
      if (l.type === 'image') {
        const { imageKey, ...rest } = l;
        return { ...rest, dataUrl: imageKey ? (imageCache.get(imageKey) || '') : (rest.dataUrl || '') };
      }
      return l;
    }),
  });

  return {
    strokePool,
    undoPacked: (undoMetas || []).map(packSnap),
    redoPacked: (redoMetas || []).map(packSnap),
  };
}

let latestToken = 0;

self.onmessage = async (e) => {
  const msg = e.data;
  if (!msg) return;

  if (msg.type === 'reset-cache') {
    strokeCache.clear();
    imageCache.clear();
    return;
  }

  if (msg.type !== 'autosave') return;
  try {
    const {
      token,
      newStrokes,
      newImages,
      docMeta,
      name,
      nativeFilePath,
      saveImages,
      zoomUnlocked,
      undoMetas,
      redoMetas,
    } = msg;

    // Always ingest delta strokes & images into cache even if a newer token supersedes this write
    if (newStrokes) {
      for (const [k, s] of newStrokes) {
        strokeCache.set(k, s);
      }
    }
    if (newImages) {
      for (const [k, dataUrl] of newImages) {
        imageCache.set(k, dataUrl);
      }
    }

    latestToken = Math.max(latestToken, token || 0);
    if (token < latestToken) return;

    const hydratedDoc = {
      ...docMeta,
      layers: hydrateLayers(docMeta.layers),
    };

    const ext = saveImages || zoomUnlocked
      ? buildMillitonExtension(hydratedDoc.layers, { zoomUnlocked: !!zoomUnlocked })
      : null;
    const bytes = serializeMlt(hydratedDoc, { embedExtension: !!ext, extensionData: ext });
    const historyBundle = packHistoryFromMeta(undoMetas, redoMetas);

    await saveRecord({
      name,
      bytes,
      handle: null,
      nativeFilePath: nativeFilePath || null,
      historyBundle,
      undoStack: [],
      redoStack: [],
      savedAt: Date.now(),
    });
    self.postMessage({ type: 'autosave-done', token, byteLength: bytes.byteLength });
  } catch (err) {
    self.postMessage({ type: 'autosave-error', error: String(err?.message || err) });
  }
};
