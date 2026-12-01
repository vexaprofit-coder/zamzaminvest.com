import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from "firebase/firestore"
import { updatePassword, updateEmail, reauthenticateWithCredential, EmailAuthProvider, updateProfile } from "firebase/auth"
import { ref, uploadBytes, getDownloadURL } from "firebase/storage"
import { getFirebaseFirestore, getFirebaseAuth, getFirebaseStorage } from "./firebase"

export interface UserSettings {
  // Profile settings
  displayName: string
  bio: string
  phone: string
  profilePicture: string

  // Notification preferences
  emailNotifications: boolean
  pushNotifications: boolean
  withdrawalNotifications: boolean
  referralNotifications: boolean

  // Privacy settings
  profileVisibility: "public" | "private"
  showEarnings: boolean
  showReferralCount: boolean

  // Preferences
  language: string
  timezone: string
  currency: string
  theme: "light" | "dark" | "system"
}

const defaultSettings: UserSettings = {
  displayName: "",
  bio: "",
  phone: "",
  profilePicture: "",
  emailNotifications: true,
  pushNotifications: true,
  withdrawalNotifications: true,
  referralNotifications: true,
  profileVisibility: "public",
  showEarnings: true,
  showReferralCount: true,
  language: "en",
  timezone: "UTC",
  currency: "USD",
  theme: "system",
}

export const getUserSettings = async (userId: string): Promise<UserSettings> => {
  try {
    if (!userId) {
      console.log("No userId provided, returning default settings")
      return defaultSettings
    }

    const db = getFirebaseFirestore()
    if (!db) {
      console.log("Firestore not available, returning default settings")
      return defaultSettings
    }

    const settingsDoc = await getDoc(doc(db, "userSettings", userId))

    if (settingsDoc.exists()) {
      const data = settingsDoc.data()
      // Merge with defaults to ensure all fields exist
      return { ...defaultSettings, ...data } as UserSettings
    } else {
      console.log("No settings document found, returning defaults")
      return defaultSettings
    }
  } catch (error) {
    console.error("Error getting user settings:", error)
    return defaultSettings
  }
}

export const updateUserSettings = async (userId: string, settings: Partial<UserSettings>): Promise<void> => {
  try {
    if (!userId) {
      throw new Error("User ID is required")
    }

    const db = getFirebaseFirestore()
    if (!db) {
      throw new Error("Firestore service not available")
    }

    const settingsRef = doc(db, "userSettings", userId)

    // Check if document exists
    const existingDoc = await getDoc(settingsRef)

    if (existingDoc.exists()) {
      await updateDoc(settingsRef, settings)
    } else {
      // Create new document with merged settings
      const newSettings = { ...defaultSettings, ...settings }
      await setDoc(settingsRef, newSettings)
    }

    console.log("User settings updated successfully")
  } catch (error) {
    console.error("Error updating user settings:", error)
    throw error
  }
}

export const uploadProfilePicture = async (userId: string, file: File): Promise<string> => {
  try {
    if (!userId) {
      throw new Error("User ID is required")
    }

    if (!file) {
      throw new Error("File is required")
    }

    // Validate file type
    const allowedTypes = ["image/jpeg", "image/png", "image/webp"]
    if (!allowedTypes.includes(file.type)) {
      throw new Error("Invalid file type. Please upload a JPEG, PNG, or WebP image.")
    }

    // Validate file size (5MB max)
    const maxSize = 5 * 1024 * 1024
    if (file.size > maxSize) {
      throw new Error("File size too large. Please upload an image smaller than 5MB.")
    }

    const storage = getFirebaseStorage()
    if (!storage) {
      throw new Error("Storage service not available")
    }

    const fileRef = ref(storage, `profile-pictures/${userId}/${Date.now()}-${file.name}`)

    const snapshot = await uploadBytes(fileRef, file)
    const downloadURL = await getDownloadURL(snapshot.ref)

    console.log("Profile picture uploaded successfully")
    return downloadURL
  } catch (error) {
    console.error("Error uploading profile picture:", error)
    throw error
  }
}

export const saveUserProfile = async ({
  displayName,
  phone,
  photoURL,
}: {
  displayName: string
  phone: string
  photoURL?: string
}): Promise<void> => {
  const auth = getFirebaseAuth()
  const currentUser = auth?.currentUser

  if (!currentUser) {
    throw new Error("User not authenticated")
  }

  const token = await currentUser.getIdToken()
  const response = await fetch("/api/user/profile", {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      displayName,
      phone,
      ...(photoURL ? { photoURL, profilePicture: photoURL } : {}),
    }),
  })

  const result = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(result?.error || "Failed to update profile")
  }

  await updateProfile(currentUser, {
    displayName,
    ...(photoURL ? { photoURL } : {}),
  })
  await currentUser.reload()
}

export const changePassword = async (currentPassword: string, newPassword: string): Promise<void> => {
  try {
    const auth = getFirebaseAuth()
    if (!auth || !auth.currentUser) {
      throw new Error("User not authenticated")
    }

    const user = auth.currentUser

    if (!user.email) {
      throw new Error("User email not available")
    }

    // Re-authenticate user
    const credential = EmailAuthProvider.credential(user.email, currentPassword)
    await reauthenticateWithCredential(user, credential)

    // Update password
    await updatePassword(user, newPassword)

    const db = getFirebaseFirestore()
    if (db) {
      await updateDoc(doc(db, "users", user.uid), {
        passwordUpdatedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    }

    console.log("Password changed successfully")
  } catch (error: any) {
    console.error("Error changing password:", error)

    if (error.code === "auth/wrong-password") {
      throw new Error("Current password is incorrect")
    } else if (error.code === "auth/weak-password") {
      throw new Error("New password is too weak")
    } else if (error.code === "auth/requires-recent-login") {
      throw new Error("Please log out and log back in before changing your password")
    } else {
      throw new Error(error.message || "Failed to change password")
    }
  }
}

export const changeEmail = async (newEmail: string, password: string): Promise<void> => {
  try {
    const auth = getFirebaseAuth()
    if (!auth || !auth.currentUser) {
      throw new Error("User not authenticated")
    }

    const user = auth.currentUser

    if (!user.email) {
      throw new Error("User email not available")
    }

    // Re-authenticate user
    const credential = EmailAuthProvider.credential(user.email, password)
    await reauthenticateWithCredential(user, credential)

    // Update email
    await updateEmail(user, newEmail)

    console.log("Email changed successfully")
  } catch (error: any) {
    console.error("Error changing email:", error)

    if (error.code === "auth/email-already-in-use") {
      throw new Error("This email is already in use")
    } else if (error.code === "auth/invalid-email") {
      throw new Error("Invalid email address")
    } else if (error.code === "auth/wrong-password") {
      throw new Error("Password is incorrect")
    } else if (error.code === "auth/requires-recent-login") {
      throw new Error("Please log out and log back in before changing your email")
    } else {
      throw new Error(error.message || "Failed to change email")
    }
  }
}
