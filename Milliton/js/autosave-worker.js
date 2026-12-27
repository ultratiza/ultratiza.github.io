// Milliton - Background Web Worker for zero-lag .mlt serialization & deduplicated Undo/Redo persistence
import { serializeMlt, buildMillitonExtension } from './mlt-format.js';

const IDB_NAME = 'milliton_storage_v1';
const IDB_STORE = 'kv';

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

// Deduplicate strokes across all undo/redo snapshots so 25 history steps take ~KB instead of 25x full map size!
function packHistoryWithPool(undoSnaps, redoSnaps) {
  const strokePool = [];
  const keyToPoolIdx = new Map();

  const internStroke = (s) => {
    const n = s.points ? s.points.length : 0;
    const p0 = n > 0 ? s.points[0] : [0, 0];
    const pLast = n > 0 ? s.points[n - 1] : [0, 0];
    const c = s.brush?.color || [0, 0, 0, 1];
    // Fast content fingerprint so mutated strokes with same id get their own pool slot
    const key = `${s.id}|${s.layerId}|${n}|${p0[0]}|${p0[1]}|${pLast[0]}|${pLast[1]}|${s.brush?.radius}|${c[0]}|${c[1]}|${c[2]}|${c[3]}`;
    let idx = keyToPoolIdx.get(key);
    if (idx === undefined) {
      idx = strokePool.length;
      keyToPoolIdx.set(key, idx);
      strokePool.push({
        id: s.id,
        flags: s.flags,
        layerId: s.layerId,
        brush: s.brush,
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
        return {
          ...l,
          strokes: undefined,
          strokeRefs: (l.strokes || []).map(internStroke),
        };
      }
      return l;
    }),
  });

  return {
    strokePool,
    undoPacked: (undoSnaps || []).map(packSnap),
    redoPacked: (redoSnaps || []).map(packSnap),
  };
}

self.onmessage = async (e) => {
  const msg = e.data;
  if (!msg || msg.type !== 'autosave') return;
  try {
    const { doc, name, nativeFilePath, saveImages, token, undoSnaps, redoSnaps, zoomUnlocked } = msg;
    const ext = saveImages || zoomUnlocked ? buildMillitonExtension(doc.layers, { zoomUnlocked: !!zoomUnlocked }) : null;
    const bytes = serializeMlt(doc, { embedExtension: !!ext, extensionData: ext });
    const historyBundle = packHistoryWithPool(undoSnaps, redoSnaps);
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
