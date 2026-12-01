/* Lingo 词灵远征 PWA Service Worker
 * 策略：network-first（网络优先）——每次都拿最新版本，离线时才回退缓存。
 * 修复旧版 cache-first + ignoreSearch 导致用户长期卡在旧缓存的问题。
 */
'use strict';

const CACHE_NAME = 'lingo-v20';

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
  './pets3d/bunny.png',
  './pets3d/kitty.png',
  './pets3d/puppy.png',
  './pets3d/chick.png',
  './pets3d/frog.png',
  './pets3d/fox.png',
  './pets3d/panda.png',
  './pets3d/koala.png',
  './pets3d/penguin.png',
  './pets3d/unicorn.png',
  './pets3d/dragon.png',
  './pets3d/owl.png',
  './pets3d/egg.png',
  './icons3d/coffee.png',
  './icons3d/plane.png',
  './icons3d/clock.png',
  './icons3d/ball.png',
  './icons3d/snow.png',
  './icons3d/sun.png',
  './icons3d/cloud.png',
  './icons3d/heart.png',
  './icons3d/star.png',
  './icons3d/bolt.png',
  './icons3d/coin.png',
  './icons3d/fire.png',
  './icons3d/mountain.png',
  './icons3d/anchor.png',
  './icons3d/sword.png',
  './icons3d/scale.png',
  './icons3d/shield.png',
  './icons3d/book.png',
  './icons3d/crown.png',
  './icons3d/brain.png',
  './icons3d/gift.png',
  './icons3d/trophy.png',
  './icons3d/scroll.png',
  './icons3d/moon.png',
  './icons3d/tower.png',
  './icons3d/gamepad.png',
  './icons3d/bulb.png',
  './icons3d/user.png',
  './icons3d/house.png',
  './icons3d/compass.png'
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
