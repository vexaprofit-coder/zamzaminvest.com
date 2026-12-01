// PWA Manager - Handle service worker registration and updates

const UPDATE_EVENT = "zamzam:update-available"
const AUTO_RELOAD_KEY = "zamzam:auto-reload-pending"

export class PWAManager {
  private registration: ServiceWorkerRegistration | null = null
  private initialized = false
  private updateIntervalId: number | null = null
  private updateAvailable = false
  private buildVersion = "local-dev"

  async init(buildVersion?: string) {
    if (this.initialized || typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return
    }

    this.initialized = true
    this.buildVersion = buildVersion || this.buildVersion

    try {
      this.registration = await navigator.serviceWorker.register(`/service-worker.js?v=${encodeURIComponent(this.buildVersion)}`, {
        scope: "/",
      })

      await this.registration.update().catch(() => {})

      if (this.registration.waiting) {
        this.applyUpdateInternal(true)
      }

      this.updateIntervalId = window.setInterval(() => {
        this.registration?.update().catch(() => {})
      }, 60000)

      this.registration.addEventListener("updatefound", () => {
        const newWorker = this.registration?.installing

        if (!newWorker) {
          return
        }

        newWorker.addEventListener("statechange", () => {
          if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
            this.applyUpdateInternal(true)
          }
        })
      })

      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (typeof window !== "undefined") {
          window.sessionStorage.removeItem(AUTO_RELOAD_KEY)
        }
        window.location.reload()
      })
    } catch {
      // Silent fail - app works without PWA features
    }
  }

  private notifyUpdateAvailable() {
    if (typeof window === "undefined" || this.updateAvailable) {
      return
    }

    this.updateAvailable = true
    window.dispatchEvent(new CustomEvent(UPDATE_EVENT))
  }

  getUpdateEventName() {
    return UPDATE_EVENT
  }

  hasUpdateAvailable() {
    return this.updateAvailable || !!this.registration?.waiting
  }

  async applyUpdate() {
    await this.reloadLatestVersion()
  }

  async reloadLatestVersion() {
    try {
      await this.registration?.update().catch(() => {})

      if ("caches" in window) {
        const cacheKeys = await caches.keys()
        await Promise.all(cacheKeys.filter((key) => key.startsWith("zamzaminvest-")).map((key) => caches.delete(key)))
      }

      if (this.registration?.waiting) {
        this.applyUpdateInternal(true)
        window.setTimeout(() => {
          this.forceReload()
        }, 1600)
        return
      }

      this.forceReload()
    } catch {
      this.forceReload()
    }
  }

  private applyUpdateInternal(autoReload = false) {
    if (autoReload && typeof window !== "undefined") {
      const alreadyReloading = window.sessionStorage.getItem(AUTO_RELOAD_KEY)
      if (alreadyReloading) {
        this.notifyUpdateAvailable()
        return
      }

      window.sessionStorage.setItem(AUTO_RELOAD_KEY, "1")
    }

    if (this.registration?.waiting) {
      this.registration.waiting.postMessage({ type: "SKIP_WAITING" })
      return
    }

    this.notifyUpdateAvailable()
  }

  dismissUpdate() {
    this.updateAvailable = false
  }

  private forceReload() {
    if (typeof window === "undefined") {
      return
    }

    const url = new URL(window.location.href)
    url.searchParams.set("_refresh", Date.now().toString())
    window.location.replace(url.toString())
  }

  async unregister() {
    const registration = await navigator.serviceWorker.getRegistration()
    if (registration) {
      await registration.unregister()
    }
    if (this.updateIntervalId) {
      window.clearInterval(this.updateIntervalId)
      this.updateIntervalId = null
    }
  }
}

export const pwaManager = new PWAManager()
