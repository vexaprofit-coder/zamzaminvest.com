import {
  collection,
  addDoc,
  getDocs,
  doc,
  getDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  serverTimestamp,
  setDoc,
  limit,
} from "firebase/firestore"
import { getFirebaseFirestore } from "@/lib/firebase"

const getDb = () => {
  const db = getFirebaseFirestore()
  if (!db) {
    throw new Error("Firestore not initialized")
  }
  return db
}

export const getFirestoreClient = () => {
  return getDb()
}

export interface UserStats {
  userId: string
  balance: number
  earning_wallet: number
  locked_wallet: number
  totalEarned: number
  referralCount: number
  teamSize: number
  directReferrals?: number
  createdAt?: any
  updatedAt?: any
}

export interface AdminConsoleAnnouncement {
  id: string
  title: string
  message: string
  active: boolean
  createdAt?: any
  sendAsNotification?: boolean
}

export interface AdminConsoleQueueItem {
  id: string
  type: "deposit" | "withdrawal"
  userId: string
  userLabel: string
  amount: number
  status: string
  createdAt?: any
}

export interface UserDirectoryEntry {
  id: string
  email: string
  displayName: string
  firstName?: string
  lastName?: string
}

export interface AdminConsoleOverview {
  stats: {
    totalUsers: number
    pendingDeposits: number
    pendingWithdrawals: number
    activeInvestments: number
    activeProducts: number
    activePaymentMethods: number
    activeAnnouncements: number
  }
  userStates: {
    active: number
    pending: number
    banned: number
    verified: number
  }
  pendingVolume: {
    deposits: number
    withdrawals: number
  }
  recentAnnouncements: AdminConsoleAnnouncement[]
  recentQueue: AdminConsoleQueueItem[]
}

const defaultAdminConsoleOverview: AdminConsoleOverview = {
  stats: {
    totalUsers: 0,
    pendingDeposits: 0,
    pendingWithdrawals: 0,
    activeInvestments: 0,
    activeProducts: 0,
    activePaymentMethods: 0,
    activeAnnouncements: 0,
  },
  userStates: {
    active: 0,
    pending: 0,
    banned: 0,
    verified: 0,
  },
  pendingVolume: {
    deposits: 0,
    withdrawals: 0,
  },
  recentAnnouncements: [],
  recentQueue: [],
}

const normalizeStats = (userId: string, data?: any): UserStats => ({
  userId,
  balance: Number(data?.balance || 0),
  earning_wallet: Number(data?.earning_wallet || 0),
  locked_wallet: Number(data?.locked_wallet || 0),
  totalEarned: Number(data?.totalEarned || 0),
  referralCount: Number(data?.referralCount || 0),
  teamSize: Number(data?.teamSize || 0),
  directReferrals: Number(data?.directReferrals || 0),
  createdAt: data?.createdAt,
  updatedAt: data?.updatedAt,
})

export const initializeUserStats = async (userId: string): Promise<void> => {
  const db = getDb()
  const statsRef = doc(db, "userStats", userId)

  await setDoc(
    statsRef,
    {
      userId,
      balance: 0,
      earning_wallet: 0,
      locked_wallet: 0,
      totalEarned: 0,
      referralCount: 0,
      teamSize: 0,
      directReferrals: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )
}

export const getUserStats = async (userId: string): Promise<UserStats | null> => {
  try {
    const db = getDb()
    const statsRef = doc(db, "userStats", userId)
    const statsSnap = await getDoc(statsRef)

    if (!statsSnap.exists()) return normalizeStats(userId, {})

    return normalizeStats(userId, statsSnap.data())
  } catch (error) {
    console.error("Error getting user stats:", error)
    return null
  }
}

export const updateUserStats = async (userId: string, updates: Partial<UserStats>): Promise<void> => {
  try {
    const db = getDb()
    const statsRef = doc(db, "userStats", userId)
    await setDoc(
      statsRef,
      {
        ...updates,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    )
  } catch (error) {
    console.error("Error updating user stats:", error)
    throw error
  }
}

export const getTransactionsByUser = async (userId: string) => {
  try {
    const db = getDb()
    const transactionsQuery = query(collection(db, "transactions"), where("userId", "==", userId), limit(200))
    const snapshot = await getDocs(transactionsQuery)
    const transactions: any[] = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...(docSnap.data() as Record<string, unknown>) }))

    return transactions.sort((a, b) => {
      const aTime = a.createdAt?.seconds || 0
      const bTime = b.createdAt?.seconds || 0
      return bTime - aTime
    })
  } catch (error) {
    console.error("Error getting user transactions:", error)
    return []
  }
}

