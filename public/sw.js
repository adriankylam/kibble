// Offline support. Bump VERSION whenever a file below changes name, so old caches are dropped.
const VERSION = 'v2'
const CACHE = `fiveletters-${VERSION}`
const FILES = [
  './',
  'index.html',
  'css/style.v2.css',
  'js/app.v2.js',
  'js/words.v1.js',
  'icon.v1.svg',
  'icon-192.v1.png',
  'icon-512.v1.png',
  'manifest.v1.webmanifest',
  'shared/mini.1.0.0.css',
  'shared/mini.1.0.0.js',
]

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('fiveletters-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return
  if (req.mode === 'navigate') {
    // Pages: try the network first so updates show up, fall back to the cached copy offline.
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone()
          caches.open(CACHE).then((c) => c.put('index.html', copy))
          return res
        })
        .catch(() => caches.match('index.html'))
    )
    return
  }
  // Versioned files never change, so the cached copy is always right.
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req)))
})
