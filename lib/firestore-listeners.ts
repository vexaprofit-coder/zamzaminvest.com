// Global registry for Firestore listeners
type UnsubscribeFunction = () => void

// Initialize the global listener registry
if (typeof window !== "undefined") {
  window._firestoreListeners = window._firestoreListeners || []
}

/**
 * Register a Firestore listener and return the unsubscribe function
 * This helps track all active listeners for cleanup during logout
 */
export const registerListener = (unsubscribe: UnsubscribeFunction): UnsubscribeFunction => {
  if (typeof window !== "undefined") {
    window._firestoreListeners = window._firestoreListeners || []
    window._firestoreListeners.push(unsubscribe)
  }

  // Return a wrapped unsubscribe function that also removes from registry
  return () => {
    unsubscribe()
    if (typeof window !== "undefined" && window._firestoreListeners) {
      const index = window._firestoreListeners.indexOf(unsubscribe)
      if (index > -1) {
        window._firestoreListeners.splice(index, 1)
      }
    }
  }
}

/**
 * Clean up all registered Firestore listeners
 */
export const cleanupAllListeners = (): void => {
  if (typeof window !== "undefined" && window._firestoreListeners) {
    window._firestoreListeners.forEach((unsubscribe: UnsubscribeFunction) => {
      if (typeof unsubscribe === "function") {
        try {
          unsubscribe()
        } catch (error) {
          console.error("Error unsubscribing listener:", error)
        }
      }
    })
    window._firestoreListeners = []
  }
}

// Add TypeScript declaration for the global window object
declare global {
  interface Window {
    _firestoreListeners: UnsubscribeFunction[]
  }
}
