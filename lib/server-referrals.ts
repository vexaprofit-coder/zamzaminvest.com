import { FieldValue, type DocumentReference, type Firestore, type Timestamp } from "firebase-admin/firestore"

import { createUserNotification } from "@/lib/server-notifications"
import { referralInvestmentActivatedEmail, referralJoinedEmail } from "@/lib/email-templates"
import { displayNameOf, langOf, sendZamzamEmail } from "@/lib/email"

type AdminDb = Firestore

interface ReferrerLookupResult {
  id: string
  firstName?: string
  lastName?: string
  email?: string
  referralCode?: string
}

interface CreateReferralRelationshipInput {
  db: AdminDb
  referralCode: string
  referredUserId: string
  referredUserEmail: string
  referredUserName: string
}

interface ProcessReferralDepositInput {
  db: AdminDb
  referredUserId: string
  depositId: string
  depositAmount: number
}

interface ProcessReferralQualificationInput {
  db: AdminDb
  referredUserId: string
  withdrawalId: string
  withdrawalAmount: number
}

export interface ServerReferralRecord {
  id: string
  referrerId: string
  referredUserId: string
  referredUserEmail: string
  referredUserName: string
  referralCode: string
  joinDate?: Timestamp | Date | null
  status: "pending" | "active" | "inactive"
  packageActivated?: string
  packageType?: "free" | "paid"
  packageId?: string
  approvedDepositCount: number
  approvedDepositTotal: number
  bonusPaid: boolean
  bonusAmount: number
  level: number
  dailyIncome: number
  qualifiedAmount: number
}

export interface ServerReferralStats {
  totalReferrals: number
  activeReferrals: number
  pendingReferrals: number
  totalEarnings: number
  pendingBonuses: number
  level1Count: number
  level2Count: number
  level3Count: number
  dailyBonus: number
  monthlyBonus: number
  pendingSalary: number
  salaryEligible: boolean
  activePaidReferrals: number
  activePaidReferralsThisMonth: number
  remainingReferralsNeeded: number
}

type DepositSummary = {
  approvedDepositCount: number
  approvedDepositTotal: number
  firstApprovedDepositId: string | null
  firstApprovedDepositAmount: number
  firstApprovedDepositAt: Timestamp | Date | null
  latestApprovedDepositId: string | null
  latestApprovedDepositAmount: number
  latestApprovedDepositAt: Timestamp | Date | null
}

// RATES LOCKED 2026-12-01 (Gamca approved): referral bonus is a % of the
// referred user's PROFIT (never capital), credited DAILY with their daily
// profit credit by lib/server-referral-bonus.ts — Level 1 = 5%, Level 2 =
// 2%, Level 3 = 1%. Example: friend invests $1,000 at 20% tier → $200
// total profit → referrer earns $10 total ($0.17/day on $3.33/day profit).
// The FIRST-DEPOSIT bonus below (5% of deposit) stays DISABLED —
// REFERRAL_PAYOUTS_CONFIGURED must stay false. Tracking (relationship,
// qualification, counts) still runs; no deposit money moves.
// The monthly-salary system stays disabled too (see lib/referral-salary-service.ts).
export const REFERRAL_PAYOUTS_CONFIGURED = false
const REFERRAL_DEPOSIT_BONUS_RATE = 0.05 // UNCONFIRMED, DISABLED — see above
/** Profit-based daily bonus rates by level (locked 2026-12-01). */
export const REFERRAL_PROFIT_BONUS_RATES: Record<number, number> = { 1: 0.05, 2: 0.02, 3: 0.01 }
const ACTIVE_PAID_THRESHOLD = 50

const normalizeReferralCode = (value: string) => value.trim().toUpperCase()
const roundMoney = (value: number) => Math.round(value * 100) / 100

const getEventTime = (value: any): number => {
  if (!value) return 0
  if (typeof value.toMillis === "function") return value.toMillis()
  if (typeof value.toDate === "function") return value.toDate().getTime()
  if (value instanceof Date) return value.getTime()
  return 0
}

const getReferralBonusAmountFromDeposit = (amount: number) => roundMoney(amount * REFERRAL_DEPOSIT_BONUS_RATE)

