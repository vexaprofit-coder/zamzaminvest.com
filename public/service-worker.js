const workerUrl = new URL(self.location.href)
const CACHE_NAME = `zamzaminvest-static-v2-${workerUrl.searchParams.get("v") || "local-dev"}`
const CORE_ASSETS = ["/zamzam-logo.png", "/manifest.json", "/icon-192.png", "/icon-512.png", "/offline.html"]
const STATIC_FILE_PATTERN = /\.(?:png|jpg|jpeg|svg|gif|webp|ico|woff2?)$/i

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)))
  self.skipWaiting()
})

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys()
    await Promise.all(names.filter((name) => name.startsWith("zamzaminvest-") && name !== CACHE_NAME).map((name) => caches.delete(name)))
    await self.clients.claim()
  })())
})

self.addEventListener("fetch", (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return

  // Never persist HTML, RSC payloads, or personal API responses.
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(async () => {
      const cache = await caches.open(CACHE_NAME)
      return (await cache.match("/offline.html")) || new Response("Offline", { status: 503 })
    }))
    return
  }

  const publicAsset =
    url.pathname.startsWith("/_next/static/") ||
    ((url.pathname.startsWith("/images/") || /^\/(?:icon-|zamzam-logo)/.test(url.pathname)) && STATIC_FILE_PATTERN.test(url.pathname))
  if (!publicAsset || request.headers.has("Authorization")) return
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME)
    const cached = await cache.match(request)
    if (cached) return cached
    const response = await fetch(request)
    if (response.ok && !/\b(?:private|no-store)\b/i.test(response.headers.get("Cache-Control") || "")) {
      await cache.put(request, response.clone()).catch(() => {})
    }
    return response
  })())
})

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting()
})
