/*
 * Offline: appens egna filer hämtas från nätet först (så att uppdateringar kommer fram)
 * och från cachen när nätet saknas. Three.js är versionslåst och tas direkt från cachen.
 */
const CACHE = 'micro-pt-v2';
const THREE = 'https://cdn.jsdelivr.net/npm/three@0.160.0';
const APP = ['./', 'index.html', 'manifest.webmanifest',
  'js/db.js', 'js/program.js', 'js/poses.js', 'js/figure.js', 'js/session.js',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
const LIBS = [`${THREE}/build/three.module.js`,
  `${THREE}/examples/jsm/controls/OrbitControls.js`,
  `${THREE}/examples/jsm/geometries/RoundedBoxGeometry.js`];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll([...APP, ...LIBS])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const { request } = e;
  if (request.method !== 'GET') return;
  const lib = LIBS.includes(request.url);
  if (!lib && new URL(request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(request, { ignoreSearch: !lib });
    if (lib && hit) return hit;
    try {
      const fresh = await fetch(request);
      if (fresh.ok) cache.put(request, fresh.clone());
      return fresh;
    } catch (err) {
      if (hit) return hit;
      throw err;
    }
  })());
});
