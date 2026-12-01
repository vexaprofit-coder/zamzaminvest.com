import { NextResponse } from "next/server"

export async function GET() {
  try {
    const apiKey = process.env.RESEND_API_KEY
    const fromEmail = process.env.SMTP_FROM_EMAIL || "noreply@zamzaminvest.com"

    if (!apiKey) {
      return NextResponse.json({
        success: false,
        error: "RESEND_API_KEY not found",
      })
    }

    // Check domain configuration
    const domainInfo = {
      configuredDomain: fromEmail,
      apiKeyPrefix: apiKey.substring(0, 10) + "...",
      vercelEnv: process.env.NEXT_PUBLIC_VERCEL_ENV || "development",
    }

    return NextResponse.json({
      success: true,
      message: "Domain configuration checked",
      domain: domainInfo,
      recommendation: fromEmail.includes("zamzaminvest.com")
        ? "Using your custom domain - should work if verified with Resend"
        : "Using default domain - should work reliably",
    })
  } catch (error: any) {
    return NextResponse.json({
      success: false,
      error: error.message,
    })
  }
}
