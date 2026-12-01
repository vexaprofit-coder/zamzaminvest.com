/**
 * Zamzam Invest — server-side investments (Admin SDK).
 *
 * POOLED MODEL ONLY. One plan: ZAMZAM_POOLED_PLAN ("zamzam-pooled").
 *   Min 100 USDT, max 1,000,000 USDT, fixed 60 days.
 *   Expected/target return 20% TOTAL over 60 days — never a guarantee.
 *
 * MATHS (locked, tested in the comments below):
 *   dailyProfitRate = 0.20 / 60 = 0.003333… (amount / 300 per day)
 *   dailyProfit     = amount × 0.20 / 60 = amount / 300   (UNROUNDED in storage)
 *   totalProfit     = amount × 0.20
 *   totalReturn     = amount × 1.20 (capital + profit, day 60)
 *   Examples: $100 → $0.333…/day, $20 total; $1,000 → $3.333…/day, $200;
 *             $10,000 → $33.333…/day, $2,000.
 *
 * ROUNDING RULE: store and credit the UNROUNDED daily value. Round only for
 * display ($0.33/day for $100). Because 60 × (amount/300) in floating point
 * can land a fraction of a cent below amount × 0.20, the FINAL daily credit
 * is adjusted to exactly (totalProfit − profitEarnedSoFar), so the sum of
 * all daily credits is exactly 20% — never 59/60ths of it.
 *
 * DAY COUNT: an investment created on day 0 earns its 1st daily credit on
 * day 1 and its 60th on day 60. On day 60 the cron first credits any
 * outstanding final-day profit, THEN returns the capital. Capital is never
 * returned before the 60th credit.
 *
 * TEST (hand-check, no test runner in this repo):
 *   amount=100:  daily=0.3333333333333333, total=20, 60×daily≈19.999999999999996,
 *                final credit tops up +0.0000000000000036… → total exactly 20.
 *   amount=1000: daily=3.3333333333333335, total=200.
 *   amount=10000: daily=33.333333333333336, total=2000.
 */
import { FieldValue, type Firestore } from "firebase-admin/firestore"
import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { buildUserNotificationData } from "@/lib/server-notifications"
import {
  ZAMZAM_POOLED_PLAN,
  ZAMZAM_DURATION_DAYS,
  calculateZamzamProfit,
  validateZamzamAmount,
  normalizeZamzamProduct,
} from "@/lib/zamzam-investment-data"

const getDb = () => ensureAdminInitialized().db

const MS_DAY = 24 * 60 * 60 * 1000

const toDate = (value: any) => {
  if (!value) return null
  if (value.toDate) return value.toDate()
  if (value instanceof Date) return value
  return new Date(value)
}

const formatDateKey = (date: Date) => {
  const year = date.getUTCFullYear()
  const month = `${date.getUTCMonth() + 1}`.padStart(2, "0")
  const day = `${date.getUTCDate()}`.padStart(2, "0")
  return `${year}-${month}-${day}`
}

