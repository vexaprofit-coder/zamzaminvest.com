/**
 * Zamzam Invest — server-side chat writes (Admin SDK).
 *
 * Used by server flows (investment activation) to post assistant messages
 * into a user's thread. The message is built from the user's REAL numbers
 * only. Language: the user's stored chat language when known, else English.
 * All failures are swallowed by the caller — a chat message must never fail
 * an investment.
 */
import { FieldValue, type Firestore } from "firebase-admin/firestore"

import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { ar, en, ur } from "@/lib/zamzam-i18n"
import { ZAMZAM_TIERS, getZamzamTier } from "@/lib/zamzam-investment-data"

const getDb = () => ensureAdminInitialized().db

const fmtUsd = (n: number) =>
  `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const fill = (template: string, values: Record<string, string>) =>
  Object.entries(values).reduce((acc, [k, v]) => acc.replaceAll(`{${k}}`, v), template)

const templatesFor = (language: string) =>
  language === "ar" ? ar.chat : language === "ur" ? ur.chat : en.chat

export const postAssistantChatMessage = async (
  db: Firestore,
  userId: string,
  text: string,
) => {
  const messageRef = db.collection("chatMessages").doc()
  const chatRef = db.collection("chats").doc(userId)
  await db.runTransaction(async (tx) => {
    const chatSnap = await tx.get(chatRef)
    const wasClosed = chatSnap.exists && chatSnap.data?.()?.status === "closed"
    tx.set(messageRef, {
      chatId: userId,
      userId,
      sender: "assistant",
      text,
      createdAt: FieldValue.serverTimestamp(),
      readByUser: false,
      readByAdmin: true,
    })
    tx.set(
      chatRef,
      {
        userId,
        lastMessage: text.slice(0, 200),
        lastMessageAt: FieldValue.serverTimestamp(),
        unreadUser: FieldValue.increment(1),
        updatedAt: FieldValue.serverTimestamp(),
        // A fresh assistant message is new activity: if the thread was
        // closed (12h session expiry or admin close), reopen it so the user
        // actually sees the message instead of a closed panel — and
        // archive the old thread (item X): threadStartedAt = now hides
        // the closed thread's messages from the user panel. An already
        // open thread keeps its threadStartedAt (its history stays).
        status: "open",
        closedAt: null,
        closedReason: null,
        ...(wasClosed ? { threadStartedAt: FieldValue.serverTimestamp() } : {}),
      },
      { merge: true },
    )
  })
  return messageRef.id
}

/**
 * Tier-upgrade upsell after an investment is activated: congratulations +
 * the gap to the NEXT tier (real numbers) + the daily-profit reminder.
 * Also posts a "roll over" reminder when the cycle is about to end — the
 * caller (daily cron) uses sendCycleEndingReminder for that.
 */
export const sendInvestmentActivatedChatMessage = async (input: {
  userId: string
  displayName: string
  amount: number
  tierId: string
  tierName: string
  dailyProfit: number
}) => {
  const db = getDb()
  const chatSnap = await db.collection("chats").doc(input.userId).get().catch(() => null)
  // Human handover active — the admin is handling this thread; the
  // assistant stays silent until the admin hands it back.
  if (chatSnap?.data?.()?.needsHuman === true) return null
  const language = String(chatSnap?.data?.()?.language || "en")
  const t = templatesFor(language)

  const tier = getZamzamTier(input.amount)
  const next = ZAMZAM_TIERS.find((x) => x.minAmount > tier.maxAmount)
  const nextTierLine = next
    ? fill(t.nextTierLine, {
        gap: fmtUsd(next.minAmount - input.amount),
        nextTier: next.name,
        nextRate: String(Math.round(next.totalProfitRate * 100)),
      })
    : t.topTierLine

  const text = fill(t.upsellReply, {
    name: input.displayName || "friend",
    amount: fmtUsd(input.amount),
    tier: input.tierName,
    rate: String(Math.round(tier.totalProfitRate * 100)),
    daily: fmtUsd(input.dailyProfit),
    nextTierLine,
  })

  return postAssistantChatMessage(db, input.userId, text)
}

/** Day-55 roll-over reminder: 5 days before the capital unlocks. */
export const sendCycleEndingReminder = async (input: {
  userId: string
  displayName: string
  amount: number
  unlockDate: Date
}) => {
  const db = getDb()
  const chatSnap = await db.collection("chats").doc(input.userId).get().catch(() => null)
  // Human handover active — the admin is handling this thread; the
  // assistant stays silent until the admin hands it back.
  if (chatSnap?.data?.()?.needsHuman === true) return null
  const language = String(chatSnap?.data?.()?.language || "en")
  const t = templatesFor(language)
  void t
  const text =
    language === "ar"
      ? `مرحبًا ${input.displayName}! رأس مالك ${fmtUsd(input.amount)} يتحرر خلال 5 أيام (${input.unlockDate.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}). يمكنك إعادة استثماره في دورة جديدة مدتها 60 يومًا فور تحرره — وكلما زاد المبلغ، زاد العائد المستهدف (حتى 60٪ شهريًا). الأهداف ليست مضمونة.`
      : language === "ur"
        ? `سلام ${input.displayName}! آپ کا سرمایہ ${fmtUsd(input.amount)} 5 دن میں آزاد ہوگا (${input.unlockDate.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}). آزاد ہوتے ہی اسے نئے 60 دن کے سائیکل میں دوبارہ لگا سکتے ہیں — جتنی بڑی رقم، اتنا بڑا ہدف منافع (60٪ ماہانہ تک)۔ اہداف کی ضمانت نہیں۔`
        : `Hello ${input.displayName}! Your capital of ${fmtUsd(input.amount)} unlocks in 5 days (${input.unlockDate.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}). You can roll it straight into a new 60-day cycle as soon as it lands — and the bigger the amount, the bigger the target return (up to 60% per month). Targets are not guaranteed.`
  return postAssistantChatMessage(db, input.userId, text)
}
