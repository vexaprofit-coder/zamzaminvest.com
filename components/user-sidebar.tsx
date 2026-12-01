"use client"

import { LayoutDashboard, Settings, User, Users } from "lucide-react"
import Link from "next/link"
import { ZamzamLogo } from "@/components/zamzam-logo"

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
} from "@/components/ui/sidebar"
import { useSession } from "next-auth/react"

export function UserSidebar() {
  const { data: session } = useSession()

  const isAdmin = () => {
    const sessionUser = session?.user as { role?: string; email?: string } | undefined
    return sessionUser?.role === "admin" || sessionUser?.email === "admin@example.com"
  }

  return (
    <Sidebar>
      <SidebarContent>
        <SidebarHeader className="px-4 py-3">
          <ZamzamLogo size="sm" showText={true} variant="colored" />
        </SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild>
              <Link href="/" className="flex items-center gap-2">
                <LayoutDashboard className="h-4 w-4" />
                Dashboard
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton asChild>
              <Link href="/settings" className="flex items-center gap-2">
                <User className="h-4 w-4" />
                Profile
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>

          {isAdmin() && (
            <>
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <Link href="/admin/users" className="flex items-center gap-2">
                    <Users className="h-4 w-4" />
                    Users
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </>
          )}
        </SidebarMenu>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenuItem>
          <SidebarMenuButton asChild>
            <Link href="/settings" className="flex items-center gap-2">
              <Settings className="h-4 w-4" />
              Settings
            </Link>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarFooter>
    </Sidebar>
  )
}
