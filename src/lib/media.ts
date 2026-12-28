import { MEDIA_LIMITS } from '../types';
import { supabase } from './supabase';

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Compresses large photos client-side to WebP/JPEG (~250-500 KB) so 1 GB free tier holds 2,000+ photos.
 */
export async function compressImage(file: File, maxDim = 1440, quality = 0.78): Promise<Blob> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') {
    return file;
  }

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const scale = maxDim / Math.max(width, height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => resolve(blob && blob.size < file.size ? blob : file),
        'image/jpeg',
        quality
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}

export function validateMediaFile(file: File | Blob, kind: 'photo' | 'video' | 'voice'): string | null {
  if (kind === 'photo' && file.size > MEDIA_LIMITS.photoBytes) {
    return `Photo is too large (${formatBytes(file.size)}). Max is 5 MB.`;
  }
  if (kind === 'video' && file.size > MEDIA_LIMITS.videoBytes) {
    return `Video is too large (${formatBytes(file.size)}). Max on free tier is 50 MB — for 4K/90 MB+ clips, share a Google Drive/Photos link.`;
  }
  if (kind === 'voice' && file.size > MEDIA_LIMITS.voiceBytes) {
    return `Voice note is too large (${formatBytes(file.size)}). Max is 5 MB.`;
  }
  return null;
}

export async function uploadChatMedia(
  userId: string,
  blob: Blob,
  ext: string,
  mime: string
): Promise<{ path: string; size: number; error: string | null }> {
  if (!supabase) return { path: '', size: 0, error: 'Supabase not configured.' };
  const safeExt = ext.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'bin';
  const filePath = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${safeExt}`;

  const { error } = await supabase.storage.from('chat-media').upload(filePath, blob, {
    contentType: mime,
    upsert: false,
  });

  if (error) {
    return { path: '', size: 0, error: error.message };
  }
  return { path: filePath, size: blob.size, error: null };
}

export async function getSignedMediaUrl(mediaPath: string): Promise<string | null> {
  if (!supabase || !mediaPath) return null;
  const { data, error } = await supabase.storage
    .from('chat-media')
    .createSignedUrl(mediaPath, 60 * 60); // 1 hour signed URL
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

export async function deleteChatMedia(mediaPath: string): Promise<void> {
  if (!supabase || !mediaPath) return;
  await supabase.storage.from('chat-media').remove([mediaPath]);
}
