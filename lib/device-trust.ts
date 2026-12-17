// Trusted-device id for the OTP policy (owner decision 2026-12-17):
// OTP is asked at most once per 48 hours AND only on a trusted device.
// A new browser/device always gets an OTP, even inside the 48h window.
//
// The raw id lives only in this browser's localStorage. The server stores
// just its SHA-256 hash (users/{uid}.trustedDevices, written by
// POST /api/verify-otp-server after a successful code), so a Firestore
// leak does not hand out usable device ids. Clearing browser storage =
// new device = OTP once, which is the intended behaviour.
const DEVICE_ID_STORAGE_KEY = "zamzam:device-id"

const getOrCreateDeviceId = (): string | null => {
  if (typeof window === "undefined") return null
  try {
    let id = window.localStorage.getItem(DEVICE_ID_STORAGE_KEY)
    if (!id || id.length < 16) {
      id =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`
      window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, id)
    }
    return id
  } catch {
    return null
  }
}

/** SHA-256 hex of this browser's device id, or null when unavailable
 *  (storage blocked / no WebCrypto) — null means "untrusted", so the
 *  login falls back to asking for an OTP. */
export const getDeviceIdHash = async (): Promise<string | null> => {
  const id = getOrCreateDeviceId()
  if (!id || typeof crypto === "undefined" || !crypto.subtle) return null
  try {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(id))
    return Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("")
  } catch {
    return null
  }
}

/** Is this browser's device hash in the user doc's trustedDevices list?
 *  Entries are { hash, trustedAt } objects (plain strings tolerated). */
export const isTrustedDevice = (userData: Record<string, unknown> | null, deviceHash: string | null): boolean => {
  if (!userData || !deviceHash) return false
  const devices = userData.trustedDevices
  if (!Array.isArray(devices)) return false
  return devices.some((entry) => {
    if (typeof entry === "string") return entry === deviceHash
    return Boolean(entry && typeof entry === "object" && (entry as { hash?: unknown }).hash === deviceHash)
  })
}
