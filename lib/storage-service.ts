import { storage, db } from "./firebase"
import { ref, uploadBytes, getDownloadURL, deleteObject, listAll, getMetadata } from "firebase/storage"
import { auth } from "./firebase"
import { v4 as uuidv4 } from "uuid"
import { collection, getDocs } from "firebase/firestore"
import { getFirebaseApp } from "./firebase"
import { getStorage } from "firebase/storage"

const getErrorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error))
const getErrorCode = (error: unknown) =>
  typeof error === "object" && error !== null && "code" in error ? String((error as { code?: unknown }).code || "") : ""

// SECURITY AUDIT 2026-12-04: uploadFile/uploadMultipleFiles are the image
// paths (deposit screenshots, profile pictures). The Storage rules enforce
// image content-type + size server-side, but reject bad files here too so
// the user gets a clear error instead of a rules denial — and so a
// non-image (HTML/JS/SVG with script, executable) can never be staged as
// an "image" upload.
const MAX_IMAGE_BYTES = 10 * 1024 * 1024
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"]
const assertImageFile = (file: File) => {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error("Invalid file type. Please upload a JPEG, PNG, WebP, or GIF image.")
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("File size too large. Please upload an image smaller than 10MB.")
  }
}

// Get Firebase Storage instance
export const getFirebaseStorage = () => {
  const app = getFirebaseApp()
  if (!app) return null
  return getStorage(app)
}

/**
 * Check if user is authenticated and has admin privileges
 */
const checkAuthAndPermissions = async (): Promise<void> => {
  const user = auth.currentUser
  if (!user) {
    throw new Error("User not authenticated")
  }

  // Wait for auth state to be ready
  if (!user.emailVerified && user.email) {
    console.log("User email not verified, but proceeding...")
  }

  // For now, we'll assume authenticated users have access
  // In production, you'd check for admin role here
  console.log("✅ User authenticated:", user.uid)
}

/**
 * Uploads a file to Firebase Storage
 * @param file The file to upload
 * @param path The storage path (e.g., 'users/user123/profile')
 * @returns Promise with download URL
 */
export const uploadFile = async (file: File, path: string): Promise<string> => {
  try {
    assertImageFile(file)

    const user = auth.currentUser
    if (!user) {
      throw new Error("User not authenticated. Please log in first.")
    }

    // Wait for auth state to be ready
    await user.reload()

    // Generate a unique filename to prevent collisions
    const fileExtension = file.name.split(".").pop()
    const fileName = `${uuidv4()}.${fileExtension}`

    // Use proper storage path structure
    const fullPath = `uploads/${path}/${fileName}`

    console.log(`📁 Uploading to path: ${fullPath}`)
    console.log(`👤 User ID: ${user.uid}`)

    // Create a storage reference
    const storageRef = ref(storage, fullPath)

    // Upload the file with metadata
    const metadata = {
      customMetadata: {
        uploadedBy: user.uid,
        uploadedAt: new Date().toISOString(),
        originalName: file.name,
      },
    }

    const snapshot = await uploadBytes(storageRef, file, metadata)
    console.log("✅ File uploaded successfully:", snapshot.metadata.name)

    // Get the download URL
    const downloadURL = await getDownloadURL(snapshot.ref)
    return downloadURL
  } catch (error) {
    console.error("❌ Error uploading file:", error)
    throw new Error(`Failed to upload file: ${getErrorMessage(error)}`)
  }
}

// Upload file to Firebase Storage
export const uploadFileToStorage = async (file: File, path: string): Promise<string> => {
  try {
    const storage = getFirebaseStorage()
    if (!storage) throw new Error("Firebase Storage not initialized")

    const storageRef = ref(storage, path)
    const snapshot = await uploadBytes(storageRef, file)
    const downloadURL = await getDownloadURL(snapshot.ref)

    console.log(`✅ File uploaded successfully to ${path}`)
    console.log(`✅ Download URL: ${downloadURL}`)

    return downloadURL
  } catch (error) {
    console.error("Error uploading file:", error)
    throw error
  }
}

