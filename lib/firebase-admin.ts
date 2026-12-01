/**
 * Zamzam Invest — Firebase Admin SDK (server only).
 *
 * Credentials come ONLY from env vars — never hard-coded:
 *   FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY, or
 *   FIREBASE_SERVICE_ACCOUNT_JSON (whole service-account JSON).
 * REUSE DECISION (Gamca, 2026-12-01 14:35): the project is the reused
 * vexa-a7d64 (Gamca's own). The service-account credentials were NOT in the
 * Zamzam Invest zip — set them from Gamca's original service account
 * (see FIREBASE-SETUP.md §6) or ensureAdminInitialized() throws and all
 * admin/cron routes fail.
 */
import { initializeApp, getApps, cert, type App } from "firebase-admin/app"
import { getAuth, type Auth } from "firebase-admin/auth"
import { getFirestore, type Firestore } from "firebase-admin/firestore"

let adminApp: App | null = null
let adminAuth: Auth | null = null
let adminDb: Firestore | null = null
let initialized = false

// Helper function to properly format private key
function formatPrivateKey(privateKey: string): string {
  // Remove all quotes
  let key = privateKey.replace(/^["']|["']$/g, "")

  // Replace literal \n with actual newlines
  key = key.replace(/\\n/g, "\n")

  // Trim whitespace
  key = key.trim()

  // If the key doesn't have proper line breaks, add them
  if (!key.includes("\n")) {
    // This handles keys that are on one line
    key = key.replace(/-----BEGIN PRIVATE KEY-----/g, "-----BEGIN PRIVATE KEY-----\n")
    key = key.replace(/-----END PRIVATE KEY-----/g, "\n-----END PRIVATE KEY-----")

    // Add newlines every 64 characters in the middle section
    const beginMarker = "-----BEGIN PRIVATE KEY-----\n"
    const endMarker = "\n-----END PRIVATE KEY-----"

    if (key.startsWith(beginMarker) && key.endsWith(endMarker)) {
      const middle = key.substring(beginMarker.length, key.length - endMarker.length)
      const formattedMiddle = middle.match(/.{1,64}/g)?.join("\n") || middle
      key = beginMarker + formattedMiddle + endMarker
    }
  }

  return key
}

// Initialize Firebase Admin with better error handling
const initializeFirebaseAdmin = () => {
  try {
    // Check if already initialized
    if (getApps().length > 0) {
      console.log("✅ Using existing Firebase Admin app")
      adminApp = getApps()[0]
      adminAuth = getAuth(adminApp)
      adminDb = getFirestore(adminApp)
      initialized = true
      return true
    }

    console.log("🔧 Initializing Firebase Admin...")

    // Load credentials
    let projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
    let clientEmail = process.env.FIREBASE_CLIENT_EMAIL
    let privateKey = process.env.FIREBASE_PRIVATE_KEY

    // Try parsing service account JSON first
    if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
      try {
        console.log("🧩 Parsing FIREBASE_SERVICE_ACCOUNT_JSON...")
        const parsed = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)

        projectId = parsed.project_id
        clientEmail = parsed.client_email
        privateKey = parsed.private_key

        console.log("✅ Successfully parsed service account JSON")
      } catch (err) {
        console.error("❌ Failed to parse service account JSON:", err)
      }
    }

    // Validate credentials
    if (!projectId || !clientEmail || !privateKey) {
      console.error("❌ Missing Firebase Admin credentials:", {
        hasProjectId: !!projectId,
        hasClientEmail: !!clientEmail,
        hasPrivateKey: !!privateKey,
      })
      return false
    }

    console.log("✅ Credentials found")
    console.log("📧 Client Email:", clientEmail)
    console.log("🔑 Project ID:", projectId)

    // Format the private key properly
    console.log("🔧 Formatting private key...")
    privateKey = formatPrivateKey(privateKey)

    // Validate format
    if (!privateKey.includes("-----BEGIN PRIVATE KEY-----") || !privateKey.includes("-----END PRIVATE KEY-----")) {
      console.error("❌ Invalid private key format after formatting")
      return false
    }

    // Check if key has actual newlines now
    const hasNewlines = privateKey.split("\n").length > 2
    console.log("✅ Private key formatted:", { hasNewlines, lines: privateKey.split("\n").length })

    // Build service account
    const serviceAccount = {
      type: "service_account",
      project_id: projectId,
      private_key_id: process.env.FIREBASE_PRIVATE_KEY_ID || undefined,
      private_key: privateKey,
      client_email: clientEmail,
      client_id: process.env.FIREBASE_CLIENT_ID || undefined,
      auth_uri: "https://accounts.google.com/o/oauth2/auth",
      token_uri: "https://oauth2.googleapis.com/token",
      auth_provider_x509_cert_url: "https://www.googleapis.com/oauth2/v1/certs",
      client_x509_cert_url: `https://www.googleapis.com/robot/v1/metadata/x509/${encodeURIComponent(clientEmail)}`,
    }

    console.log("🚀 Initializing Firebase Admin SDK...")

    // Initialize Firebase
    adminApp = initializeApp({
      credential: cert(serviceAccount as any),
      projectId: projectId,
    })

    adminAuth = getAuth(adminApp)
    adminDb = getFirestore(adminApp)

    if (adminDb) {
      adminDb.settings({
        ignoreUndefinedProperties: true,
      })
    }

    initialized = true
    console.log("✅ Firebase Admin initialized successfully!")

    return true
  } catch (error: any) {
    console.error("❌ Firebase Admin initialization failed:", {
      message: error.message,
      code: error.code,
      name: error.name,
    })
    return false
  }
}

// Helper to ensure admin is initialized
export function ensureAdminInitialized() {
  if (!adminApp || !adminAuth || !adminDb || !initialized) {
    console.log("⚠️ Firebase Admin not initialized, attempting initialization...")
    const success = initializeFirebaseAdmin()

    if (!success || !adminApp || !adminAuth || !adminDb) {
      throw new Error("Firebase Admin SDK initialization failed")
    }
  }

  return {
    app: adminApp,
    auth: adminAuth,
    db: adminDb,
  }
}

// Exports
export { adminApp, adminAuth, adminDb }
export const auth = adminAuth
export const db = adminDb
export const app = adminApp

export const isAdminReady = () => !!(adminApp && adminAuth && adminDb && initialized)

export const getAdminServices = () => ({
  app: adminApp,
  auth: adminAuth,
  db: adminDb,
  ready: isAdminReady(),
})

export const testAdminConnection = async () => {
  try {
    if (!adminAuth || !initialized) {
      return false
    }

    await adminAuth.createCustomToken("test-" + Date.now())
    return true
  } catch (error: any) {
    console.error("❌ Connection test failed:", error.message)
    return false
  }
}

export const safeDbQuery = async (queryFn: () => Promise<any>) => {
  try {
    if (!adminDb || !initialized) {
      return { success: false, error: "Database not initialized" }
    }

    const result = await Promise.race([
      queryFn(),
      new Promise((_, reject) => setTimeout(() => reject(new Error("Query timeout")), 10000)),
    ])

    return { success: true, data: result }
  } catch (error: any) {
    return { success: false, error: error.message }
  }
}

export const firestore = adminDb
export const adminSDK = {
  app: adminApp,
  auth: adminAuth,
  firestore: adminDb,
}

export default {
  app: adminApp,
  auth: adminAuth,
  db: adminDb,
  firestore: adminDb,
  isReady: isAdminReady,
  testConnection: testAdminConnection,
}
