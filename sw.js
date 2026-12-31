const CACHE_NAME = 'qingzhou-quiz-v15';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './assets/icon.svg',
  './assets/knowledge/motion-online15-doc.html',
  './assets/knowledge/motion-control-doc.html',
  './assets/plc-atlas/index.html',
  './css/style.css',
  './vendor/xlsx.full.min.js',
  './vendor/qrcode.js',
  './js/sampleBanks.js',
  './js/motionOnline15Bank.js',
  './js/ceweilaiCBank.js',
  './js/powerElectronicsBank.js',
  './js/peCalcDrawBank.js',
  './js/engineeringEthicsBank.js',
  './js/motionControlBank.js',
  './js/store.js',
  './js/io.js',
  './js/app.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.pathname.startsWith('/api/')) return;
  if (event.request.method !== 'GET') return;

  // Network-first for app shell (HTML/CSS/JS) so updates apply immediately; fallback to cache offline
  const isAppShell = url.pathname === '/' || /\.(html|css|js|json)$/i.test(url.pathname);

  event.respondWith(
    isAppShell
      ? fetch(event.request)
          .then((res) => {
            if (res && res.status === 200 && res.type === 'basic') {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
            }
            return res;
          })
          .catch(() => caches.match(event.request))
      : caches.match(event.request).then((cached) => {
          const networkFetch = fetch(event.request)
            .then((res) => {
              if (res && res.status === 200 && res.type === 'basic') {
                const copy = res.clone();
                caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
              }
              return res;
            })
            .catch(() => cached);
          return cached || networkFetch;
        })
  );
});
