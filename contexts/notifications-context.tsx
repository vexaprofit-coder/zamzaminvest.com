"use client"

/**
 * Single notification source for the whole app (Gamca, 2026-12-20).
 *
 * Before this, the bell (homepage navbar + dashboard topbar), the
 * dropdown and the /notifications page each fetched their own list with
 * different limits (20 vs 50, plus a separate unread-count query), so
 * the badge showed 9+ on the homepage, 3 on the dashboard and items
 * still marked "New" on the full page.
 *
 * Now one subscription lives here, mounted once in the root layout.
 * Bell, dropdown and full page all read the same list and the same
 * unread count. Viewing the dropdown (or the full page) marks
 * everything read in one batch, so the badge clears immediately.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"

import { useAuth } from "@/contexts/auth-context"
import {
  deleteUserNotification,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  subscribeToUserNotifications,
  type UserNotification,
} from "@/lib/notification-service"

interface NotificationsContextValue {
  notifications: UserNotification[]
  unreadCount: number
  loading: boolean
  /** Mark every unread notification read (optimistic). Returns ids that were unread. */
  markAllRead: () => Promise<string[]>
  markRead: (notification: UserNotification) => Promise<void>
  remove: (notification: UserNotification) => Promise<void>
}

const NotificationsContext = createContext<NotificationsContextValue>({
  notifications: [],
  unreadCount: 0,
  loading: true,
  markAllRead: async () => [],
  markRead: async () => {},
  remove: async () => {},
})

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const userId = user?.uid || user?.id || ""
  const [notifications, setNotifications] = useState<UserNotification[]>([])
  const [loading, setLoading] = useState(true)
  const markingAllRef = useRef(false)

  useEffect(() => {
    if (!userId) {
      setNotifications([])
      setLoading(false)
      return
    }
    setLoading(true)
    const unsubscribe = subscribeToUserNotifications(userId, (incoming) => {
      setNotifications(incoming)
      setLoading(false)
    })
    return () => {
      if (unsubscribe) unsubscribe()
    }
  }, [userId])

  const unreadCount = useMemo(
    () => notifications.filter((notification) => !notification.read).length,
    [notifications],
  )

  const markAllRead = useCallback(async () => {
    if (!userId || markingAllRef.current) return []
    const unreadIds = notifications
      .filter((notification) => !notification.read)
      .map((notification) => notification.id ?? notification.notificationId)
      .filter(Boolean) as string[]
    if (unreadIds.length === 0) return []

    markingAllRef.current = true
    // Optimistic: badge clears the moment the user views the list,
    // everywhere at once because every surface reads this same state.
    setNotifications((prev) => prev.map((n) => (n.read ? n : { ...n, read: true })))
    try {
      await markAllNotificationsAsRead(userId)
    } catch (error) {
      console.error("Failed to mark all notifications as read:", error)
      // Roll back only the ones we flipped; the subscription will
      // reconcile with Firestore either way.
      setNotifications((prev) =>
        prev.map((n) =>
          unreadIds.includes((n.id ?? n.notificationId) as string) ? { ...n, read: false } : n,
        ),
      )
      return []
    } finally {
      markingAllRef.current = false
    }
    return unreadIds
  }, [notifications, userId])

  const markRead = useCallback(
    async (notification: UserNotification) => {
      if (!userId || notification.read) return
      const id = notification.id ?? notification.notificationId
      if (!id) return
      setNotifications((prev) =>
        prev.map((n) => ((n.id ?? n.notificationId) === id ? { ...n, read: true } : n)),
      )
      try {
        await markNotificationAsRead(id, userId)
      } catch (error) {
        console.error("Failed to mark notification as read:", error)
      }
    },
    [userId],
  )

  const remove = useCallback(
    async (notification: UserNotification) => {
      if (!userId) return
      const id = notification.id ?? notification.notificationId
      if (!id) return
      setNotifications((prev) => prev.filter((n) => (n.id ?? n.notificationId) !== id))
      try {
        await deleteUserNotification(userId, id)
      } catch (error) {
        console.error("Failed to delete notification:", error)
      }
    },
    [userId],
  )

  const value = useMemo(
    () => ({ notifications, unreadCount, loading, markAllRead, markRead, remove }),
    [notifications, unreadCount, loading, markAllRead, markRead, remove],
  )

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>
}

export function useNotifications() {
  return useContext(NotificationsContext)
}
