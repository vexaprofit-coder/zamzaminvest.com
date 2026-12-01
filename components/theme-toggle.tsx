"use client"

import { useTheme } from "next-themes"
import { Moon, Sun } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useEffect, useState } from "react"

export function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  // Avoid hydration mismatch
  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) {
    return (
      <Button variant="ghost" size="icon" className="w-9 h-9 rounded-full border border-border bg-card/70">
        <div className="w-5 h-5" />
      </Button>
    )
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
      className="w-9 h-9 relative rounded-full border border-border bg-card/70 text-foreground hover:bg-accent"
      aria-label="Toggle theme"
    >
      <Sun className="h-5 w-5 absolute theme-toggle-icon theme-toggle-sun" />
      <Moon className="h-5 w-5 absolute theme-toggle-icon theme-toggle-moon" />
      <span className="sr-only">Toggle theme</span>
    </Button>
  )
}
