/**
 * Zamzam Invest — presence helpers (W1, 2026-12-04).
 *
 * Shared by the admin Users list (and later the Analytics page):
 * a user counts as online when their `lastSeenAt` is within the
 * last 5 minutes. `lastSeenAt` arrives from Firestore as a
 * Timestamp ({ seconds, toDate() }), a plain Date, or an ISO string
 * — all are handled.
 */

export const ONLINE_WINDOW_MS = 5 * 60 * 1000

export const toMillis = (value: unknown): number => {
  if (!value) return 0
  if (typeof (value as { toDate?: unknown })?.toDate === "function") {
    return (value as { toDate: () => Date }).toDate().getTime()
  }
  if (typeof value === "object" && value !== null && "seconds" in value) {
    const seconds = (value as { seconds?: unknown }).seconds
    if (typeof seconds === "number") return seconds * 1000
  }
  const parsed = new Date(value as string | number | Date).getTime()
  return Number.isFinite(parsed) ? parsed : 0
}

export const isUserOnline = (lastSeenAt: unknown, now = Date.now()): boolean => {
  const millis = toMillis(lastSeenAt)
  return millis > 0 && now - millis < ONLINE_WINDOW_MS
}

/** "just now" | "5m ago" | "2h ago" | "Yesterday" | "3d ago" | "4 Dec 2026" */
export const formatLastSeen = (lastSeenAt: unknown, now = Date.now()): string => {
  const millis = toMillis(lastSeenAt)
  if (!millis) return "—"
  const diff = now - millis
  if (diff < 60 * 1000) return "just now"
  if (diff < 60 * 60 * 1000) return `${Math.floor(diff / (60 * 1000))}m ago`
  if (diff < 24 * 60 * 60 * 1000) return `${Math.floor(diff / (60 * 60 * 1000))}h ago`
  if (diff < 48 * 60 * 60 * 1000) return "Yesterday"
  if (diff < 7 * 24 * 60 * 60 * 1000) return `${Math.floor(diff / (24 * 60 * 60 * 1000))}d ago`
  return new Date(millis).toLocaleDateString()
}