/**
 * Upload video file specifically for promotional videos
 * @param file The video file to upload
 * @param metadata Additional metadata for the video
 * @returns Promise with video data including download URL and metadata
 */
export const uploadPromotionalVideo = async (
  file: File,
  metadata: {
    title: string
    description: string
  },
): Promise<{
  url: string
  fileName: string
  fileSize: number
  storagePath: string
  metadata: any
}> => {
  try {
    const storage = getFirebaseStorage()
    if (!storage) throw new Error("Firebase Storage not initialized")

    // Create unique filename with timestamp
    const timestamp = Date.now()
    const fileExtension = file.name.split(".").pop()
    const fileName = `promotional_video_${timestamp}.${fileExtension}`
    const storagePath = `uploads/promotional-videos/${fileName}`

    console.log(`🎬 Uploading promotional video: ${fileName}`)
    console.log(`📁 Storage path: ${storagePath}`)
    console.log(`📏 File size: ${file.size} bytes`)

    // Create storage reference with custom metadata
    const storageRef = ref(storage, storagePath)

    // Add custom metadata
    const customMetadata = {
      customMetadata: {
        title: metadata.title,
        description: metadata.description,
        uploadedAt: new Date().toISOString(),
        originalName: file.name,
        type: "promotional-video",
      },
    }

    // Upload file with metadata
    const snapshot = await uploadBytes(storageRef, file, customMetadata)
    console.log(`✅ Video uploaded successfully: ${snapshot.metadata.name}`)

    // Get download URL
    const downloadURL = await getDownloadURL(snapshot.ref)
    console.log(`🔗 Download URL: ${downloadURL}`)

    return {
      url: downloadURL,
      fileName: fileName,
      fileSize: file.size,
      storagePath: storagePath,
      metadata: snapshot.metadata,
    }
  } catch (error) {
    console.error("Error uploading promotional video:", error)
    throw error
  }
}

/**
 * Uploads multiple files to Firebase Storage
 * @param files Array of files to upload
 * @param path The storage path
 * @returns Promise with array of download URLs
 */
export const uploadMultipleFiles = async (files: File[], path: string): Promise<string[]> => {
  try {
    files.forEach(assertImageFile)

    const user = auth.currentUser
    if (!user) {
      throw new Error("User not authenticated. Please log in first.")
    }

    await user.reload()

    const uploadPromises = files.map(async (file) => {
      const fileExtension = file.name.split(".").pop()
      const fileName = `${uuidv4()}.${fileExtension}`
      const fullPath = `uploads/${path}/${fileName}`

      const storageRef = ref(storage, fullPath)
      const metadata = {
        customMetadata: {
          uploadedBy: user.uid,
          uploadedAt: new Date().toISOString(),
          originalName: file.name,
        },
      }

      const snapshot = await uploadBytes(storageRef, file, metadata)
      return await getDownloadURL(snapshot.ref)
    })

    return await Promise.all(uploadPromises)
  } catch (error) {
    console.error("❌ Error uploading multiple files:", error)
    throw new Error(`Failed to upload multiple files: ${getErrorMessage(error)}`)
  }
}

/**
 * Extracts the storage path from a Firebase Storage URL
 * @param url The download URL
 * @returns The storage path
 */
const extractPathFromUrl = (url: string): string => {
  try {
    // Handle different Firebase Storage URL formats
    const urlObj = new URL(url)

    // Format 1: https://firebasestorage.googleapis.com/v0/b/bucket/o/path%2Fto%2Ffile.ext?alt=media&token=...
    if (url.includes("/o/")) {
      const startIndex = url.indexOf("/o/") + 3
      const endIndex = url.indexOf("?")

      if (startIndex >= 3 && endIndex > startIndex) {
        const encodedPath = url.substring(startIndex, endIndex)
        return decodeURIComponent(encodedPath)
      }
    }

    // Format 2: https://storage.googleapis.com/bucket/path/to/file.ext
    if (url.includes("storage.googleapis.com")) {
      const pathParts = urlObj.pathname.split("/")
      if (pathParts.length >= 3) {
        // Remove the first empty element and bucket name
        return pathParts.slice(2).join("/")
      }
    }

    // Format 3: gs://bucket/path/to/file.ext
    if (url.startsWith("gs://")) {
      const pathParts = url.replace("gs://", "").split("/")
      if (pathParts.length >= 2) {
        // Remove bucket name
        return pathParts.slice(1).join("/")
      }
    }

    throw new Error(`Unsupported URL format: ${url}`)
  } catch (error) {
    console.error("Error parsing Firebase Storage URL:", error)
    throw new Error(`Invalid Firebase Storage URL format: ${url}`)
  }
}

