// Keeps the app itself on the phone so it opens with no signal.
// tools/build.mjs fills in the version and the file list.
const VERSION = 'house-8841c4edd2';
const FILES = ["./","style.css","app.js","store.js","core.js","art.js","config.js","vendor/firebase.js","fonts/young-serif.woff2","fonts/schibsted.woff2","icons/icon-180.png","icons/icon-192.png","icons/icon-512.png","manifest.webmanifest"];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'}))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('house-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'update') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(c => c.match(e.request.mode === 'navigate' ? './' : e.request, {ignoreSearch: true})).then(r => r || fetch(e.request)));
});
