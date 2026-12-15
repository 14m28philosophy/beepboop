import { Attachment } from '../types/chat';

export interface VoiceTranscriptEntry {
  transcript: string;
  language?: string;
  isSilent?: boolean;
  updatedAt: number;
}

const STORAGE_KEY = 'beepboop_voice_transcripts_v1';
const TRANSCRIPT_UPDATED_EVENT = 'beepboop:voice-transcript-updated';
const MAX_CACHED_ENTRIES = 200;

const memoryCache = new Map<string, VoiceTranscriptEntry>();
const inFlightRequests = new Map<string, Promise<VoiceTranscriptEntry>>();
const failedAttempts = new Map<string, number>();

let storageHydrated = false;

function hydrateFromStorage(): void {
  if (storageHydrated || typeof window === 'undefined') return;
  storageHydrated = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, VoiceTranscriptEntry>;
    if (!parsed || typeof parsed !== 'object') return;
    for (const [id, entry] of Object.entries(parsed)) {
      if (
        entry &&
        typeof entry === 'object' &&
        typeof entry.transcript === 'string' &&
        entry.transcript.trim().length > 0 &&
        !entry.isSilent &&
        typeof entry.updatedAt === 'number'
      ) {
        memoryCache.set(id, entry);
      }
    }
  } catch {
    // Ignore storage parse failure
  }
}

function persistToStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    const entries = Array.from(memoryCache.entries())
      .filter(([, v]) => !v.isSilent && v.transcript.trim().length > 0)
      .sort((a, b) => b[1].updatedAt - a[1].updatedAt)
      .slice(0, MAX_CACHED_ENTRIES);
    const obj: Record<string, VoiceTranscriptEntry> = {};
    for (const [k, v] of entries) {
      obj[k] = v;
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(obj));
  } catch {
    // Ignore storage quota failure
  }
}

function hasSupportedVoiceDataUrl(dataUrl?: string): boolean {
  if (!dataUrl) return false;
  return dataUrl.startsWith('data:audio/') || dataUrl.startsWith('data:video/');
}

export function getCachedVoiceTranscript(attachmentId: string): VoiceTranscriptEntry | null {
  if (!attachmentId) return null;
  hydrateFromStorage();
  return memoryCache.get(attachmentId) || null;
}

export function onVoiceTranscriptUpdated(
  attachmentId: string,
  cb: (entry: VoiceTranscriptEntry) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (ev: Event) => {
    const customEv = ev as CustomEvent<{ id?: string }>;
    if (customEv.detail?.id === attachmentId) {
      const entry = getCachedVoiceTranscript(attachmentId);
      if (entry) cb(entry);
    }
  };
  window.addEventListener(TRANSCRIPT_UPDATED_EVENT, handler);
  return () => window.removeEventListener(TRANSCRIPT_UPDATED_EVENT, handler);
}

export async function transcribeVoiceAttachment(
  attachment: Attachment,
  getIdToken: () => Promise<string | null>,
  options?: { forceRetry?: boolean }
): Promise<VoiceTranscriptEntry> {
  hydrateFromStorage();

  const existing = memoryCache.get(attachment.id);
  if (existing && (!existing.isSilent || !options?.forceRetry)) {
    return existing;
  }

  const activePromise = inFlightRequests.get(attachment.id);
  if (activePromise) return activePromise;

  if (!hasSupportedVoiceDataUrl(attachment.dataUrl)) {
    throw new Error('Voice audio data is not available.');
  }

  const run = (async () => {
    const token = await getIdToken();
    if (!token) {
      throw new Error('Sign in required to transcribe voice messages.');
    }

    const res = await fetch('/api/voice/transcribe', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        audioDataUrl: attachment.dataUrl,
        ...(attachment.speechHint ? { speechHint: attachment.speechHint } : {}),
      }),
    });

    const payload = (await res.json().catch(() => ({}))) as {
      transcript?: string;
      language?: string;
      isSilent?: boolean;
      error?: string;
    };

    if (!res.ok) {
      throw new Error(payload.error || 'Unable to transcribe voice message.');
    }

    const cleanTranscript = typeof payload.transcript === 'string' ? payload.transcript.trim() : '';
    const entry: VoiceTranscriptEntry = {
      transcript: cleanTranscript,
      language: typeof payload.language === 'string' ? payload.language.trim() : undefined,
      isSilent: Boolean(payload.isSilent || !cleanTranscript),
      updatedAt: Date.now(),
    };

    if (!entry.isSilent && entry.transcript.length > 0) {
      memoryCache.set(attachment.id, entry);
      failedAttempts.delete(attachment.id);
      persistToStorage();
    } else {
      memoryCache.set(attachment.id, entry);
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(TRANSCRIPT_UPDATED_EVENT, { detail: { id: attachment.id } })
      );
    }

    return entry;
  })();

  inFlightRequests.set(attachment.id, run);
  try {
    return await run;
  } catch (err) {
    failedAttempts.set(attachment.id, (failedAttempts.get(attachment.id) || 0) + 1);
    throw err;
  } finally {
    inFlightRequests.delete(attachment.id);
  }
}

const backgroundQueue: Attachment[] = [];
const queuedIds = new Set<string>();
let activeBackgroundWorkers = 0;

export function queueBackgroundVoiceTranscription(
  attachments: Attachment[],
  getIdToken: () => Promise<string | null>
): void {
  hydrateFromStorage();

  for (const att of attachments) {
    if (!att.id || !hasSupportedVoiceDataUrl(att.dataUrl)) continue;
    if (memoryCache.has(att.id) || inFlightRequests.has(att.id) || queuedIds.has(att.id)) {
      continue;
    }
    if ((failedAttempts.get(att.id) || 0) >= 2) continue;
    queuedIds.add(att.id);
    backgroundQueue.push(att);
  }

  const pump = () => {
    while (activeBackgroundWorkers < 2 && backgroundQueue.length > 0) {
      const nextAtt = backgroundQueue.shift();
      if (!nextAtt) break;
      queuedIds.delete(nextAtt.id);
      if (memoryCache.has(nextAtt.id)) continue;

      activeBackgroundWorkers += 1;
      void transcribeVoiceAttachment(nextAtt, getIdToken)
        .catch(() => {
          // Background failures stay silent; clicking "View transcription" can still retry
        })
        .finally(() => {
          activeBackgroundWorkers = Math.max(0, activeBackgroundWorkers - 1);
          pump();
        });
    }
  };

  pump();
}
