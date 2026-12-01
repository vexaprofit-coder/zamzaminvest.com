import { storage, auth } from "./firebase"
import { ref, uploadBytes, getDownloadURL } from "firebase/storage"
import { v4 as uuidv4 } from "uuid"

/**
 * Upload file with fallback paths if permission denied
 */
export const uploadFileWithFallback = async (file: File, userId: string): Promise<string> => {
  const fileExtension = file.name.split(".").pop() || "jpg"
  const timestamp = Date.now()
  const uniqueId = uuidv4().substring(0, 8)
  const fileName = `proof_${timestamp}_${uniqueId}.${fileExtension}`

  // Try different storage paths in order of preference
  const storagePaths = [
    `public/uploads/${fileName}`,
    `uploads/${fileName}`,
    `temp/${fileName}`,
    `submissions/${fileName}`,
  ]

  let lastError: any = null

  for (const storagePath of storagePaths) {
    try {
      console.log(`Attempting upload to: ${storagePath}`)

      const storageRef = ref(storage, storagePath)
      const uploadResult = await uploadBytes(storageRef, file)
      const downloadURL = await getDownloadURL(storageRef)

      console.log(`Successfully uploaded to: ${storagePath}`)
      return downloadURL
    } catch (error: any) {
      console.warn(`Failed to upload to ${storagePath}:`, error.message)
      lastError = error
      continue
    }
  }

  // If all paths failed, throw the last error
  throw new Error(`All upload paths failed. Last error: ${lastError?.message || "Unknown error"}`)
}

/**
 * Check if user is properly authenticated
 */
export const checkUserAuth = (): boolean => {
  const user = auth?.currentUser
  return !!(user && user.uid)
}

/**
 * Get user info for debugging
 */
export const getUserInfo = () => {
  const user = auth?.currentUser
  return {
    isAuthenticated: !!user,
    uid: user?.uid || null,
    email: user?.email || null,
    emailVerified: user?.emailVerified || false,
  }
}
