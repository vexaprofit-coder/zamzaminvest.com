import { collection, addDoc, getDocs, query, where, limit, Timestamp } from "firebase/firestore"
import { getFirebaseFirestore } from "@/lib/firebase"

// Get Firestore instance safely
const getDb = () => {
  const db = getFirebaseFirestore()
  if (!db) {
    throw new Error("Firestore not initialized")
  }
  return db
}

export interface UserActivity {
  id?: string
  userId: string
  userEmail: string
  activityType:
    | "login"
    | "logout"
    | "deposit"
    | "withdrawal"
    | "referral"
    | "password_change"
    | "profile_update"
    | "failed_login"
    | "suspicious_activity"
    | "registration"
    | "email_verification"
    | "account_activation"
    | "otp_verification"
    | "password_reset"
  description: string
  ipAddress: string
  userAgent: string
  location?: string
  timestamp: Timestamp
  amount?: number
  metadata?: any
}

// Enhanced IP and location detection
const getUserLocationData = async (req?: Request): Promise<{ ip: string; location: string; userAgent: string }> => {
  try {
    let ip = "Unknown"
    let location = "Unknown Location"
    let userAgent = "Unknown"

    // Server-side IP detection (from request headers)
    if (req) {
      // Try to get IP from various headers (for server-side)
      ip =
        req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
        req.headers.get("x-real-ip") ||
        req.headers.get("cf-connecting-ip") || // Cloudflare
        req.headers.get("x-client-ip") ||
        req.headers.get("x-forwarded") ||
        req.headers.get("forwarded-for") ||
        req.headers.get("forwarded") ||
        "Server-Request"

      userAgent = req.headers.get("user-agent") || "Server-Request"
    } else if (typeof window !== "undefined") {
      // Client-side detection
      userAgent = navigator.userAgent || "Browser-Client"

      try {
        // Try to get IP from public API (client-side only)
        const ipResponse = await fetch("https://api.ipify.org?format=json", {
          signal: AbortSignal.timeout(3000),
        })
        const ipData = await ipResponse.json()
        ip = ipData.ip || "Client-Unknown"
      } catch {
        ip = "Client-Unknown"
      }
    } else {
      // Server-side without request (fallback)
      ip = "Server-Internal"
      userAgent = "Server-Internal"
    }

    // Try to get location data if we have a valid IP
    if (ip && ip !== "Unknown" && ip !== "Server-Internal" && ip !== "Client-Unknown" && !ip.includes("Server")) {
      try {
        const locationResponse = await fetch(`https://ipapi.co/${ip}/json/`, {
          signal: AbortSignal.timeout(5000),
        })

        if (locationResponse.ok) {
          const locationData = await locationResponse.json()

          if (locationData && !locationData.error) {
            const city = locationData.city || ""
            const region = locationData.region || ""
            const country = locationData.country_name || locationData.country || ""

            location = [city, region, country].filter(Boolean).join(", ") || "Unknown Location"
          }
        }
      } catch (error) {
        console.log("Could not fetch location data:", error instanceof Error ? error.message : error)
        location = `${ip} (Location unavailable)`
      }
    } else {
      location = `${ip} (Internal/Local)`
    }

    return { ip, location, userAgent }
  } catch (error) {
    console.error("Error getting location data:", error)
    return {
      ip: "Error-Unknown",
      location: "Error getting location",
      userAgent: typeof window !== "undefined" ? navigator.userAgent : "Server-Error",
    }
  }
}

// Enhanced activity logging with better IP detection
export const logUserActivity = async (
  userId: string,
  userEmail: string,
  activityType: UserActivity["activityType"],
  description: string,
  metadata?: any,
  amount?: number,
  req?: Request, // Pass request object for server-side IP detection
): Promise<void> => {
  try {
    const db = getDb()

    // Get user's IP, location, and user agent
    const { ip, location, userAgent } = await getUserLocationData(req)

    const cleanedMetadata =
      metadata && typeof metadata === "object"
        ? Object.fromEntries(Object.entries(metadata).filter(([, value]) => value !== undefined))
        : {}

    const activityData: Omit<UserActivity, "id"> = {
      userId,
      userEmail,
      activityType,
      description,
      ipAddress: ip,
      userAgent,
      location,
      timestamp: Timestamp.now(),
      metadata: {
        ...cleanedMetadata,
        detectedAt: new Date().toISOString(),
        source: req ? "server" : "client",
      },
    }

    if (Number.isFinite(amount)) {
      activityData.amount = amount
    }

    await addDoc(collection(db, "user_activities"), activityData)
    console.log(`✅ Activity logged: ${activityType} for ${userEmail} from ${ip} (${location})`)
  } catch (error) {
    console.error("❌ Error logging user activity:", error)
    // Don't throw error - activity logging should not break main flow
  }
}

