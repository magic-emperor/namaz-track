// Video-Only Temporary Chunked Relay Engine (Option A)
// STRICT GUARANTEE: Auto-delete ONLY ever removes paths containing '/relay-video/'.
// Photos, voice notes, chat messages, Duas, DPs, and video thumbnails are NEVER auto-deleted.

import type { ChatMessage, VideoRelayMeta } from '../types';
import { supabase } from './supabase';
import { getVideoFromVault, saveVideoToVault } from './videoVault';

export const RELAY_CHUNK_BYTES = 18 * 1024 * 1024; // 18 MB per chunk (safely under 50 MB cap)
export const MAX_RELAY_VIDEO_BYTES = 250 * 1024 * 1024; // 250 MB max relay video

export function isSafeRelayChunkPath(path?: string | null): path is string {
  if (!path || typeof path !== 'string') return false;
  return path.includes('/relay-video/') && !path.includes('..');
}

function getAllowedChunkMime(rawMime: string): { mime: string; ext: string } {
  const lower = (rawMime || '').toLowerCase();
  if (lower.includes('webm')) return { mime: 'video/webm', ext: 'webm' };
  if (lower.includes('quicktime') || lower.includes('mov')) {
    return { mime: 'video/quicktime', ext: 'mov' };
  }
  return { mime: 'video/mp4', ext: 'mp4' };
}

/**
 * Captures a tiny ~15 KB permanent JPEG thumbnail from a video file (max 480px wide).
 * Stored outside '/relay-video/' so the chat always keeps a visual preview forever.
 */
export async function captureVideoThumbnail(file: File | Blob): Promise<Blob | null> {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return null;
  return new Promise((resolve) => {
    const video = document.createElement('video');
    const url = URL.createObjectURL(file);
    let settled = false;

    const finish = (blob: Blob | null) => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(url);
      video.removeAttribute('src');
      video.load();
      resolve(blob);
    };

    const timer = window.setTimeout(() => finish(null), 5000);

    video.muted = true;
    video.playsInline = true;
    video.preload = 'metadata';
    video.src = url;

    video.onloadedmetadata = () => {
      const target = Number.isFinite(video.duration) && video.duration > 0.6 ? 0.5 : 0;
      try {
        video.currentTime = target;
      } catch {
        // Fallback: try capturing first frame directly
        drawFrame();
      }
    };

    const drawFrame = () => {
      window.clearTimeout(timer);
      try {
        const vw = video.videoWidth;
        const vh = video.videoHeight;
        if (!vw || !vh) {
          finish(null);
          return;
        }
        const scale = Math.min(1, 480 / Math.max(vw, vh));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(vw * scale));
        canvas.height = Math.max(1, Math.round(vh * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          finish(null);
          return;
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => finish(blob), 'image/jpeg', 0.68);
      } catch {
        finish(null);
      }
    };

    video.onseeked = drawFrame;
    video.onerror = () => {
      window.clearTimeout(timer);
      finish(null);
    };
  });
}

/**
 * Deletes ONLY verified temporary video chunk paths inside '/relay-video/'.
 * Never touches photos, voice notes, thumbnails, or avatars.
 */
export async function purgeSafeVideoRelayChunks(paths: string[]): Promise<void> {
  if (!supabase || paths.length === 0) return;
  const safe = paths.filter(isSafeRelayChunkPath);
  if (safe.length === 0) return;
  await supabase.storage.from('chat-media').remove(safe);
}

/**
 * Uploads a video (up to 250 MB) as temporary 18 MB chunks inside '{userId}/relay-video/{relayId}/'
 * plus a permanent tiny JPEG thumbnail stored outside '/relay-video/'.
 */
