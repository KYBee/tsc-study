import { createHash } from 'node:crypto'
import type { Plugin } from 'vite'

/** Emits a service worker that keeps the app shell and its code for offline use. */
export function offlinePlugin(): Plugin {
  return {
    name: 'offline-service-worker',
    apply: 'build',
    generateBundle(_options, bundle) {
      const files = Object.keys(bundle).filter((name) => /\.(js|css)$/.test(name))
      const version = createHash('sha256').update(files.sort().join()).digest('hex').slice(0, 12)
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: serviceWorker(version, ['./', 'icon-192.png', 'logo.svg', ...files]),
      })
    },
  }
}

export function serviceWorker(version: string, files: string[]) {
  return `const CACHE = 'tsc-study-${version}'
const FILES = ${JSON.stringify(files)}
// Hashed files never change, so a "Vary" header must not hide the stored copy.
const MATCH = { ignoreVary: true }

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('tsc-study-') && key !== CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('./', MATCH)))
    return
  }
  event.respondWith(caches.match(request, MATCH).then((cached) => cached ?? fetch(request)))
})
`
}