/**
 * Get video metadata from Firebase Storage
 * @param storagePath The storage path of the video
 * @returns Promise with video metadata
 */
export const getVideoMetadata = async (storagePath: string) => {
  try {
    const storage = getFirebaseStorage()
    if (!storage) throw new Error("Firebase Storage not initialized")

    const fileRef = ref(storage, storagePath)
    const metadata = await getMetadata(fileRef)

    return {
      ...metadata,
      customMetadata: metadata.customMetadata || {},
    }
  } catch (error) {
    console.error(`Error getting video metadata for ${storagePath}:`, error)
    throw error
  }
}

/**
 * Get all promotional videos from Firebase Storage
 * @returns Promise with array of video data
 */
export const getAllPromotionalVideos = async (): Promise<
  Array<{
    url: string
    fileName: string
    storagePath: string
    metadata: any
  }>
> => {
  try {
    const storage = getFirebaseStorage()
    if (!storage) throw new Error("Firebase Storage not initialized")

    const directoryRef = ref(storage, "uploads/promotional-videos")
    const result = await listAll(directoryRef)

    console.log(`📁 Found ${result.items.length} promotional videos in storage`)

    const videos = await Promise.all(
      result.items.map(async (itemRef) => {
        try {
          // Get download URL first
          const url = await getDownloadURL(itemRef)
          console.log(`🔗 Got URL for ${itemRef.name}: ${url}`)

          // Get metadata
          const metadata = await getMetadata(itemRef)
          console.log(`📋 Got metadata for ${itemRef.name}:`, metadata.customMetadata)

          return {
            url: url,
            fileName: itemRef.name,
            storagePath: itemRef.fullPath,
            metadata: metadata,
          }
        } catch (err) {
          console.error(`❌ Error processing video ${itemRef.name}:`, err)
          return null
        }
      }),
    )

    // Filter out any null values from failed retrievals
    const validVideos = videos.filter((video) => video !== null) as Array<{
      url: string
      fileName: string
      storagePath: string
      metadata: any
    }>

    console.log(`✅ Successfully processed ${validVideos.length} videos`)
    return validVideos
  } catch (error) {
    console.error("❌ Error getting promotional videos:", error)
    return []
  }
}

/**
 * Deletes a file from Firebase Storage by URL
 * @param url The download URL of the file to delete
 */
export const deleteFileByUrl = async (url: string): Promise<void> => {
  try {
    if (!url || typeof url !== "string") {
      throw new Error("Invalid URL provided")
    }

    console.log("🗑️ Attempting to delete file with URL:", url)

    // Extract the file path from the URL
    let filePath = ""
    try {
      filePath = extractPathFromUrl(url)
      console.log("🗑️ Extracted path:", filePath)
    } catch (pathError) {
      console.error("🗑️ Path extraction failed:", pathError)
      throw new Error("Could not extract file path from URL")
    }

    // Try to delete the file
    const fileRef = ref(storage, filePath)

    try {
      await deleteObject(fileRef)
      console.log("🗑️ File deleted successfully:", filePath)
    } catch (deleteError: any) {
      console.error("🗑️ Delete error:", deleteError)

      // Handle specific Firebase errors
      if (deleteError.code === "storage/object-not-found") {
        console.log("🗑️ File not found, considering it already deleted")
        return // File doesn't exist, so deletion is successful
      } else if (deleteError.code === "storage/unauthorized") {
        // Try alternative deletion methods or throw a more helpful error
        throw new Error(
          "Permission denied. Please check your Firebase Storage rules and ensure you're authenticated as an admin.",
        )
      } else {
        throw new Error(`Failed to delete file: ${deleteError.message || deleteError.code || "Unknown error"}`)
      }
    }
  } catch (error: any) {
    console.error("🗑️ Final delete error:", error)
    throw error
  }
}

