const workerUrl = new URL(self.location.href)
const CACHE_VERSION = workerUrl.searchParams.get("v") || "local-dev"
const CACHE_NAME = `zamzaminvest-${CACHE_VERSION}`
const CORE_ASSETS = ["/zamzam-logo.png", "/manifest.json", "/icon-192.png", "/icon-512.png"]
const STATIC_FILE_PATTERN = /\.(?:js|css|png|jpg|jpeg|svg|gif|webp|ico|woff2?)$/i

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(CORE_ASSETS)
    }),
  )
  self.skipWaiting()
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) =>
      Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            // Rebrand: also clears caches from the previous brand prefix.
            return caches.delete(cacheName)
          }
          if (false) {
            return caches.delete(cacheName)
          }
          return undefined
        }),
      ),
    ),
  )
  return self.clients.claim()
})

async function updateCache(request, response) {
  if (!response || response.status !== 200 || response.type === "error") {
    return response
  }

  const cache = await caches.open(CACHE_NAME)
  await cache.put(request, response.clone())
  return response
}

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") {
    return
  }

  if (!event.request.url.startsWith("http")) {
    return
  }

  const url = new URL(event.request.url)
  const isSameOrigin = url.origin === self.location.origin
  const isDocumentRequest = event.request.mode === "navigate" || event.request.headers.get("accept")?.includes("text/html")

  if (isDocumentRequest) {
    event.respondWith(
      fetch(event.request, { cache: "no-store" })
        .then((response) => updateCache(event.request, response))
        .catch(async () => {
          const cachedResponse = await caches.match(event.request)
          return cachedResponse || new Response("Offline", { status: 503, statusText: "Offline" })
        }),
    )
    return
  }

  if (event.request.url.includes("/api/")) {
    event.respondWith(
      fetch(event.request)
        .then((response) => updateCache(event.request, response))
        .catch(async () => (await caches.match(event.request)) || new Response(null, { status: 504, statusText: "Gateway Timeout" })),
    )
    return
  }

  if (!isSameOrigin || !STATIC_FILE_PATTERN.test(url.pathname)) {
    return
  }

  event.respondWith(
    caches.match(event.request).then(async (cachedResponse) => {
      if (cachedResponse) {
        fetch(event.request)
          .then((response) => updateCache(event.request, response))
          .catch(() => {})
        return cachedResponse
      }

      const response = await fetch(event.request)
      return updateCache(event.request, response)
    }),
  )
})

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting()
  }
})
