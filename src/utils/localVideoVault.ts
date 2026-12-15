import { useEffect, useState } from 'react';
import type { Attachment } from '../types/chat';

const DB_NAME = 'BeepBoopVideoVault';
const DB_VERSION = 1;
const STORE_NAME = 'videos';
const MANIFEST_PREFIX = 'beepboop_video_vault_v1_';

export interface LocalVideoManifestEntry {
  id: string;
  email: string;
  name: string;
  mimeType: string;
  size: number;
  durationSec?: number;
  posterDataUrl?: string;
  savedAt: number;
}

interface StoredVideoRecord {
  id: string;
  email: string;
  name: string;
  mimeType: string;
  size: number;
  blob: Blob;
  savedAt: number;
}

export function normalizeVaultEmail(email?: string | null): string {
  return (email || 'guest').trim().toLowerCase() || 'guest';
}

export function getVideoManifestStorageKey(email?: string | null): string {
  return `${MANIFEST_PREFIX}${normalizeVaultEmail(email)}`;
}

function openVideoVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open video vault'));
  });
}

function readLocalManifestMap(email?: string | null): Record<string, LocalVideoManifestEntry> {
  const key = getVideoManifestStorageKey(email);
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, LocalVideoManifestEntry>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalManifestEntry(entry: LocalVideoManifestEntry): void {
  const key = getVideoManifestStorageKey(entry.email);
  try {
    const map = readLocalManifestMap(entry.email);
    map[entry.id] = entry;
    // Prune oldest manifest entries if there are more than 40 for this email
    const sorted = Object.values(map).sort((a, b) => b.savedAt - a.savedAt).slice(0, 40);
    const next: Record<string, LocalVideoManifestEntry> = {};
    for (const item of sorted) {
      next[item.id] = item;
    }
    window.localStorage.setItem(key, JSON.stringify(next));
  } catch {
    // Ignore localStorage quota overflow on manifest metadata
  }
}

export async function extractVideoPosterAndDuration(file: File): Promise<{
  durationSec: number | null;
  posterDataUrl?: string;
}> {
  return new Promise((resolve) => {
    let objectUrl = '';
    try {
      objectUrl = URL.createObjectURL(file);
    } catch {
      resolve({ durationSec: null });
      return;
    }
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    let finished = false;
    const finish = (durationSec: number | null, posterDataUrl?: string) => {
      if (finished) return;
      finished = true;
      video.onloadedmetadata = null;
      video.onseeked = null;
      video.onerror = null;
      URL.revokeObjectURL(objectUrl);
      resolve({ durationSec, posterDataUrl });
    };

    const timeoutId = window.setTimeout(() => {
      finish(Number.isFinite(video.duration) && video.duration > 0 ? video.duration : null);
    }, 1800);

    video.onerror = () => {
      window.clearTimeout(timeoutId);
      finish(null);
    };

    video.onloadedmetadata = () => {
      const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : null;
      const seekTarget = dur && dur > 0.4 ? Math.min(0.4, dur / 4) : 0;
      if (seekTarget > 0) {
        try {
          video.currentTime = seekTarget;
          return;
        } catch {
          // Fall through to immediate draw
        }
      }
      captureFrame(dur);
    };

    video.onseeked = () => {
      const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : null;
      captureFrame(dur);
    };

    const captureFrame = (dur: number | null) => {
      window.clearTimeout(timeoutId);
      let posterDataUrl: string | undefined;
      try {
        const vw = video.videoWidth || 320;
        const vh = video.videoHeight || 180;
        const maxSide = 420;
        const scale = Math.min(1, maxSide / Math.max(vw, vh));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(120, Math.round(vw * scale));
        canvas.height = Math.max(90, Math.round(vh * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const candidate = canvas.toDataURL('image/jpeg', 0.64);
          if (candidate && candidate.length < 48_000) {
            posterDataUrl = candidate;
          }
        }
      } catch {
        posterDataUrl = undefined;
      }
      finish(dur, posterDataUrl);
    };

    video.src = objectUrl;
  });
}

export async function saveVideoToLocalVault(params: {
  id: string;
  email?: string | null;
  file: File;
  durationSec?: number;
  posterDataUrl?: string;
}): Promise<LocalVideoManifestEntry> {
  const email = normalizeVaultEmail(params.email);
  const entry: LocalVideoManifestEntry = {
    id: params.id,
    email,
    name: params.file.name,
    mimeType: params.file.type || 'video/mp4',
    size: params.file.size,
    durationSec: params.durationSec,
    posterDataUrl: params.posterDataUrl,
    savedAt: Date.now(),
  };

  writeLocalManifestEntry(entry);

  try {
    let storableBlob: Blob = params.file;
    if (params.file.size <= 24 * 1024 * 1024) {
      const bytes = await params.file.arrayBuffer();
      storableBlob = new Blob([bytes], {
        type: params.file.type || 'video/mp4',
      });
    }
    const db = await openVideoVaultDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const record: StoredVideoRecord = {
        id: params.id,
        email,
        name: params.file.name,
        mimeType: params.file.type || 'video/mp4',
        size: params.file.size,
        blob: storableBlob,
        savedAt: Date.now(),
      };
      store.put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed saving video blob'));
      tx.onabort = () => reject(tx.error || new Error('Aborted saving video blob'));
    });
    db.close();
  } catch {
    // IndexedDB may be disabled in private browsing or file inaccessible; server stream & manifest still work
  }

  return entry;
}

