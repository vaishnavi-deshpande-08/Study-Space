/* Centralized IndexedDB Storage for Timetable Images, PDFs & Uploaded Documents */

const DB_NAME = 'StudentOrganizerDB';
const DB_VERSION = 1;

let dbPromise = null;

export function openDatabase() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('IndexedDB is not supported in this browser.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains('timetables')) {
        db.createObjectStore('timetables', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('files')) {
        const filesStore = db.createObjectStore('files', { keyPath: 'id' });
        filesStore.createIndex('subjectId', 'subjectId', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open local file database.'));
  });
  return dbPromise;
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

function reqPromise(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/* Uploaded Timetable Image (single active key: 'current') */
export async function saveTimetableImage(file) {
  const db = await openDatabase();
  const tx = db.transaction('timetables', 'readwrite');
  const record = {
    id: 'current',
    name: file.name,
    mimeType: file.type,
    size: file.size,
    uploadedAt: new Date().toISOString(),
    blob: file
  };
  tx.objectStore('timetables').put(record);
  await txDone(tx);
  return record;
}

export async function getTimetableImage() {
  const db = await openDatabase();
  const tx = db.transaction('timetables', 'readonly');
  return reqPromise(tx.objectStore('timetables').get('current'));
}

export async function deleteTimetableImage() {
  const db = await openDatabase();
  const tx = db.transaction('timetables', 'readwrite');
  tx.objectStore('timetables').delete('current');
  await txDone(tx);
}

/* Uploaded Notes Documents (PDFs & Images) */
export async function saveDocumentFile({ id, name, mimeType, size, subjectId, category, blob }) {
  const db = await openDatabase();
  const tx = db.transaction('files', 'readwrite');
  const record = {
    id,
    name,
    mimeType,
    size,
    subjectId: subjectId || '',
    category: category || 'General',
    createdAt: new Date().toISOString(),
    blob
  };
  tx.objectStore('files').put(record);
  await txDone(tx);
  return record;
}

export async function getAllDocumentFiles() {
  const db = await openDatabase();
  const tx = db.transaction('files', 'readonly');
  const list = await reqPromise(tx.objectStore('files').getAll());
  return (list || []).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
}

export async function getDocumentFile(id) {
  const db = await openDatabase();
  const tx = db.transaction('files', 'readonly');
  return reqPromise(tx.objectStore('files').get(id));
}

export async function deleteDocumentFile(id) {
  const db = await openDatabase();
  const tx = db.transaction('files', 'readwrite');
  tx.objectStore('files').delete(id);
  await txDone(tx);
}

export async function clearAllIndexedFiles() {
  const db = await openDatabase();
  const tx = db.transaction(['timetables', 'files'], 'readwrite');
  tx.objectStore('timetables').clear();
  tx.objectStore('files').clear();
  await txDone(tx);
}

/* Backup / Restore helpers (base64 conversion for JSON export) */
function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function dataUrlToBlob(dataUrl, fallbackMime = 'application/octet-stream') {
  const parts = dataUrl.split(',');
  const mimeMatch = parts[0].match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : fallbackMime;
  const binary = atob(parts[1] || '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

export async function exportIndexedData() {
  const timetable = await getTimetableImage();
  const files = await getAllDocumentFiles();
  const out = { timetable: null, files: [] };

  if (timetable && timetable.blob) {
    out.timetable = {
      id: timetable.id,
      name: timetable.name,
      mimeType: timetable.mimeType,
      size: timetable.size,
      uploadedAt: timetable.uploadedAt,
      dataUrl: await blobToDataUrl(timetable.blob)
    };
  }
  for (const f of files) {
    if (f.blob) {
      out.files.push({
        id: f.id,
        name: f.name,
        mimeType: f.mimeType,
        size: f.size,
        subjectId: f.subjectId,
        category: f.category,
        createdAt: f.createdAt,
        dataUrl: await blobToDataUrl(f.blob)
      });
    }
  }
  return out;
}

export async function importIndexedData(payload) {
  if (!payload || typeof payload !== 'object') return;
  const db = await openDatabase();
  const tx = db.transaction(['timetables', 'files'], 'readwrite');
  const ttStore = tx.objectStore('timetables');
  const fileStore = tx.objectStore('files');

  if (payload.timetable && payload.timetable.dataUrl) {
    const blob = dataUrlToBlob(payload.timetable.dataUrl, payload.timetable.mimeType);
    ttStore.put({
      id: 'current',
      name: payload.timetable.name || 'timetable',
      mimeType: payload.timetable.mimeType || blob.type,
      size: blob.size,
      uploadedAt: payload.timetable.uploadedAt || new Date().toISOString(),
      blob
    });
  }

  if (Array.isArray(payload.files)) {
    for (const f of payload.files) {
      if (!f || !f.id || !f.dataUrl) continue;
      const blob = dataUrlToBlob(f.dataUrl, f.mimeType);
      fileStore.put({
        id: f.id,
        name: f.name || 'document',
        mimeType: f.mimeType || blob.type,
        size: blob.size,
        subjectId: f.subjectId || '',
        category: f.category || 'General',
        createdAt: f.createdAt || new Date().toISOString(),
        blob
      });
    }
  }
  await txDone(tx);
}
