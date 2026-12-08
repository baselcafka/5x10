/* 5x10 offline shell: caches the game itself, nothing else. */
var CACHE = 'x10-v16';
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

/* the page tells us whether today's challenge is done, so a notification
   never nags someone who already played */
var STATE = { rem: null, done: false, h: 9 };
self.addEventListener('message', function (e) {
  var d = e.data || {};
  if (d.type === 'state') STATE = { rem: d.rem, done: !!d.done, h: d.h || 9 };
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
      for (var i = 0; i < cs.length; i++) { if ('focus' in cs[i]) return cs[i].focus(); }
      if (self.clients.openWindow) return self.clients.openWindow('./');
    })
  );
});

/* only when the browser chooses to run us in the background (installed PWA,
   Chrome/Android, browser decides timing) - never guaranteed */
self.addEventListener('periodicsync', function (e) {
  if (e.tag !== 'x10-daily') return;
  if (!STATE.rem || !STATE.rem.on || STATE.done) return;
  e.waitUntil(
    self.registration.showNotification('5×10 — تحدي النهاردة مستنيك', {
      body: '10 أسئلة، محاولة واحدة. سلسلتك محتاجة منك.',
      tag: 'x10-daily', icon: './icon-192.png', badge: './icon-192.png',
      dir: 'rtl', lang: 'ar'
    })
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
