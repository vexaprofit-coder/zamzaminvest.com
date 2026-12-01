// firebase-server.ts
import { cert, getApps, initializeApp } from "firebase-admin/app"
import { getFirestore } from "firebase-admin/firestore"

let db: FirebaseFirestore.Firestore

try {
  if (!getApps().length) {
    const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || "{}")

    initializeApp({
      credential: cert(serviceAccount),
    })
    console.log("✅ Firebase Admin initialized (server)")
  }

  db = getFirestore()
} catch (error) {
  console.error("❌ Error initializing Firebase Admin SDK:", error)
  throw new Error("Firebase Admin initialization failed")
}

export { db }
