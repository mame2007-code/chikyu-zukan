// 地球図鑑 service worker: オンライン時は最新を取得し、圏外ではキャッシュから表示する
const CACHE = 'chikyu-zukan-v2';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/style.css',
  'vendor/d3.min.js', 'vendor/topojson-client.min.js', 'vendor/world-50m.js',
  'js/data/resources.js', 'js/data/c-asia.js', 'js/data/c-europe.js', 'js/data/c-africa.js', 'js/data/c-americas.js', 'js/data/c-oceania.js',
  'js/data/places.js', 'js/data/lessons.js', 'js/core.js', 'js/map.js', 'js/views.js', 'js/quiz.js',
  'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then(r => r || caches.match(req, { ignoreSearch: true })).then(r => r || (req.mode === 'navigate' ? caches.match('./') : Response.error())))
  );
});
