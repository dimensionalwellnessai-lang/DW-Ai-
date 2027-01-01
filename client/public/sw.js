const CACHE_NAME = 'dw-cache-v3';
const APP_SHELL = '/index.html';
const publicFiles = new Set(['/favicon.png', '/icon-192.png', '/icon-512.png', '/manifest.json']);

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const response = await fetch(APP_SHELL, { cache: 'reload', credentials: 'omit' });
    if (!response.ok) throw new Error('App shell unavailable');
    const cache = await caches.open(CACHE_NAME);
    const html = await response.clone().text();
    const assets = [...new Set(Array.from(
      html.matchAll(/(?:src|href)="(\/assets\/[^"?#]+\.(?:js|css))"/g),
      (match) => match[1]
    ))];
    await cache.addAll(assets);
    await cache.put(APP_SHELL, response);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter((name) => /^dw-cache-v\d+(?:-[a-f0-9]+)?$/.test(name) && name !== CACHE_NAME)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Private data, token routes, and third-party resources stay on the network.
  if (url.origin !== self.location.origin || url.pathname === '/api' || url.pathname.startsWith('/api/') || url.pathname.startsWith('/accountability/accept-invite/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(async () => {
      const cache = await caches.open(CACHE_NAME);
      return await cache.match(APP_SHELL) ?? Response.error();
    }));
  } else if (!url.search && (url.pathname.startsWith('/assets/') || publicFiles.has(url.pathname) || /^\/home-scene\/(morning|midday|evening|night)\.webp$/.test(url.pathname))) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const saved = await cache.match(request);
      if (saved) return saved;
      const response = await fetch(request);
      if (response.ok && response.type === 'basic') {
        try { await cache.put(request, response.clone()); } catch { /* Network response still works. */ }
      }
      return response;
    })());
  }
});

self.addEventListener('push', (event) => {
  let data = { title: 'Dimensional Wellness AI', body: 'Time for a wellness check-in' };
  
  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      data.body = event.data.text();
    }
  }
  
  // Set notification options based on type
  let options = {
    body: data.body,
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    vibrate: [100, 50, 100],
    // Tag deduplicates: a second notification with the same tag REPLACES the
    // earlier one rather than stacking, so an in-page timer + a server push
    // for the same reminder collapse to a single OS notification.
    tag: data.tag || undefined,
    renotify: !!data.tag,
    data: {
      url: data.url || '/',
      dateOfArrival: Date.now(),
      notificationType: data.notificationType || 'general',
      taskData: data.taskData || null,
    },
    actions: [
      { action: 'open', title: 'Open' },
      { action: 'dismiss', title: 'Dismiss' }
    ]
  };
  
  // Add specific actions for accountability notifications
  if (data.notificationType === 'pre_task') {
    options.actions = [
      { action: 'commit_yes', title: '✅ Yes, I\'ll do it' },
      { action: 'remind_later', title: '⏰ Remind me later' },
      { action: 'skip', title: '❌ Skip this time' }
    ];
  } else if (data.notificationType === 'post_task') {
    options.actions = [
      { action: 'completed', title: '✅ Yes, I did it!' },
      { action: 'partial', title: '🔄 Partially' },
      { action: 'skipped', title: '❌ No, I didn\'t' }
    ];
  } else if (data.notificationType === 'morning_briefing' || data.notificationType === 'evening_summary') {
    options.actions = [
      { action: 'open', title: 'View Details' },
      { action: 'dismiss', title: 'Dismiss' }
    ];
  }
  
  event.waitUntil(
    self.registration.showNotification(data.title, options)
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  
  const action = event.action;
  const notificationType = event.notification.data?.notificationType;
  const taskData = event.notification.data?.taskData;
  
  // Handle accountability notification actions
  if (notificationType === 'pre_task' || notificationType === 'post_task') {
    // Send response to the app
    event.waitUntil(
      clients.matchAll({ type: 'window', includeUncontrolled: true })
        .then((clientList) => {
          // Try to send message to existing client
          if (clientList.length > 0) {
            const client = clientList[0];
            client.postMessage({
              type: 'ACCOUNTABILITY_RESPONSE',
              notificationType,
              action,
              taskData
            });
            return client.focus();
          }
          
          // If no client exists, open the app and pass data via URL
          const responseData = encodeURIComponent(JSON.stringify({
            type: 'ACCOUNTABILITY_RESPONSE',
            notificationType,
            action,
            taskData
          }));
          return clients.openWindow(`/?notification_response=${responseData}`);
        })
    );
    return;
  }
  
  // Handle other notification types (dismiss, open)
  if (action === 'dismiss') return;
  
  const urlToOpen = event.notification.data?.url || '/';
  
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (client.url.includes(self.location.origin) && 'focus' in client) {
            return client.focus().then((c) => c.navigate(urlToOpen));
          }
        }
        return clients.openWindow(urlToOpen);
      })
  );
});
