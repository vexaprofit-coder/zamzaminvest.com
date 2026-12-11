import { NextResponse, type NextRequest } from "next/server"
import { PUBLIC_INDEX_PATHS } from "@/lib/seo"

const indexable = new Set<string>(PUBLIC_INDEX_PATHS)
const STATIC_FILE = /\.(?:png|jpe?g|gif|svg|webp|ico|css|js|woff2?|txt|xml|json|html)$/i
const PROTECTED_ROUTES = [
  "/dashboard",
  "/packages",
  "/wallet",
  "/deposits",
  "/withdrawals",
  "/referrals",
  "/settings",
  "/notifications",
]

export function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname.replace(/\/$/, "") || "/"
  if (pathname === "/auth/login") {
    return NextResponse.redirect(new URL("/login", request.url))
  }

  const response = NextResponse.next()
  const isStaticFile = STATIC_FILE.test(pathname)
  if (!isStaticFile && !indexable.has(pathname)) {
    response.headers.set("X-Robots-Tag", "noindex, follow")
  }
  if (
    PROTECTED_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`)) ||
    pathname === "/admin" ||
    pathname.startsWith("/admin/")
  ) {
    response.headers.set("x-protected-route", "true")
  }
  response.headers.set("x-domain", request.nextUrl.hostname)
  return response
}

export const config = {
  // Do not exclude every dotted path: account/admin IDs may contain dots and
  // must still receive the noindex header. Static files are handled above.
  matcher: ["/((?!api/|_next/).*)"],
}
