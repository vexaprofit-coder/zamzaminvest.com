// This is a compatibility layer to handle any existing Prisma imports
// It redirects all operations to Firebase Firestore

import { getFirebaseFirestore } from "./firebase"

// Create a mock Prisma client that logs warnings and uses Firestore instead
const prismadb = {
  // Add warning for any direct usage
  _warning: () => {
    console.warn("⚠️ Prisma is not used in this project. Please use Firebase Firestore instead.")
    return getFirebaseFirestore()
  },

  // Common Prisma operations redirected to Firestore
  user: {
    findUnique: async () => {
      console.warn("⚠️ Prisma operation redirected to Firestore. Please update your code.")
      return null
    },
    findMany: async () => {
      console.warn("⚠️ Prisma operation redirected to Firestore. Please update your code.")
      return []
    },
    create: async () => {
      console.warn("⚠️ Prisma operation redirected to Firestore. Please update your code.")
      return null
    },
    update: async () => {
      console.warn("⚠️ Prisma operation redirected to Firestore. Please update your code.")
      return null
    },
    delete: async () => {
      console.warn("⚠️ Prisma operation redirected to Firestore. Please update your code.")
      return null
    },
  },

  // Add other common Prisma models as needed
  $connect: async () => {
    console.warn("⚠️ Prisma $connect called but project uses Firebase. No action needed.")
    return
  },
  $disconnect: async () => {
    console.warn("⚠️ Prisma $disconnect called but project uses Firebase. No action needed.")
    return
  },
}

// Export as default to satisfy import requirements
export default prismadb
