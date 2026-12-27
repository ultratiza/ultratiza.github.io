// Milliton - Background Web Worker for zero-lag .mlt serialization & IndexedDB persistence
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

self.onmessage = async (e) => {
  const msg = e.data;
  if (!msg || msg.type !== 'autosave') return;
  try {
    const { doc, name, nativeFilePath, saveImages, token } = msg;
    const ext = saveImages ? buildMillitonExtension(doc.layers) : null;
    const bytes = serializeMlt(doc, { embedExtension: !!ext, extensionData: ext });
    await saveRecord({
      name,
      bytes,
      handle: null,
      nativeFilePath: nativeFilePath || null,
      undoStack: [],
      redoStack: [],
      savedAt: Date.now(),
    });
    self.postMessage({ type: 'autosave-done', token, byteLength: bytes.byteLength });
  } catch (err) {
    self.postMessage({ type: 'autosave-error', error: String(err?.message || err) });
  }
};
