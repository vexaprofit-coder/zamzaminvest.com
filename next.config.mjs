/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    esmExternals: true,
  },
  serverExternalPackages: ["firebase-admin"],
  webpack: (config, { isServer }) => {
    // Handle crypto polyfill
    config.resolve.fallback = {
      ...config.resolve.fallback,
      crypto: false,
    }

    // Handle undici module issues
    if (!isServer) {
      config.resolve.alias = {
        ...config.resolve.alias,
        undici: false,
      }
    }

    return config
  },
  // Force dynamic rendering for all pages to avoid prerendering issues
  output: "standalone",
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  // Custom Firebase auth domain (2026-12-20): proxy the Firebase auth
  // handler through our own domain so Google sign-in shows
  // www.zamzaminvest.com instead of vexa-a7d64.firebaseapp.com.
  // Pairs with authDomain in lib/firebase-config.ts.
  async rewrites() {
    return [
      {
        source: "/__/auth/:path*",
        destination: "https://vexa-a7d64.firebaseapp.com/__/auth/:path*",
      },
    ]
  },
  async headers() {
    return [
      {
        // Security headers (added 2026-12-04, security audit). No CSP:
        // the app uses inline scripts/styles that a strict CSP would break.
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
      {
        source: '/service-worker.js',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=0, must-revalidate',
          },
          {
            key: 'Service-Worker-Allowed',
            value: '/',
          },
        ],
      },
      {
        source: '/manifest.json',
        headers: [
          {
            key: 'Content-Type',
            value: 'application/manifest+json',
          },
        ],
      },
    ]
  },
}

export default nextConfig