// Delete file from Firebase Storage
export const deleteFileFromStorage = async (path: string): Promise<boolean> => {
  try {
    const storage = getFirebaseStorage()
    if (!storage) throw new Error("Firebase Storage not initialized")

    const fileRef = ref(storage, path)
    await deleteObject(fileRef)
    console.log(`✅ File deleted successfully from ${path}`)
    return true
  } catch (error) {
    console.error(`Error deleting file from ${path}:`, error)
    return false
  }
}

/**
 * Gets all files in a directory
 * @param path The storage path to list
 * @returns Promise with array of download URLs
 */
export const getFilesInDirectory = async (path: string): Promise<string[]> => {
  try {
    await checkAuthAndPermissions()

    const directoryRef = ref(storage, path)

    try {
      const fileList = await listAll(directoryRef)

      // Use Promise.allSettled to handle potential errors with individual files
      const results = await Promise.allSettled(fileList.items.map((item) => getDownloadURL(item)))

      // Filter out rejected promises and extract values from fulfilled ones
      const downloadURLs = results
        .filter((result): result is PromiseFulfilledResult<string> => result.status === "fulfilled")
        .map((result) => result.value)

      return downloadURLs
    } catch (storageError) {
      // If the directory doesn't exist or we don't have permission, return empty array
      const storageErrorCode = getErrorCode(storageError)
      if (storageErrorCode === "storage/object-not-found" || storageErrorCode === "storage/unauthorized") {
        console.log(`Directory ${path} not found or unauthorized, returning empty array`)
        return []
      }
      throw storageError
    }
  } catch (error) {
    console.error("Error listing files:", error)
    // Return empty array instead of throwing error for better UX
    return []
  }
}

// Get all files in a directory
export const getFilesInDirectory2 = async (directory: string): Promise<string[]> => {
  try {
    const storage = getFirebaseStorage()
    if (!storage) throw new Error("Firebase Storage not initialized")

    const directoryRef = ref(storage, directory)
    const result = await listAll(directoryRef)

    // Get download URLs for all items
    const urls = await Promise.all(
      result.items.map(async (itemRef) => {
        try {
          const url = await getDownloadURL(itemRef)
          // Add cache busting parameter to avoid CORS caching issues
          return `${url}&cb=${Date.now()}`
        } catch (err) {
          console.error(`Error getting URL for ${itemRef.fullPath}:`, err)
          return null
        }
      }),
    )

    // Filter out any null values from failed URL retrievals
    return urls.filter((url) => url !== null) as string[]
  } catch (error) {
    console.error(`Error listing files in ${directory}:`, error)
    return []
  }
}

/**
 * Get file metadata
 * @param path The storage path
 * @returns Promise with file metadata
 */
export const getFileMetadata = async (path: string) => {
  try {
    await checkAuthAndPermissions()
    const fileRef = ref(storage, path)
    return await getMetadata(fileRef)
  } catch (error) {
    console.error("Error getting file metadata:", error)
    throw error
  }
}

/**
 * Get all user storage paths
 * @returns Promise with array of user storage paths
 */
export const getUserStoragePaths = async (): Promise<string[]> => {
  try {
    await checkAuthAndPermissions()

    // Get all users from Firestore
    const usersSnapshot = await getDocs(collection(db, "users"))

    // Create paths for each user
    const paths = usersSnapshot.docs.map((doc) => `users/${doc.id}`)

    return paths
  } catch (error) {
    console.error("Error getting user storage paths:", error)
    return []
  }
}

/**
 * Get storage statistics
 * @returns Promise with storage statistics
 */
