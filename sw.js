/* 5x10 offline shell: caches the game itself, nothing else. */
var CACHE = 'x10-v6';
var ASSETS = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return c.addAll(ASSETS).catch(function () { return c.add('./'); });
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (ks) {
      return Promise.all(ks.map(function (k) { return k === CACHE ? null : caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET') return;
  var url = new URL(r.url);
  if (url.origin !== location.origin) return;
  // the page itself: network first, so a new version lands the moment it is online
  if (r.mode === 'navigate') {
    e.respondWith(
      fetch(r).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(r, copy); }).catch(function () {});
        return res;
      }).catch(function () {
        return caches.match('./index.html').then(function (f) { return f || caches.match('./'); });
      })
    );
    return;
  }
  e.respondWith(
    caches.match(r, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(r).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(r, copy); }).catch(function () {});
        return res;
      }).catch(function () {
        return caches.match('./index.html').then(function (f) { return f || caches.match('./'); });
      });
    })
  );
});
