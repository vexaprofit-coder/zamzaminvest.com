import { cn } from "@/lib/utils"

/**
 * Zamzam Invest logo — original mark, not copied from the old brand.
 * Simple gold "Z" in a dark rounded square + "Zamzam Invest" wordmark.
 * TODO: replace with the real Zamzam logo file (public/zamzam-logo.png)
 * once Zamzam supplies it; this component is the placeholder identity.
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

  const zSizeClasses = {
    sm: "text-xl",
    md: "text-3xl",
    lg: "text-4xl",
    xl: "text-5xl",
  }

  return (
    <div className={cn("flex items-center space-x-3", className)}>
      {/* Gold "Z" mark */}
      <div
        className={cn(
          sizeClasses[size],
          "relative flex flex-shrink-0 items-center justify-center rounded-2xl bg-[#052E28] shadow-lg ring-1 ring-[#C9A227]/40",
        )}
        aria-label="Zamzam Invest logo"
        role="img"
      >
        <span className={cn("font-bold leading-none text-[#E8C15A]", zSizeClasses[size])}>Z</span>
      </div>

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
