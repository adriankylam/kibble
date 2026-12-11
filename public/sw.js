// Kibble offline support. All the games are cached on install, so the whole
// app works without a connection.
//
// Paths with a version in them (js/, css/, assets/<version>/, shared/,
// common/, icons/*.vN.*) never change, so they come from the cache. The pages
// go to the network first and fall back to the cache offline, so an update is
// never hidden behind a stale copy. Bump VERSION whenever a file below changes.
// Activating deletes every other cache on this origin.
//
// The shared stylesheet is live on adrianlam.com, so it goes to the network
// first and falls back to the copy cached on the last visit. The app switcher's
// list (adrianlam.com/apps/) is a frame and is never cached here. /api/
// (sync across devices) is never cached either.
const VERSION = 'kibble-1.19.0'
const FILES = [
  '/', '/2048/', '/sudoku/', '/manifest.v6.webmanifest', '/favicon.ico',
  '/css/style.v7.css', '/js/app.v6.js', '/js/words.v1.js',
  '/2048/assets/1.4.0/style.css', '/2048/assets/1.4.0/game.js', '/2048/assets/1.4.0/app.js',
  '/sudoku/assets/1.4.0/style.css', '/sudoku/assets/1.4.0/boards.js', '/sudoku/assets/1.4.0/app.js',
  '/letters/assets/1.3.0/style.css', '/letters/assets/1.3.0/words.js', '/letters/assets/1.3.0/letters.js', '/letters/assets/1.3.0/app.js',
  '/nonograms/assets/1.8.0/style.css', '/nonograms/assets/1.8.0/nonogram.js', '/nonograms/assets/1.8.0/puzzles.js', '/nonograms/assets/1.8.0/big.js', '/nonograms/assets/1.8.0/chapters.js', '/nonograms/assets/1.8.0/maker.js', '/nonograms/assets/1.8.0/app.js',
  '/minesweeper/assets/1.3.0/style.css', '/minesweeper/assets/1.3.0/mines.js', '/minesweeper/assets/1.3.0/app.js',
  '/solitaire/assets/1.4.0/style.css', '/solitaire/assets/1.4.0/cards.js', '/solitaire/assets/1.4.0/app.js',
  '/mahjong/assets/1.3.0/style.css', '/mahjong/assets/1.3.0/tiles.js', '/mahjong/assets/1.3.0/layouts.js', '/mahjong/assets/1.3.0/mahjong.js',
  '/mahjong/assets/1.3.0/daily.js', '/mahjong/assets/1.3.0/sound.js', '/mahjong/assets/1.3.0/app.js',
  '/shared/mini.1.2.0.js', '/shared/mini-stats.1.0.0.js',
  '/common/kibble.1.2.0.css', '/common/kibble.1.3.0.js', '/common/game-head.1.1.0.css', '/common/options.1.0.0.css', '/common/options.1.1.0.js',
  '/common/sync.1.0.0.js', '/common/sync.1.0.0.css',
  '/icons/icon.v4.svg', '/icons/favicon.v4.ico', '/icons/apple-touch-icon.v4.png',
  '/icons/icon-192.v4.png', '/icons/icon-512.v4.png', '/icons/maskable-512.v4.png',
]
const SHARED_CSS = 'https://adrianlam.com/shared/1/mini.css'
const VERSIONED = /^\/((css|js|shared|common|icons)\/|(2048|sudoku|letters|nonograms|minesweeper|solitaire|mahjong)\/assets\/)/
const PAGES = ['/letters/', '/sudoku/', '/nonograms/', '/minesweeper/', '/solitaire/', '/mahjong/', '/2048/']

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  const url = new URL(req.url)
  if (req.method === 'GET' && url.href === SHARED_CSS) {
    e.respondWith(caches.open(VERSION).then((cache) =>
      fetch(req).then((res) => { if (res.ok || res.type === 'opaque') cache.put(SHARED_CSS, res.clone()); return res })
        .catch(async () => (await cache.match(SHARED_CSS)) ?? Response.error())))
    return
  }
  if (req.method !== 'GET' || url.origin !== location.origin) return
  // Sync (/api/v1/progress) always goes to the network and is never cached.
  if (url.pathname.startsWith('/api/')) return

  if (VERSIONED.test(url.pathname)) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req)))
    return
  }

  // Pages are cached under their folder ("/", "/letters/", ...); an
  // unknown path falls back to Fetch when offline.
  const page = req.mode === 'navigate'
    ? (PAGES.find((p) => url.pathname.startsWith(p)) || '/')
    : null
  e.respondWith(caches.open(VERSION).then((cache) =>
    fetch(req).then((res) => {
      if (res.ok && !res.redirected) {
        const exact = page && (url.pathname === page || url.pathname === page + 'index.html')
        cache.put(exact ? page : req, res.clone())
      }
      return res
    }).catch(async () =>
      (await cache.match(req, { ignoreSearch: true })) ??
      (page ? cache.match(page) : Response.error()))))
})
