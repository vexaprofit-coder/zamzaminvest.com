import { addDoc, collection, serverTimestamp } from "firebase/firestore"
import { db } from "./firebase"

export interface EmailTemplate {
  to: string
  subject: string
  html: string
  text: string
}

export const sendEmail = async (emailData: EmailTemplate): Promise<void> => {
  try {
    // Try to send immediately via Resend if API key is available
    if (process.env.RESEND_API_KEY && typeof window === "undefined") {
      try {
        const response = await fetch("/api/send-email", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(emailData),
        })

        if (response.ok) {
          console.log("Email sent immediately via Resend for:", emailData.to)
          return
        } else {
          console.log("Immediate send failed, falling back to queue")
        }
      } catch (immediateError) {
        console.log("Immediate send error, falling back to queue:", immediateError)
      }
    }

    // Fallback: Add email to Firestore queue for processing
    await addDoc(collection(db, "mail"), {
      ...emailData,
      createdAt: serverTimestamp(),
      status: "pending",
      delivery: {
        startTime: serverTimestamp(),
        state: "PENDING",
        attempts: 0,
      },
    })
    console.log("Email queued successfully for:", emailData.to)
  } catch (error) {
    console.error("Error sending/queuing email:", error)
    throw new Error("Failed to send email")
  }
}

export const createActivationEmail = (token: string, email: string, type = "email_verification") => {
  const baseUrl = process.env.NEXT_PUBLIC_VERCEL_URL
    ? `https://${process.env.NEXT_PUBLIC_VERCEL_URL}`
    : "https://zamzaminvest.com"

  const activationUrl = `${baseUrl}/activate-account?token=${token}&email=${encodeURIComponent(email)}`

  let subject = "Verify your email address"
  let heading = "Email Verification"
  let message = "Please verify your email address to activate your account."

  if (type === "account_activation") {
    subject = "Activate your account"
    heading = "Account Activation"
    message = "Please activate your account to start using our services."
  } else if (type === "email_change") {
    subject = "Confirm your new email address"
    heading = "Email Change Confirmation"
    message = "Please confirm your new email address."
  }

  return {
    to: email,
    subject,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2>${heading}</h2>
        <p>${message}</p>
        <p>Click the button below to verify your email address:</p>
        <a href="${activationUrl}" style="display: inline-block; background-color: #4CAF50; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; margin: 20px 0;">
          Verify Email
        </a>
        <p>Or copy and paste this link in your browser:</p>
        <p>${activationUrl}</p>
        <p>This link will expire in 24 hours.</p>
        <p>If you did not create an account, please ignore this email.</p>
      </div>
    `,
    text: `${heading}\n\n${message}\n\nPlease visit ${activationUrl} to verify your email. This link will expire in 24 hours. If you did not create an account, please ignore this email.`,
  }
}

export const createOTPEmail = (otp: string, email: string): EmailTemplate => {
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Your Zamzam Invest Login Code</title>
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
        .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; text-align: center; }
        .otp-code { font-size: 36px; font-weight: bold; color: #667eea; background: white; padding: 20px; border-radius: 10px; margin: 20px 0; letter-spacing: 8px; border: 2px dashed #667eea; }
        .warning { background: #fff3cd; border: 1px solid #ffeaa7; padding: 15px; border-radius: 5px; margin: 20px 0; }
        .footer { text-align: center; margin-top: 30px; color: #666; font-size: 14px; }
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
          <p>© Zamzam Invest. All rights reserved.</p>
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
    © Zamzam Invest. All rights reserved.
  `

  return {
    to: email,
    subject: "🔐 Your Zamzam Invest Login Code - Expires in 10 minutes",
    html,
    text,
  }
}

export const createEmailChangeConfirmationEmail = (oldEmail: string, newEmail: string): EmailTemplate => {
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Email Address Changed - Zamzam Invest</title>
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
        .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
        .footer { text-align: center; margin-top: 30px; color: #666; font-size: 14px; }
        .security-notice { background: #fff3cd; border: 1px solid #ffeaa7; padding: 15px; border-radius: 5px; margin: 20px 0; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>📧 Email Address Changed</h1>
        </div>
        <div class="content">
          <h2>Your email address has been successfully updated</h2>
          <p>This is to confirm that your Zamzam Invest account email address has been changed.</p>
          
          <div style="background: #e3f2fd; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <p><strong>Previous Email:</strong> ${oldEmail}</p>
            <p><strong>New Email:</strong> ${newEmail}</p>
            <p><strong>Changed On:</strong> ${new Date().toLocaleString()}</p>
          </div>
          
          <div class="security-notice">
            <strong>⚠️ Security Notice:</strong>
            <p>If you did not make this change, please contact Zamzam Invest support immediately (support email to be confirmed)</p>
          </div>
        </div>
        <div class="footer">
          <p>© Zamzam Invest. All rights reserved.</p>
        </div>
      </div>
    </body>
    </html>
  `

  return {
    to: oldEmail,
    subject: "📧 Email Address Changed - Zamzam Invest Security Notice",
    html,
    text: `Your Zamzam Invest email address has been changed from ${oldEmail} to ${newEmail}. If you did not make this change, please contact support immediately.`,
  }
}