export async function uploadVideoRelay(
  userId: string,
  file: File | Blob,
  onProgress?: (pct: number) => void
): Promise<{
  relay: VideoRelayMeta | null;
  thumbPath: string | null;
  mime: string;
  error: string | null;
}> {
  if (!supabase) {
    return { relay: null, thumbPath: null, mime: 'video/mp4', error: 'Supabase not configured.' };
  }
  if (file.size > MAX_RELAY_VIDEO_BYTES) {
    return {
      relay: null,
      thumbPath: null,
      mime: 'video/mp4',
      error: `Video is too large (${(file.size / (1024 * 1024)).toFixed(1)} MB). Max relay size is 250 MB.`,
    };
  }

  const { mime, ext } = getAllowedChunkMime(file.type);
  const relayId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const prefix = `${userId}/relay-video/${relayId}`;

  // 1. Capture & upload permanent tiny thumbnail (~15 KB, outside /relay-video/)
  let thumbPath: string | null = null;
  const thumbBlob = await captureVideoThumbnail(file);
  if (thumbBlob && thumbBlob.size > 0 && thumbBlob.size < 250 * 1024) {
    const candidateThumb = `${userId}/thumb-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
    const { error: thumbErr } = await supabase.storage
      .from('chat-media')
      .upload(candidateThumb, thumbBlob, { contentType: 'image/jpeg', upsert: false });
    if (!thumbErr) thumbPath = candidateThumb;
  }

  // 2. Slice into 18 MB chunks & upload sequentially (gentle on mobile RAM)
  const chunkCount = Math.max(1, Math.ceil(file.size / RELAY_CHUNK_BYTES));
  const chunkPaths: string[] = [];

  for (let i = 0; i < chunkCount; i++) {
    const start = i * RELAY_CHUNK_BYTES;
    const end = Math.min(file.size, start + RELAY_CHUNK_BYTES);
    const slice = file.slice(start, end, mime);
    const chunkPath = `${prefix}/chunk-${String(i).padStart(3, '0')}.${ext}`;

    const { error } = await supabase.storage.from('chat-media').upload(chunkPath, slice, {
      contentType: mime,
      upsert: false,
    });

    if (error) {
      // Roll back ONLY our temporary video relay chunks from this failed upload
      await purgeSafeVideoRelayChunks(chunkPaths);
      return { relay: null, thumbPath: null, mime, error: error.message };
    }

    chunkPaths.push(chunkPath);
    onProgress?.(Math.round(((i + 1) / chunkCount) * 100));
  }

  const relay: VideoRelayMeta = {
    relayId,
    prefix,
    chunks: chunkPaths,
    chunkCount,
    chunkSize: RELAY_CHUNK_BYTES,
    totalSize: file.size,
    mime,
    thumbPath,
    status: 'available',
    downloadedBy: [],
    purgedAt: null,
  };

  return { relay, thumbPath, mime, error: null };
}

/**
 * Downloads a relay video chunk-by-chunk, stitches it, saves it permanently to local IndexedDB,
 * and ONLY AFTER local save succeeds, claims purge on the server and removes temporary video chunks.
 */
export async function downloadAndSaveVideoRelay(
  msg: ChatMessage,
  isMine: boolean,
  onProgress?: (pct: number) => void
): Promise<{
  objectUrl: string | null;
  purged: boolean;
  error: string | null;
}> {
  // 1. Always check local IndexedDB vault first (instant offline replay!)
  const cached = await getVideoFromVault(msg.id);
  if (cached?.blob) {
    onProgress?.(100);
    return {
      objectUrl: URL.createObjectURL(cached.blob),
      purged: msg.video_relay?.status === 'purged',
      error: null,
    };
  }

  const relay = msg.video_relay;
  if (!supabase || !relay || !Array.isArray(relay.chunks) || relay.chunks.length === 0) {
    return { objectUrl: null, purged: false, error: 'Video is no longer available on server.' };
  }
  if (relay.status === 'purged') {
    return {
      objectUrl: null,
      purged: true,
      error: 'Video was already downloaded and cleared from the server.',
    };
  }

  const safeChunks = relay.chunks.filter(isSafeRelayChunkPath);
  if (safeChunks.length !== relay.chunks.length) {
    return { objectUrl: null, purged: false, error: 'Invalid video chunk metadata.' };
  }

  // 2. Download chunks sequentially to stay light on mobile RAM
  const blobs: Blob[] = [];
  for (let i = 0; i < safeChunks.length; i++) {
    const { data, error } = await supabase.storage.from('chat-media').download(safeChunks[i]);
    if (error || !data) {
      return {
        objectUrl: null,
        purged: false,
        error: error?.message || 'Could not download video. Please retry.',
      };
    }
    blobs.push(data);
    onProgress?.(Math.round(((i + 1) / safeChunks.length) * 100));
  }

  const fullBlob = new Blob(blobs, { type: relay.mime || 'video/mp4' });

  // 3. Persist to IndexedDB FIRST and confirm transaction committed!
  const saved = await saveVideoToVault(msg.id, fullBlob, relay.mime || 'video/mp4');
  if (!saved) {
    // Do NOT purge server chunks if local save failed — zero data loss!
    return {
      objectUrl: URL.createObjectURL(fullBlob),
      purged: false,
      error: 'Saved temporarily for playback (device storage was full, so server copy was kept).',
    };
  }

  // 4. ONLY if receiver (never sender), trigger video-only chunk purge AFTER confirmed local save!
  let didPurge = false;
  if (!isMine) {
    try {
      const { data: rpcData } = await supabase.rpc('claim_video_relay_purge', {
        p_message_id: msg.id,
      });
      const result = rpcData as { ok?: boolean; chunks?: string[] } | null;
      if (result?.ok && Array.isArray(result.chunks) && result.chunks.length > 0) {
        await purgeSafeVideoRelayChunks(result.chunks);
        didPurge = true;
      }
    } catch {
      // Safe fallback: video is already saved locally; server purge can retry later
    }
  }

  return {
    objectUrl: URL.createObjectURL(fullBlob),
    purged: didPurge,
    error: null,
  };
}