export async function loadLocalVideoBlob(id: string): Promise<Blob | null> {
  if (!id) return null;
  try {
    const db = await openVideoVaultDb();
    const record = await new Promise<StoredVideoRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve(req.result as StoredVideoRecord | undefined);
      req.onerror = () => reject(req.error || new Error('Failed loading video blob'));
    });
    db.close();
    const blob = record?.blob || null;
    if (!blob) return null;
    if (blob.size > 0) {
      await blob.slice(0, 1).arrayBuffer();
    }
    return blob;
  } catch {
    return null;
  }
}

export function uploadVideoToServer(params: {
  videoId: string;
  file: File;
  idToken: string;
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
}): Promise<string | null> {
  return new Promise((resolve) => {
    if (params.signal?.aborted) {
      resolve(null);
      return;
    }

    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/media/videos', true);
    xhr.setRequestHeader('Authorization', `Bearer ${params.idToken}`);
    xhr.setRequestHeader('Content-Type', params.file.type || 'video/mp4');
    xhr.setRequestHeader('x-video-id', params.videoId);
    xhr.setRequestHeader(
      'x-video-name',
      encodeURIComponent(params.file.name.slice(0, 120))
    );

    const cleanupAbort = () => {
      if (params.signal) {
        params.signal.removeEventListener('abort', handleAbort);
      }
    };

    const handleAbort = () => {
      try {
        xhr.abort();
      } catch {
        // Ignore abort errors
      }
      cleanupAbort();
      resolve(null);
    };

    if (params.signal) {
      params.signal.addEventListener('abort', handleAbort, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable || !event.total) return;
      const pct = Math.max(5, Math.min(98, Math.round((event.loaded / event.total) * 100)));
      params.onProgress?.(pct);
    };

    xhr.onload = () => {
      cleanupAbort();
      if (xhr.status < 200 || xhr.status >= 300) {
        resolve(null);
        return;
      }
      try {
        const payload = JSON.parse(xhr.responseText || '{}') as { url?: string };
        params.onProgress?.(100);
        resolve(
          typeof payload.url === 'string' && payload.url.startsWith('/api/media/videos/')
            ? payload.url
            : null
        );
      } catch {
        resolve(null);
      }
    };

    xhr.onerror = () => {
      cleanupAbort();
      resolve(null);
    };

    xhr.onabort = () => {
      cleanupAbort();
      resolve(null);
    };

    try {
      xhr.send(params.file);
    } catch {
      cleanupAbort();
      resolve(null);
    }
  });
}

export function formatVideoDuration(seconds?: number): string {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return '';
  const total = Math.round(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function useResolvedMediaUrl(attachment: Attachment | null | undefined): string {
  const [resolvedUrl, setResolvedUrl] = useState<string>(attachment?.dataUrl || '');

  useEffect(() => {
    if (!attachment) {
      setResolvedUrl('');
      return;
    }

    if (attachment.kind !== 'video') {
      setResolvedUrl(attachment.dataUrl || '');
      return;
    }

    let cancelled = false;
    let objectUrl: string | null = null;

    const remoteUrl = attachment.dataUrl || '';
    const localId = attachment.localVideoId || attachment.id;

    // Default immediately to remoteUrl while checking if the full video is cached in this browser's IndexedDB vault
    setResolvedUrl(remoteUrl);

    if (localId) {
      void loadLocalVideoBlob(localId).then((blob) => {
        if (cancelled) return;
        if (blob && blob.size > 0) {
          objectUrl = URL.createObjectURL(blob);
          setResolvedUrl(objectUrl);
        }
      });
    }

    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [attachment?.id, attachment?.kind, attachment?.dataUrl, attachment?.localVideoId]);

  return resolvedUrl;
}
