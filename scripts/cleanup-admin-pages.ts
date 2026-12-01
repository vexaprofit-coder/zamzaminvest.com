// Admin Pages Analysis and Cleanup Script

// PAGES TO KEEP (Essential for admin operations)
const ESSENTIAL_PAGES = [
  // Core Management
  "/admin", // Dashboard - main overview

  // User Management
  "/admin/users", // View and manage users
  "/admin/user-management", // Ban/unban users
  "/admin/user-activities", // Track user activities

  // Task Management
  "/admin/tasks", // Manage tasks
  "/admin/task-proofs", // Review task submissions

  // Financial Management
  "/admin/deposits", // Approve deposits
  "/admin/withdrawals", // Process withdrawals
  "/admin/payments", // Payment overview

  // Package & Referral Management
  "/admin/packages", // Manage user packages
  "/admin/referrals", // Referral system management

  // Content Management
  "/admin/promotional-videos-firestore", // Manage promotional content

  // Analytics & Communication
  "/admin/analytics", // System analytics
  "/admin/notifications", // Send notifications
  "/admin/support", // Support tickets
  "/admin/feedback", // User feedback

  // System Management
  "/admin/daily-reset", // Daily task reset management
  "/admin/security", // Security settings
  "/admin/settings", // System settings
]

// PAGES TO REMOVE (Testing, debugging, or one-time use)
const PAGES_TO_REMOVE = [
  // Testing Pages
  "/admin/add-whatsapp-task", // Specific task creation (one-time use)
  "/admin/firebase-referral-test", // Testing page
  "/admin/referral-system-test", // Testing page
  "/admin/test-email", // Testing page
  "/admin/test-submission", // Testing page
  "/admin/simple-videos", // Testing page
  "/admin/video-test-uploader", // Testing component

  // One-time Fix Pages
  "/admin/fix-deposit-dates", // One-time fix
  "/admin/fix-deposits", // One-time fix
  "/admin/fix-pending-referrals", // One-time fix
  "/admin/fix-user-complete", // One-time fix
  "/admin/restore-whatsapp-task", // One-time fix
  "/admin/setup-proof-tasks", // One-time setup
  "/admin/sync-packages", // Maintenance task
  "/admin/sync-referral-codes", // One-time fix

  // Debug/Diagnostic Pages
  "/admin/database-referrals", // Debug tool (can be accessed via API if needed)
  "/admin/referral-lookup", // Debug tool (can be integrated into referrals page)
  "/admin/comprehensive-activities", // Redundant with user-activities
  "/admin/system-status", // Can be integrated into dashboard
  "/admin/verify-tasks", // Redundant with task-proofs
  "/admin/reward-analysis", // Can be integrated into analytics

  // Redundant Pages
  "/admin/subscriptions", // Redundant with packages
  "/admin/storage", // File management (can be handled via other means)
  "/admin/live-chat", // If not actively used
]

// PAGES TO CONSIDER KEEPING (Potentially useful)
const PAGES_TO_REVIEW = [
  "/admin/referral-audit", // Useful for auditing referral system
  "/admin/comprehensive-activities", // Detailed activity tracking
  "/admin/storage", // File management might be needed
  "/admin/live-chat", // If live chat feature is used
]

export const adminPagesCleanup = {
  essential: ESSENTIAL_PAGES,
  toRemove: PAGES_TO_REMOVE,
  toReview: PAGES_TO_REVIEW,

  // Summary
  summary: {
    totalPages: ESSENTIAL_PAGES.length + PAGES_TO_REMOVE.length + PAGES_TO_REVIEW.length,
    keepPages: ESSENTIAL_PAGES.length,
    removePages: PAGES_TO_REMOVE.length,
    reviewPages: PAGES_TO_REVIEW.length,
  },
}

console.log("Admin Pages Cleanup Analysis:")
console.log("============================")
console.log(`Total Admin Pages: ${adminPagesCleanup.summary.totalPages}`)
console.log(`Pages to Keep: ${adminPagesCleanup.summary.keepPages}`)
console.log(`Pages to Remove: ${adminPagesCleanup.summary.removePages}`)
console.log(`Pages to Review: ${adminPagesCleanup.summary.reviewPages}`)
console.log("")
console.log("Pages to Remove:")
PAGES_TO_REMOVE.forEach((page) => console.log(`  - ${page}`))
