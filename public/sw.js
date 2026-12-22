// Only here for notices: recipes sent in, reminders, and new recipes in the box. It caches nothing, so the site is never stale.

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'Gano Family Recipe Box', {
      body: data.body || "There's news about your recipe.",
      tag: data.tag,
      icon: '/favicon.svg',
      data: { url: data.url || '/mine' },
    }),
  );
});

// Take charge of pages already open, so a notice tap can steer them without a reload.
self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  // The API links to the live site; open the same path on whichever site this worker serves.
  // The admin's notices also carry Build My App's plans, linked as /admin/p/<id> on that site.
  const link = new URL((event.notification.data && event.notification.data.url) || '/mine', self.location.origin);
  const target = link.pathname.startsWith('/admin/p/')
    ? new URL(link.pathname + link.search, 'https://build.ryangano.com').href
    : new URL(link.pathname + link.search, self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const open = windows.find((client) => new URL(client.url).origin === self.location.origin && 'focus' in client);
      if (!open) return self.clients.openWindow(target);
      // navigate() refuses a page this worker doesn't control; open a fresh one then.
      return open
        .focus()
        .then((focused) => focused.navigate(target))
        .catch(() => self.clients.openWindow(target));
    }),
  );
});
