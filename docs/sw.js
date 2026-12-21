/* Офлайн-кэш сайта. Обновляй CACHE при каждом релизе. */
var CACHE = 'examens-v28';
var V = '?v=25';
var ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/favicon.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/css/app.css' + V,
  './assets/data/summary.js' + V,
  './assets/data/theory.js' + V,
  './assets/data/pm03.js' + V,
  './assets/data/mdk02.js' + V,
  './assets/data/fos-a.js' + V,
  './assets/data/fos-b.js' + V,
  './assets/data/fos-c.js' + V,
  './assets/js/store.js' + V,
  './assets/js/ui.js' + V,
  './assets/js/app.js' + V,
  './assets/js/views/overview.js' + V,
  './assets/js/views/subject.js' + V,
  './assets/js/views/search.js' + V,
  './assets/js/views/about.js' + V,
  './assets/js/views/fos.js' + V,
  './assets/js/views/fos-cards.js' + V,
  './assets/js/views/theory.js' + V,
  './assets/js/views/tasks.js' + V
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(ASSETS);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (key) {
        return key !== CACHE;
      }).map(function (key) {
        return caches.delete(key);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;
  var url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    if (!navigator.onLine) {
      event.respondWith(
        caches.match('./index.html').then(function (hit) {
          return hit || Response.error();
        })
      );
      return;
    }
    event.respondWith(
      fetch(request).then(function (response) {
        var copy = response.clone();
        caches.open(CACHE).then(function (cache) {
          cache.put('./index.html', copy);
        });
        return response;
      }).catch(function () {
        return caches.match('./index.html');
      })
    );
    return;
  }

  event.respondWith(
    fetch(request).then(function (response) {
      if (response && response.ok) {
        var copy = response.clone();
        caches.open(CACHE).then(function (cache) {
          cache.put(request, copy);
        });
      }
      return response;
    }).catch(function () {
      return caches.match(request).then(function (hit) {
        return hit || Response.error();
      });
    })
  );
});
