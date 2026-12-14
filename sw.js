/* Offline support: try the network first (always the newest version), fall back to the saved copy when offline.
   The pinned online-database library from the CDN never changes, so it is served from cache first. */
const CACHE = 'plbook-v6';
const SHELL = ['./', 'index.html', 'css/app.css', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png',
  'js/config.js', 'js/util.js', 'js/seed.js', 'js/store.js', 'js/schemas.js', 'js/ui.js', 'js/sync.js', 'js/app.js',
  'js/v-home.js', 'js/v-people.js', 'js/v-sched.js', 'js/v-equip.js', 'js/v-plan.js', 'js/v-account.js', 'js/refs.js', 'js/interview.js', 'js/forms.js', 'js/ai.js', 'js/files.js'];
const CDN = 'https://cdn.jsdelivr.net/';

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = e.request.url;
  if (e.request.method !== 'GET') return;
  if (url.startsWith(CDN)) {
    e.respondWith(caches.open(CACHE).then(async c => (await c.match(e.request)) || fetch(e.request).then(res => { if (res.ok) c.put(e.request, res.clone()); return res; })));
    return;
  }
  if (new URL(url).origin !== location.origin || new URL(url).pathname.includes('/api/')) return;   // the computer helper is never cached
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await Promise.race([fetch(e.request, { cache: 'no-cache' }), new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), 4000))]);
      if (res.ok) cache.put(e.request, res.clone());
      return res;
    } catch (err) {
      return (await cache.match(e.request, { ignoreSearch: true })) || (await cache.match('index.html')) || Response.error();
    }
  })());
});
