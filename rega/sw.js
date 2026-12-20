/* רגע — עבודה בלי אינטרנט. מגישים מהמטמון מיד, ומעדכנים אותו ברקע. */
var CACHE = 'rega-v1';
var FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/fonts.css',
  './css/app.css',
  './js/content.js',
  './js/logic.js',
  './js/store.js',
  './js/ui.js',
  './js/flows.js',
  './js/screens.js',
  './js/app.js',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './fonts/assistant-hebrew-400-normal.woff2',
  './fonts/assistant-hebrew-600-normal.woff2',
  './fonts/assistant-hebrew-700-normal.woff2',
  './fonts/assistant-latin-400-normal.woff2',
  './fonts/assistant-latin-600-normal.woff2',
  './fonts/assistant-latin-700-normal.woff2',
  './fonts/frank-ruhl-libre-hebrew-500-normal.woff2',
  './fonts/frank-ruhl-libre-hebrew-700-normal.woff2',
  './fonts/frank-ruhl-libre-latin-500-normal.woff2',
  './fonts/frank-ruhl-libre-latin-700-normal.woff2'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(caches.open(CACHE).then(function (cache) {
    return cache.match(req, { ignoreSearch: true }).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (res && res.ok && res.type === 'basic') cache.put(req, res.clone());
        return res;
      }).catch(function () { return hit || cache.match('./index.html'); });
      return hit || net;
    });
  }));
});
