"use client"

import type React from "react"
import { useState, useRef, useEffect } from "react"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

interface OtpInputProps {
  length?: number
  onComplete: (otp: string) => void
  disabled?: boolean
  className?: string
  autoFocus?: boolean
  /** Controlled value (digits only). When provided, the boxes follow it —
   *  used by the login page for paste-from-clipboard and email-link autofill. */
  value?: string
  onChange?: (value: string) => void
}

export function OtpInput({ length = 6, onComplete, disabled = false, className, autoFocus = true, value, onChange }: OtpInputProps) {
  const [otp, setOtp] = useState<string[]>(new Array(length).fill(""))
  const inputRefs = useRef<(HTMLInputElement | null)[]>([])

  // Controlled mode: mirror the parent value into the boxes.
  useEffect(() => {
    if (value === undefined) return
    const digits = value.replace(/\D/g, "").slice(0, length).split("")
    const next = Array.from({ length }, (_, i) => digits[i] ?? "")
    setOtp((prev) => (prev.join("") === next.join("") ? prev : next))
  }, [value, length])

  const emit = (next: string[]) => {
    setOtp(next)
    onChange?.(next.join(""))
  }

  useEffect(() => {
    if (autoFocus && inputRefs.current[0]) {
      inputRefs.current[0].focus()
    }
  }, [autoFocus])

  const handleChange = (element: HTMLInputElement, index: number) => {
    if (isNaN(Number(element.value))) return false

    emit([...otp.map((d, idx) => (idx === index ? element.value : d))])

    // Focus next input
    if (element.value !== "" && index < length - 1) {
      inputRefs.current[index + 1]?.focus()
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, index: number) => {
    if (e.key === "Backspace") {
      if (otp[index] === "" && index > 0) {
        // If current input is empty and backspace is pressed, focus previous input
        inputRefs.current[index - 1]?.focus()
      } else {
        // Clear current input
        emit([...otp.map((d, idx) => (idx === index ? "" : d))])
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      inputRefs.current[index - 1]?.focus()
    } else if (e.key === "ArrowRight" && index < length - 1) {
      inputRefs.current[index + 1]?.focus()
    }
  }

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault()
    const pasteData = e.clipboardData.getData("text/plain")
    // Pasting 6 digits fills all boxes at once (also tolerates spaces/dashes).
    const pasteArray = pasteData.replace(/\D/g, "").slice(0, length).split("")

    if (pasteArray.length > 0 && pasteArray.every((char) => !isNaN(Number(char)))) {
      const newOtp = [...otp]
      pasteArray.forEach((char, index) => {
        if (index < length) {
          newOtp[index] = char
        }
      })
      emit(newOtp)

      // Focus the next empty input or the last input
      const nextEmptyIndex = newOtp.findIndex((val) => val === "")
      const focusIndex = nextEmptyIndex !== -1 ? nextEmptyIndex : length - 1
      inputRefs.current[focusIndex]?.focus()
    }
  }

  useEffect(() => {
    const otpValue = otp.join("")
    if (otpValue.length === length) {
      onComplete(otpValue)
    }
  }, [otp, length, onComplete])

  return (
    <div className={cn("flex gap-2 justify-center", className)}>
      {otp.map((data, index) => (
        <Input
          key={index}
          ref={(el) => {
            inputRefs.current[index] = el
          }}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={1}
          value={data}
          onChange={(e) => handleChange(e.target, index)}
          onKeyDown={(e) => handleKeyDown(e, index)}
          onPaste={handlePaste}
          disabled={disabled}
          className={cn(
            "w-12 h-12 text-center text-lg font-semibold",
            "border-2 rounded-lg",
            "focus:border-primary focus:ring-2 focus:ring-primary/20",
            "disabled:opacity-50 disabled:cursor-not-allowed",
            data ? "border-primary" : "border-muted-foreground/20",
          )}
          autoComplete="one-time-code"
        />
      ))}
    </div>
  )
}