export const getStorageStats = async () => {
  try {
    await checkAuthAndPermissions()

    // This would ideally come from Firebase Storage usage API
    // For now, we'll estimate based on files we can access

    // Get files from common directories
    const commonPaths = ["uploads", "content"]
    const userPaths = await getUserStoragePaths()

    const allPaths = [...commonPaths, ...userPaths]

    let totalSize = 0
    let fileCount = 0
    let imageCount = 0

    // Process each path
    for (const path of allPaths) {
      try {
        const urls = await getFilesInDirectory(path)

        // Get metadata for each file
        for (const url of urls) {
          try {
            const fullPath = extractPathFromUrl(url)
            const metadata = await getFileMetadata(fullPath).catch(() => null)

            if (metadata) {
              totalSize += metadata.size || 0
              fileCount++

              if (metadata.contentType?.startsWith("image/")) {
                imageCount++
              }
            }
          } catch (error) {
            console.error("Error processing file metadata:", error)
          }
        }
      } catch (error) {
        console.error(`Error processing path ${path}:`, error)
      }
    }

    // Estimate bandwidth usage (this would normally come from Firebase Analytics)
    // For now, we'll just use a simple estimate based on total size
    const bandwidthUsage = totalSize * 2.5 // Assume each byte is downloaded 2.5 times on average

    return {
      totalSize,
      fileCount,
      imageCount,
      bandwidthUsage,
    }
  } catch (error) {
    console.error("Error getting storage stats:", error)
    return {
      totalSize: 0,
      fileCount: 0,
      imageCount: 0,
      bandwidthUsage: 0,
    }
  }
}

/**
 * Generates a thumbnail URL from an image URL (for optimization)
 * @param url The original image URL
 * @param width The desired width
 * @param height The desired height
 * @returns The thumbnail URL
 */
export const getThumbnailUrl = async (url: string, width = 100, height = 100): Promise<string> => {
  try {
    await checkAuthAndPermissions()
    // Firebase Storage doesn't have built-in image resizing, so we'd typically use a service like Imgix
    // For now, we'll just return the original URL
    return url
  } catch (error) {
    console.error("Error generating thumbnail URL:", error)
    throw new Error(`Failed to generate thumbnail URL: ${getErrorMessage(error)}`)
  }
}

/**
 * Checks if a file exists in storage
 * @param path The storage path to check
 * @returns Promise with boolean indicating if file exists
 */
export const fileExists = async (path: string): Promise<boolean> => {
  try {
    await checkAuthAndPermissions()
    const fileRef = ref(storage, path)
    await getDownloadURL(fileRef)
    return true
  } catch (error) {
    if (getErrorCode(error) === "storage/object-not-found") {
      return false
    }
    throw error
  }
}

/**
 * Creates a directory in Firebase Storage if it doesn't exist
 * @param path The storage path to create
 */
export const createDirectoryIfNotExists = async (path: string): Promise<void> => {
  try {
    await checkAuthAndPermissions()
    // Firebase Storage doesn't have explicit directories
    // We can create an empty .placeholder file to simulate a directory
    const placeholderRef = ref(storage, `${path}/.placeholder`)

    // Check if the directory exists by trying to get the placeholder file
    try {
      await getDownloadURL(placeholderRef)
      // Directory exists, no need to create it
    } catch (error) {
      if (getErrorCode(error) === "storage/object-not-found") {
        // Create an empty placeholder file
        const emptyBlob = new Blob([""], { type: "text/plain" })
        await uploadBytes(placeholderRef, emptyBlob)
        console.log(`Directory ${path} created successfully`)
      } else {
        throw error
      }
    }
  } catch (error) {
    console.error("Error creating directory:", error)
    throw new Error(`Failed to create directory: ${getErrorMessage(error)}`)
  }
}

// Get download URL for a file in Firebase Storage
export const getFileURL = async (path: string): Promise<string> => {
  try {
    const storage = getFirebaseStorage()
    if (!storage) throw new Error("Firebase Storage not initialized")

    const fileRef = ref(storage, path)
    const url = await getDownloadURL(fileRef)

    // Add cache busting parameter to avoid CORS caching issues
    return `${url}&cb=${Date.now()}`
  } catch (error) {
    console.error(`Error getting URL for ${path}:`, error)
    throw error
  }
}

// Get direct file path for a file in Firebase Storage
export const getStorageFilePath = (fileName: string, directory = "uploads"): string => {
  return `${directory}/${fileName}`
}
