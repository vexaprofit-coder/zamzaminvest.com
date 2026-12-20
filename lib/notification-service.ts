import { db } from "@/lib/firebase"
import { parseDate } from "@/lib/formatting"
import {
  collection,
  addDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  updateDoc,
  doc,
  getDoc,
  deleteDoc,
  type Timestamp,
  onSnapshot,
  writeBatch,
} from "firebase/firestore"

export type NotificationType = "info" | "success" | "warning" | "error"
export type NotificationPriority = "low" | "normal" | "high" | "urgent"
export type NotificationTargetType = "all" | "specific" | "role" | "active" | "verified"

export interface Notification {
  id?: string
  title: string
  message: string
  type: NotificationType
  priority: NotificationPriority
  targetType: NotificationTargetType
  targetRole?: string
  targetUsers?: string[]
  createdAt: Timestamp | Date
  createdBy: string
  status: "draft" | "sent" | "scheduled"
  deliveredTo?: string[]
  deliveryCount?: number
  scheduledFor?: Timestamp | Date
}

export interface NotificationTemplate {
  id?: string
  name: string
  title: string
  message: string
  type: NotificationType
  priority: NotificationPriority
  variables: string[]
  createdAt: Timestamp | Date
  createdBy: string
  isActive: boolean
  usageCount?: number
}

export interface UserNotification {
  id?: string
  notificationId: string
  userId: string
  title: string
  message: string
  type: NotificationType
  priority: NotificationPriority
  createdAt: Timestamp | Date
  read: boolean
  readAt?: Timestamp | Date
  clicked: boolean
  clickedAt?: Timestamp | Date
  actionUrl?: string
  actionText?: string
  metadata?: Record<string, any>
}

export interface NotificationAnalytics {
  totalNotifications: number
  totalDelivered: number
  totalRead: number
  totalClicked: number
  readRate: number
  clickRate: number
  notificationsByType: Record<NotificationType, number>
  notificationsByPriority: Record<NotificationPriority, number>
  recentActivity: {
    sent: number
    read: number
    clicked: number
  }
  topPerformingNotifications: Array<{
    id: string
    title: string
    readRate: number
    clickRate: number
    deliveryCount: number
  }>
}

// Admin notification functions
export async function sendNotification(notification: Omit<Notification, "id" | "createdAt" | "status">) {
  try {
    // Create the notification document
    const notificationData = {
      ...notification,
      createdAt: serverTimestamp(),
      status: "sent" as const,
      deliveredTo: [],
      deliveryCount: 0,
    }

    const notificationRef = await addDoc(collection(db, "notifications"), notificationData)

    // Get target users based on targetType
    let targetUserIds: string[] = []

    if (notification.targetType === "all") {
      const usersSnapshot = await getDocs(collection(db, "users"))
      targetUserIds = usersSnapshot.docs.map((doc) => doc.id)
    } else if (notification.targetType === "specific" && notification.targetUsers) {
      targetUserIds = notification.targetUsers
    } else if (notification.targetType === "role" && notification.targetRole) {
      const usersQuery = query(collection(db, "users"), where("role", "==", notification.targetRole))
      const usersSnapshot = await getDocs(usersQuery)
      targetUserIds = usersSnapshot.docs.map((doc) => doc.id)
    } else if (notification.targetType === "active") {
      const thirtyDaysAgo = new Date()
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)
      const usersQuery = query(collection(db, "users"), where("lastLoginAt", ">=", thirtyDaysAgo))
      const usersSnapshot = await getDocs(usersQuery)
      targetUserIds = usersSnapshot.docs.map((doc) => doc.id)
    } else if (notification.targetType === "verified") {
      const usersQuery = query(collection(db, "users"), where("isVerified", "==", true))
      const usersSnapshot = await getDocs(usersQuery)
      targetUserIds = usersSnapshot.docs.map((doc) => doc.id)
    }

    // Create user notifications in batch
    const batch = writeBatch(db)
    for (const userId of targetUserIds) {
      const userNotificationRef = doc(collection(db, "userNotifications"))
      batch.set(userNotificationRef, {
        notificationId: notificationRef.id,
        userId,
        title: notification.title,
        message: notification.message,
        type: notification.type,
        priority: notification.priority,
        createdAt: serverTimestamp(),
        read: false,
        clicked: false,
      })
    }

    await batch.commit()

    // Update notification with delivery info
    await updateDoc(notificationRef, {
      deliveredTo: targetUserIds,
      deliveryCount: targetUserIds.length,
    })

    return notificationRef.id
  } catch (error) {
    console.error("Error sending notification:", error)
    throw error
  }
}

