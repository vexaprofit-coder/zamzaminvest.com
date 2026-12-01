"use client"

import { useEffect } from "react"
import { blockConsoleInProduction } from "@/lib/console-blocker"

export function ConsoleInit() {
  useEffect(() => {
    blockConsoleInProduction()
  }, [])

  return null
}
