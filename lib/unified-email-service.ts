import { Resend } from "resend"
import {
  addDoc,
  collection,
  serverTimestamp,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  getDocs,
  limit,
} from "firebase/firestore"
import { db } from "./firebase"

export interface EmailTemplate {
  to: string
  subject: string
  html: string
  text: string
  type: "otp" | "password_reset" | "account_verification" | "email_change" | "welcome" | "notification" | "transactional" | "marketing"
}

export interface EmailToken {
  id: string
  userId: string
  email: string
  token: string
  type: "password_reset" | "email_verification" | "email_change" | "account_activation"
  expiresAt: Date
  createdAt: Date
  used: boolean
  ipAddress?: string
  userAgent?: string
}

/**
 * Send email via API route (for client-side usage)
 */
export const sendEmailViaAPI = async (emailData: EmailTemplate): Promise<void> => {
  try {
    console.log(`📧 Sending ${emailData.type} email via API to:`, emailData.to)

    const response = await fetch("/api/send-unified-email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(emailData),
    })

    if (!response.ok) {
      const errorData = await response.json()
      throw new Error(errorData.error || "Failed to send email")
    }

    const result = await response.json()
    console.log(`✅ ${emailData.type} email sent successfully via API:`, result)
  } catch (error: any) {
    console.error(`❌ Error sending ${emailData.type} email via API:`, error)
    throw error
  }
}

/**
 * Server-side email sending (for API routes only)
 */
export const sendEmailViaResend = async (emailData: EmailTemplate): Promise<void> => {
  // This function should only be used in API routes
  if (typeof window !== "undefined") {
    throw new Error("sendEmailViaResend can only be used server-side. Use sendEmailViaAPI instead.")
  }

  try {
    console.log(`📧 Attempting to send ${emailData.type} email to:`, emailData.to)

    const apiKey = process.env.RESEND_API_KEY
    if (!apiKey || !apiKey.startsWith("re_")) {
      console.warn("⚠️ Resend API key not properly configured, queuing email")

      // Queue email in Firestore for later processing
      await addDoc(collection(db, "mail"), {
        to: emailData.to,
        subject: emailData.subject,
        html: emailData.html,
        text: emailData.text,
        status: "pending",
        type: emailData.type,
        createdAt: serverTimestamp(),
      })

      console.log(`📬 Email queued for later processing: ${emailData.to}`)
      return
    }

    const resend = new Resend(apiKey)
    const from = process.env.SMTP_FROM_EMAIL || "noreply@zamzaminvest.com"

    console.log(`📤 Sending email from: ${from}`)

    const { data, error } = await resend.emails.send({
      from: from,
      to: emailData.to,
      subject: emailData.subject,
      html: emailData.html,
      text: emailData.text,
    })

    if (error) {
      console.error(`❌ Resend API error for ${emailData.type} email:`, error)
      throw new Error(`Resend API error: ${error.message}`)
    }

    console.log(`✅ ${emailData.type} email sent successfully via Resend. ID: ${data?.id}`)

    // Log successful email in Firestore
    await addDoc(collection(db, "email_logs"), {
      to: emailData.to,
      type: emailData.type,
      subject: emailData.subject,
      resendId: data?.id,
      status: "sent",
      sentAt: serverTimestamp(),
    })
  } catch (error: any) {
    console.error(`❌ Error sending ${emailData.type} email:`, error)

    // Queue failed email for retry
    try {
      await addDoc(collection(db, "mail"), {
        to: emailData.to,
        subject: emailData.subject,
        html: emailData.html,
        text: emailData.text,
        status: "pending",
        type: emailData.type,
        error: error.message,
        createdAt: serverTimestamp(),
        retryCount: 0,
      })

      await addDoc(collection(db, "email_logs"), {
        to: emailData.to,
        type: emailData.type,
        subject: emailData.subject,
        status: "failed",
        error: error.message,
        attemptedAt: serverTimestamp(),
      })
    } catch (logError) {
      console.error("Failed to log email error:", logError)
    }

    throw error
  }
}

/**
 * Generate secure token for email verification
 */
export const generateSecureToken = (): string => {
  const array = new Uint8Array(32)
  crypto.getRandomValues(array)
  return Array.from(array, (byte) => byte.toString(16).padStart(2, "0")).join("")
}

/**
 * Create and store email token in Firestore
 */
