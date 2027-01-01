/* شغلانة — service worker: offline shell + fast repeat visits */
const V = 'shoghlana-v19618411a2ba-tg1'
const SHELL = [
  './', './index.html', './assets/app.css', './assets/app.js', './assets/license.js',
  './assets/icon-192.png', './assets/icon-64.png', './assets/icon-word-512.png', './assets/icon-512-maskable.png', './assets/favicon-32.png', './favicon.ico', './manifest.webmanifest',
]
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting()))
})
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== location.origin) return
  // الطلبات اللي فيها ?ts= بتتغير كل مرة — مش بنخزنها
  if (url.searchParams.has('ts')) return
  // job data: network first, fall back to last snapshot (offline still works)
  if (url.pathname.endsWith('/data/jobs.json') || url.pathname.endsWith('/data/feed.json') || url.pathname.includes('/data/desc/')) {
    e.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone()
        caches.open(V).then((c) => c.put(req, copy))
        return res
      }).catch(() => caches.match(req).then((r) => r || new Response(JSON.stringify({ count: 0, jobs: [], offline: true }), { headers: { 'content-type': 'application/json' } })))
    )
    return
  }
  // shell + assets: cache first, refresh in background
  e.respondWith(
    caches.match(req).then((hit) => {
      const net = fetch(req).then((res) => { const copy = res.clone(); caches.open(V).then((c) => c.put(req, copy)); return res }).catch(() => hit)
      return hit || net
    })
  )
})
