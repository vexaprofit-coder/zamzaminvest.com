import Image from "next/image"

import { cn } from "@/lib/utils"

/**
 * Zamzam Invest logo — the real mark: golden Z with flowing water on top
 * and rising steps, inside a gold ring on deep green (public/zamzam-logo.webp).
 * The mark is an inscribed circle, so it is shown as a round badge.
 * Wordmark: "ZAMZAM INVEST" with the gold INVEST, plus the tagline.
 */

interface ZamzamLogoProps {
  size?: "sm" | "md" | "lg" | "xl"
  showText?: boolean
  className?: string
  textClassName?: string
  variant?: "light" | "dark" | "colored"
}

export function ZamzamLogo({
  size = "md",
  showText = true,
  className,
  textClassName,
  variant = "colored",
}: ZamzamLogoProps) {
  const sizeClasses = {
    sm: "h-10 w-10",
    md: "h-16 w-16",
    lg: "h-20 w-20",
    xl: "h-24 w-24",
  }

  const pixelSize = {
    sm: 40,
    md: 64,
    lg: 80,
    xl: 96,
  }

  const textSizeClasses = {
    sm: "text-base",
    md: "text-2xl",
    lg: "text-3xl",
    xl: "text-4xl",
  }

  const textColorClasses = {
    light: "text-white",
    dark: "text-slate-900",
    colored: "text-foreground",
  }

  return (
    <div className={cn("flex items-center space-x-3", className)}>
      {/* Real logo mark — gold Z, water + steps, gold ring on deep green */}
      <Image
        src="/zamzam-logo.webp"
        alt="Zamzam Invest logo"
        width={pixelSize[size]}
        height={pixelSize[size]}
        className={cn(sizeClasses[size], "shrink-0 rounded-full shadow-lg ring-1 ring-[#C9A227]/40")}
        priority={size === "sm"}
      />

      {/* Wordmark */}
      {showText && (
        <div className={cn("flex flex-col", textClassName)}>
          <span className={cn("font-bold leading-tight tracking-wide", textSizeClasses[size], textColorClasses[variant])}>
            ZAMZAM <span className="text-[#C9A227]">INVEST</span>
          </span>
          {size !== "sm" && (
            <span className={cn("text-xs opacity-75 leading-tight", textColorClasses[variant])}>
              Invest once — earn daily for 60 days
            </span>
          )}
        </div>
      )}
    </div>
  )
}
