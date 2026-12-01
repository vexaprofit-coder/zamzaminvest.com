import {
  collection,
  addDoc,
  query,
  orderBy,
  limit,
  getDocs,
  where,
  Timestamp,
  doc,
  updateDoc,
} from "firebase/firestore"
import { db } from "./firebase"

export interface SecurityLog {
  id?: string
  userId: string
  email: string
  event: "login" | "logout" | "failed_login" | "password_change" | "account_created" | "suspicious_activity"
  ipAddress: string
  userAgent: string
  location?: string
  timestamp: Timestamp
  details?: any
  riskLevel: "low" | "medium" | "high"
}

export interface BlockedIP {
  id?: string
  ipAddress: string
  reason: string
  blockedAt: Timestamp
  blockedBy: string
}

// Get user's IP address and location
export const getUserLocationData = async (): Promise<{ ip: string; location: string }> => {
  try {
    // Get IP address
    const ipResponse = await fetch("https://api.ipify.org?format=json")
    const ipData = await ipResponse.json()
    const ip = ipData.ip

    // Get location data
    const locationResponse = await fetch(`https://ipapi.co/${ip}/json/`)
    const locationData = await locationResponse.json()

    const location = `${locationData.city || "Unknown"}, ${locationData.region || ""} ${locationData.country_name || "Unknown"}`

    return { ip, location }
  } catch (error) {
    console.error("Error getting location data:", error)
    return { ip: "Unknown", location: "Unknown" }
  }
}

// Clean details object to remove undefined values
const cleanDetails = (details: any): any => {
  if (!details || typeof details !== "object") {
    return {}
  }

  const cleaned: any = {}
  for (const [key, value] of Object.entries(details)) {
    if (value !== undefined && value !== null) {
      cleaned[key] = value
    }
  }
  return cleaned
}

// Log security events with improved error handling
export const logSecurityEvent = async (
  userId: string,
  email: string,
  event: SecurityLog["event"],
  details?: any,
): Promise<void> => {
  // Don't throw errors for security logging - just log them
  try {
    if (!db) {
      console.warn("Firestore not available - security event not logged")
      return
    }

    const { ip, location } = await getUserLocationData()
    const userAgent = typeof window !== "undefined" ? navigator.userAgent : "Server"

    // Determine risk level
    let riskLevel: SecurityLog["riskLevel"] = "low"
    if (event === "failed_login" || event === "suspicious_activity") {
      riskLevel = "high"
    } else if (event === "password_change") {
      riskLevel = "medium"
    }

    const logData: Omit<SecurityLog, "id"> = {
      userId: userId || "anonymous",
      email: email || "unknown",
      event,
      ipAddress: ip,
      userAgent,
      location,
      timestamp: Timestamp.now(),
      details: cleanDetails(details), // Clean the details object
      riskLevel,
    }

    try {
      await addDoc(collection(db, "security_logs"), logData)
      console.log("Security event logged successfully:", event)
    } catch (firestoreError: any) {
      console.warn("Failed to log security event to Firestore:", {
        error: firestoreError.message,
        code: firestoreError.code,
        event,
        userId,
      })

      // Don't throw the error - security logging should not break the main flow
      return
    }

    // Check for suspicious activity (also with error handling)
    try {
      await checkSuspiciousActivity(userId, ip, event)
    } catch (suspiciousError) {
      console.warn("Error checking suspicious activity:", suspiciousError)
      // Don't throw error
    }
  } catch (error) {
    console.warn("Error in security logging process:", error)
    // Don't throw error - security logging should not break the main flow
  }
}