export const createEmailToken = async (
  userId: string,
  email: string,
  type: "password_reset" | "email_verification" | "email_change" | "account_activation",
  expiryHours = 24,
  metadata?: { ipAddress?: string; userAgent?: string },
): Promise<string> => {
  try {
    const token = generateSecureToken()
    const tokenId = `${userId}_${type}_${Date.now()}`

    const tokenData: any = {
      userId,
      email,
      token,
      type,
      expiresAt: new Date(Date.now() + expiryHours * 60 * 60 * 1000),
      createdAt: new Date(),
      used: false,
    }

    if (metadata?.ipAddress) tokenData.ipAddress = metadata.ipAddress
    if (metadata?.userAgent) tokenData.userAgent = metadata.userAgent

    await setDoc(doc(db, "email_tokens", tokenId), tokenData)
    console.log(`✅ Email token created: ${tokenId}`)

    return token
  } catch (error) {
    console.error("❌ Error creating email token:", error)
    throw new Error("Failed to create email token")
  }
}

// Token verification function
export async function verifyEmailToken(token: string, email: string, tokenType: string) {
  try {
    console.log(`🔍 Verifying ${tokenType} token for: ${email}`)

    // First, find the user by email
    const usersRef = collection(db, "users")
    const q = query(usersRef, where("email", "==", email))
    const querySnapshot = await getDocs(q)

    if (querySnapshot.empty) {
      console.error("❌ User not found with email:", email)
      return { success: false, message: "User not found. Please check your email address." }
    }

    const userDoc = querySnapshot.docs[0]
    const userId = userDoc.id

    // Get the tokens collection for this user
    const tokensRef = collection(db, "emailTokens")
    const tokenQuery = query(
      tokensRef,
      where("userId", "==", userId),
      where("token", "==", token),
      where("type", "==", tokenType),
      where("used", "==", false),
    )

    const tokenSnapshot = await getDocs(tokenQuery)

    if (tokenSnapshot.empty) {
      console.error("❌ Token not found or already used")
      return { success: false, message: "Invalid or expired token. Please request a new one." }
    }

    const tokenDoc = tokenSnapshot.docs[0]
    const tokenData = tokenDoc.data()

    // Check if token is expired
    const now = Date.now()
    const expiresAt = tokenData.expiresAt?.toMillis() || 0

    if (now > expiresAt) {
      console.error("❌ Token expired at:", new Date(expiresAt).toISOString())
      return { success: false, message: "Token has expired. Please request a new one." }
    }

    // Mark token as used
    await updateDoc(doc(db, "emailTokens", tokenDoc.id), {
      used: true,
      usedAt: serverTimestamp(),
    })

    console.log("✅ Token verified successfully for user:", userId)
    return { success: true, userId, message: "Token verified successfully" }
  } catch (error: any) {
    console.error("❌ Error verifying token:", error)
    return { success: false, message: "Failed to verify token. Please try again." }
  }
}

/**
 * Verify email token
 */
/*
export const verifyEmailToken = async (
  token: string,
  email: string,
  type: "password_reset" | "email_verification" | "email_change" | "account_activation",
): Promise<{ success: boolean; message: string; userId?: string; tokenId?: string }> => {
  try {
    console.log(`🔍 Verifying ${type} token for:`, email)

    const tokensRef = collection(db, "email_tokens")
    const q = query(tokensRef, where("token", "==", token), where("type", "==", type), limit(10))
    const querySnapshot = await getDocs(q)

    if (querySnapshot.empty) {
      return {
        success: false,
        message: "Invalid or expired link. Please request a new one.",
      }
    }

    let tokenDoc = null
    let tokenData = null

    for (const doc of querySnapshot.docs) {
      const data = doc.data() as EmailToken
      if (data.email === email && !data.used) {
        tokenDoc = doc
        tokenData = data
        break
      }
    }

    if (!tokenDoc || !tokenData) {
      return {
        success: false,
        message: "Invalid or expired link. Please request a new one.",
      }
    }

    // Check if token is expired
    const now = new Date()
    const expiresAt = tokenData.expiresAt instanceof Date ? tokenData.expiresAt : tokenData.expiresAt.toDate()

    if (now > expiresAt) {
      await deleteDoc(tokenDoc.ref)
      return {
        success: false,
        message: "Link has expired. Please request a new one.",
      }
    }

    // Mark token as used
    await updateDoc(tokenDoc.ref, {
      used: true,
      usedAt: new Date(),
    })

    return {
      success: true,
      message: "Token verified successfully",
      userId: tokenData.userId,
      tokenId: tokenDoc.id,
    }
  } catch (error) {
    console.error(`❌ Error verifying ${type} token:`, error)
    return {
      success: false,
      message: "Failed to verify token. Please try again.",
    }
  }
}
*/

/**
 * Create OTP email template
 */
