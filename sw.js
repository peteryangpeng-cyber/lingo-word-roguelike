/* Lingo 词灵远征 PWA Service Worker
 * 策略：network-first（网络优先）——每次都拿最新版本，离线时才回退缓存。
 * 修复旧版 cache-first + ignoreSearch 导致用户长期卡在旧缓存的问题。
 */
'use strict';

const CACHE_NAME = 'lingo-v9';

const CORE_ASSETS = [
  './',
  './index.html',
  './app.js',
  './battle.js',
  './data.js',
  './emoji.js',
  './memes.js',
  './bgm.js',
  './onboarding.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
      .catch((err) => console.warn('[SW] pre-cache failed', err))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // network-first：先走网络拿最新，成功则回写缓存；失败（离线）才回退缓存
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.status === 200 && (response.type === 'basic' || response.type === 'default')) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request).then((cached) => cached || caches.match('./index.html')))
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});
