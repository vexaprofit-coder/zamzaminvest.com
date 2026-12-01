"use client"

import { Send } from "lucide-react"

import { cn } from "@/lib/utils"

type TelegramIconProps = {
  className?: string
}

export function TelegramIcon({ className }: TelegramIconProps) {
  return <Send className={cn("rotate-[14deg]", className)} />
}
