import { doc, getDoc } from "firebase/firestore"
import { onAuthStateChanged, type User } from "firebase/auth"
import { getFirebaseAuth, getFirebaseFirestore } from "./firebase"

/**
 * Wait for Firebase Auth to initialize
 */
export const waitForAuth = (): Promise<User | null> => {
  return new Promise((resolve) => {
    const auth = getFirebaseAuth()
    if (!auth) {
      resolve(null)
      return
    }

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      unsubscribe()
      resolve(user)
    })
  })
}

/**
 * Check if user is authenticated
 */
export const isAuthenticated = async (): Promise<boolean> => {
  const user = await waitForAuth()
  return user !== null
}

/**
 * Get current user
 */
export const getCurrentUser = async (): Promise<User | null> => {
  return await waitForAuth()
}

/**
 * Check if user has admin privileges
 * In a real app, you'd check custom claims or a database
 */
export const isAdmin = async (): Promise<boolean> => {
  const user = await getCurrentUser()
  if (!user) return false

  const db = getFirebaseFirestore()
  if (!db) return false

  try {
    const userSnap = await getDoc(doc(db, "users", user.uid))
    return userSnap.exists() && userSnap.data()?.role === "admin"
  } catch (error) {
    console.error("Error checking admin role:", error)
    return false
  }
}
