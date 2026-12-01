import { permanentRedirect } from "next/navigation"

/**
 * Canonical login lives at /login. This route only redirects there so old
 * links and the auth flow keep working.
 */
export default function AuthLoginRedirectPage() {
  permanentRedirect("/login")
}
