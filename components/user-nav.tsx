"use client"

import { useEffect, useState } from "react"
import { doc, onSnapshot } from "firebase/firestore"
import { getFirebaseFirestore } from "@/lib/firebase"
import { resolveAvatarSrc } from "@/lib/avatar"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useAuth } from "@/contexts/auth-context"
import { User, Settings, LogOut, CreditCard, Users } from "lucide-react"
import Link from "next/link"

export function UserNav() {
  const { user, logout, loading } = useAuth()
  // Preset avatar id lives on users/{uid} (`avatar` field) and is not part
  // of the auth-context user object, so subscribe to the doc here (2026-12-04,
  // Task F). The topbar updates live when the user picks a new avatar.
  const [avatar, setAvatar] = useState<string | null>(null)
  const uid = user?.uid || user?.id

  useEffect(() => {
    if (!uid) return
    const db = getFirebaseFirestore()
    if (!db) return
    const unsub = onSnapshot(
      doc(db, "users", uid),
      (snap) => {
        const a = snap.data()?.avatar
        setAvatar(typeof a === "string" ? a : null)
      },
      () => {},
    )
    return unsub
  }, [uid])

  // While auth is resolving, hold the avatar's place with a same-size
  // placeholder instead of rendering nothing — otherwise the top bar
  // controls jump sideways when the avatar pops in (audit item H-1).
  if (loading) {
    return <span aria-hidden="true" className="h-11 w-11 animate-pulse rounded-full bg-black/10 dark:bg-white/10" />
  }

  if (!user) return null

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="relative h-11 w-11 rounded-full p-0">
          <Avatar className="h-11 w-11">
            <AvatarImage src={resolveAvatarSrc(user.photoURL, avatar)} alt={user.displayName || user.email || ""} />
            <AvatarFallback>{user.displayName?.charAt(0) || user.email?.charAt(0) || "U"}</AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-56" align="end" forceMount>
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col space-y-1">
            <p className="text-sm font-medium leading-none">{user.displayName || "User"}</p>
            <p className="text-xs leading-none text-muted-foreground">{user.email}</p>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem asChild>
            <Link href="/dashboard" className="flex items-center">
              <User className="mr-2 h-4 w-4" />
              <span>Dashboard</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/wallet" className="flex items-center">
              <CreditCard className="mr-2 h-4 w-4" />
              <span>Wallet</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/referrals" className="flex items-center">
              <Users className="mr-2 h-4 w-4" />
              <span>Referrals</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/settings" className="flex items-center">
              <Settings className="mr-2 h-4 w-4" />
              <span>Settings</span>
            </Link>
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => logout()} className="cursor-pointer">
          <LogOut className="mr-2 h-4 w-4" />
          <span>Log out</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
