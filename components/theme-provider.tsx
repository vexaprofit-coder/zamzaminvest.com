"use client"
import { ThemeProvider as NextThemesProvider } from "next-themes"
import type { ThemeProviderProps } from "next-themes"
import type { PropsWithChildren } from "react"

export function ThemeProvider({ children, ...props }: PropsWithChildren<ThemeProviderProps>) {
  const Provider = NextThemesProvider as any
  return (
    <Provider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange {...props}>
      {children}
    </Provider>
  )
}
