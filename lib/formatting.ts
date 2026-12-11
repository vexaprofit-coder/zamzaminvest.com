export type DateLike =
  | Date
  | string
  | number
  | { toDate?: () => Date; seconds?: number | null }
  | null
  | undefined

export const formatCurrency = (value: number, currency = "USD") =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0)

export const toNumber = (value: unknown) => {
  if (value && typeof value === "object" && "_increment" in value && "value" in value) {
    const incrementValue = Number((value as { value?: unknown }).value ?? 0)
    return Number.isFinite(incrementValue) ? incrementValue : 0
  }

  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0
  }

  if (typeof value === "string") {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : 0
  }

  return 0
}

export const parseDate = (value: unknown) => {
  if (!value) return null
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value
  if (typeof value === "object" && "toDate" in value && typeof value.toDate === "function") {
    const converted = value.toDate()
    return converted instanceof Date && !Number.isNaN(converted.getTime()) ? converted : null
  }
  if (typeof value === "object" && "seconds" in value && typeof value.seconds === "number") {
    const converted = new Date(value.seconds * 1000)
    return Number.isNaN(converted.getTime()) ? null : converted
  }

  if (typeof value === "string" || typeof value === "number") {
    const converted = new Date(value)
    return Number.isNaN(converted.getTime()) ? null : converted
  }

  return null
}

export const formatDate = (value: unknown, options?: Intl.DateTimeFormatOptions) => {
  const parsed = parseDate(value)
  if (!parsed) return "N/A"

  return parsed.toLocaleDateString(
    "en-US",
    options || {
      year: "numeric",
      month: "short",
      day: "numeric",
    },
  )
}

export const formatDateTime = (value: unknown, options?: Intl.DateTimeFormatOptions) => {
  const parsed = parseDate(value)
  if (!parsed) return "N/A"

  return parsed.toLocaleString(
    "en-US",
    options || {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    },
  )
}

export const pickTimelineDate = (...values: DateLike[]) => {
  for (const value of values) {
    const parsed = parseDate(value)
    if (parsed) {
      return parsed
    }
  }

  return null
}
