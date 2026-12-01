/**
 * Environment configuration and validation
 */

interface EnvConfig {
  VERCEL_URL?: string
  NEXT_PUBLIC_VERCEL_ENV?: string
  NODE_ENV: string
  MONGODB_URI?: string
  NEXT_PUBLIC_FIREBASE_API_KEY?: string
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?: string
  NEXT_PUBLIC_FIREBASE_PROJECT_ID?: string
  FIREBASE_CLIENT_EMAIL?: string
  FIREBASE_PRIVATE_KEY?: string
  CRON_SECRET?: string
}

/**
 * Get environment configuration
 */
export const getEnvConfig = (): EnvConfig => {
  return {
    VERCEL_URL: process.env.VERCEL_URL,
    NEXT_PUBLIC_VERCEL_ENV: process.env.NEXT_PUBLIC_VERCEL_ENV,
    NODE_ENV: process.env.NODE_ENV || "development",
    MONGODB_URI: process.env.MONGODB_URI,
    NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    FIREBASE_CLIENT_EMAIL: process.env.FIREBASE_CLIENT_EMAIL,
    FIREBASE_PRIVATE_KEY: process.env.FIREBASE_PRIVATE_KEY,
    CRON_SECRET: process.env.CRON_SECRET,
  }
}

/**
 * Check if all required environment variables are present
 */
export const validateEnvironment = (): { isValid: boolean; missing: string[] } => {
  const config = getEnvConfig()
  const missing: string[] = []

  // Required for Firebase
  if (!config.NEXT_PUBLIC_FIREBASE_API_KEY) missing.push("NEXT_PUBLIC_FIREBASE_API_KEY")
  if (!config.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN) missing.push("NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN")
  if (!config.NEXT_PUBLIC_FIREBASE_PROJECT_ID) missing.push("NEXT_PUBLIC_FIREBASE_PROJECT_ID")

  // Required for server-side Firebase
  if (!config.FIREBASE_CLIENT_EMAIL) missing.push("FIREBASE_CLIENT_EMAIL")
  if (!config.FIREBASE_PRIVATE_KEY) missing.push("FIREBASE_PRIVATE_KEY")

  // Required for database
  if (!config.MONGODB_URI) missing.push("MONGODB_URI")

  // Required for cron jobs
  if (!config.CRON_SECRET) missing.push("CRON_SECRET")

  // VERCEL_URL is automatically provided in production, but warn if missing in development
  if (config.NODE_ENV === "production" && !config.VERCEL_URL) {
    console.warn("⚠️ VERCEL_URL not found in production environment")
  }

  return {
    isValid: missing.length === 0,
    missing,
  }
}

/**
 * Log environment status
 */
export const logEnvironmentStatus = (): void => {
  const config = getEnvConfig()
  const validation = validateEnvironment()

  console.log("🔧 Environment Configuration:")
  console.log(`- NODE_ENV: ${config.NODE_ENV}`)
  console.log(`- VERCEL_ENV: ${config.NEXT_PUBLIC_VERCEL_ENV || "not set"}`)
  console.log(`- VERCEL_URL: ${config.VERCEL_URL || "not set"}`)
  console.log(`- Firebase Project: ${config.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "not configured"}`)
  console.log(`- MongoDB: ${config.MONGODB_URI ? "configured" : "not configured"}`)

  if (!validation.isValid) {
    console.error("❌ Missing required environment variables:")
    validation.missing.forEach((variable) => {
      console.error(`  - ${variable}`)
    })
  } else {
    console.log("✅ All required environment variables are configured")
  }
}

/**
 * Get deployment URL for the current environment
 */
export const getDeploymentUrl = (): string => {
  const config = getEnvConfig()

  if (config.VERCEL_URL) {
    return `https://${config.VERCEL_URL}`
  }

  if (config.NODE_ENV === "development") {
    return "http://localhost:3000"
  }

  return "https://zamzaminvest.com"
}