// Get user activities with enhanced filtering
export const getUserActivities = async (
  days = 7,
  userId?: string,
  activityType?: string,
  limitCount = 1000,
): Promise<UserActivity[]> => {
  try {
    const db = getDb()

    // Calculate date range
    const startDate = new Date()
    startDate.setDate(startDate.getDate() - days)

    // Build query based on filters
    let activitiesQuery

    if (userId && activityType) {
      // Filter by both user and activity type
      activitiesQuery = query(
        collection(db, "user_activities"),
        where("userId", "==", userId),
        where("activityType", "==", activityType),
        where("timestamp", ">=", Timestamp.fromDate(startDate)),
        limit(limitCount),
      )
    } else if (userId) {
      // Filter by user only
      activitiesQuery = query(
        collection(db, "user_activities"),
        where("userId", "==", userId),
        where("timestamp", ">=", Timestamp.fromDate(startDate)),
        limit(limitCount),
      )
    } else if (activityType) {
      // Filter by activity type only
      activitiesQuery = query(
        collection(db, "user_activities"),
        where("activityType", "==", activityType),
        where("timestamp", ">=", Timestamp.fromDate(startDate)),
        limit(limitCount),
      )
    } else {
      // No specific filters, get all recent activities
      activitiesQuery = query(
        collection(db, "user_activities"),
        where("timestamp", ">=", Timestamp.fromDate(startDate)),
        limit(limitCount),
      )
    }

    const snapshot = await getDocs(activitiesQuery)
    const activities: UserActivity[] = []

    snapshot.forEach((doc) => {
      activities.push({
        id: doc.id,
        ...doc.data(),
      } as UserActivity)
    })

    // Sort by timestamp (newest first) in memory since we can't always use orderBy with where clauses
    activities.sort((a, b) => {
      const aTime = a.timestamp?.seconds || 0
      const bTime = b.timestamp?.seconds || 0
      return bTime - aTime
    })

    console.log(`✅ Retrieved ${activities.length} user activities`)
    return activities
  } catch (error) {
    console.error("❌ Error getting user activities:", error)
    return []
  }
}

// Get activities for specific user
export const getUserActivitiesByUserId = async (userId: string, days = 30): Promise<UserActivity[]> => {
  return getUserActivities(days, userId)
}

// Get activities by type
export const getActivitiesByType = async (
  activityType: UserActivity["activityType"],
  days = 7,
): Promise<UserActivity[]> => {
  return getUserActivities(days, undefined, activityType)
}

// Export activities to CSV
export const exportUserActivities = async (activities: UserActivity[]): Promise<void> => {
  try {
    const headers = [
      "Timestamp",
      "User Email",
      "User ID",
      "Activity Type",
      "Description",
      "IP Address",
      "Location",
      "Amount",
      "User Agent",
    ]

    const csvContent = [
      headers.join(","),
      ...activities.map((activity) =>
        [
          activity.timestamp?.toDate?.()?.toISOString() || "",
          activity.userEmail,
          activity.userId,
          activity.activityType,
          `"${activity.description}"`,
          activity.ipAddress,
          `"${activity.location || ""}"`,
          activity.amount || "",
          `"${activity.userAgent}"`,
        ].join(","),
      ),
    ].join("\n")

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" })
    const link = document.createElement("a")
    const url = URL.createObjectURL(blob)
    link.setAttribute("href", url)
    link.setAttribute("download", `user_activities_${new Date().toISOString().split("T")[0]}.csv`)
    link.style.visibility = "hidden"
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  } catch (error) {
    console.error("Error exporting activities:", error)
    throw error
  }
}

// Enhanced Activity logging helpers with request support
export const ActivityLogger = {
  // Authentication activities
  login: (userId: string, userEmail: string, req?: Request) =>
    logUserActivity(userId, userEmail, "login", "User logged in successfully", undefined, undefined, req),

  logout: (userId: string, userEmail: string, req?: Request) =>
    logUserActivity(userId, userEmail, "logout", "User logged out", undefined, undefined, req),

  registration: (userId: string, userEmail: string, req?: Request) =>
    logUserActivity(userId, userEmail, "registration", "New user registered", undefined, undefined, req),

  emailVerification: (userId: string, userEmail: string, req?: Request) =>
    logUserActivity(userId, userEmail, "email_verification", "Email verified successfully", undefined, undefined, req),

  accountActivation: (userId: string, userEmail: string, req?: Request) =>
    logUserActivity(userId, userEmail, "account_activation", "Account activated", undefined, undefined, req),

  otpVerification: (userId: string, userEmail: string, req?: Request) =>
    logUserActivity(userId, userEmail, "otp_verification", "OTP verified successfully", undefined, undefined, req),

  failedLogin: (userEmail: string, req?: Request) =>
    logUserActivity("", userEmail, "failed_login", "Failed login attempt", undefined, undefined, req),

  passwordChange: (userId: string, userEmail: string, req?: Request) =>
    logUserActivity(userId, userEmail, "password_change", "User changed password", undefined, undefined, req),

  passwordReset: (userId: string, userEmail: string, req?: Request) =>
    logUserActivity(userId, userEmail, "password_reset", "Password reset requested", undefined, undefined, req),

  // Financial activities
  deposit: (userId: string, userEmail: string, amount: number, method: string, req?: Request) =>
    logUserActivity(userId, userEmail, "deposit", `Deposit via ${method}`, { method }, amount, req),

  withdrawal: (userId: string, userEmail: string, amount: number, method: string, req?: Request) =>
    logUserActivity(userId, userEmail, "withdrawal", `Withdrawal via ${method}`, { method }, amount, req),

  // Referral activities
  referral: (userId: string, userEmail: string, referredEmail: string, bonus: number, req?: Request) =>
    logUserActivity(
      userId,
      userEmail,
      "referral",
      `Referred new user: ${referredEmail}`,
      { referredEmail },
      bonus,
      req,
    ),

  // Profile activities
  profileUpdate: (userId: string, userEmail: string, changes: string[], req?: Request) =>
    logUserActivity(
      userId,
      userEmail,
      "profile_update",
      `Updated profile: ${changes.join(", ")}`,
      { changes },
      undefined,
      req,
    ),

  // Security activities
  suspiciousActivity: (userId: string, userEmail: string, reason: string, details?: any, req?: Request) =>
    logUserActivity(
      userId,
      userEmail,
      "suspicious_activity",
      `Suspicious activity detected: ${reason}`,
      details,
      undefined,
      req,
    ),
}

// Initialize activity logging for a new user
export const initializeUserActivityLogging = async (userId: string, userEmail: string, req?: Request) => {
  await ActivityLogger.registration(userId, userEmail, req)
}
