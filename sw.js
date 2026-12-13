/* 단어 3000 서비스 워커: 앱 파일을 기기에 저장해 인터넷 없이도 열리게 한다.
   앱을 고치면 CACHE 이름의 숫자를 올린다. */
var CACHE = 'vocab3000-v4';
var FONT_CACHE = 'vocab3000-fonts';
var CORE = [
  './',
  './index.html',
  './app.css',
  './app.js',
  './words.json',
  './sentences.json',
  './speaking.json',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', function (event) {
  // cache: 'reload'로 브라우저에 남은 예전 파일 대신 서버의 새 파일을 받는다
  event.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(CORE.map(function (u) { return new Request(u, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE && k !== FONT_CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);

  if (url.origin === self.location.origin) {
    // 저장해 둔 파일을 바로 보여 주고, 뒤에서 새 버전을 받아 둔다.
    event.respondWith(caches.open(CACHE).then(function (cache) {
      return cache.match(req, { ignoreSearch: true }).then(function (hit) {
        var net = fetch(req).then(function (res) {
          if (res && res.ok) cache.put(req, res.clone());
          return res;
        }).catch(function () { return null; });
        if (hit) { event.waitUntil(net); return hit; }
        return net.then(function (res) {
          if (res) return res;
          if (req.mode === 'navigate') return cache.match('./index.html');
          return new Response('', { status: 504, statusText: 'offline' });
        });
      });
    }));
    return;
  }

  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(caches.open(FONT_CACHE).then(function (cache) {
      return cache.match(req).then(function (hit) {
        if (hit) return hit;
        return fetch(req).then(function (res) {
          if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
          return res;
        }).catch(function () { return new Response('', { status: 504, statusText: 'offline' }); });
      });
    }));
  }
});
