import { collection, addDoc, serverTimestamp, query, orderBy, limit, getDocs } from "firebase/firestore"
import { getFirebaseFirestore } from "@/lib/firebase"

export interface AdminAnnouncement {
  id: string
  title: string
  message: string
  active: boolean
  createdAt?: any
}

const getDb = () => {
  const db = getFirebaseFirestore()
  if (!db) throw new Error("Firestore not initialized")
  return db
}

export const createAdminAnnouncement = async (payload: { title: string; message: string }) => {
  const db = getDb()
  const docRef = await addDoc(collection(db, "adminAnnouncements"), {
    title: payload.title.trim(),
    message: payload.message.trim(),
    active: true,
    createdAt: serverTimestamp(),
  })
  return docRef.id
}

export const getLatestAdminAnnouncement = async (): Promise<AdminAnnouncement | null> => {
  const all = await getActiveAdminAnnouncements(1)
  return all[0] ?? null
}

/**
 * Active announcements for the user side (2026-12-04, item F).
 * The admin page writes to `adminAnnouncements` with active=true; the user
 * dashboard + notifications page read them here. Single-field orderBy only
 * (no where+orderBy composite index needed) — active is filtered below.
 * Rules allow any authenticated user to read adminAnnouncements.
 */
export const getActiveAdminAnnouncements = async (max = 10): Promise<AdminAnnouncement[]> => {
  try {
    const db = getDb()
    const q = query(collection(db, "adminAnnouncements"), orderBy("createdAt", "desc"), limit(20))
    const snapshot = await getDocs(q)
    return snapshot.docs
      .map((docSnap) => ({ id: docSnap.id, ...(docSnap.data() as any) }) as AdminAnnouncement)
      .filter((item) => item.active !== false)
      .slice(0, max)
  } catch (error) {
    console.error("Error loading active admin announcements:", error)
    return []
  }
}
