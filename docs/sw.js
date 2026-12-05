// Service worker: a small script the browser keeps running in the background.
// On install it saves every file below on the phone; after that the app loads
// from those saved copies, so it works with no signal.
//
// WHEN YOU CHANGE ANY FILE IN docs/: bump VERSION here and in js/app.js.
// A new VERSION makes phones download the new files and drop the old ones.
// A new file must also be added to FILES. The tests check all three.

const VERSION = '2.1.0';
const CACHE = `potdrill-${VERSION}`;
const FILES = [
  './',
  'index.html',
  'styles.css',
  'manifest.webmanifest',
  'js/app.js',
  'js/chips.js',
  'js/generators.js',
  'js/stats.js',
  'js/table.js',
  'js/util.js',
  'fonts/atkinson-400.woff2',
  'fonts/atkinson-700.woff2',
  'fonts/bricolage-var.woff2',
  'icons/apple-touch-icon.png',
  'icons/favicon-32.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png'
];

self.addEventListener('install', e => {
  // cache: 'reload' skips the browser's normal web cache, so a new version
  // never gets saved with a stale copy of a file.
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('potdrill-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Saved copy first; the network only for anything not saved.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request)));
});
