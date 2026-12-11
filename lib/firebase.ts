import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app"
import { getAuth as getFirebaseAuthInternal, type Auth } from "firebase/auth"
import { getFirestore as getFirebaseFirestoreInternal, type Firestore } from "firebase/firestore"
import { getStorage as getFirebaseStorageInternal, type FirebaseStorage } from "firebase/storage"
import { getAnalytics, type Analytics } from "firebase/analytics"
import { firebaseConfig, isFirebaseConfigured } from "./firebase-config"

/* ------------------------------------------------------------------ */
/*  Module-level singletons                                           */
/* ------------------------------------------------------------------ */

let app: FirebaseApp | null = null
let auth = null as unknown as Auth
let db = null as unknown as Firestore
let storage = null as unknown as FirebaseStorage
let analytics: Analytics | null = null

/* ------------------------------------------------------------------ */
/*  Initialise once (client OR server)                                */
/* ------------------------------------------------------------------ */

function initClient() {
  if (typeof window === "undefined") return
  // Reused vexa-a7d64 defaults live in lib/firebase-config.ts; env vars
  // override them. Nothing to do here if env is unset.
  if (!isFirebaseConfigured()) {
    console.error(
      "❌ Firebase not configured: set NEXT_PUBLIC_FIREBASE_* env vars. See FIREBASE-SETUP.md.",
    )
    return
  }
  if (getApps().length === 0) {
    app = initializeApp(firebaseConfig)
    console.log("✅ Firebase app initialised (client)")
  } else {
    app = getApp()
    console.log("✅ Using existing Firebase app (client)")
  }

  auth = getFirebaseAuthInternal(app)
  db = getFirebaseFirestoreInternal(app)
  storage = getFirebaseStorageInternal(app)

  if (process.env.NODE_ENV === "production") {
    try {
      analytics = getAnalytics(app)
      console.log("✅ Firebase Analytics initialised")
    } catch (e) {
      console.warn("⚠️  Analytics init failed:", e)
    }
  }
}

function initServer() {
  if (typeof window !== "undefined") return
  if (!isFirebaseConfigured()) return // same blocker as initClient above
  if (getApps().length === 0) {
    app = initializeApp(firebaseConfig)
    console.log("✅ Firebase app initialised (server)")
  } else {
    app = getApp()
  }

  // Use Firestore only on the server for now
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { getFirestore } = require("firebase/firestore")
  db = getFirestore(app)
}

/* Kick-off initialisation */
try {
  initClient()
  initServer()
  console.log("✅ Firebase services ready")
} catch (err) {
  console.error("❌ Firebase initialisation failed:", err)
}

/* ------------------------------------------------------------------ */
/*  Helpers & compatibility exports                                   */
/* ------------------------------------------------------------------ */

export const isFirebaseReady = () => !!(app && db && (typeof window === "undefined" || auth))

export const getFirebaseApp = () => app
export const getFirebaseAuth = () => auth
export const getFirebaseFirestore = () => db
export const getFirebaseStorage = () => storage

// Legacy aliases used around the codebase
export const getAuth = () => auth
export const getFirestore = () => db
export const getStorage = () => storage

export const getFirebaseServices = () => ({
  app,
  auth,
  db,
  storage,
  analytics,
  ready: isFirebaseReady(),
})

export const getFirebaseStatus = () => ({
  isReady: isFirebaseReady(),
  hasAuth: !!auth,
  hasDb: !!db,
  hasStorage: !!storage,
  hasAnalytics: !!analytics,
  isClientSide: typeof window !== "undefined",
  environment: process.env.NODE_ENV,
})

export const testFirebaseConnection = async () => isFirebaseReady()
export const checkFirebaseConnection = testFirebaseConnection
export const ensureFirebaseInitialized = async () => isFirebaseReady()
export const initializeFirebaseClient = async () => isFirebaseReady()
export const getFirebaseError = () => null

/* ------------------------------------------------------------------ */
/*  Direct instance exports                                           */
/* ------------------------------------------------------------------ */

export { app, auth, db, storage, analytics, firebaseConfig }
