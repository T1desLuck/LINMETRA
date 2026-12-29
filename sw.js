/* Linmetra works without internet after the first visit.
   Fresh files are taken from the network when it is there, from the cache when it is not. */
const CACHE = 'linmetra-v2';
const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'ru/',
  'en/',
  'css/app.css',
  'css/guide.css',
  'css/fonts.css',
  'js/app.js',
  'js/core.js',
  'js/demo.js',
  'js/i18n.js',
  'js/io.js',
  'js/jpeg.js',
  'js/panel.js',
  'js/stage.js',
  'vendor/heic-to.js',
  'vendor/pako-inflate.min.js',
  'vendor/utif.js',
  'fonts/caveat-cyrillic-ext-wght-normal.woff2',
  'fonts/caveat-cyrillic-wght-normal.woff2',
  'fonts/caveat-latin-ext-wght-normal.woff2',
  'fonts/caveat-latin-wght-normal.woff2',
  'fonts/jetbrains-mono-cyrillic-ext-wght-normal.woff2',
  'fonts/jetbrains-mono-cyrillic-wght-normal.woff2',
  'fonts/jetbrains-mono-latin-ext-wght-normal.woff2',
  'fonts/jetbrains-mono-latin-wght-normal.woff2',
  'fonts/lora-cyrillic-ext-wght-normal.woff2',
  'fonts/lora-cyrillic-wght-normal.woff2',
  'fonts/lora-latin-ext-wght-normal.woff2',
  'fonts/lora-latin-wght-normal.woff2',
  'fonts/onest-cyrillic-ext-wght-normal.woff2',
  'fonts/onest-cyrillic-wght-normal.woff2',
  'fonts/onest-latin-ext-wght-normal.woff2',
  'fonts/onest-latin-wght-normal.woff2',
  'fonts/roboto-condensed-cyrillic-ext-wght-normal.woff2',
  'fonts/roboto-condensed-cyrillic-wght-normal.woff2',
  'fonts/roboto-condensed-latin-ext-wght-normal.woff2',
  'fonts/roboto-condensed-latin-wght-normal.woff2',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon.svg',
  'icons/maskable-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('linmetra-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  /* large files that never change between visits come from the cache first */
  const heavy = /\/(vendor|fonts|icons)\//.test(request.url);
  const network = () => fetch(request).then((response) => {
    if (response.ok) {
      const copy = response.clone();
      caches.open(CACHE).then((cache) => cache.put(request, copy));
    }
    return response;
  });
  const cached = () => caches.match(request, { ignoreSearch: true });
  event.respondWith(heavy
    ? cached().then((hit) => hit || network())
    : network().catch(() => cached().then((hit) => hit || Response.error())));
});