export async function getNotifications(limitCount = 50) {
  try {
    // Simple query with just orderBy to avoid composite index
    const q = query(collection(db, "notifications"), orderBy("createdAt", "desc"), limit(limitCount))
    const querySnapshot = await getDocs(q)
    return querySnapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
      createdAt: doc.data().createdAt?.toDate?.() || new Date(),
      scheduledFor: doc.data().scheduledFor?.toDate?.(),
    })) as Notification[]
  } catch (error) {
    console.error("Error getting notifications:", error)
    throw error
  }
}

export async function deleteNotification(notificationId: string) {
  try {
    // Delete the notification
    await deleteDoc(doc(db, "notifications", notificationId))

    // Delete all related user notifications
    const userNotificationsQuery = query(
      collection(db, "userNotifications"),
      where("notificationId", "==", notificationId),
    )
    const userNotificationsSnapshot = await getDocs(userNotificationsQuery)

    const batch = writeBatch(db)
    userNotificationsSnapshot.docs.forEach((doc) => {
      batch.delete(doc.ref)
    })
    await batch.commit()

    return true
  } catch (error) {
    console.error("Error deleting notification:", error)
    throw error
  }
}

// Template functions - simplified to avoid composite index
export async function createNotificationTemplate(template: Omit<NotificationTemplate, "id" | "createdAt">) {
  try {
    const templateData = {
      ...template,
      createdAt: serverTimestamp(),
      usageCount: 0,
    }

    const templateRef = await addDoc(collection(db, "notificationTemplates"), templateData)
    return templateRef.id
  } catch (error) {
    console.error("Error creating notification template:", error)
    throw error
  }
}

export async function getNotificationTemplates() {
  try {
    // Simple query without composite index - just get all templates and filter in memory
    const querySnapshot = await getDocs(collection(db, "notificationTemplates"))
    const allTemplates = querySnapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
      createdAt: doc.data().createdAt?.toDate?.() || new Date(),
    })) as NotificationTemplate[]

    // Filter active templates in memory and sort by creation date
    return allTemplates
      .filter((template) => template.isActive)
      .sort((a, b) => (parseDate(b.createdAt)?.getTime() || 0) - (parseDate(a.createdAt)?.getTime() || 0))
  } catch (error) {
    console.error("Error getting notification templates:", error)
    throw error
  }
}

export async function deleteTemplate(templateId: string) {
  try {
    await deleteDoc(doc(db, "notificationTemplates", templateId))
    return true
  } catch (error) {
    console.error("Error deleting template:", error)
    throw error
  }
}

export async function updateTemplate(templateId: string, updates: Partial<NotificationTemplate>) {
  try {
    const templateRef = doc(db, "notificationTemplates", templateId)
    await updateDoc(templateRef, {
      ...updates,
      updatedAt: serverTimestamp(),
    })
    return true
  } catch (error) {
    console.error("Error updating template:", error)
    throw error
  }
}

// User notification functions - simplified queries
export async function getUserNotifications(userId: string, limitCount = 20) {
  try {
    // Simple query without orderBy to avoid composite index
    const q = query(collection(db, "userNotifications"), where("userId", "==", userId), limit(limitCount))
    const querySnapshot = await getDocs(q)
    const notifications = querySnapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
      createdAt: doc.data().createdAt?.toDate?.() || new Date(),
      readAt: doc.data().readAt?.toDate?.(),
      clickedAt: doc.data().clickedAt?.toDate?.(),
      actionUrl: doc.data().actionUrl || doc.data().metadata?.actionUrl,
      actionText: doc.data().actionText || doc.data().metadata?.actionText,
    })) as UserNotification[]

    // Sort in memory by creation date (newest first)
    return notifications.sort((a, b) => (parseDate(b.createdAt)?.getTime() || 0) - (parseDate(a.createdAt)?.getTime() || 0))
  } catch (error) {
    console.error("Error getting user notifications:", error)
    throw error
  }
}

export async function getUnreadNotificationCount(userId: string) {
  try {
    const q = query(collection(db, "userNotifications"), where("userId", "==", userId), where("read", "==", false))
    const querySnapshot = await getDocs(q)
    return querySnapshot.size
  } catch (error) {
    console.error("Error getting unread notification count:", error)
    return 0
  }
}

