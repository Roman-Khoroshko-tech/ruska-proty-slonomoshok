'use strict';

const version = '1.0.4';
const prefix = 'ruska:' + self.registration.scope + ':';
const cacheName = prefix + version;
const home = new URL('index.html', self.registration.scope).href;
const assets = [
  'index.html', 'manifest.webmanifest', 'icons/ruska/icon-192.png',
  'icons/ruska/icon-512.png', 'icons/ruska/apple-touch-icon.png', 'icons/ruska/icon-maskable.png'
].map(path => new URL(path, self.registration.scope).href);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(assets.map(url => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function cacheResponse(key, response) {
  try {
    const copy = response.clone();
    const cache = await caches.open(cacheName);
    await cache.put(key, copy);
  } catch {
    // A cache failure must not replace a successful network response.
  }
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const scope = new URL(self.registration.scope);
  if (url.origin !== scope.origin) return;
  const entry = request.mode === 'navigate' &&
    (url.pathname === scope.pathname || url.pathname === new URL(home).pathname);
  if (!entry && !assets.includes(url.href)) return;

  event.respondWith((async () => {
    const key = entry ? home : request;
    let response;
    try {
      response = await fetch(request, { cache: 'no-cache' });
    } catch {
      response = Response.error();
    }
    if (response.ok && !response.redirected) event.waitUntil(cacheResponse(key, response));
    if (response.status > 0 && response.status < 500) return response;
    try {
      const cache = await caches.open(cacheName);
      return (await cache.match(key)) || response;
    } catch {
      return response;
    }
  })());
});
