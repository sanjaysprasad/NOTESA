// Background recording resilience helpers:
// 1. Screen Wake Lock API (keeps device awake while on desk)
// 2. MediaSession metadata (shows active recording controls on lock screen / Control Center)
// 3. Silent Web Audio keep-alive node (maintains active audio graph)
// 4. IndexedDB audio chunk persistence so nothing is lost if tab/screen suspends

const DB_NAME = 'notesa_audio_backup';
const STORE_NAME = 'chunks';

function openAudioDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveAudioChunk(blob, sessionId) {
  try {
    const db = await openAudioDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).add({
      sessionId,
      blob,
      timestamp: Date.now(),
    });
    await new Promise((res, rej) => {
      tx.oncomplete = res;
      tx.onerror = rej;
    });
    db.close();
  } catch {
    // Non-fatal if browser denies IndexedDB in private mode
  }
}

export async function getAudioChunks(sessionId) {
  try {
    const db = await openAudioDB();
    const tx = db.transaction(STORE_NAME, 'readonly');
    const all = await new Promise((res, rej) => {
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => res(req.result || []);
      req.onerror = () => rej(req.error);
    });
    db.close();
    return sessionId ? all.filter((item) => item.sessionId === sessionId) : all;
  } catch {
    return [];
  }
}

export async function clearAudioChunks(sessionId) {
  try {
    const db = await openAudioDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    if (!sessionId) {
      store.clear();
    } else {
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          if (cursor.value.sessionId === sessionId) cursor.delete();
          cursor.continue();
        }
      };
    }
    await new Promise((res) => {
      tx.oncomplete = res;
      tx.onerror = res;
    });
    db.close();
  } catch {
    // ignore
  }
}

export async function requestWakeLock() {
  if (typeof navigator !== 'undefined' && 'wakeLock' in navigator) {
    try {
      return await navigator.wakeLock.request('screen');
    } catch {
      return null;
    }
  }
  return null;
}

export function startSilentAudioKeepAlive(audioCtx) {
  try {
    const oscillator = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    gain.gain.value = 0.00001; // practically silent, keeps audio session alive
    oscillator.frequency.value = 40;
    oscillator.connect(gain);
    gain.connect(audioCtx.destination);
    oscillator.start();
    return () => {
      try {
        oscillator.stop();
        oscillator.disconnect();
        gain.disconnect();
      } catch {
        // ignore
      }
    };
  } catch {
    return () => {};
  }
}

export function updateMediaSession({ title, subject, isRecording, onPause, onStop }) {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: title || 'Lecture Recording',
      artist: 'NOTESA',
      album: subject || 'Live STEM Notes',
    });
    navigator.mediaSession.playbackState = isRecording ? 'playing' : 'paused';
    navigator.mediaSession.setActionHandler('pause', onPause || null);
    navigator.mediaSession.setActionHandler('stop', onStop || null);
  } catch {
    // ignore unsupported actions
  }
}
