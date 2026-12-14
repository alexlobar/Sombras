/* ============================================================
   sw.js — Service worker: precarga el juego y lo sirve desde
   caché para que funcione sin conexión.
   Sube el número de CACHE al cambiar cualquier archivo; tiene
   que coincidir con VERSION en js/utils.js.
   ============================================================ */
const CACHE = 'ejercito-sombras-v0.2.0';
// Todas las apps de alexlobar.github.io comparten el almacén de cachés: solo se tocan las nuestras.
const PREFIX = 'ejercito-sombras-v';

const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  './icon-180.png',
  './icon-192.png',
  './css/styles.css',
  './js/utils.js',
  './js/data.js',
  './js/store.js',
  './js/audio.js',
  './js/battle.js',
  './js/people.js',
  './js/render.js',
  './js/ui.js',
  './js/story.js',
  './js/app.js'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE)
      // 'reload' salta la caché HTTP del navegador (GitHub Pages da 10 min):
      // así no se cuela un archivo de la versión anterior en la caché nueva.
      .then(function (cache) {
        return cache.addAll(ASSETS.map(function (url) { return new Request(url, { cache: 'reload' }); }));
      })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys
          // Borra solo versiones viejas de ESTE juego, nunca las de Hábitos, Japón u otras apps.
          .filter(function (k) { return k.indexOf(PREFIX) === 0 && k !== CACHE; })
          .map(function (k) { return caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.match(request, { ignoreSearch: request.mode === 'navigate' }).then(function (cached) {
      if (cached) return cached;
      return fetch(request).then(function (response) {
        if (response && response.status === 200 && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE).then(function (cache) { cache.put(request, copy); });
        }
        return response;
      }).catch(function () {
        if (request.mode === 'navigate') return caches.match('./index.html');
        throw new Error('Recurso no disponible sin conexión');
      });
    })
  );
});
