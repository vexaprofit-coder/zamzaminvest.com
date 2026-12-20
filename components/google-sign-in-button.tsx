"use client"

import { Loader2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useZamzamLanguage } from "@/components/zamzam-language-provider"

/** Official multi-colour Google "G". */
const GoogleLogo = () => (
  <svg viewBox="0 0 48 48" className="h-5 w-5 shrink-0" aria-hidden="true">
    <path
      fill="#FFC107"
      d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"
    />
    <path
      fill="#FF3D00"
      d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
    />
    <path
      fill="#4CAF50"
      d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"
    />
    <path
      fill="#1976D2"
      d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"
    />
  </svg>
)

/**
 * "Continue with Google" + "or" divider, shared by /login and /register.
 * Google sign-in creates the account on first use (email pre-verified,
 * no verification mail, no OTP — see loginWithGoogle in lib/auth.ts).
 */
export function GoogleSignInButton({
  onClick,
  loading,
  disabled,
}: {
  onClick: () => void
  loading: boolean
  disabled?: boolean
}) {
  const { t } = useZamzamLanguage()
  return (
    <div className="space-y-5">
      <Button
        type="button"
        variant="outline"
        onClick={onClick}
        disabled={loading || disabled}
        className="h-14 w-full border-2 border-border bg-background text-base font-semibold text-foreground shadow-sm hover:bg-muted/60"
      >
        {loading ? <Loader2 className="me-2 h-5 w-5 animate-spin" /> : <span className="me-2"><GoogleLogo /></span>}
        {loading ? t.auth.googleSigningIn : t.auth.continueWithGoogle}
      </Button>
      <div className="flex items-center gap-3" aria-hidden="true">
        <span className="h-px flex-1 bg-border" />
        <span className="text-xs uppercase tracking-wide text-muted-foreground">{t.auth.orDivider}</span>
        <span className="h-px flex-1 bg-border" />
      </div>
    </div>
  )
}
