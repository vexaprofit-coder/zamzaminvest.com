import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

declare global {
  interface Window {
    _firestoreListeners?: (() => void)[]
  }
}

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Register a Firestore listener and return the unsubscribe function
export function registerListener(listener: () => void): () => void {
  // Store the listener in a global array if we're in the browser
  if (typeof window !== "undefined") {
    if (!window._firestoreListeners) {
      window._firestoreListeners = []
    }
    window._firestoreListeners.push(listener)
  }
  return listener
}

// Get environment variables with validation
export function getEnvVar(name: string, required = false): string {
  const value = process.env[name] || ""

  if (required && !value) {
    console.error(`Required environment variable ${name} is not set`)
  }

  return value
}

// Check if all required environment variables are set
export function checkRequiredEnvVars(vars: string[]): { valid: boolean; missing: string[] } {
  const missing = vars.filter((name) => !process.env[name])
  return {
    valid: missing.length === 0,
    missing,
  }
}

// Log environment status without exposing sensitive values
export function logEnvStatus(): void {
  const firebaseVars = [
    "NEXT_PUBLIC_FIREBASE_API_KEY",
    "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
    "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
    "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET",
    "NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID",
    "NEXT_PUBLIC_FIREBASE_APP_ID",
  ]

  const status = checkRequiredEnvVars(firebaseVars)

  console.log(`Environment status: ${status.valid ? "✅ All variables set" : "❌ Missing variables"}`)
  if (!status.valid) {
    console.log(`Missing: ${status.missing.join(", ")}`)
  }
}
