"use client"

import type React from "react"
import { useEffect, useRef } from "react"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

interface OtpSingleInputProps {
  length?: number
  onComplete: (otp: string) => void
  disabled?: boolean
  className?: string
  autoFocus?: boolean
  id?: string
  /** Controlled value (digits only). */
  value: string
  onChange: (value: string) => void
}

/**
 * Single-field OTP input for the USER login only (owner request 2026-12-13):
 * one large box the user can type or paste into, instead of 6 small boxes.
 * The admin PIN screens keep the boxed components/otp-input.tsx unchanged.
 *
 * Auto-submit: onComplete fires from the change/paste handlers when the
 * value reaches `length` digits — never from a prop change, so email-link
 * autofill (parent sets the value + verifies itself) cannot double-submit.
 */
export function OtpSingleInput({
  length = 6,
  onComplete,
  disabled = false,
  className,
  autoFocus = true,
  id,
  value,
  onChange,
}: OtpSingleInputProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus()
  }, [autoFocus])

  const applyValue = (raw: string) => {
    const digits = raw.replace(/\D/g, "").slice(0, length)
    onChange(digits)
    if (digits.length === length) onComplete(digits)
  }

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault()
    const text = e.clipboardData.getData("text/plain")
    // Prefer the first standalone 6-digit sequence (the code itself, even if
    // the clipboard carries surrounding text); fall back to all digits found.
    const match = text.match(new RegExp(`\\d{${length}}`))
    applyValue(match ? match[0] : text)
  }

  return (
    <Input
      ref={inputRef}
      id={id}
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      autoComplete="one-time-code"
      maxLength={length}
      dir="ltr"
      value={value}
      onChange={(e) => applyValue(e.target.value)}
      onPaste={handlePaste}
      disabled={disabled}
      placeholder={"•".repeat(length)}
      aria-label="One-time code"
      className={cn(
        "h-14 text-center text-2xl font-semibold tracking-[0.5em]",
        "border-2 rounded-lg",
        "focus:border-primary focus:ring-2 focus:ring-primary/20",
        "disabled:opacity-50 disabled:cursor-not-allowed",
        value ? "border-primary" : "border-muted-foreground/20",
        className,
      )}
      // letter-spacing adds space after the last digit too; indent by the
      // same amount so the code stays visually centered.
      style={{ textIndent: "0.5em" }}
    />
  )
}
