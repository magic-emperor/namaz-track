import { useCallback, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { deleteChatMedia, getSignedMediaUrl, uploadChatMedia } from '../lib/media';
import {
  getPresetAvatarDataUri,
  isPresetAvatar,
  PRESET_AVATAR_PREFIX,
} from '../lib/avatars';

const DEMO_AVATAR_KEY = 'journey-demo-avatar';

interface ProfileRow {
  user_id: string;
  display_name?: string | null;
  avatar_path?: string | null;
}

/**
 * Center-crops and compresses any uploaded image to a crisp 320x320 square JPEG (~25 KB).
 */
async function compressSquareAvatar(file: File, size = 320): Promise<Blob> {
  return new Promise((resolve) => {
    const img = new Image();
    const objUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objUrl);
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      const side = Math.min(img.width, img.height);
      const sx = (img.width - side) / 2;
      const sy = (img.height - side) / 2;
      ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
      canvas.toBlob((b) => resolve(b || file), 'image/jpeg', 0.82);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      resolve(file);
    };
    img.src = objUrl;
  });
}

async function resolveAvatarUrl(path?: string | null): Promise<string | null> {
  if (!path) return null;
  if (isPresetAvatar(path)) {
    return getPresetAvatarDataUri(path);
  }
  return getSignedMediaUrl(path);
}

