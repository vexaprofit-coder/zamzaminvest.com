import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Define protected routes that require authentication
  const protectedRoutes = [
    "/dashboard",
    "/packages",
    "/tasks",
    "/wallet",
    "/deposits",
    "/withdrawals",
    "/referrals",
    "/settings",
    "/notifications",
    "/dailytasks",
  ]

  // Define admin routes
  const adminRoutes = ["/admin"]

  // Define auth routes that should redirect to /login
  const authRoutes = ["/auth/login"]

  // Check if the current path is an auth route that should redirect
  const isAuthRoute = authRoutes.some((route) => pathname.startsWith(route))

  // Redirect /auth/login to /login
  if (isAuthRoute) {
    return NextResponse.redirect(new URL("/login", request.url))
  }

  // Check if the current path is a protected route
  const isProtectedRoute = protectedRoutes.some((route) => pathname.startsWith(route))
  const isAdminRoute = adminRoutes.some((route) => pathname.startsWith(route))

  // For protected routes, let the client-side AuthGuard handle authentication
  // This middleware just ensures proper routing structure
  if (isProtectedRoute || isAdminRoute) {
    // Add a header to indicate this is a protected route
    const response = NextResponse.next()
    response.headers.set("x-protected-route", "true")
    response.headers.set("x-domain", request.nextUrl.hostname)
    return response
  }

  // Add domain header for all requests
  const response = NextResponse.next()
  response.headers.set("x-domain", request.nextUrl.hostname)

  return response
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|manifest.json).*)"],
}
