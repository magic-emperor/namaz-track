import { useCallback, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

// Public VAPID key (safe to expose client-side; matching PRIVATE key lives ONLY in Supabase Edge Function Secrets!)
export const VAPID_PUBLIC_KEY =
  (import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined) ||
  'BBqtYSq3ywo6cKTrpyuFlzxnJKJ43yDF8JLaKp1yoiIoBZfra8tb6RuOwcPeGGCq2jV0ILLtShO9bWKePeTs8zk';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; ++i) output[i] = raw.charCodeAt(i);
  return output;
}

export function usePushSubscription(user: User | null, demoMode: boolean) {
  const [pushSubscribed, setPushSubscribed] = useState(false);

  const subscribeDevice = useCallback(async () => {
    if (demoMode || !user || !supabase) return;
    if (
      typeof window === 'undefined' ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window) ||
      !('Notification' in window) ||
      Notification.permission !== 'granted'
    ) {
      return;
    }

    try {
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) as BufferSource,
        });
      }

      const json = sub.toJSON();
      if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) return;

      const { error } = await supabase.from('push_subscriptions').upsert(
        {
          user_id: user.id,
          endpoint: json.endpoint,
          p256dh: json.keys.p256dh,
          auth: json.keys.auth,
        },
        { onConflict: 'endpoint' }
      );
      if (!error) setPushSubscribed(true);
    } catch {
      // Silently ignore if browser blocks push (e.g. incognito)
    }
  }, [demoMode, user]);

  useEffect(() => {
    void subscribeDevice();
  }, [subscribeDevice]);

  const sendPushToPartner = useCallback(
    async (payload: {
      title: string;
      body: string;
      tag?: string;
      url?: string;
      icon?: string;
      image?: string;
      actions?: Array<{ action: string; title: string }>;
    }) => {
      if (demoMode || !user || !supabase) return;
      try {
        await supabase.functions.invoke('send-push', {
          body: { ...payload, target: 'partner' },
        });
      } catch {
        // Non-blocking best-effort push delivery
      }
    },
    [demoMode, user]
  );

  return { pushSubscribed, subscribeDevice, sendPushToPartner };
}
