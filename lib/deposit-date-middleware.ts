import { serverTimestamp } from "firebase/firestore"

/**
 * Middleware function to ensure deposit data always has valid date fields
 * This should be used before creating or updating deposit documents
 */
export function ensureValidDepositDates(depositData: any, nowValue?: any): any {
  // Create a copy of the deposit data to avoid mutating the original
  const updatedData = { ...depositData }

  // Check if date is missing or invalid
  const hasValidDate =
    updatedData.date &&
    (updatedData.date.toDate || // Firestore timestamp
      updatedData.date.seconds || // Firestore timestamp in seconds
      updatedData.date instanceof Date || // JS Date object
      !isNaN(new Date(updatedData.date).getTime())) // Valid date string/number

  // Check if submittedAt is missing or invalid
  const hasValidSubmittedAt =
    updatedData.submittedAt &&
    (updatedData.submittedAt.toDate ||
      updatedData.submittedAt.seconds ||
      updatedData.submittedAt instanceof Date ||
      !isNaN(new Date(updatedData.submittedAt).getTime()))

  // Current timestamp to use if needed
  const now = nowValue ?? serverTimestamp()

  // Fix date if needed
  if (!hasValidDate) {
    updatedData.date = updatedData.submittedAt || now
  }

  // Fix submittedAt if needed
  if (!hasValidSubmittedAt) {
    updatedData.submittedAt = updatedData.date || now
  }

  // If both are missing, set both to current timestamp
  if (!hasValidDate && !hasValidSubmittedAt) {
    updatedData.date = now
    updatedData.submittedAt = now
  }

  return updatedData
}
