/* global self, caches */
const { cacheName, files } = /* build manifest */ null
const base = self.registration.scope
const shell = new URL('index.html', base).href
const assets = new Set(files.map((file) => new URL(file, base).href))

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName)
      try {
        await cache.addAll(
          [...assets].map(
            (url) => new Request(url, { cache: 'reload', redirect: 'error' }),
          ),
        )
      } catch (error) {
        await caches.delete(cacheName)
        throw error
      }
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(
        keys
          .filter(
            (key) => key.startsWith(base + 'plotmark-') && key !== cacheName,
          )
          .map((key) => caches.delete(key)),
      )
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const page = new URL(request.url)
  page.hash = ''
  page.search = ''
  const key =
    request.mode === 'navigate' && (page.href === base || page.href === shell)
      ? shell
      : request.url
  if (!assets.has(key)) return
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName)
      return (await cache.match(key)) ?? fetch(request)
    })(),
  )
})