export async function markNotificationAsRead(notificationId: string, userId: string) {
  try {
    if (!notificationId || !userId) return
    const userNotificationRef = doc(db, "userNotifications", notificationId)
    await updateDoc(userNotificationRef, {
      read: true,
      readAt: serverTimestamp(),
    })
  } catch (error) {
    console.error("Error marking notification as read:", error)
    throw error
  }
}

export async function markAllNotificationsAsRead(userId: string) {
  try {
    const userNotificationsQuery = query(
      collection(db, "userNotifications"),
      where("userId", "==", userId),
      where("read", "==", false),
    )
    const snapshot = await getDocs(userNotificationsQuery)

    // Chunked: a Firestore batch caps at 500 writes.
    for (let i = 0; i < snapshot.docs.length; i += 450) {
      const batch = writeBatch(db)
      snapshot.docs.slice(i, i + 450).forEach((doc) => {
        batch.update(doc.ref, {
          read: true,
          readAt: serverTimestamp(),
        })
      })
      await batch.commit()
    }

    return true
  } catch (error) {
    console.error("Error marking all notifications as read:", error)
    throw error
  }
}

export async function deleteUserNotification(userId: string, notificationId: string) {
  try {
    await deleteDoc(doc(db, "userNotifications", notificationId))
    return true
  } catch (error) {
    console.error("Error deleting user notification:", error)
    throw error
  }
}

// Real-time subscriptions - simplified
export function subscribeToUserNotifications(
  userId: string,
  callback: (notifications: UserNotification[]) => void,
  limitCount = 50,
) {
  // Simple query without orderBy to avoid composite index. One shared
  // limit (50) everywhere: bell, dropdown and full page read this same
  // subscription via NotificationsProvider, so counts cannot diverge.
  const q = query(collection(db, "userNotifications"), where("userId", "==", userId), limit(limitCount))

  return onSnapshot(
    q,
    (snapshot) => {
      const notifications = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
        createdAt: doc.data().createdAt?.toDate?.() || new Date(),
        readAt: doc.data().readAt?.toDate?.(),
        clickedAt: doc.data().clickedAt?.toDate?.(),
        actionUrl: doc.data().actionUrl || doc.data().metadata?.actionUrl,
        actionText: doc.data().actionText || doc.data().metadata?.actionText,
      })) as UserNotification[]

      // Sort in memory by creation date (newest first)
      const sortedNotifications = notifications.sort(
        (a, b) => (parseDate(b.createdAt)?.getTime() || 0) - (parseDate(a.createdAt)?.getTime() || 0),
      )

      callback(sortedNotifications)
    },
    (error) => {
      console.error("Error in notification subscription:", error)
    },
  )
}

