/**
 * Get the base URL for the application
 * Uses VERCEL_URL in production, localhost in development
 */
export const getBaseUrl = (): string => {
  // In production on Vercel
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`
  }

  // In development
  if (process.env.NODE_ENV === "development") {
    return "http://localhost:3000"
  }

  // Fallback for other environments
  return "https://zamzaminvest.com"
}

/**
 * Generate activation link for email verification
 */
export const generateActivationLink = (token: string, email: string): string => {
  const baseUrl = getBaseUrl()
  return `${baseUrl}/activate-account?token=${token}&email=${encodeURIComponent(email)}`
}

/**
 * Generate referral link for users
 */
export const generateReferralLink = (referralCode: string): string => {
  const baseUrl = getBaseUrl()
  try {
    const url = new URL(baseUrl)
    // Referral links always use the canonical www domain — never the apex
    // domain and never a vercel.app deployment URL.
    if (url.hostname === "zamzaminvest.com" || url.hostname.endsWith(".vercel.app")) {
      url.hostname = "www.zamzaminvest.com"
    }
    return `${url.origin}/register?ref=${referralCode}`
  } catch {
    return `${baseUrl}/register?ref=${referralCode}`
  }
}

/**
 * Generate password reset link
 */
export const generatePasswordResetLink = (token: string, email: string): string => {
  const baseUrl = getBaseUrl()
  return `${baseUrl}/reset-password?token=${token}&email=${encodeURIComponent(email)}`
}

/**
 * Get API base URL for internal API calls
 */
export const getApiBaseUrl = (): string => {
  const baseUrl = getBaseUrl()
  return `${baseUrl}/api`
}

/**
 * Validate if URL is from the same domain (security check)
 */
export const isSameDomain = (url: string): boolean => {
  try {
    const baseUrl = getBaseUrl()
    const urlObj = new URL(url)
    const baseUrlObj = new URL(baseUrl)
    return urlObj.hostname === baseUrlObj.hostname
  } catch {
    return false
  }
}