// Check for suspicious activity with improved error handling
const checkSuspiciousActivity = async (
  userId: string,
  ipAddress: string,
  event: SecurityLog["event"],
): Promise<void> => {
  try {
    if (!db || !userId || userId === "anonymous") return

    // Check for multiple failed login attempts
    if (event === "failed_login") {
      const now = new Date()
      const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000)

      try {
        const failedLoginsQuery = query(
          collection(db, "security_logs"),
          where("userId", "==", userId),
          where("event", "==", "failed_login"),
          where("timestamp", ">=", Timestamp.fromDate(oneHourAgo)),
        )

        const failedLogins = await getDocs(failedLoginsQuery)

        if (failedLogins.size >= 5) {
          // Log suspicious activity
          await logSecurityEvent(userId, "", "suspicious_activity", {
            reason: "Multiple failed login attempts",
            attempts: failedLogins.size,
            timeframe: "1 hour",
          })

          // Consider auto-blocking the IP
          await addBlockedIP(ipAddress, "Multiple failed login attempts", "system")
        }
      } catch (queryError) {
        console.warn("Error querying failed logins:", queryError)
      }
    }
  } catch (error) {
    console.warn("Error checking suspicious activity:", error)
  }
}

// Get security logs with pagination
export const getSecurityLogs = async (limitCount = 50, startAfter?: any): Promise<SecurityLog[]> => {
  try {
    if (!db) {
      console.warn("Firestore not available")
      return []
    }

    let logsQuery = query(collection(db, "security_logs"), orderBy("timestamp", "desc"), limit(limitCount))

    if (startAfter) {
      logsQuery = query(collection(db, "security_logs"), orderBy("timestamp", "desc"), limit(limitCount))
    }

    const snapshot = await getDocs(logsQuery)
    const logs: SecurityLog[] = []

    snapshot.forEach((doc) => {
      logs.push({
        id: doc.id,
        ...doc.data(),
      } as SecurityLog)
    })

    return logs
  } catch (error) {
    console.error("Error getting security logs:", error)
    return []
  }
}

// Add blocked IP with error handling
export const addBlockedIP = async (ipAddress: string, reason: string, blockedBy: string): Promise<void> => {
  try {
    if (!db) return

    const blockedIPData: Omit<BlockedIP, "id"> = {
      ipAddress,
      reason,
      blockedAt: Timestamp.now(),
      blockedBy,
    }

    try {
      await addDoc(collection(db, "blocked_ips"), blockedIPData)
      console.log("IP blocked successfully:", ipAddress)
    } catch (firestoreError) {
      console.warn("Failed to block IP in Firestore:", firestoreError)
    }
  } catch (error) {
    console.warn("Error blocking IP:", error)
  }
}

// Get blocked IPs
export const getBlockedIPs = async (): Promise<BlockedIP[]> => {
  try {
    if (!db) return []

    const snapshot = await getDocs(query(collection(db, "blocked_ips"), orderBy("blockedAt", "desc")))

    const blockedIPs: BlockedIP[] = []
    snapshot.forEach((doc) => {
      blockedIPs.push({
        id: doc.id,
        ...doc.data(),
      } as BlockedIP)
    })

    return blockedIPs
  } catch (error) {
    console.error("Error getting blocked IPs:", error)
    return []
  }
}

// Remove blocked IP
export const removeBlockedIP = async (ipId: string): Promise<void> => {
  try {
    if (!db) return

    await updateDoc(doc(db, "blocked_ips", ipId), {
      removedAt: Timestamp.now(),
    })
  } catch (error) {
    console.warn("Error removing blocked IP:", error)
  }
}

// Check if IP is blocked - with graceful error handling
export const isIPBlocked = async (ipAddress: string): Promise<boolean> => {
  try {
    if (!db || !ipAddress) return false

    try {
      const blockedQuery = query(collection(db, "blocked_ips"), where("ipAddress", "==", ipAddress))

      const snapshot = await getDocs(blockedQuery)

      // Check if any of the results are not removed
      let isBlocked = false
      snapshot.forEach((doc) => {
        const data = doc.data()
        if (!data.removedAt) {
          isBlocked = true
        }
      })

      return isBlocked
    } catch (queryError) {
      console.warn("Error checking blocked IP:", queryError)
      return false
    }
  } catch (error) {
    console.warn("Error in isIPBlocked function:", error)
    return false
  }
}