export const findReferrerByCode = async (db: AdminDb, referralCode: string): Promise<ReferrerLookupResult | null> => {
  const normalizedCode = normalizeReferralCode(referralCode)

  const exactCodeSnapshot = await db.collection("users").where("referralCode", "==", normalizedCode).limit(1).get()

  if (!exactCodeSnapshot.empty) {
    const referrerDoc = exactCodeSnapshot.docs[0]
    return {
      id: referrerDoc.id,
      ...(referrerDoc.data() || {}),
    }
  }

  const allUsersSnapshot = await db.collection("users").limit(500).get()
  const fallbackDoc = allUsersSnapshot.docs.find((docSnap) => {
    const data = docSnap.data() || {}
    const storedCode = String(data.referralCode || "").trim().toUpperCase()
    const legacyCode = docSnap.id.slice(0, 8).toUpperCase()
    return storedCode === normalizedCode || legacyCode === normalizedCode
  })

  if (!fallbackDoc) {
    return null
  }

  return {
    id: fallbackDoc.id,
    ...(fallbackDoc.data() || {}),
  }
}

const getApprovedDepositSummary = async (db: AdminDb, referredUserId: string): Promise<DepositSummary> => {
  const approvedDepositsSnapshot = await db
    .collection("deposits")
    .where("userId", "==", referredUserId)
    .where("status", "==", "approved")
    .get()

  const approvedDeposits = approvedDepositsSnapshot.docs
    .map((doc): Record<string, any> => ({ id: doc.id, ...(doc.data() || {}) }))
    .sort((a, b) => getEventTime(a.processedAt || a.createdAt) - getEventTime(b.processedAt || b.createdAt))

  const firstApproved = approvedDeposits[0]
  const latestApproved = approvedDeposits[approvedDeposits.length - 1]
  const approvedDepositTotal = roundMoney(
    approvedDeposits.reduce((sum, deposit) => sum + Number(deposit.amount || 0), 0),
  )

  return {
    approvedDepositCount: approvedDeposits.length,
    approvedDepositTotal,
    firstApprovedDepositId: firstApproved?.id || null,
    firstApprovedDepositAmount: Number(firstApproved?.amount || 0),
    firstApprovedDepositAt: (firstApproved?.processedAt || firstApproved?.createdAt || null) as Timestamp | Date | null,
    latestApprovedDepositId: latestApproved?.id || null,
    latestApprovedDepositAmount: Number(latestApproved?.amount || 0),
    latestApprovedDepositAt: (latestApproved?.processedAt || latestApproved?.createdAt || null) as Timestamp | Date | null,
  }
}

const normalizeServerReferralStatus = (referral: Record<string, any>, investment?: Record<string, any>): ServerReferralRecord => {
  const investmentAmount = Number(investment?.amount || 0)
  const approvedDepositTotal = Number(referral.approvedDepositTotal || 0)
  const depositQualified = approvedDepositTotal >= ACTIVE_PAID_THRESHOLD || referral.depositQualified === true
  const investmentQualified = investmentAmount >= ACTIVE_PAID_THRESHOLD
  const isPaidReferral =
    depositQualified ||
    investmentQualified ||
    referral.withdrawalQualified === true ||
    referral.packageType === "paid" ||
    referral.status === "active" ||
    Number(referral.qualifiedAmount || 0) >= ACTIVE_PAID_THRESHOLD

  return {
    id: String(referral.id || ""),
    referrerId: String(referral.referrerId || ""),
    referredUserId: String(referral.referredUserId || ""),
    referredUserEmail: String(referral.referredUserEmail || ""),
    referredUserName: String(referral.referredUserName || "Referral User"),
    referralCode: String(referral.referralCode || ""),
    joinDate: (referral.joinDate || referral.createdAt || null) as Timestamp | Date | null,
    status: isPaidReferral ? "active" : "pending",
    packageType: isPaidReferral ? "paid" : "free",
    packageId: String(investment?.productId || referral.packageId || "none"),
    packageActivated: String(
      investment?.productName ||
        investment?.productId ||
        referral.packageActivated ||
        (approvedDepositTotal > 0 ? "Deposit Activity" : "No Deposit Yet"),
    ),
    approvedDepositCount: Number(referral.approvedDepositCount || 0),
    approvedDepositTotal,
    bonusPaid: referral.bonusPaid === true,
    bonusAmount: Number(referral.bonusAmount || 0),
    level: Number(referral.level || 1),
    dailyIncome: Number(investment?.dailyProfit || referral.dailyIncome || 0),
    qualifiedAmount: Number(referral.qualifiedAmount || approvedDepositTotal || investmentAmount || 0),
  }
}

