import { collection, addDoc, serverTimestamp, query, where, orderBy, limit, getDocs } from "firebase/firestore"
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
  try {
    const db = getDb()
    const q = query(
      collection(db, "adminAnnouncements"),
      where("active", "==", true),
      orderBy("createdAt", "desc"),
      limit(1),
    )
    const snapshot = await getDocs(q)
    if (snapshot.empty) return null
    const docSnap = snapshot.docs[0]
    return { id: docSnap.id, ...(docSnap.data() as any) }
  } catch (error) {
    console.error("Error loading admin announcement:", error)
    return null
  }
}
