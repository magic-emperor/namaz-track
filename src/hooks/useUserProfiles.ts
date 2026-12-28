import { useCallback, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { deleteChatMedia, getSignedMediaUrl, uploadChatMedia } from '../lib/media';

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

export function useUserProfiles(user: User | null, displayName: string | null, demoMode: boolean) {
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [avatarUrls, setAvatarUrls] = useState<Record<string, string>>({});
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const loadSigned = useCallback(async (rows: ProfileRow[]) => {
    const updates: Record<string, string> = {};
    await Promise.all(
      rows.map(async (r) => {
        if (!r.avatar_path) return;
        const url = await getSignedMediaUrl(r.avatar_path);
        if (url) updates[r.user_id] = url;
      })
    );
    if (Object.keys(updates).length > 0) {
      setAvatarUrls((prev) => ({ ...prev, ...updates }));
    }
  }, []);

  const loadAll = useCallback(async () => {
    if (demoMode || !user || !supabase) return;
    const { data, error } = await supabase.from('user_profiles').select('*');
    if (!error && data) {
      const list = data as ProfileRow[];
      setProfiles(list);
      void loadSigned(list);
    }
  }, [demoMode, loadSigned, user]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Keep profile avatars live between both users via Realtime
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
            void getSignedMediaUrl(row.avatar_path).then((url) => {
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
        if (prevPath && prevPath !== uploaded.path) {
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

  const removeAvatar = useCallback(async () => {
    if (demoMode) {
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
    if (prevPath) void deleteChatMedia(prevPath);
    setAvatarUrls((prev) => {
      const next = { ...prev };
      delete next[user.id];
      return next;
    });
  }, [demoMode, displayName, profiles, user]);

  const myAvatarUrl = demoMode ? avatarUrls.demo ?? null : user ? avatarUrls[user.id] ?? null : null;
  const partnerRow = profiles.find((p) => p.user_id !== user?.id);
  const partnerAvatarUrl = partnerRow ? avatarUrls[partnerRow.user_id] ?? null : null;

  return {
    myAvatarUrl,
    partnerAvatarUrl,
    uploadingAvatar,
    uploadAvatar,
    removeAvatar,
  };
}