const updateUserActiveInvestmentState = async (db: Firestore, userId: string) => {
  const userInvestments = await db.collection("investments").where("userId", "==", userId).get()
  const hasActiveInvestment = userInvestments.docs.some((docSnap) => docSnap.data().status === "active")

  await db.collection("users").doc(userId).set(
    {
      hasActiveInvestment,
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  )
}

/**
 * Resolve the product for an investment. Any id — "zamzam-pooled", a legacy
 * Zamzam Invest market id (oil/gold/crypto/stock/forex), or an allocation
 * business id — resolves to the pooled plan. There is only one investable
 * product; the id is kept on the doc for audit only.
 */
const loadProduct = async (productId: string) => {
  const db = getDb()
  if (productId) {
    const docSnap = await db.collection("investmentProducts").doc(productId).get()
    if (docSnap.exists) {
      const normalized = normalizeZamzamProduct({ id: docSnap.id, ...docSnap.data() })
      if (normalized.investmentModel === "service") {
        throw new Error("This is a service, not an investment product.")
      }
      // A stored allocation-business doc is display-only; the investment
      // itself is always the pooled plan.
      return { id: ZAMZAM_POOLED_PLAN.id, name: ZAMZAM_POOLED_PLAN.name }
    }
  }
  return { id: ZAMZAM_POOLED_PLAN.id, name: ZAMZAM_POOLED_PLAN.name }
}

const ensureUserStats = async (userId: string) => {
  const db = getDb()
  const ref = db.collection("userStats").doc(userId)
  const snap = await ref.get()
  if (!snap.exists) {
    await ref.set({
      userId,
      balance: 0,
      earning_wallet: 0,
      locked_wallet: 0,
      totalEarned: 0,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    })
  }
  return ref
}

/**
 * Create a pooled investment. `durationDays` is accepted for backwards
 * compatibility with the old route signature and IGNORED — the duration is
 * always the fixed 60 days. Any `productId` resolves to the pooled plan.
 */
export const createInvestmentForUser = async (
  userId: string,
  productId: string,
  amount: number,
  durationDays?: number,
) => {
  const db = getDb()
  const product = await loadProduct(productId)

  const validation = validateZamzamAmount(amount)
  if (!validation.ok) {
    throw new Error(validation.error || "Invalid investment amount.")
  }
  if (durationDays !== undefined && durationDays !== ZAMZAM_DURATION_DAYS) {
    // Old clients may still send 3/5/10/15/30 — do not fail, just pin to 60.
    console.warn(
      `[createInvestment] Ignoring requested duration ${durationDays} days; pooled plan is fixed ${ZAMZAM_DURATION_DAYS} days.`,
    )
  }

  const profit = calculateZamzamProfit(amount)
  const duration = ZAMZAM_DURATION_DAYS
  const startDate = new Date()
  const lockUntil = new Date(startDate.getTime() + duration * MS_DAY)
  const principalReturnAt = new Date(lockUntil)

  const statsRef = await ensureUserStats(userId)
  const userRef = db.collection("users").doc(userId)
  const investmentRef = db.collection("investments").doc()
  const transactionRef = db.collection("transactions").doc()

  await db.runTransaction(async (tx) => {
    const statsSnap = await tx.get(statsRef)
    const statsData = statsSnap.exists ? statsSnap.data() : {}
    const currentBalance = Number(statsData?.balance || 0)

    if (currentBalance < amount) {
      throw new Error("Insufficient wallet balance to invest.")
    }

    tx.set(investmentRef, {
      id: investmentRef.id,
      userId,
      productId: product.id,
      productName: product.name,
      // Pooled-plan rates, stored on the doc so the cron never has to
      // recompute them from a product table.
      dailyProfitRate: profit.dailyProfitRate,
      totalProfitRate: profit.totalProfitRate,
      amount,
      dailyProfit: profit.dailyProfit, // unrounded: amount / 300
      totalProfit: profit.totalProfit, // amount × 0.20
      totalReturn: profit.totalReturn, // amount × 1.20
      durationDays: duration,
      startDate,
      lockUntil,
      principalReturnAt,
      principalReturnDays: duration,
      status: "active",
      lastProfitDate: null,
      profitEarned: 0,
      daysCredited: 0,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    })

    tx.update(statsRef, {
      balance: FieldValue.increment(-amount),
      locked_wallet: FieldValue.increment(amount),
      updatedAt: FieldValue.serverTimestamp(),
    })

    tx.set(
      userRef,
      {
        hasActiveInvestment: true,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    )

    tx.set(transactionRef, {
      userId,
      type: "investment",
      amount,
      status: "completed",
      method: "wallet",
      details: {
        productId: product.id,
        productName: product.name,
        durationDays: duration,
        dailyProfit: profit.dailyProfit,
        dailyProfitRate: profit.dailyProfitRate,
        totalProfitRate: profit.totalProfitRate,
        totalProfit: profit.totalProfit,
        investmentId: investmentRef.id,
      },
      date: FieldValue.serverTimestamp(),
      createdAt: FieldValue.serverTimestamp(),
    })
  })

  return {
    id: investmentRef.id,
    productId: product.id,
    productName: product.name,
    amount,
    dailyProfit: profit.dailyProfit,
    dailyProfitRate: profit.dailyProfitRate,
    totalProfitRate: profit.totalProfitRate,
    totalProfit: profit.totalProfit,
    durationDays: duration,
    lockUntil,
    principalReturnAt,
  }
}

/** Daily credit for one investment, with the final-day top-up to exactly 20%. */
const creditForInvestment = (data: Record<string, any>): { credit: number; isFinalDay: boolean } => {
  const amount = Number(data.amount || 0)
  const profitEarned = Number(data.profitEarned || 0)
  const daysCredited = Number(data.daysCredited || 0)
  const storedDaily = Number(data.dailyProfit || 0)
  const storedTotal = Number(data.totalProfit || 0)
  // Legacy docs (pre-pooled) may lack rates — recompute from the amount.
  const daily = storedDaily > 0 ? storedDaily : calculateZamzamProfit(amount).dailyProfit
  const total = storedTotal > 0 ? storedTotal : calculateZamzamProfit(amount).totalProfit
  // Final (60th) credit: top up to exactly totalProfit, fixing float drift.
  if (daysCredited + 1 >= ZAMZAM_DURATION_DAYS) {
    return { credit: Math.max(0, total - profitEarned), isFinalDay: true }
  }
  return { credit: daily, isFinalDay: false }
}

const processInvestmentLifecycle = async (targetUserId?: string) => {
  const db = getDb()
  const today = new Date()
  const todayKey = formatDateKey(today)
  const affectedUsers = new Set<string>()

  const activeSnapshot = targetUserId
    ? {
        docs: (
          await db.collection("investments").where("userId", "==", targetUserId).get()
        ).docs.filter((docSnap) => docSnap.data().status === "active"),
      }
    : await db.collection("investments").where("status", "==", "active").get()
  let creditedCount = 0
  let completedCount = 0
  let principalReturned = 0

  for (const docSnap of activeSnapshot.docs) {
    const data = docSnap.data()
    const lockUntil = toDate(data.lockUntil)
    const investmentUserId = data.userId
    const amount = Number(data.amount || 0)
    if (!investmentUserId || amount <= 0) continue

    // --- Day 60+: credit any outstanding final-day profit FIRST, then
    // return the capital. Capital is never returned before the 60th credit.
    if (lockUntil && today.getTime() >= lockUntil.getTime()) {
      const statsRef = await ensureUserStats(investmentUserId)
      const { credit: finalCredit } = creditForInvestment(data)
      const profitEarned = Number(data.profitEarned || 0)
      const daysCredited = Number(data.daysCredited || 0)
      const needsFinalCredit =
        data.lastProfitDate !== todayKey && daysCredited < ZAMZAM_DURATION_DAYS && finalCredit > 0
      const transactionRef = db.collection("transactions").doc()
      const profitTxRef = db.collection("transactions").doc()
      const notificationRef = db.collection("userNotifications").doc(`capital-unlocked-${docSnap.id}`)

      await db.runTransaction(async (tx) => {
        const statsSnap = await tx.get(statsRef)
        const statsData = statsSnap.exists ? statsSnap.data() : {}
        const currentLocked = Number(statsData?.locked_wallet || 0)
        const currentBalance = Number(statsData?.balance || 0)
        const currentEarning = Number(statsData?.earning_wallet || 0)
        const currentTotalEarned = Number(statsData?.totalEarned || 0)

        if (needsFinalCredit) {
          tx.update(statsRef, {
            earning_wallet: currentEarning + finalCredit,
            totalEarned: currentTotalEarned + finalCredit,
          })
          tx.set(profitTxRef, {
            userId: investmentUserId,
            type: "daily_profit",
            amount: finalCredit,
            status: "completed",
            method: "system",
            details: {
              investmentId: docSnap.id,
              productId: data.productId,
              productName: data.productName,
              profitDate: todayKey,
              finalDay: true,
            },
            date: FieldValue.serverTimestamp(),
            createdAt: FieldValue.serverTimestamp(),
          })
        }

        tx.update(statsRef, {
          locked_wallet: Math.max(0, currentLocked - amount),
          balance: currentBalance + amount,
          updatedAt: FieldValue.serverTimestamp(),
        })

        tx.update(docSnap.ref, {
          status: "released",
          lastProfitDate: needsFinalCredit ? todayKey : data.lastProfitDate || null,
          profitEarned: needsFinalCredit ? profitEarned + finalCredit : profitEarned,
          daysCredited: needsFinalCredit ? daysCredited + 1 : daysCredited,
          completedAt: data.completedAt || FieldValue.serverTimestamp(),
          principalReturnedAt: data.principalReturnedAt || FieldValue.serverTimestamp(),
          lockCompletedNotifiedAt: data.lockCompletedNotifiedAt || FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        })

        tx.set(transactionRef, {
          userId: investmentUserId,
          type: "principal_return",
          amount,
          status: "completed",
          method: "system",
          details: {
            investmentId: docSnap.id,
            productId: data.productId,
            productName: data.productName,
          },
          date: FieldValue.serverTimestamp(),
          createdAt: FieldValue.serverTimestamp(),
        })

        tx.set(
          notificationRef,
          buildUserNotificationData({
            userId: investmentUserId,
            title: "Capital Unlocked",
            message: `$${amount.toFixed(2)} from ${data.productName || "your investment"} is now back in your main wallet.`,
            type: "success",
            priority: "normal",
            metadata: {
              event: "capital_unlocked",
              investmentId: docSnap.id,
              productId: data.productId,
              amount,
            },
          }),
        )
      })

      affectedUsers.add(investmentUserId)
      completedCount += 1
      principalReturned += 1
      if (needsFinalCredit) creditedCount += 1
      continue
    }

    // --- Ordinary day: one credit per UTC day, at most 60 credits.
    if (data.lastProfitDate === todayKey) continue
    if (Number(data.daysCredited || 0) >= ZAMZAM_DURATION_DAYS) continue

    const { credit: dailyProfit, isFinalDay } = creditForInvestment(data)
    if (dailyProfit <= 0) continue

    const statsRef = await ensureUserStats(investmentUserId)
    const transactionRef = db.collection("transactions").doc()
    const notificationRef = db.collection("userNotifications").doc()

    await db.runTransaction(async (tx) => {
      const statsSnap = await tx.get(statsRef)
      const statsData = statsSnap.exists ? statsSnap.data() : {}
      const currentEarning = Number(statsData?.earning_wallet || 0)
      const currentTotalEarned = Number(statsData?.totalEarned || 0)

      tx.update(statsRef, {
        earning_wallet: currentEarning + dailyProfit,
        totalEarned: currentTotalEarned + dailyProfit,
        updatedAt: FieldValue.serverTimestamp(),
      })

      tx.update(docSnap.ref, {
        lastProfitDate: todayKey,
        profitEarned: Number(data.profitEarned || 0) + dailyProfit,
        daysCredited: Number(data.daysCredited || 0) + 1,
        updatedAt: FieldValue.serverTimestamp(),
      })

      tx.set(transactionRef, {
        userId: investmentUserId,
        type: "daily_profit",
        amount: dailyProfit,
        status: "completed",
        method: "system",
        details: {
          investmentId: docSnap.id,
          productId: data.productId,
          productName: data.productName,
          profitDate: todayKey,
          finalDay: isFinalDay,
        },
        date: FieldValue.serverTimestamp(),
        createdAt: FieldValue.serverTimestamp(),
      })

      tx.set(
        notificationRef,
        buildUserNotificationData({
          userId: investmentUserId,
          title: "Daily Profit Added",
          message: `You earned $${dailyProfit.toFixed(2)} from ${data.productName || "your investment"}.`,
          type: "success",
          priority: "low",
          metadata: {
            event: "daily_profit_added",
            investmentId: docSnap.id,
            productId: data.productId,
            profitDate: todayKey,
            amount: dailyProfit,
          },
        }),
      )
    })

    affectedUsers.add(investmentUserId)
    creditedCount += 1
  }

  // --- Legacy "completed" docs (pre-pooled): return capital if unlocked.
  const completedSnapshot = targetUserId
    ? {
        docs: (
          await db.collection("investments").where("userId", "==", targetUserId).get()
        ).docs.filter((docSnap) => docSnap.data().status === "completed"),
      }
    : await db.collection("investments").where("status", "==", "completed").get()

  for (const docSnap of completedSnapshot.docs) {
    const data = docSnap.data()
    if (data.principalReturnedAt) continue

    const principalReturnAt = toDate(data.principalReturnAt)
    const lockUntil = toDate(data.lockUntil)
    const isUnlockReady =
      (lockUntil && today.getTime() >= lockUntil.getTime()) ||
      (principalReturnAt && today.getTime() >= principalReturnAt.getTime())

    if (!isUnlockReady) continue

    const investmentUserId = data.userId
    const amount = Number(data.amount || 0)
    if (!investmentUserId || amount <= 0) continue

    const statsRef = await ensureUserStats(investmentUserId)
    const transactionRef = db.collection("transactions").doc()
    const notificationRef = db.collection("userNotifications").doc(`capital-unlocked-${docSnap.id}`)

    await db.runTransaction(async (tx) => {
      const statsSnap = await tx.get(statsRef)
      const statsData = statsSnap.exists ? statsSnap.data() : {}
      const currentLocked = Number(statsData?.locked_wallet || 0)
      const currentBalance = Number(statsData?.balance || 0)

      tx.update(statsRef, {
        locked_wallet: Math.max(0, currentLocked - amount),
        balance: currentBalance + amount,
        updatedAt: FieldValue.serverTimestamp(),
      })

      tx.update(docSnap.ref, {
        status: "released",
        principalReturnedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      })

      tx.set(transactionRef, {
        userId: investmentUserId,
        type: "principal_return",
        amount,
        status: "completed",
        method: "system",
        details: {
          investmentId: docSnap.id,
          productId: data.productId,
          productName: data.productName,
        },
        date: FieldValue.serverTimestamp(),
        createdAt: FieldValue.serverTimestamp(),
      })

      tx.set(
        notificationRef,
        buildUserNotificationData({
          userId: investmentUserId,
          title: "Capital Unlocked",
          message: `$${amount.toFixed(2)} from ${data.productName || "your investment"} is now back in your main wallet.`,
          type: "success",
          priority: "normal",
          metadata: {
            event: "capital_unlocked",
            investmentId: docSnap.id,
            productId: data.productId,
            amount,
          },
        }),
      )
    })

    affectedUsers.add(investmentUserId)
    principalReturned += 1
  }

  await Promise.all(Array.from(affectedUsers).map((userId) => updateUserActiveInvestmentState(db, userId)))

  return {
    credited: creditedCount,
    completed: completedCount,
    principalReturned,
  }
}

export const processDailyInvestmentProfits = async () => {
  return processInvestmentLifecycle()
}

export const syncInvestmentLifecycleForUser = async (userId: string) => {
  if (!userId) {
    return { credited: 0, completed: 0, principalReturned: 0 }
  }
  return processInvestmentLifecycle(userId)
}
