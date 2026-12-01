import { getAuth, getFirestore, getStorage } from "./firebase"
import {
  collection,
  type Query,
  type QueryConstraint,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  onSnapshot,
  serverTimestamp,
} from "firebase/firestore"
import { ref, uploadBytes, getDownloadURL, deleteObject } from "firebase/storage"

// Safe service access with async initialization
const getServices = async () => {
  const [auth, db, storage] = await Promise.all([getAuth(), getFirestore(), getStorage()])

  if (!auth || !db || !storage) {
    throw new Error(
      "Firebase services not available. Please ensure you're on the client side and Firebase is properly configured.",
    )
  }

  return { auth, db, storage }
}

// Firestore operations
export const firestoreService = {
  // Get a document
  async getDocument(collectionName: string, docId: string) {
    const { db } = await getServices()
    const docRef = doc(db, collectionName, docId)
    const docSnap = await getDoc(docRef)
    return docSnap.exists() ? { id: docSnap.id, ...docSnap.data() } : null
  },

  // Set a document
  async setDocument(collectionName: string, docId: string, data: any) {
    const { db } = await getServices()
    const docRef = doc(db, collectionName, docId)
    await setDoc(docRef, { ...data, updatedAt: serverTimestamp() })
  },

  // Update a document
  async updateDocument(collectionName: string, docId: string, data: any) {
    const { db } = await getServices()
    const docRef = doc(db, collectionName, docId)
    await updateDoc(docRef, { ...data, updatedAt: serverTimestamp() })
  },

  // Delete a document
  async deleteDocument(collectionName: string, docId: string) {
    const { db } = await getServices()
    const docRef = doc(db, collectionName, docId)
    await deleteDoc(docRef)
  },

  // Get collection
  async getCollection(collectionName: string, conditions?: QueryConstraint[]) {
    const { db } = await getServices()
    const collectionRef = collection(db, collectionName)
    const q: Query = conditions && conditions.length > 0 ? query(collectionRef, ...conditions) : collectionRef

    const querySnapshot = await getDocs(q)
    return querySnapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }))
  },

  // Listen to document changes (async setup)
  async listenToDocument(collectionName: string, docId: string, callback: (data: any) => void) {
    const { db } = await getServices()
    const docRef = doc(db, collectionName, docId)
    return onSnapshot(docRef, (doc) => {
      if (doc.exists()) {
        callback({ id: doc.id, ...doc.data() })
      } else {
        callback(null)
      }
    })
  },

  // Listen to collection changes (async setup)
  async listenToCollection(collectionName: string, callback: (data: any[]) => void, conditions?: QueryConstraint[]) {
    const { db } = await getServices()
    const collectionRef = collection(db, collectionName)
    const q: Query = conditions && conditions.length > 0 ? query(collectionRef, ...conditions) : collectionRef

    return onSnapshot(q, (querySnapshot) => {
      const data = querySnapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }))
      callback(data)
    })
  },
}

// Storage operations
export const storageService = {
  // Upload file
  async uploadFile(path: string, file: File | Blob) {
    const { storage } = await getServices()
    const storageRef = ref(storage, path)
    const snapshot = await uploadBytes(storageRef, file)
    const downloadURL = await getDownloadURL(snapshot.ref)
    return { snapshot, downloadURL }
  },

  // Get download URL
  async getDownloadURL(path: string) {
    const { storage } = await getServices()
    const storageRef = ref(storage, path)
    return await getDownloadURL(storageRef)
  },

  // Delete file
  async deleteFile(path: string) {
    const { storage } = await getServices()
    const storageRef = ref(storage, path)
    await deleteObject(storageRef)
  },
}

// Auth operations
export const authService = {
  // Get current user
  async getCurrentUser() {
    try {
      const auth = await getAuth()
      return auth?.currentUser || null
    } catch {
      return null
    }
  },

  // Check if user is authenticated
  async isAuthenticated() {
    try {
      const auth = await getAuth()
      return !!auth?.currentUser
    } catch {
      return false
    }
  },

  // Get user token
  async getUserToken() {
    try {
      const auth = await getAuth()
      const user = auth?.currentUser
      if (!user) return null
      return await user.getIdToken()
    } catch {
      return null
    }
  },
}

// Health check
export const healthCheck = async () => {
  try {
    const connectionTest = await firestoreService.getDocument("system", "health")

    return {
      status: "healthy",
      connection: !!connectionTest,
      timestamp: new Date().toISOString(),
    }
  } catch (error) {
    return {
      status: "unhealthy",
      error: error instanceof Error ? error.message : "Unknown error",
      timestamp: new Date().toISOString(),
    }
  }
}