export const ensureReferralRelationshipForUser = async (db: AdminDb, referredUserId: string) => {
  const userDoc = await db.collection("users").doc(referredUserId).get()
  if (!userDoc.exists) {
    return null
  }

  const userData = userDoc.data() || {}
  const referralCode = String(userData.referredBy || "").trim().toUpperCase()
  if (!referralCode) {
    return null
  }

  const referredUserName =
    `${String(userData.firstName || "").trim()} ${String(userData.lastName || "").trim()}`.trim() ||
    String(userData.displayName || "").trim() ||
    String(userData.email || "Referral User")

  return createReferralRelationship({
    db,
    referralCode,
    referredUserId,
    referredUserEmail: String(userData.email || ""),
    referredUserName,
  })
}

export const createReferralRelationship = async ({
  db,
  referralCode,
  referredUserId,
  referredUserEmail,
  referredUserName,
}: CreateReferralRelationshipInput) => {
  const normalizedCode = normalizeReferralCode(referralCode)
  const referrer = await findReferrerByCode(db, normalizedCode)

  if (!referrer?.id) {
    throw new Error("Invalid referral code")
  }

  if (referrer.id === referredUserId) {
    throw new Error("You cannot use your own referral code")
  }

  // 3-level chain (locked 2026-12-01): L1 = this referrer, L2 = the
  // referrer's own referrer, L3 = that person's referrer. Stored on the
  // referred user's doc so the daily-profit bonus cron can credit the chain
  // without extra lookups. Anti-abuse: the chain never loops back to the
  // referred user, and duplicates are dropped.
  const referrerDoc = await db.collection("users").doc(referrer.id).get()
  const referrerData = referrerDoc.data() || {}
  const chain = [referrer.id, String(referrerData.referrerId || ""), String(referrerData.referrerL2Id || "")]
    .map((id) => id.trim())
    .filter((id, i, arr) => Boolean(id) && id !== referredUserId && arr.indexOf(id) === i)
    .slice(0, 3)
  const chainFields = {
    referrerId: chain[0] || null,
    referrerL2Id: chain[1] || null,
    referrerL3Id: chain[2] || null,
  }

  const existingReferralSnapshot = await db
    .collection("referrals")
    .where("referredUserId", "==", referredUserId)
    .limit(1)
    .get()

  if (!existingReferralSnapshot.empty) {
    const existingDoc = existingReferralSnapshot.docs[0]
    const existingData = existingDoc.data() || {}
    await existingDoc.ref.set(
      {
        referrerId: referrer.id,
        referredUserEmail,
        referredUserName,
        referralCode: normalizedCode,
        level: existingData.level || 1,
        status: existingData.status || "pending",
        packageType: existingData.packageType || "free",
        packageId: existingData.packageId || "none",
        packageActivated: existingData.packageActivated || "No Deposit Yet",
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    )
    await db.collection("users").doc(referredUserId).set(
      { referredBy: normalizedCode, ...chainFields, updatedAt: FieldValue.serverTimestamp() },
      { merge: true },
    )
    return { referralId: existingDoc.id, referrerId: referrer.id, created: false }
  }

  const batch = db.batch()
  const referralRef = db.collection("referrals").doc()
  const userStatsRef = db.collection("userStats").doc(referrer.id)
  const referredUserRef = db.collection("users").doc(referredUserId)

  batch.set(referralRef, {
    referrerId: referrer.id,
    referredUserId,
    referredUserEmail,
    referredUserName,
    referralCode: normalizedCode,
    joinDate: FieldValue.serverTimestamp(),
    status: "pending",
    level: 1,
    bonusPaid: false,
    packageType: "free",
    packageId: "none",
    packageActivated: "No Deposit Yet",
    dailyIncome: 0,
    withdrawalQualified: false,
    qualifiedAmount: 0,
    approvedDepositCount: 0,
    approvedDepositTotal: 0,
    firstDepositAmount: 0,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  })

  batch.set(
    userStatsRef,
    {
      userId: referrer.id,
      referralCount: FieldValue.increment(1),
      directReferrals: FieldValue.increment(1),
      teamSize: FieldValue.increment(1),
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  )

  batch.set(
    referredUserRef,
    {
      referredBy: normalizedCode,
      ...chainFields,
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  )

  // Upline referral docs (levels 2–3) so the dashboard per-level lists and
  // counts work for the whole chain, not just direct referrals.
  for (let level = 2; level <= 3; level++) {
    const uplineId = chain[level - 1]
    if (!uplineId) continue
    batch.set(db.collection("referrals").doc(), {
      referrerId: uplineId,
      referredUserId,
      referredUserEmail,
      referredUserName,
      referralCode: normalizedCode,
      joinDate: FieldValue.serverTimestamp(),
      status: "pending",
      level,
      bonusPaid: false,
      packageType: "free",
      packageId: "none",
      packageActivated: "No Deposit Yet",
      dailyIncome: 0,
      withdrawalQualified: false,
      qualifiedAmount: 0,
      approvedDepositCount: 0,
      approvedDepositTotal: 0,
      firstDepositAmount: 0,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    })
  }

  await batch.commit()

  await createUserNotification({
    db,
    userId: referrer.id,
    title: "New Referral Joined",
    message: `${referredUserName} joined using your referral link.`,
    type: "success",
    priority: "normal",
    metadata: {
      event: "referral_joined",
      referralId: referralRef.id,
      referredUserId,
      referredUserEmail,
      referralCode: normalizedCode,
    },
    dedupeKey: `referral-joined:${referredUserId}`,
  })

  // (k) Referral-joined email to the referrer (best-effort).
  if (referrer.email) {
    await sendZamzamEmail({
      to: String(referrer.email),
      email: referralJoinedEmail({
        name: String(referrer.firstName || referrer.email.split("@")[0]),
        referredName: referredUserName,
      }),
      templateId: "referral_joined",
    }).catch(() => undefined)
  }

  return { referralId: referralRef.id, referrerId: referrer.id, created: true }
}

const applyReferralDepositState = async ({
  db,
  referralRef,
  referralData,
  referredUserId,
  depositId,
  depositAmount,
  approvedDepositSummary,
}: {
  db: AdminDb
  referralRef: DocumentReference
  referralData: Record<string, any>
  referredUserId: string
  depositId: string
  depositAmount: number
  approvedDepositSummary: DepositSummary
}) => {
  const referrerId = String(referralData.referrerId || "")
  if (!referrerId) {
    return { qualified: false, reason: "missing_referrer" as const }
  }

  const qualifiesPaid = approvedDepositSummary.approvedDepositTotal >= ACTIVE_PAID_THRESHOLD
  const firstDepositBonusAlreadyPaid = referralData.firstDepositBonusPaid === true
  const firstDepositBonus = !firstDepositBonusAlreadyPaid
    ? getReferralBonusAmountFromDeposit(approvedDepositSummary.firstApprovedDepositAmount)
    : 0

  const batch = db.batch()
  batch.update(referralRef, {
    status: qualifiesPaid ? "active" : "pending",
    packageType: qualifiesPaid ? "paid" : "free",
    packageId: qualifiesPaid ? "deposit-qualified" : "none",
    packageActivated: qualifiesPaid ? "Deposit Activated Referral" : "Joined - Waiting for Deposit",
    packageActivatedAt:
      qualifiesPaid && !referralData.packageActivatedAt ? FieldValue.serverTimestamp() : referralData.packageActivatedAt || null,
    qualifiedAmount: Math.max(Number(referralData.qualifiedAmount || 0), approvedDepositSummary.approvedDepositTotal),
    qualifiedBy: qualifiesPaid ? "deposit" : referralData.qualifiedBy || null,
    approvedDepositCount: approvedDepositSummary.approvedDepositCount,
    approvedDepositTotal: approvedDepositSummary.approvedDepositTotal,
    firstDepositAmount: approvedDepositSummary.firstApprovedDepositAmount,
    firstDepositAt: approvedDepositSummary.firstApprovedDepositAt || referralData.firstDepositAt || null,
    firstDepositId: approvedDepositSummary.firstApprovedDepositId,
    latestDepositAmount: approvedDepositSummary.latestApprovedDepositAmount,
    latestDepositAt: approvedDepositSummary.latestApprovedDepositAt || null,
    latestDepositId: approvedDepositSummary.latestApprovedDepositId,
    depositQualified: qualifiesPaid,
    updatedAt: FieldValue.serverTimestamp(),
  })

  let paidBonusAmount = 0
  // DISABLED: bonus payout gated on REFERRAL_PAYOUTS_CONFIGURED (false until
  // rates are confirmed). Qualification/status updates above still run.
  if (
    REFERRAL_PAYOUTS_CONFIGURED &&
    !firstDepositBonusAlreadyPaid &&
    approvedDepositSummary.firstApprovedDepositId &&
    firstDepositBonus > 0
  ) {
    paidBonusAmount = firstDepositBonus

    batch.update(referralRef, {
      bonusPaid: true,
      firstDepositBonusPaid: true,
      bonusAmount: roundMoney(Number(referralData.bonusAmount || 0) + firstDepositBonus),
      bonusSource: "first_deposit",
    })

    batch.set(
      db.collection("userStats").doc(referrerId),
      {
        userId: referrerId,
        balance: FieldValue.increment(firstDepositBonus),
        totalEarned: FieldValue.increment(firstDepositBonus),
        earning_wallet: FieldValue.increment(firstDepositBonus),
        referralEarnings: FieldValue.increment(firstDepositBonus),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    )

    const transactionRef = db.collection("transactions").doc()
    batch.set(transactionRef, {
      userId: referrerId,
      type: "referral_bonus",
      amount: firstDepositBonus,
      status: "completed",
      method: "referral",
      details: {
        referredUserId,
        referredUserEmail: String(referralData.referredUserEmail || ""),
        referredUserName: String(referralData.referredUserName || "Referral User"),
        depositId: approvedDepositSummary.firstApprovedDepositId,
        depositAmount: approvedDepositSummary.firstApprovedDepositAmount,
        approvedDepositTotal: approvedDepositSummary.approvedDepositTotal,
        bonusType: "first_deposit_percentage",
        bonusRate: REFERRAL_DEPOSIT_BONUS_RATE,
      },
      date: FieldValue.serverTimestamp(),
      createdAt: FieldValue.serverTimestamp(),
    })

    const referralBonusRef = db.collection("referralBonuses").doc()
    batch.set(referralBonusRef, {
      referrerId,
      referredUserId,
      referredUserEmail: String(referralData.referredUserEmail || ""),
      referredUserName: String(referralData.referredUserName || "Referral User"),
      depositId: approvedDepositSummary.firstApprovedDepositId,
      depositAmount: approvedDepositSummary.firstApprovedDepositAmount,
      approvedDepositTotal: approvedDepositSummary.approvedDepositTotal,
      bonusAmount: firstDepositBonus,
      status: "completed",
      referralCode: String(referralData.referralCode || ""),
      trigger: "first_approved_deposit",
      createdAt: FieldValue.serverTimestamp(),
      processedAt: FieldValue.serverTimestamp(),
    })
  }

  await batch.commit()

  await createUserNotification({
    db,
    userId: referrerId,
    title: "Referral Deposit Approved",
    message: `${String(referralData.referredUserName || "Your referral")} deposited $${depositAmount.toFixed(2)}. Total approved deposits: $${approvedDepositSummary.approvedDepositTotal.toFixed(2)}.`,
    type: "info",
    priority: "normal",
    metadata: {
      event: "referral_deposit_approved",
      referredUserId,
      depositId,
      depositAmount,
      approvedDepositTotal: approvedDepositSummary.approvedDepositTotal,
      approvedDepositCount: approvedDepositSummary.approvedDepositCount,
      qualifiesPaid,
    },
    dedupeKey: `referral-deposit:${depositId}`,
  })

  if (qualifiesPaid) {
    await createUserNotification({
      db,
      userId: referrerId,
      title: "Referral Became Paid",
      message: `${String(referralData.referredUserName || "Your referral")} is now counted as an active paid referral.`,
      type: "success",
      priority: "high",
      metadata: {
        event: "referral_became_paid",
        referredUserId,
        approvedDepositTotal: approvedDepositSummary.approvedDepositTotal,
        depositId,
      },
      dedupeKey: `referral-paid:${referredUserId}`,
    })
  }

  if (paidBonusAmount > 0) {
    await createUserNotification({
      db,
      userId: referrerId,
      title: "Referral Bonus Earned",
      message: `You earned $${paidBonusAmount.toFixed(2)} from the first approved deposit of ${String(referralData.referredUserName || "your referral")}.`,
      type: "success",
      priority: "high",
      metadata: {
        event: "referral_bonus_first_deposit",
        referredUserId,
        depositId: approvedDepositSummary.firstApprovedDepositId,
        depositAmount: approvedDepositSummary.firstApprovedDepositAmount,
        bonusAmount: paidBonusAmount,
        bonusRate: REFERRAL_DEPOSIT_BONUS_RATE,
      },
      dedupeKey: `referral-bonus-deposit:${referredUserId}`,
    })
  }

  return {
    qualified: qualifiesPaid,
    referrerId,
    bonusAmount: paidBonusAmount,
    approvedDepositTotal: approvedDepositSummary.approvedDepositTotal,
  }
}

export const processReferralDepositOnApproval = async ({
  db,
  referredUserId,
  depositId,
  depositAmount,
}: ProcessReferralDepositInput) => {
  await ensureReferralRelationshipForUser(db, referredUserId)

  const referralSnapshot = await db.collection("referrals").where("referredUserId", "==", referredUserId).limit(1).get()
  if (referralSnapshot.empty) {
    return { qualified: false, reason: "no_referral" as const }
  }

  const referralDoc = referralSnapshot.docs[0]
  const referralData = referralDoc.data() || {}
  const approvedDepositSummary = await getApprovedDepositSummary(db, referredUserId)

  return applyReferralDepositState({
    db,
    referralRef: referralDoc.ref,
    referralData,
    referredUserId,
    depositId,
    depositAmount,
    approvedDepositSummary,
  })
}

export const syncReferralsForReferrer = async (db: AdminDb, referrerId: string) => {
  const referrerDoc = await db.collection("users").doc(referrerId).get()
  if (!referrerDoc.exists) {
    throw new Error("Referrer not found")
  }

  const referrerData = referrerDoc.data() || {}
  const referralCode = String(referrerData.referralCode || "").trim().toUpperCase()
  if (!referralCode) {
    return { syncedUsers: 0 }
  }

  const referredUsersSnapshot = await db.collection("users").where("referredBy", "==", referralCode).get()
  let syncedUsers = 0

  for (const referredUserDoc of referredUsersSnapshot.docs) {
    const referredUserId = referredUserDoc.id
    const referredUserData = referredUserDoc.data() || {}
    const referredUserName =
      `${String(referredUserData.firstName || "").trim()} ${String(referredUserData.lastName || "").trim()}`.trim() ||
      String(referredUserData.displayName || "").trim() ||
      String(referredUserData.email || "Referral User")

    await createReferralRelationship({
      db,
      referralCode,
      referredUserId,
      referredUserEmail: String(referredUserData.email || ""),
      referredUserName,
    })

    const approvedDepositSummary = await getApprovedDepositSummary(db, referredUserId)
    if (approvedDepositSummary.approvedDepositCount > 0 && approvedDepositSummary.latestApprovedDepositId) {
      await processReferralDepositOnApproval({
        db,
        referredUserId,
        depositId: approvedDepositSummary.firstApprovedDepositId || approvedDepositSummary.latestApprovedDepositId,
        depositAmount: approvedDepositSummary.firstApprovedDepositAmount || approvedDepositSummary.latestApprovedDepositAmount,
      })
    }

    syncedUsers += 1
  }

  return { syncedUsers }
}

export const getReferrerOverview = async (db: AdminDb, referrerId: string) => {
  const referrerDoc = await db.collection("users").doc(referrerId).get()
  if (!referrerDoc.exists) {
    throw new Error("Referrer not found")
  }

  const referrerData = referrerDoc.data() || {}
  const referralCode = String(referrerData.referralCode || "").trim().toUpperCase()

  const referralsSnapshot = await db.collection("referrals").where("referrerId", "==", referrerId).get()
  const rawReferrals = referralsSnapshot.docs.map((doc): Record<string, any> => ({ id: doc.id, ...(doc.data() || {}) }))

  const referredUserIds = rawReferrals.map((referral) => String(referral.referredUserId || "")).filter(Boolean)
  const investmentsSnapshot = referredUserIds.length > 0 ? await db.collection("investments").where("status", "==", "active").get() : null

  const investmentsByUserId = new Map<string, Record<string, any>>()
  investmentsSnapshot?.docs.forEach((doc) => {
    const data = doc.data() || {}
    const userId = String(data.userId || "")
    if (!userId || !referredUserIds.includes(userId)) return
    const current = investmentsByUserId.get(userId)
    if (!current || Number(data.amount || 0) > Number(current.amount || 0)) {
      investmentsByUserId.set(userId, { id: doc.id, ...data })
    }
  })

  const referrals = rawReferrals
    .map((referral) => normalizeServerReferralStatus(referral, investmentsByUserId.get(String(referral.referredUserId || ""))))
    .sort((a, b) => getEventTime(b.joinDate) - getEventTime(a.joinDate))

  const now = new Date()
  const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1)
  const activeReferrals = referrals.filter((referral) => referral.status === "active" && referral.packageType === "paid")
  const pendingReferrals = referrals.filter((referral) => referral.status !== "active" || referral.packageType !== "paid")
  const activePaidReferrals = activeReferrals.filter((referral) => referral.qualifiedAmount >= ACTIVE_PAID_THRESHOLD).length
  const activePaidReferralsThisMonth = activeReferrals.filter((referral) => {
    if (referral.qualifiedAmount < ACTIVE_PAID_THRESHOLD) return false
    return getEventTime(referral.joinDate) >= currentMonthStart.getTime()
  }).length

  const stats: ServerReferralStats = {
    totalReferrals: referrals.length,
    activeReferrals: activeReferrals.length,
    pendingReferrals: pendingReferrals.length,
    totalEarnings: referrals.reduce((sum, referral) => sum + Number(referral.bonusAmount || 0), 0),
    pendingBonuses: pendingReferrals.length,
    level1Count: activeReferrals.filter((referral) => referral.level === 1).length,
    level2Count: activeReferrals.filter((referral) => referral.level === 2).length,
    level3Count: activeReferrals.filter((referral) => referral.level === 3).length,
    dailyBonus: activeReferrals.reduce((sum, referral) => {
      if (referral.level === 1) return sum + referral.dailyIncome * 0.05
      if (referral.level === 2) return sum + referral.dailyIncome * 0.03
      if (referral.level === 3) return sum + referral.dailyIncome * 0.01
      return sum
    }, 0),
    monthlyBonus: 0,
    pendingSalary: 0,
    salaryEligible: activePaidReferralsThisMonth >= 5,
    activePaidReferrals,
    activePaidReferralsThisMonth,
    remainingReferralsNeeded: Math.max(0, 5 - activePaidReferralsThisMonth),
  }

  stats.monthlyBonus = stats.dailyBonus * 30

  try {
    const salarySnapshot = await db
      .collection("monthlySalaries")
      .where("userId", "==", referrerId)
      .where("status", "==", "pending")
      .limit(1)
      .get()

    if (!salarySnapshot.empty) {
      stats.pendingSalary = Number(salarySnapshot.docs[0].data()?.totalSalary || 0)
    }
  } catch {}

  return {
    referralCode,
    referrals,
    stats,
  }
}

export const processReferralQualificationOnFirstWithdrawal = async ({
  db,
  referredUserId,
  withdrawalId,
  withdrawalAmount,
}: ProcessReferralQualificationInput) => {
  const referralSnapshot = await db.collection("referrals").where("referredUserId", "==", referredUserId).limit(1).get()

  if (referralSnapshot.empty) {
    return { qualified: false, reason: "no_referral" as const }
  }

  const referralDoc = referralSnapshot.docs[0]
  const referralData = referralDoc.data() || {}

  if (referralData.depositQualified || referralData.packageType === "paid" || referralData.status === "active") {
    return { qualified: false, reason: "already_qualified" as const }
  }

  const completedWithdrawals = await db
    .collection("withdrawals")
    .where("userId", "==", referredUserId)
    .where("status", "==", "completed")
    .limit(2)
    .get()

  if (completedWithdrawals.size > 1) {
    return { qualified: false, reason: "not_first_withdrawal" as const }
  }

  const approvedDepositSummary = await getApprovedDepositSummary(db, referredUserId)
  if (approvedDepositSummary.approvedDepositTotal <= 0 || !approvedDepositSummary.latestApprovedDepositId) {
    return { qualified: false, reason: "no_approved_deposit" as const }
  }

  const result = await applyReferralDepositState({
    db,
    referralRef: referralDoc.ref,
    referralData,
    referredUserId,
    depositId: approvedDepositSummary.latestApprovedDepositId,
    depositAmount: approvedDepositSummary.latestApprovedDepositAmount || withdrawalAmount,
    approvedDepositSummary,
  })

  await referralDoc.ref.set(
    {
      withdrawalQualified: true,
      firstWithdrawalAt: FieldValue.serverTimestamp(),
      firstWithdrawalId: withdrawalId,
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  )

  return result
}

/**
 * Notify every upline level (L1 5% / L2 2% / L3 1% of daily profit) that a
 * referred user activated an investment, so they know referral earnings
 * start now (owner report 2026-12-14: referrer got nothing).
 *
 * Chain source: referrerId / referrerL2Id / referrerL3Id stored on the
 * investor's user doc at signup. If only the referredBy code is present
 * (legacy doc), the relationship is ensured first, which backfills the
 * chain fields.
 *
 * Idempotent per investment + level: a claim doc
 * referralActivationNotifications/{investmentId}_L{level} is created in a
 * transaction before sending; a replay/retry finds the claim and sends
 * nothing again. The in-app notification additionally uses a dedupeKey.
 * Best-effort: never throws into the activation path.
 */
export const notifyUplineOfInvestmentActivation = async ({
  db,
  investorId,
  investorName,
  amount,
  dailyProfit,
  investmentId,
}: {
  db: AdminDb
  investorId: string
  investorName: string
  amount: number
  dailyProfit: number
  investmentId: string
}): Promise<void> => {
  try {
    let investorDoc = await db.collection("users").doc(investorId).get()
    if (!investorDoc.exists) return
    let investorData = investorDoc.data() || {}

    if (!investorData.referrerId && investorData.referredBy) {
      await ensureReferralRelationshipForUser(db, investorId).catch(() => null)
      investorDoc = await db.collection("users").doc(investorId).get()
      investorData = investorDoc.data() || {}
    }

    const chain = [
      String(investorData.referrerId || ""),
      String(investorData.referrerL2Id || ""),
      String(investorData.referrerL3Id || ""),
    ]

    for (let level = 1; level <= 3; level++) {
      const uplineId = chain[level - 1]?.trim()
      const rate = REFERRAL_PROFIT_BONUS_RATES[level] || 0
      if (!uplineId || uplineId === investorId || rate <= 0) continue
      const percent = Math.round(rate * 100)
      const expectedDailyEarning = dailyProfit * rate

      // Claim first: exactly one sender per investment + level.
      const claimRef = db
        .collection("referralActivationNotifications")
        .doc(`${investmentId}_L${level}`)
      const claimed = await db.runTransaction(async (tx) => {
        const existing = await tx.get(claimRef)
        if (existing.exists) return false
        tx.set(claimRef, {
          investmentId,
          investorId,
          uplineId,
          level,
          amount,
          createdAt: FieldValue.serverTimestamp(),
        })
        return true
      })
      if (!claimed) continue

      await createUserNotification({
        db,
        userId: uplineId,
        title: "Your referral activated an investment",
        message: `${investorName} activated a $${amount.toFixed(2)} investment. You now earn ${percent}% of their daily profit (level ${level}), credited daily automatically.`,
        type: "success",
        priority: "normal",
        metadata: {
          event: "referral_investment_activated",
          investmentId,
          referredUserId: investorId,
          referredUserName: investorName,
          amount,
          level,
          percent,
          expectedDailyEarning,
        },
        dedupeKey: `referral-investment-activated:${investmentId}:L${level}`,
      })

      const uplineDoc = await db.collection("users").doc(uplineId).get()
      const uplineData = (uplineDoc.data() || {}) as Record<string, any>
      const uplineEmail = String(uplineData.email || "").trim()
      if (uplineEmail) {
        const emailResult = await sendZamzamEmail({
          to: uplineEmail,
          email: referralInvestmentActivatedEmail({
            name: displayNameOf(uplineData),
            referredName: investorName,
            amount,
            level,
            percent,
            expectedDailyEarning,
            lang: langOf(uplineData),
          }),
          templateId: "referral_investment_activated",
        })
        if (!emailResult.ok) {
          console.error(
            `[referral-activation] email failed for investment ${investmentId} level ${level}:`,
            emailResult.error || "unknown error",
          )
        }
      }
    }
  } catch (error: any) {
    console.warn("[referral-activation] upline notification failed (non-fatal):", error?.message || error)
  }
}
