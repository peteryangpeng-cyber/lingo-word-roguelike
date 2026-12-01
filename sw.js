/* Lingo 词灵远征 PWA Service Worker
 * 策略：network-first（网络优先）——每次都拿最新版本，离线时才回退缓存。
 * 修复旧版 cache-first + ignoreSearch 导致用户长期卡在旧缓存的问题。
 */
'use strict';

const CACHE_NAME = 'lingo-v23';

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
  './report.js',
  './pets.js',
  ./'/pets3d/bunny.webp',
  ./'/pets3d/kitty.webp',
  ./'/pets3d/puppy.webp',
  ./'/pets3d/chick.webp',
  ./'/pets3d/frog.webp',
  ./'/pets3d/fox.webp',
  ./'/pets3d/panda.webp',
  ./'/pets3d/koala.webp',
  ./'/pets3d/penguin.webp',
  ./'/pets3d/unicorn.webp',
  ./'/pets3d/dragon.webp',
  ./'/pets3d/owl.webp',
  ./'/pets3d/egg.webp',
  ./'/icons3d/coffee.webp',
  ./'/icons3d/plane.webp',
  ./'/icons3d/clock.webp',
  ./'/icons3d/ball.webp',
  ./'/icons3d/snow.webp',
  ./'/icons3d/sun.webp',
  ./'/icons3d/cloud.webp',
  ./'/icons3d/heart.webp',
  ./'/icons3d/star.webp',
  ./'/icons3d/bolt.webp',
  ./'/icons3d/coin.webp',
  ./'/icons3d/fire.webp',
  ./'/icons3d/mountain.webp',
  ./'/icons3d/anchor.webp',
  ./'/icons3d/sword.webp',
  ./'/icons3d/scale.webp',
  ./'/icons3d/shield.webp',
  ./'/icons3d/book.webp',
  ./'/icons3d/crown.webp',
  ./'/icons3d/brain.webp',
  ./'/icons3d/gift.webp',
  ./'/icons3d/trophy.webp',
  ./'/icons3d/scroll.webp',
  ./'/icons3d/moon.webp',
  ./'/icons3d/tower.webp',
  ./'/icons3d/gamepad.webp',
  ./'/icons3d/bulb.webp',
  ./'/icons3d/user.webp',
  ./'/icons3d/house.webp',
  ./'/icons3d/compass.webp'
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  // network-first 下无需预缓存：资源在 fetch 时按需写入缓存。
  // 关键：install 立即完成，绝不让 addAll/请求挂起卡住激活，
  // 否则 SW 卡在 installing → 旧 SW 继续用 cache-first 返回旧缓存。
  self.skipWaiting();
  event.waitUntil(Promise.resolve());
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