export const createOTPEmailTemplate = (otp: string, email: string): EmailTemplate => {
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Your Zamzam Invest Login Code</title>
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { 
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); 
          color: white; 
          padding: 30px; 
          text-align: center; 
          border-radius: 10px 10px 0 0; 
        }
        .content { 
          background: #f9f9f9; 
          padding: 30px; 
          border-radius: 0 0 10px 10px; 
          text-align: center; 
        }
        .otp-code { 
          font-size: 36px; 
          font-weight: bold; 
          color: #667eea; 
          background: white; 
          padding: 20px; 
          border-radius: 10px; 
          margin: 20px 0; 
          letter-spacing: 8px; 
          border: 2px dashed #667eea; 
        }
        .warning { 
          background: #fff3cd; 
          border: 1px solid #ffeaa7; 
          padding: 15px; 
          border-radius: 5px; 
          margin: 20px 0; 
        }
        .footer { 
          text-align: center; 
          margin-top: 30px; 
          color: #666; 
          font-size: 14px; 
        }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>🔐 Your Zamzam Invest Login Code</h1>
        </div>
        <div class="content">
          <h2>Secure Login Verification</h2>
          <p>Someone is trying to sign in to your Zamzam Invest account. If this was you, please use the verification code below:</p>
          
          <div class="otp-code">${otp}</div>
          
          <p>Enter this 6-digit code on the login page to complete your sign-in.</p>
          
          <div class="warning">
            <strong>⚠️ Security Notice:</strong>
            <ul style="text-align: left; margin: 10px 0;">
              <li>This code expires in 10 minutes</li>
              <li>Never share this code with anyone</li>
              <li>Zamzam Invest will never ask for this code via phone or email</li>
            </ul>
          </div>
          
          <p>If you didn't try to sign in, please ignore this email and consider changing your password.</p>
        </div>
        <div class="footer">
          <p>This is an automated security message from Zamzam Invest.</p>
          <p>© 2024 Zamzam Invest. All rights reserved.</p>
        </div>
      </div>
    </body>
    </html>
  `

  const text = `
    Your Zamzam Invest Login Verification Code
    
    Someone is trying to sign in to your Zamzam Invest account. If this was you, please use the verification code below:
    
    Verification Code: ${otp}
    
    Enter this 6-digit code on the login page to complete your sign-in.
    
    Security Notice:
    - This code expires in 10 minutes
    - Never share this code with anyone
    - Zamzam Invest will never ask for this code via phone or email
    
    If you didn't try to sign in, please ignore this email and consider changing your password.
    
    This is an automated security message from Zamzam Invest.
    © 2024 Zamzam Invest. All rights reserved.
  `

  return {
    to: email,
    subject: "🔐 Your Zamzam Invest Login Code - Expires in 10 minutes",
    html,
    text,
    type: "otp",
  }
}

/**
 * Send OTP email (client-side safe)
 */
export const sendOTPEmail = async (email: string, otp: string): Promise<void> => {
  try {
    console.log(`🚀 Initiating OTP email send to: ${email}`)
    const emailTemplate = createOTPEmailTemplate(otp, email)

    // Use API route for client-side calls
    if (typeof window !== "undefined") {
      await sendEmailViaAPI(emailTemplate)
    } else {
      // Use direct Resend for server-side calls
      await sendEmailViaResend(emailTemplate)
    }

    console.log(`✅ OTP email process completed for: ${email}`)
  } catch (error) {
    console.error("❌ Error in OTP email send process:", error)
    throw error
  }
}

/**
 * Clean up expired tokens
 */
export const cleanupExpiredTokens = async (): Promise<number> => {
  try {
    const tokensRef = collection(db, "email_tokens")
    const now = new Date()

    const q = query(tokensRef, limit(100))
    const querySnapshot = await getDocs(q)

    let deletedCount = 0
    const deletePromises = querySnapshot.docs
      .filter((doc) => {
        const data = doc.data()
        const expiresAt = data.expiresAt instanceof Date ? data.expiresAt : data.expiresAt.toDate()
        return expiresAt < now
      })
      .map(async (doc) => {
        await deleteDoc(doc.ref)
        deletedCount++
      })

    await Promise.all(deletePromises)

    console.log(`🧹 Cleaned up ${deletedCount} expired email tokens`)
    return deletedCount
  } catch (error) {
    console.error("❌ Error cleaning up expired tokens:", error)
    return 0
  }
}

/**
 * Send account verification email
 */
export const sendAccountVerificationEmail = async (
  userId: string,
  email: string,
  metadata?: { ipAddress?: string; userAgent?: string },
): Promise<void> => {
  try {
    console.log(`📧 Sending account verification email to: ${email}`)

    // Create verification token
    const token = await createEmailToken(userId, email, "account_activation", 24, metadata)

    // Create verification link
    const verificationLink = `${process.env.NEXT_PUBLIC_VERCEL_URL || "https://zamzaminvest.com"}/activate-account?token=${token}&email=${encodeURIComponent(email)}`

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Activate Your Zamzam Invest Account</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { 
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); 
            color: white; 
            padding: 30px; 
            text-align: center; 
            border-radius: 10px 10px 0 0; 
          }
          .content { 
            background: #f9f9f9; 
            padding: 30px; 
            border-radius: 0 0 10px 10px; 
            text-align: center; 
          }
          .button { 
            display: inline-block; 
            background: #667eea; 
            color: white; 
            padding: 15px 30px; 
            text-decoration: none; 
            border-radius: 5px; 
            margin: 20px 0; 
            font-weight: bold; 
          }
          .footer { 
            text-align: center; 
            margin-top: 30px; 
            color: #666; 
            font-size: 14px; 
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>🎉 Welcome to Zamzam Invest!</h1>
          </div>
          <div class="content">
            <h2>Activate Your Account</h2>
            <p>Thank you for registering with Zamzam Invest. To complete your registration and start earning, please activate your account by clicking the button below:</p>
            
            <a href="${verificationLink}" class="button">Activate My Account</a>
            
            <p>If the button doesn't work, you can copy and paste this link into your browser:</p>
            <p style="word-break: break-all; color: #667eea;">${verificationLink}</p>
            
            <p><strong>This link will expire in 24 hours.</strong></p>
            
            <p>If you didn't create an account with Zamzam Invest, please ignore this email.</p>
          </div>
          <div class="footer">
            <p>© 2024 Zamzam Invest. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `

    const text = `
      Welcome to Zamzam Invest!
      
      Thank you for registering with Zamzam Invest. To complete your registration and start earning, please activate your account by visiting this link:
      
      ${verificationLink}
      
      This link will expire in 24 hours.
      
      If you didn't create an account with Zamzam Invest, please ignore this email.
      
      © 2024 Zamzam Invest. All rights reserved.
    `

    const emailTemplate: EmailTemplate = {
      to: email,
      subject: "🎉 Activate Your Zamzam Invest Account",
      html,
      text,
      type: "account_verification",
    }

    // Use API route for client-side calls
    if (typeof window !== "undefined") {
      await sendEmailViaAPI(emailTemplate)
    } else {
      // Use direct Resend for server-side calls
      await sendEmailViaResend(emailTemplate)
    }

    console.log(`✅ Account verification email sent to: ${email}`)
  } catch (error) {
    console.error("❌ Error sending account verification email:", error)
    throw error
  }
}