export const getAllUsers = async () => {
  try {
    const db = getDb()
    const snapshot = await getDocs(collection(db, "users"))
    return snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...(docSnap.data() as Record<string, unknown>) }))
  } catch (error) {
    console.error("Error getting all users:", error)
    return []
  }
}

export const getUserDirectory = async (): Promise<Record<string, UserDirectoryEntry>> => {
  try {
    const users = (await getAllUsers()) as any[]

    return users.reduce<Record<string, UserDirectoryEntry>>((acc, user) => {
      const fallbackName = [user.firstName, user.lastName].filter(Boolean).join(" ").trim()
      acc[String(user.id)] = {
        id: String(user.id),
        email: String(user.email || ""),
        displayName: String(user.displayName || fallbackName || user.email || user.id || "Unknown user"),
        firstName: user.firstName,
        lastName: user.lastName,
      }
      return acc
    }, {})
  } catch (error) {
    console.error("Error getting user directory:", error)
    return {}
  }
}

export const updateUserRole = async (userId: string, role: string) => {
  try {
    const db = getDb()
    const userRef = doc(db, "users", userId)
    await updateDoc(userRef, {
      role,
      updatedAt: serverTimestamp(),
    })
  } catch (error) {
    console.error("Error updating user role:", error)
    throw error
  }
}

export const addDocument = async (collectionName: string, data: any) => {
  try {
    const db = getDb()
    const docRef = await addDoc(collection(db, collectionName), {
      ...data,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
    return docRef.id
  } catch (error) {
    console.error(`Error adding document to ${collectionName}:`, error)
    throw error
  }
}

export const getDocument = async (collectionName: string, docId: string) => {
  try {
    const db = getDb()
    const docSnap = await getDoc(doc(db, collectionName, docId))
    if (!docSnap.exists()) return null
    return { id: docSnap.id, ...(docSnap.data() as Record<string, unknown>) }
  } catch (error) {
    console.error(`Error getting document ${collectionName}/${docId}:`, error)
    return null
  }
}

export const updateDocument = async (collectionName: string, docId: string, data: any) => {
  try {
    const db = getDb()
    await updateDoc(doc(db, collectionName, docId), {
      ...data,
      updatedAt: serverTimestamp(),
    })
  } catch (error) {
    console.error(`Error updating document ${collectionName}/${docId}:`, error)
    throw error
  }
}

export const deleteDocument = async (collectionName: string, docId: string) => {
  try {
    const db = getDb()
    await deleteDoc(doc(db, collectionName, docId))
  } catch (error) {
    console.error(`Error deleting document ${collectionName}/${docId}:`, error)
    throw error
  }
}

export const getCollection = async (collectionName: string, queryConstraints: any[] = []) => {
  try {
    const db = getDb()
    const collectionRef = collection(db, collectionName)
    const q = queryConstraints.length ? query(collectionRef, ...queryConstraints) : collectionRef
    const snapshot = await getDocs(q as any)
    return snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...(docSnap.data() as Record<string, unknown>) }))
  } catch (error) {
    console.error(`Error getting collection ${collectionName}:`, error)
    return []
  }
}

