const version = '__BUILD__'
const prefix = 'boardlens:'
const name = prefix + version
const routes = new Set(['/', '/analyze', '/pdf', '/video', '/library', '/flashcards', '/settings'])
const key = url => decodeURI(url.pathname)
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))
self.addEventListener('fetch', event => {
  const req = event.request, url = new URL(req.url)
  if (url.origin !== location.origin || req.method !== 'GET') return
  event.respondWith((async () => {
    const cache = await caches.open(name)
    const path = key(url)
    const local = await cache.match(path)
    if (local && !routes.has(path)) return local
    try {
      const response = await fetch(req)
      if (response.ok && !url.search && (routes.has(path) || /^\/(models|ort|stockfish|pdfjs|_next\/static)\//.test(path))) {
        try { await cache.put(path, response.clone()) } catch {/* Quota must not prevent online use. */ }
      }
      return response
    } catch (error) {
      if (local) return local
      throw error
    }
  })())
})
let queue = Promise.resolve()
self.addEventListener('message', event => {
  const port = event.ports[0]
  if (!port) return
  const operation = async () => {
    if (event.data === 'clear') {
      for (const k of await caches.keys()) if (k.startsWith(prefix)) await caches.delete(k)
      port.postMessage({ done: true })
      return
    }
    const cache = await caches.open(name)
    let manifest = await cache.match('/offline.json')
    if (!manifest) {
      manifest = await fetch('/offline.json', { cache: 'no-store' })
      if (!manifest.ok) throw Error('Manifest unavailable')
    }
    const { items, version: build } = await manifest.clone().json()
    if (build !== version) throw Error('Reload to update the offline pack')
    await cache.put('/offline.json', manifest)
    let bytes = 0, total = 0, count = 0
    for (const row of items) {
      total += row.bytes
      let response = await cache.match(row.url)
      if (event.data === 'cache') {
        if (!response) response = await fetch(row.url, { mode: 'same-origin', redirect: 'error' })
        if (!response.ok) throw Error('Download failed ' + row.url)
        const digest = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer())
        const actual = Array.from(new Uint8Array(digest), x => x.toString(16).padStart(2, '0')).join('')
        if (actual !== row.hash) { await cache.delete(row.url); throw Error('Version mismatch ' + row.url) }
        await cache.put(row.url, response)
        port.postMessage({ count: ++count, total: items.length })
      }
      if (response) bytes += row.bytes
    }
    if (event.data === 'cache') {
      await cache.put('/.pack-ready', new Response(version))
      for (const k of await caches.keys()) if (k.startsWith(prefix) && k !== name) await caches.delete(k)
    }
    port.postMessage({ done: true, ready: bytes === total && !!await cache.match('/.pack-ready'), bytes, total })
  }
  queue = queue.then(operation).catch(e => port.postMessage({ error: String(e) }))
  event.waitUntil(queue)
})
