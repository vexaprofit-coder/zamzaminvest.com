import type { Auth } from "firebase-admin/auth"

type SyncParams = {
  auth: Auth
  userId?: string
  authUid?: string
  email: string
  displayName?: string
  password?: string
}

export const normalizeEmailAddress = (value: unknown) => {
  if (typeof value !== "string") return ""
  return value.trim().toLowerCase()
}

export const resolveAuthTargetUid = async ({
  auth,
  userId,
  authUid,
  email,
}: {
  auth: Auth
  userId?: string
  authUid?: string
  email?: string
}) => {
  const normalizedEmail = normalizeEmailAddress(email)
  const uidCandidates = [authUid, userId].filter(Boolean) as string[]

  for (const uid of uidCandidates) {
    try {
      const record = await auth.getUser(uid)
      return record.uid
    } catch (error: any) {
      if (error?.code !== "auth/user-not-found") {
        throw error
      }
    }
  }

  if (normalizedEmail) {
    try {
      const record = await auth.getUserByEmail(normalizedEmail)
      return record.uid
    } catch (error: any) {
      if (error?.code !== "auth/user-not-found") {
        throw error
      }
    }
  }

  return null
}

export const syncFirestoreUserToAuth = async ({
  auth,
  userId,
  authUid,
  email,
  displayName,
  password,
}: SyncParams) => {
  const normalizedEmail = normalizeEmailAddress(email)
  if (!normalizedEmail) {
    throw new Error("Email is required to sync authentication")
  }

  const existingUid = await resolveAuthTargetUid({
    auth,
    userId,
    authUid,
    email: normalizedEmail,
  })

  const targetUid = existingUid || authUid || userId
  const userPayload = {
    email: normalizedEmail,
    ...(displayName ? { displayName } : {}),
    ...(password ? { password } : {}),
  }

  if (existingUid) {
    await auth.updateUser(existingUid, userPayload)
    return { uid: existingUid, created: false }
  }

  const createdUser = await auth.createUser({
    ...(targetUid ? { uid: targetUid } : {}),
    ...userPayload,
  })

  return { uid: createdUser.uid, created: true }
}