export function useUserProfiles(user: User | null, displayName: string | null, demoMode: boolean) {
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [avatarUrls, setAvatarUrls] = useState<Record<string, string>>({});
  const [demoAvatarPath, setDemoAvatarPath] = useState<string | null>(() => {
    try {
      return localStorage.getItem(DEMO_AVATAR_KEY);
    } catch {
      return null;
    }
  });
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const loadSigned = useCallback(async (rows: ProfileRow[]) => {
    const updates: Record<string, string> = {};
    await Promise.all(
      rows.map(async (r) => {
        if (!r.avatar_path) return;
        const url = await resolveAvatarUrl(r.avatar_path);
        if (url) updates[r.user_id] = url;
      })
    );
    if (Object.keys(updates).length > 0) {
      setAvatarUrls((prev) => ({ ...prev, ...updates }));
    }
  }, []);

  const loadAll = useCallback(async () => {
    if (demoMode) {
      if (demoAvatarPath && isPresetAvatar(demoAvatarPath)) {
        const uri = getPresetAvatarDataUri(demoAvatarPath);
        if (uri) setAvatarUrls((prev) => ({ ...prev, demo: uri }));
      }
      return;
    }
    if (!user || !supabase) return;
    const { data, error } = await supabase.from('user_profiles').select('*');
    if (!error && data) {
      const list = data as ProfileRow[];
      setProfiles(list);
      void loadSigned(list);
    }
  }, [demoAvatarPath, demoMode, loadSigned, user]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Keep profile avatars (both uploaded DPs & preset avatars) live between both users via Realtime
  useEffect(() => {
    if (demoMode || !user || !supabase) return;
    const client = supabase;
    const channel = client
      .channel('journey-user-profiles')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'user_profiles' },
        (payload) => {
          const row = payload.new as ProfileRow;
          if (!row?.user_id) return;
          setProfiles((prev) => {
            const exists = prev.some((p) => p.user_id === row.user_id);
            return exists
              ? prev.map((p) => (p.user_id === row.user_id ? row : p))
              : [...prev, row];
          });
          if (row.avatar_path) {
            void resolveAvatarUrl(row.avatar_path).then((url) => {
              if (url) setAvatarUrls((prev) => ({ ...prev, [row.user_id]: url }));
            });
          } else {
            setAvatarUrls((prev) => {
              const next = { ...prev };
              delete next[row.user_id];
              return next;
            });
          }
        }
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [demoMode, user]);

  const uploadAvatar = useCallback(
    async (file: File): Promise<string | null> => {
      if (file.size > 10 * 1024 * 1024) return 'Image is too large (max 10 MB).';
      if (demoMode) {
        const objUrl = URL.createObjectURL(file);
        setDemoAvatarPath(null);
        try {
          localStorage.removeItem(DEMO_AVATAR_KEY);
        } catch {
          // Ignore
        }
        setAvatarUrls((prev) => ({ ...prev, demo: objUrl }));
        return null;
      }
      if (!supabase || !user) return 'Not signed in.';
      setUploadingAvatar(true);
      try {
        const prevPath = profiles.find((p) => p.user_id === user.id)?.avatar_path;
        const blob = await compressSquareAvatar(file);
        const uploaded = await uploadChatMedia(user.id, blob, 'jpg', 'image/jpeg');
        if (uploaded.error) return uploaded.error;

        const { error } = await supabase.from('user_profiles').upsert(
          {
            user_id: user.id,
            display_name: displayName || user.email?.split('@')[0] || 'Member',
            avatar_path: uploaded.path,
          },
          { onConflict: 'user_id' }
        );
        if (error) {
          await deleteChatMedia(uploaded.path);
          return error.message;
        }
        if (prevPath && prevPath !== uploaded.path && !isPresetAvatar(prevPath)) {
          void deleteChatMedia(prevPath);
        }
        const signed = await getSignedMediaUrl(uploaded.path);
        if (signed) {
          setAvatarUrls((prev) => ({ ...prev, [user.id]: signed }));
        }
        setProfiles((prev) => {
          const nextRow: ProfileRow = {
            user_id: user.id,
            display_name: displayName,
            avatar_path: uploaded.path,
          };
          return prev.some((p) => p.user_id === user.id)
            ? prev.map((p) => (p.user_id === user.id ? nextRow : p))
            : [...prev, nextRow];
        });
        return null;
      } finally {
        setUploadingAvatar(false);
      }
    },
    [demoMode, displayName, profiles, user]
  );

  const selectPresetAvatar = useCallback(
    async (presetId: string): Promise<string | null> => {
      const nextPath = `${PRESET_AVATAR_PREFIX}${presetId}`;
      const uri = getPresetAvatarDataUri(nextPath);
      if (!uri) return 'Avatar not found.';

      if (demoMode) {
        setDemoAvatarPath(nextPath);
        try {
          localStorage.setItem(DEMO_AVATAR_KEY, nextPath);
        } catch {
          // Ignore
        }
        setAvatarUrls((prev) => ({ ...prev, demo: uri }));
        return null;
      }
      if (!supabase || !user) return 'Not signed in.';

      setUploadingAvatar(true);
      try {
        const prevPath = profiles.find((p) => p.user_id === user.id)?.avatar_path;
        const { error } = await supabase.from('user_profiles').upsert(
          {
            user_id: user.id,
            display_name: displayName || user.email?.split('@')[0] || 'Member',
            avatar_path: nextPath,
          },
          { onConflict: 'user_id' }
        );
        if (error) return error.message;

        if (prevPath && !isPresetAvatar(prevPath)) {
          void deleteChatMedia(prevPath);
        }

        setAvatarUrls((prev) => ({ ...prev, [user.id]: uri }));
        setProfiles((prev) => {
          const nextRow: ProfileRow = {
            user_id: user.id,
            display_name: displayName,
            avatar_path: nextPath,
          };
          return prev.some((p) => p.user_id === user.id)
            ? prev.map((p) => (p.user_id === user.id ? nextRow : p))
            : [...prev, nextRow];
        });
        return null;
      } finally {
        setUploadingAvatar(false);
      }
    },
    [demoMode, displayName, profiles, user]
  );

  const removeAvatar = useCallback(async () => {
    if (demoMode) {
      setDemoAvatarPath(null);
      try {
        localStorage.removeItem(DEMO_AVATAR_KEY);
      } catch {
        // Ignore
      }
      setAvatarUrls({});
      return;
    }
    if (!supabase || !user) return;
    const prevPath = profiles.find((p) => p.user_id === user.id)?.avatar_path;
    await supabase
      .from('user_profiles')
      .upsert(
        {
          user_id: user.id,
          display_name: displayName || user.email?.split('@')[0] || 'Member',
          avatar_path: null,
        },
        { onConflict: 'user_id' }
      );
    if (prevPath && !isPresetAvatar(prevPath)) void deleteChatMedia(prevPath);
    setAvatarUrls((prev) => {
      const next = { ...prev };
      delete next[user.id];
      return next;
    });
    setProfiles((prev) =>
      prev.map((p) => (p.user_id === user.id ? { ...p, avatar_path: null } : p))
    );
  }, [demoMode, displayName, profiles, user]);

  const myAvatarPath = demoMode
    ? demoAvatarPath
    : user
    ? profiles.find((p) => p.user_id === user.id)?.avatar_path ?? null
    : null;
  const myAvatarUrl = demoMode ? avatarUrls.demo ?? null : user ? avatarUrls[user.id] ?? null : null;
  const partnerRow = profiles.find((p) => p.user_id !== user?.id);
  const partnerAvatarUrl = partnerRow ? avatarUrls[partnerRow.user_id] ?? null : null;

  return {
    myAvatarPath,
    myAvatarUrl,
    partnerAvatarUrl,
    uploadingAvatar,
    uploadAvatar,
    selectPresetAvatar,
    removeAvatar,
  };
}
