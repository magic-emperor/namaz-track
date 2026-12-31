/* eslint-disable no-restricted-globals */
// Real closed-app Web Push handlers loaded by Workbox SW via importScripts

self.addEventListener('push', (event) => {
  if (!event.data) return;

  let data = {};
  try {
    data = event.data.json() || {};
  } catch {
    data = { title: 'My Journey to Allah', body: event.data.text() };
  }

  const title = data.title || 'My Journey to Allah';
  const options = {
    body: data.body || 'Open Journey to view.',
    icon: data.icon || '/pwa-192x192.png',
    badge: '/notif-badge.png',
    tag: data.tag || 'journey-push',
    renotify: true,
    vibrate: [160, 70, 160],
    timestamp: Date.now(),
    data: { url: data.url || '/' },
  };

  if (data.image && typeof data.image === 'string') {
    options.image = data.image;
  }
  if (Array.isArray(data.actions) && data.actions.length > 0) {
    options.actions = data.actions.slice(0, 2);
  }

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const baseUrl = (event.notification.data && event.notification.data.url) || '/';
  const rawTarget = event.action === 'open_chat' ? '/?tab=chat' : baseUrl;
  const origin = self.location && self.location.origin ? self.location.origin : 'https://namaz-quran-sadqa.vercel.app';
  const targetUrl = rawTarget.startsWith('http') ? rawTarget : `${origin}${rawTarget.startsWith('/') ? '' : '/'}${rawTarget}`;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          if (rawTarget && rawTarget !== '/' && 'navigate' in client) {
            return client.navigate(targetUrl).then(() => client.focus()).catch(() => client.focus());
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
