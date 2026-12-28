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
    vibrate: [180, 90, 180],
    timestamp: Date.now(),
    data: { url: data.url || '/' },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          if (targetUrl && targetUrl !== '/' && 'navigate' in client) {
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