// Analytics function - NEW EXPORT
export async function getNotificationAnalytics(): Promise<NotificationAnalytics> {
  try {
    // Get all notifications
    const notificationsSnapshot = await getDocs(collection(db, "notifications"))
    const notifications = notificationsSnapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    })) as Notification[]

    // Get all user notifications
    const userNotificationsSnapshot = await getDocs(collection(db, "userNotifications"))
    const userNotifications = userNotificationsSnapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    })) as UserNotification[]

    // Calculate basic metrics
    const totalNotifications = notifications.length
    const totalDelivered = userNotifications.length
    const totalRead = userNotifications.filter((n) => n.read).length
    const totalClicked = userNotifications.filter((n) => n.clicked).length

    const readRate = totalDelivered > 0 ? (totalRead / totalDelivered) * 100 : 0
    const clickRate = totalDelivered > 0 ? (totalClicked / totalDelivered) * 100 : 0

    // Count by type
    const notificationsByType: Record<NotificationType, number> = {
      info: 0,
      success: 0,
      warning: 0,
      error: 0,
    }

    // Count by priority
    const notificationsByPriority: Record<NotificationPriority, number> = {
      low: 0,
      normal: 0,
      high: 0,
      urgent: 0,
    }

    notifications.forEach((notification) => {
      notificationsByType[notification.type]++
      notificationsByPriority[notification.priority]++
    })

    // Recent activity (last 7 days)
    const sevenDaysAgo = new Date()
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)

    const recentNotifications = notifications.filter((n) => (parseDate(n.createdAt)?.getTime() || 0) > sevenDaysAgo.getTime())
    const recentUserNotifications = userNotifications.filter(
      (n) => (parseDate(n.createdAt)?.getTime() || 0) > sevenDaysAgo.getTime(),
    )

    const recentActivity = {
      sent: recentNotifications.length,
      read: recentUserNotifications.filter((n) => n.read).length,
      clicked: recentUserNotifications.filter((n) => n.clicked).length,
    }

    // Top performing notifications
    const notificationPerformance = notifications.map((notification) => {
      const relatedUserNotifications = userNotifications.filter((un) => un.notificationId === notification.id)
      const delivered = relatedUserNotifications.length
      const read = relatedUserNotifications.filter((un) => un.read).length
      const clicked = relatedUserNotifications.filter((un) => un.clicked).length

      return {
        id: notification.id || "",
        title: notification.title,
        readRate: delivered > 0 ? (read / delivered) * 100 : 0,
        clickRate: delivered > 0 ? (clicked / delivered) * 100 : 0,
        deliveryCount: delivered,
      }
    })

    const topPerformingNotifications = notificationPerformance.sort((a, b) => b.readRate - a.readRate).slice(0, 5)

    return {
      totalNotifications,
      totalDelivered,
      totalRead,
      totalClicked,
      readRate: Math.round(readRate * 100) / 100,
      clickRate: Math.round(clickRate * 100) / 100,
      notificationsByType,
      notificationsByPriority,
      recentActivity,
      topPerformingNotifications,
    }
  } catch (error) {
    console.error("Error getting notification analytics:", error)
    // Return default analytics on error
    return {
      totalNotifications: 0,
      totalDelivered: 0,
      totalRead: 0,
      totalClicked: 0,
      readRate: 0,
      clickRate: 0,
      notificationsByType: { info: 0, success: 0, warning: 0, error: 0 },
      notificationsByPriority: { low: 0, normal: 0, high: 0, urgent: 0 },
      recentActivity: { sent: 0, read: 0, clicked: 0 },
      topPerformingNotifications: [],
    }
  }
}

// Automated notification triggers
export async function triggerWelcomeNotification(userId: string) {
  try {
    const userDoc = await getDoc(doc(db, "users", userId))
    const userData = userDoc.data()
    const firstName = userData?.firstName || "there"

    await sendNotification({
      title: "Welcome to Zamzam Invest! 🎉",
      message: `Hi ${firstName}, welcome to Zamzam Invest! Invest once in the pooled plan (100\u20131,000,000 USDT) \u2014 expected target return 60% to 120% over 60 days depending on your tier. Returns are not guaranteed and capital is at risk.`,
      type: "success",
      priority: "normal",
      targetType: "specific",
      targetUsers: [userId],
      createdBy: "system",
    })
  } catch (error) {
    console.error("Error sending welcome notification:", error)
    // Don't throw error for welcome notification
  }
}

export async function triggerPaymentNotification(userId: string, type: "deposit" | "withdrawal", amount: number) {
  try {
    const isDeposit = type === "deposit"
    await sendNotification({
      title: isDeposit ? "Deposit Successful! 💰" : "Withdrawal Processed! 💸",
      message: isDeposit
        ? `Your deposit of $${amount} has been successfully processed.`
        : `Your withdrawal of $${amount} has been processed and will arrive soon.`,
      type: "success",
      priority: "high",
      targetType: "specific",
      targetUsers: [userId],
      createdBy: "system",
    })
  } catch (error) {
    console.error("Error sending payment notification:", error)
  }
}

export async function triggerSecurityNotification(userId: string, action: string) {
  try {
    await sendNotification({
      title: "Security Alert! 🔒",
      message: `Security action detected: ${action}. If this wasn't you, please contact support.`,
      type: "warning",
      priority: "urgent",
      targetType: "specific",
      targetUsers: [userId],
      createdBy: "system",
    })
  } catch (error) {
    console.error("Error sending security notification:", error)
  }
}

// Helper function to send notification to a single user (for internal use)
export async function sendNotificationToUser(
  userId: string,
  notification: {
    title: string
    message: string
    type: NotificationType
    priority: NotificationPriority
    notificationId?: string
  },
) {
  try {
    const userNotification = {
      userId,
      notificationId: notification.notificationId || "",
      title: notification.title,
      message: notification.message,
      type: notification.type,
      priority: notification.priority,
      createdAt: serverTimestamp(),
      read: false,
      clicked: false,
    }

    const docRef = await addDoc(collection(db, "userNotifications"), userNotification)
    return { id: docRef.id, ...userNotification }
  } catch (error) {
    console.error("Error sending notification to user:", error)
    throw error
  }
}