export const processWithdrawal = async (
  withdrawalId: string,
  status: "approved" | "rejected" | "completed" | "processing",
  processedBy?: string,
  additionalData?: {
    adminNotes?: string
    transactionHash?: string
  },
) => {
  try {
    const db = getDb()
    const withdrawalRef = doc(db, "withdrawals", withdrawalId)

    const updateData: any = {
      status,
      processedAt: serverTimestamp(),
      processedBy: processedBy || "admin",
    }

    if (additionalData?.adminNotes) {
      updateData.adminNotes = additionalData.adminNotes
    }

    if (additionalData?.transactionHash) {
      updateData.transactionHash = additionalData.transactionHash
    }

    await updateDoc(withdrawalRef, updateData)

    const withdrawalDoc = await getDoc(withdrawalRef)
    if (withdrawalDoc.exists()) {
      const withdrawalData = withdrawalDoc.data()
      const userId = withdrawalData.userId
      const amount = Number(withdrawalData.amount || 0)

      if (status === "completed" && userId) {
        await addDocument("userNotifications", {
          notificationId: "",
          userId,
          title: "Withdrawal Completed",
          message: `Your withdrawal of $${amount.toFixed(2)} has been approved and completed.`,
          type: "success",
          priority: "normal",
          read: false,
          clicked: false,
          metadata: {
            withdrawalId,
            amount,
          },
        })
      }

      if (status === "rejected" && userId) {
        const currentStats = await getUserStats(userId)
        if (currentStats) {
          await updateUserStats(userId, {
            earning_wallet: currentStats.earning_wallet + amount,
          })

          await addDocument("transactions", {
            userId,
            type: "refund",
            amount,
            status: "completed",
            method: "system",
            details: {
              reason: "Withdrawal rejected - amount refunded",
              originalWithdrawalId: withdrawalId,
              refundedBy: processedBy || "admin",
            },
            date: serverTimestamp(),
          })
        }

        await addDocument("userNotifications", {
          notificationId: "",
          userId,
          title: "Withdrawal Rejected",
          message: `Your withdrawal of $${amount.toFixed(2)} was rejected. The amount has been refunded to your wallet.`,
          type: "error",
          priority: "high",
          read: false,
          clicked: false,
          metadata: {
            withdrawalId,
            amount,
          },
        })
      }
    }
  } catch (error) {
    console.error("Error processing withdrawal:", error)
    throw error
  }
}

export const getDashboardStats = async () => {
  try {
    const db = getDb()

    const [usersSnap, depositsSnap, withdrawalsSnap, investmentsSnap] = await Promise.all([
      getDocs(collection(db, "users")),
      getDocs(query(collection(db, "deposits"), where("status", "==", "pending"))),
      getDocs(query(collection(db, "withdrawals"), where("status", "==", "pending"))),
      getDocs(query(collection(db, "investments"), where("status", "==", "active"))),
    ])

    return {
      totalUsers: usersSnap.size,
      pendingDeposits: depositsSnap.size,
      pendingWithdrawals: withdrawalsSnap.size,
      activeInvestments: investmentsSnap.size,
    }
  } catch (error) {
    console.error("Error getting dashboard stats:", error)
    return {
      totalUsers: 0,
      pendingDeposits: 0,
      pendingWithdrawals: 0,
      activeInvestments: 0,
    }
  }
}

