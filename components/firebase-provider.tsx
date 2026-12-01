"use client"

import type React from "react"
import { createContext, useContext, useEffect, useState } from "react"
import { isFirebaseReady } from "@/lib/firebase"

interface FirebaseContextType {
  isReady: boolean
  error: string | null
}

const FirebaseContext = createContext<FirebaseContextType>({
  isReady: false,
  error: null,
})

export const useFirebase = () => {
  const context = useContext(FirebaseContext)
  if (!context) {
    throw new Error("useFirebase must be used within a FirebaseProvider")
  }
  return context
}

let firebaseInitialized = false

export const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isReady, setIsReady] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (typeof window === "undefined") return

    const checkFirebaseStatus = async () => {
      if (firebaseInitialized) {
        setIsReady(true)
        return
      }

      try {
        console.log("Starting Firebase initialization...")

        // Check if Firebase is ready (it should be initialized at module level)
        const ready = isFirebaseReady()

        if (ready) {
          firebaseInitialized = true
          console.log("Firebase initialized successfully")
          setIsReady(true)
          setError(null)
        } else {
          console.log("Firebase not ready, retrying...")
          setError("Firebase services not ready")

          // Retry after a delay
          setTimeout(() => {
            const retryReady = isFirebaseReady()
            if (retryReady) {
              firebaseInitialized = true
              console.log("Firebase ready on retry")
              setIsReady(true)
              setError(null)
            } else {
              console.log("Firebase still not ready")
              setError("Failed to initialize Firebase services")
            }
          }, 2000)
        }
      } catch (err) {
        console.error("Firebase initialization failed:", err)
        setError(err instanceof Error ? err.message : "Firebase initialization failed")
        setIsReady(false)
      }
    }

    checkFirebaseStatus()
  }, [])

  return <FirebaseContext.Provider value={{ isReady, error }}>{children}</FirebaseContext.Provider>
}
