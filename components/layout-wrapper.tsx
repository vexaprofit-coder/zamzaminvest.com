"use client"

import type React from "react"

import { usePathname } from "next/navigation"
import { Navbar } from "./navbar"
import { Footer } from "./footer"

interface LayoutWrapperProps {
  children: React.ReactNode
}

export function LayoutWrapper({ children }: LayoutWrapperProps) {
  const pathname = usePathname()
  const isHomePage = pathname === "/"

  return (
    <>
      <Navbar />
      <main className="min-h-screen">{children}</main>
      {isHomePage && <Footer />}
    </>
  )
}
