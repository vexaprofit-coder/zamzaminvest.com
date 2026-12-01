"use client"

import { useAuth } from "@/contexts/auth-context"

export function LogoutLoading() {
  const { loggingOut } = useAuth()

  if (!loggingOut) return null

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center">
      <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow-xl">
        <div className="flex items-center space-x-3">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
          <span className="text-lg font-medium">Logging out...</span>
        </div>
      </div>
    </div>
  )
}