export const getAdminConsoleOverview = async (): Promise<AdminConsoleOverview> => {
  try {
    const db = getDb()

    const [
      usersSnap,
      depositsSnap,
      withdrawalsSnap,
      investmentsSnap,
      paymentMethodsSnap,
      productsSnap,
      announcementsSnap,
    ] = await Promise.all([
      getDocs(collection(db, "users")),
      getDocs(collection(db, "deposits")),
      getDocs(collection(db, "withdrawals")),
      getDocs(collection(db, "investments")),
      getDocs(collection(db, "paymentMethods")),
      getDocs(collection(db, "investmentProducts")),
      getDocs(collection(db, "adminAnnouncements")),
    ])

    const users: any[] = usersSnap.docs.map((docSnap) => ({ id: docSnap.id, ...(docSnap.data() as Record<string, unknown>) }))
    const userMap = new Map(
      users.map((user) => {
        const fullName = [user.firstName, user.lastName].filter(Boolean).join(" ").trim()
        return [user.id, String(user.email || user.displayName || fullName || user.id || "Unknown user")]
      }),
    )

    const deposits: any[] = depositsSnap.docs.map((docSnap) => ({ id: docSnap.id, ...(docSnap.data() as Record<string, unknown>) }))
    const withdrawals: any[] = withdrawalsSnap.docs.map((docSnap) => ({ id: docSnap.id, ...(docSnap.data() as Record<string, unknown>) }))
    const investments: any[] = investmentsSnap.docs.map((docSnap) => ({ id: docSnap.id, ...(docSnap.data() as Record<string, unknown>) }))
    const paymentMethods: any[] = paymentMethodsSnap.docs.map((docSnap) => ({ id: docSnap.id, ...(docSnap.data() as Record<string, unknown>) }))
    const products: any[] = productsSnap.docs.map((docSnap) => ({ id: docSnap.id, ...(docSnap.data() as Record<string, unknown>) }))
    const announcements: any[] = announcementsSnap.docs.map((docSnap) => ({ id: docSnap.id, ...(docSnap.data() as Record<string, unknown>) }))

    const pendingDeposits = deposits.filter((item) => item.status === "pending")
    const pendingWithdrawals = withdrawals.filter((item) => item.status === "pending")
    const activeInvestments = investments.filter((item) => item.status === "active")
    const activeProducts = products.filter((item) => item.isActive !== false)
    const activePaymentMethods = paymentMethods.filter((item) => item.isActive !== false)
    const activeAnnouncements = announcements.filter((item) => item.active !== false)

    const activeUsers = users.filter(
      (user) =>
        !user.isBanned &&
        user.accountStatus === "active" &&
        user.emailVerified !== false &&
        user.isActive !== false,
    )
    const pendingUsers = users.filter(
      (user) =>
        !user.isBanned &&
        (user.emailVerified === false ||
          user.isActive === false ||
          user.accountStatus === "pending_verification" ||
          user.accountStatus === "pending_activation" ||
          user.accountStatus === "suspended"),
    )
    const bannedUsers = users.filter((user) => user.isBanned || user.accountStatus === "banned")
    const verifiedUsers = users.filter((user) => user.emailVerified !== false)

    const toAmount = (value: unknown) => {
      const parsed = Number(value || 0)
      return Number.isFinite(parsed) ? parsed : 0
    }

    const toTimestamp = (value: any) => {
      if (value?.seconds) return value.seconds * 1000
      if (typeof value?.toDate === "function") return value.toDate().getTime()
      const parsed = new Date(value || 0).getTime()
      return Number.isFinite(parsed) ? parsed : 0
    }

    const recentAnnouncements = activeAnnouncements
      .sort((a, b) => toTimestamp(b.createdAt) - toTimestamp(a.createdAt))
      .slice(0, 4)
      .map((item) => ({
        id: item.id,
        title: String(item.title || "Untitled announcement"),
        message: String(item.message || ""),
        active: item.active !== false,
        createdAt: item.createdAt,
        sendAsNotification: Boolean(item.sendAsNotification),
      }))

    const recentQueue = [
      ...pendingDeposits.map((item) => ({
        id: item.id,
        type: "deposit" as const,
        userId: String(item.userId || ""),
        userLabel: String(item.userEmail || userMap.get(String(item.userId || "")) || item.userId || "Unknown user"),
        amount: toAmount(item.amount),
        status: String(item.status || "pending"),
        createdAt: item.createdAt || item.submittedAt,
      })),
      ...pendingWithdrawals.map((item) => ({
        id: item.id,
        type: "withdrawal" as const,
        userId: String(item.userId || ""),
        userLabel: String(
          item.userEmail ||
            item.userInfo?.email ||
            userMap.get(String(item.userId || "")) ||
            item.userId ||
            "Unknown user",
        ),
        amount: toAmount(item.amount),
        status: String(item.status || "pending"),
        createdAt: item.createdAt || item.submittedAt,
      })),
    ]
      .sort((a, b) => toTimestamp(b.createdAt) - toTimestamp(a.createdAt))
      .slice(0, 6)

    return {
      stats: {
        totalUsers: users.length,
        pendingDeposits: pendingDeposits.length,
        pendingWithdrawals: pendingWithdrawals.length,
        activeInvestments: activeInvestments.length,
        activeProducts: activeProducts.length,
        activePaymentMethods: activePaymentMethods.length,
        activeAnnouncements: activeAnnouncements.length,
      },
      userStates: {
        active: activeUsers.length,
        pending: pendingUsers.length,
        banned: bannedUsers.length,
        verified: verifiedUsers.length,
      },
      pendingVolume: {
        deposits: pendingDeposits.reduce((sum, item) => sum + toAmount(item.amount), 0),
        withdrawals: pendingWithdrawals.reduce((sum, item) => sum + toAmount(item.amount), 0),
      },
      recentAnnouncements,
      recentQueue,
    }
  } catch (error) {
    console.error("Error getting admin console overview:", error)
    return defaultAdminConsoleOverview
  }
}
