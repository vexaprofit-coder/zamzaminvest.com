"use client"

import type React from "react"

import { useEffect, useRef } from "react"

/**
 * A hook that safely handles async effects and prevents state updates after unmount
 */
export function useSafeAsyncEffect(effect: () => Promise<void | (() => void)>, deps: React.DependencyList = []) {
  const isMounted = useRef(true)

  useEffect(() => {
    isMounted.current = true

    const asyncEffect = async () => {
      try {
        const cleanup = await effect()
        return () => {
          if (cleanup && typeof cleanup === "function") {
            cleanup()
          }
        }
      } catch (error) {
        if (isMounted.current) {
          console.error("Error in async effect:", error)
        }
      }
    }

    const promise = asyncEffect()

    return () => {
      isMounted.current = false
      promise.then((cleanup) => {
        if (cleanup && typeof cleanup === "function") {
          cleanup()
        }
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return isMounted
}
