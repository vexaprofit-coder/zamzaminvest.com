import { createHash } from "node:crypto"
import { FieldValue, type Firestore, type WriteBatch } from "firebase-admin/firestore"

import { ensureAdminInitialized } from "@/lib/firebase-admin"

export type ServerNotificationType = "info" | "success" | "warning" | "error"
export type ServerNotificationPriority = "low" | "normal" | "high" | "urgent"

type NotificationMetadata = Record<string, unknown>

interface UserNotificationInput {
  userId: string
  title: string
  message: string
  type: ServerNotificationType
  priority?: ServerNotificationPriority
  metadata?: NotificationMetadata
  notificationId?: string
}

interface CreateUserNotificationInput extends UserNotificationInput {
  db?: Firestore
  dedupeKey?: string
}

interface BroadcastNotificationInput {
  db?: Firestore
  userIds: string[]
  title: string
  message: string
  type: ServerNotificationType
  priority?: ServerNotificationPriority
  createdBy: string
  metadata?: NotificationMetadata
}

const getDb = () => ensureAdminInitialized().db

const createDeterministicNotificationId = (userId: string, dedupeKey: string) =>
  createHash("sha256").update(`${userId}:${dedupeKey}`).digest("hex").slice(0, 32)

export const buildUserNotificationData = ({
  userId,
  title,
  message,
  type,
  priority = "normal",
  metadata,
  notificationId = "",
}: UserNotificationInput) => ({
  notificationId,
  userId,
  title,
  message,
  type,
  priority,
  createdAt: FieldValue.serverTimestamp(),
  updatedAt: FieldValue.serverTimestamp(),
  read: false,
  clicked: false,
  metadata: metadata || {},
})

export const queueUserNotification = (
  batch: WriteBatch,
  db: Firestore,
  notification: UserNotificationInput,
  dedupeKey?: string,
) => {
  const docId = dedupeKey ? createDeterministicNotificationId(notification.userId, dedupeKey) : undefined
  const docRef = docId ? db.collection("userNotifications").doc(docId) : db.collection("userNotifications").doc()
  batch.set(docRef, buildUserNotificationData(notification), { merge: false })
  return docRef.id
}

export const createUserNotification = async ({
  db = getDb(),
  dedupeKey,
  ...notification
}: CreateUserNotificationInput) => {
  const docId = dedupeKey ? createDeterministicNotificationId(notification.userId, dedupeKey) : undefined
  const docRef = docId ? db.collection("userNotifications").doc(docId) : db.collection("userNotifications").doc()

  if (docId) {
    const existing = await docRef.get()
    if (existing.exists) {
      return docRef.id
    }
  }

  await docRef.set(buildUserNotificationData(notification))
  return docRef.id
}

export const createBroadcastNotification = async ({
  db = getDb(),
  userIds,
  title,
  message,
  type,
  priority = "normal",
  createdBy,
  metadata,
}: BroadcastNotificationInput) => {
  const uniqueUserIds = Array.from(new Set(userIds.filter(Boolean)))
  const notificationRef = await db.collection("notifications").add({
    title,
    message,
    type,
    priority,
    targetType: "specific",
    targetUsers: uniqueUserIds,
    createdBy,
    createdAt: FieldValue.serverTimestamp(),
    status: "sent",
    deliveredTo: [],
    deliveryCount: 0,
    metadata: metadata || {},
  })

  const chunkSize = 400
  for (let i = 0; i < uniqueUserIds.length; i += chunkSize) {
    const batch = db.batch()
    const chunk = uniqueUserIds.slice(i, i + chunkSize)

    chunk.forEach((userId) => {
      const userNotificationRef = db.collection("userNotifications").doc()
      batch.set(
        userNotificationRef,
        buildUserNotificationData({
          userId,
          notificationId: notificationRef.id,
          title,
          message,
          type,
          priority,
          metadata,
        }),
      )
    })

    await batch.commit()
  }

  await notificationRef.update({
    deliveredTo: uniqueUserIds,
    deliveryCount: uniqueUserIds.length,
    updatedAt: FieldValue.serverTimestamp(),
  })

  return notificationRef.id
}
