"use client"

import { useAuth } from "@/contexts/auth-context"

export const useUser = () => {
  const { user } = useAuth()
  return { user }
}

export { useAuth }
