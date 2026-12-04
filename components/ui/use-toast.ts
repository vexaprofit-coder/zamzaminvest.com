"use client"

import * as React from "react"

import type { ToastActionElement, ToastProps } from "@/components/ui/toast"

const TOAST_LIMIT = 1
// Dismissed toasts unmount shortly after their close animation (~200-300ms),
// instead of lingering in state for ~17 minutes as before.
const TOAST_REMOVE_DELAY = 1000
// Default auto-dismiss for every toast. The Radix close timer alone is NOT
// reliable on mobile: it pauses on pointer/focus events and the resume event
// does not always fire on touch, so a toast could stay on screen forever
// (seen live on the Withdrawals page after submitting a request). The
// fallback timer below fires regardless of Radix's pause state.
const TOAST_AUTO_DISMISS_MS = 4500

type ToasterToast = ToastProps & {
  id: string
  title?: React.ReactNode
  description?: React.ReactNode
  action?: ToastActionElement
}

const actionTypes = {
  ADD_TOAST: "ADD_TOAST",
  UPDATE_TOAST: "UPDATE_TOAST",
  DISMISS_TOAST: "DISMISS_TOAST",
  REMOVE_TOAST: "REMOVE_TOAST",
} as const

let count = 0

function genId() {
  count = (count + 1) % Number.MAX_SAFE_INTEGER
  return count.toString()
}

type ActionType = typeof actionTypes

type Action =
  | {
      type: ActionType["ADD_TOAST"]
      toast: ToasterToast
    }
  | {
      type: ActionType["UPDATE_TOAST"]
      toast: Partial<ToasterToast>
    }
  | {
      type: ActionType["DISMISS_TOAST"]
      toastId?: ToasterToast["id"]
    }
  | {
      type: ActionType["REMOVE_TOAST"]
      toastId?: ToasterToast["id"]
    }

interface State {
  toasts: ToasterToast[]
}

const toastTimeouts = new Map<string, ReturnType<typeof setTimeout>>()

// Fallback auto-dismiss timers. Unlike Radix's own close timer (which pauses
// on pointer/focus and can get stuck on touch screens), these always fire,
// so no toast can stay on screen forever.
const toastDismissTimeouts = new Map<string, ReturnType<typeof setTimeout>>()

const clearAutoDismiss = (toastId: string) => {
  const timeout = toastDismissTimeouts.get(toastId)
  if (timeout) {
    clearTimeout(timeout)
    toastDismissTimeouts.delete(toastId)
  }
}

const scheduleAutoDismiss = (toastId: string, duration: number) => {
  // An explicit non-finite duration (e.g. Infinity) opts out of auto-dismiss;
  // 0 means "no timer" in Radix too.
  if (!Number.isFinite(duration) || duration <= 0) return
  clearAutoDismiss(toastId)
  const timeout = setTimeout(() => {
    toastDismissTimeouts.delete(toastId)
    dispatch({ type: "DISMISS_TOAST", toastId })
  }, duration)
  toastDismissTimeouts.set(toastId, timeout)
}

const addToRemoveQueue = (toastId: string) => {
  if (toastTimeouts.has(toastId)) {
    return
  }

  const timeout = setTimeout(() => {
    toastTimeouts.delete(toastId)
    dispatch({
      type: "REMOVE_TOAST",
      toastId: toastId,
    })
  }, TOAST_REMOVE_DELAY)

  toastTimeouts.set(toastId, timeout)
}

export const reducer = (state: State, action: Action): State => {
  switch (action.type) {
    case "ADD_TOAST":
      return {
        ...state,
        toasts: [action.toast, ...state.toasts].slice(0, TOAST_LIMIT),
      }

    case "UPDATE_TOAST":
      return {
        ...state,
        toasts: state.toasts.map((t) => (t.id === action.toast.id ? { ...t, ...action.toast } : t)),
      }

    case "DISMISS_TOAST": {
      const { toastId } = action

      // ! Side effects ! - This could be extracted into a dismissToast() action,
      // but I'll keep it here for simplicity
      if (toastId) {
        clearAutoDismiss(toastId)
        addToRemoveQueue(toastId)
      } else {
        state.toasts.forEach((toast) => {
          clearAutoDismiss(toast.id)
          addToRemoveQueue(toast.id)
        })
      }

      return {
        ...state,
        toasts: state.toasts.map((t) =>
          t.id === toastId || toastId === undefined
            ? {
                ...t,
                open: false,
              }
            : t,
        ),
      }
    }
    case "REMOVE_TOAST":
      if (action.toastId === undefined) {
        toastDismissTimeouts.forEach((timeout) => clearTimeout(timeout))
        toastDismissTimeouts.clear()
        return {
          ...state,
          toasts: [],
        }
      }
      clearAutoDismiss(action.toastId)
      return {
        ...state,
        toasts: state.toasts.filter((t) => t.id !== action.toastId),
      }
  }
}

const listeners: Array<(state: State) => void> = []

let memoryState: State = { toasts: [] }

function dispatch(action: Action) {
  memoryState = reducer(memoryState, action)
  listeners.forEach((listener) => {
    listener(memoryState)
  })
}

type Toast = Omit<ToasterToast, "id">

function toast({ ...props }: Toast) {
  const id = genId()

  // Every toast auto-dismisses (default 4.5s) unless the caller passes an
  // explicit duration. The fallback timer is the guarantee: Radix's own
  // close timer can be paused indefinitely by pointer/focus events on
  // touch screens, which is how a toast got stuck on screen after a
  // withdrawal submit. The duration is also passed to Radix so both timers
  // agree; an explicit Infinity duration opts out of auto-dismiss.
  const duration = props.duration ?? TOAST_AUTO_DISMISS_MS

  const update = (props: ToasterToast) =>
    dispatch({
      type: "UPDATE_TOAST",
      toast: { ...props, id },
    })
  const dismiss = () => dispatch({ type: "DISMISS_TOAST", toastId: id })

  dispatch({
    type: "ADD_TOAST",
    toast: {
      ...props,
      id,
      duration,
      open: true,
      onOpenChange: (open) => {
        if (!open) dismiss()
      },
    },
  })

  scheduleAutoDismiss(id, duration)

  return {
    id: id,
    dismiss,
    update,
  }
}

function useToast() {
  const [state, setState] = React.useState<State>(memoryState)

  React.useEffect(() => {
    listeners.push(setState)
    return () => {
      const index = listeners.indexOf(setState)
      if (index > -1) {
        listeners.splice(index, 1)
      }
    }
  }, [state])

  return {
    ...state,
    toast,
    dismiss: (toastId?: string) => dispatch({ type: "DISMISS_TOAST", toastId }),
  }
}

export { useToast, toast }