/**
 * Send password reset email
 */
export const sendPasswordResetEmail = async (
  userId: string,
  email: string,
  metadata?: { ipAddress?: string; userAgent?: string },
): Promise<void> => {
  try {
    console.log(`📧 Sending password reset email to: ${email}`)

    // Create reset token
    const token = await createEmailToken(userId, email, "password_reset", 1, metadata) // 1 hour expiry

    // Create reset link
    const resetLink = `${process.env.NEXT_PUBLIC_VERCEL_URL || "https://zamzaminvest.com"}/auth/reset-password?token=${token}&email=${encodeURIComponent(email)}`

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Reset Your Zamzam Invest Password</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { 
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); 
            color: white; 
            padding: 30px; 
            text-align: center; 
            border-radius: 10px 10px 0 0; 
          }
          .content { 
            background: #f9f9f9; 
            padding: 30px; 
            border-radius: 0 0 10px 10px; 
            text-align: center; 
          }
          .button { 
            display: inline-block; 
            background: #667eea; 
            color: white; 
            padding: 15px 30px; 
            text-decoration: none; 
            border-radius: 5px; 
            margin: 20px 0; 
            font-weight: bold; 
          }
          .warning { 
            background: #fff3cd; 
            border: 1px solid #ffeaa7; 
            padding: 15px; 
            border-radius: 5px; 
            margin: 20px 0; 
          }
          .footer { 
            text-align: center; 
            margin-top: 30px; 
            color: #666; 
            font-size: 14px; 
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>🔒 Reset Your Password</h1>
          </div>
          <div class="content">
            <h2>Password Reset Request</h2>
            <p>We received a request to reset your Zamzam Invest account password. Click the button below to create a new password:</p>
            
            <a href="${resetLink}" class="button">Reset My Password</a>
            
            <p>If the button doesn't work, you can copy and paste this link into your browser:</p>
            <p style="word-break: break-all; color: #667eea;">${resetLink}</p>
            
            <div class="warning">
              <strong>⚠️ Security Notice:</strong>
              <ul style="text-align: left; margin: 10px 0;">
                <li>This link will expire in 1 hour</li>
                <li>If you didn't request this reset, please ignore this email</li>
                <li>Your password will remain unchanged until you create a new one</li>
              </ul>
            </div>
          </div>
          <div class="footer">
            <p>© 2024 Zamzam Invest. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `

    const text = `
      Reset Your Zamzam Invest Password
      
      We received a request to reset your Zamzam Invest account password. Visit this link to create a new password:
      
      ${resetLink}
      
      Security Notice:
      - This link will expire in 1 hour
      - If you didn't request this reset, please ignore this email
      - Your password will remain unchanged until you create a new one
      
      © 2024 Zamzam Invest. All rights reserved.
    `

    const emailTemplate: EmailTemplate = {
      to: email,
      subject: "🔒 Reset Your Zamzam Invest Password",
      html,
      text,
      type: "password_reset",
    }

    // Use API route for client-side calls
    if (typeof window !== "undefined") {
      await sendEmailViaAPI(emailTemplate)
    } else {
      // Use direct Resend for server-side calls
      await sendEmailViaResend(emailTemplate)
    }

    console.log(`✅ Password reset email sent to: ${email}`)
  } catch (error) {
    console.error("❌ Error sending password reset email:", error)
    throw error
  }
}

/**
 * Send email change verification
 */
export const sendEmailChangeVerification = async (
  userId: string,
  newEmail: string,
  oldEmail: string,
  metadata?: { ipAddress?: string; userAgent?: string },
): Promise<void> => {
  try {
    console.log(`📧 Sending email change verification to: ${newEmail}`)

    // Create verification token
    const token = await createEmailToken(userId, newEmail, "email_change", 24, metadata)

    // Create verification link
    const verificationLink = `${process.env.NEXT_PUBLIC_VERCEL_URL || "https://zamzaminvest.com"}/settings?verify_email=${token}&email=${encodeURIComponent(newEmail)}`

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Verify Your New Email Address</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { 
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); 
            color: white; 
            padding: 30px; 
            text-align: center; 
            border-radius: 10px 10px 0 0; 
          }
          .content { 
            background: #f9f9f9; 
            padding: 30px; 
            border-radius: 0 0 10px 10px; 
            text-align: center; 
          }
          .button { 
            display: inline-block; 
            background: #667eea; 
            color: white; 
            padding: 15px 30px; 
            text-decoration: none; 
            border-radius: 5px; 
            margin: 20px 0; 
            font-weight: bold; 
          }
          .footer { 
            text-align: center; 
            margin-top: 30px; 
            color: #666; 
            font-size: 14px; 
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>📧 Verify Your New Email</h1>
          </div>
          <div class="content">
            <h2>Email Change Verification</h2>
            <p>You requested to change your Zamzam Invest account email from <strong>${oldEmail}</strong> to <strong>${newEmail}</strong>.</p>
            
            <p>To complete this change, please verify your new email address by clicking the button below:</p>
            
            <a href="${verificationLink}" class="button">Verify New Email</a>
            
            <p>If the button doesn't work, you can copy and paste this link into your browser:</p>
            <p style="word-break: break-all; color: #667eea;">${verificationLink}</p>
            
            <p><strong>This link will expire in 24 hours.</strong></p>
            
            <p>If you didn't request this email change, please contact our support team immediately.</p>
          </div>
          <div class="footer">
            <p>© 2024 Zamzam Invest. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `

    const text = `
      Verify Your New Email Address
      
      You requested to change your Zamzam Invest account email from ${oldEmail} to ${newEmail}.
      
      To complete this change, please verify your new email address by visiting this link:
      
      ${verificationLink}
      
      This link will expire in 24 hours.
      
      If you didn't request this email change, please contact our support team immediately.
      
      © 2024 Zamzam Invest. All rights reserved.
    `

    const emailTemplate: EmailTemplate = {
      to: newEmail,
      subject: "📧 Verify Your New Email Address",
      html,
      text,
      type: "email_change",
    }

    // Use API route for client-side calls
    if (typeof window !== "undefined") {
      await sendEmailViaAPI(emailTemplate)
    } else {
      // Use direct Resend for server-side calls
      await sendEmailViaResend(emailTemplate)
    }

    console.log(`✅ Email change verification sent to: ${newEmail}`)
  } catch (error) {
    console.error("❌ Error sending email change verification:", error)
    throw error
  }
}
