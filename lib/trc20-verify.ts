/**
 * Zamzam Invest — TRC20 USDT deposit auto-approval: pure decision logic
 * (owner approved 2026-12-13, WITH admin manual override kept).
 *
 * This module is deliberately free of network and Firestore access so the
 * money decision can be unit-tested with fixture TronGrid responses
 * (tests/trc20-verify.test.mjs). The API route fetches TronGrid data and
 * passes it here; every doubtful outcome falls back to manual admin
 * review — never auto-credit on doubt.
 *
 * On-chain facts used:
 * - USDT (TRC20) contract: TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t, 6 decimals.
 * - TronGrid `walletsolidity/gettransactioninfobyid` only returns
 *   solidified (irreversible) transactions; `receipt.result === "SUCCESS"`
 *   means the contract call did not revert.
 * - TronGrid `/v1/transactions/{txid}/events` returns decoded events;
 *   Transfer `result.from` / `result.to` are hex addresses (41 + 20 bytes)
 *   in practice, but base58 is also accepted here.
 */

export const USDT_TRC20_CONTRACT = "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t"
export const USDT_DECIMALS = 6
/** Tolerate up to 1 USDT short (exchange/network fee taken from amount). */
export const AMOUNT_TOLERANCE_USDT = 1
/** Auto-approve only transactions from the last 7 days. */
export const MAX_TX_AGE_MS = 7 * 24 * 60 * 60 * 1000

export type Trc20Decision =
  | { kind: "approve"; receivedAmount: number; fromAddress: string }
  | { kind: "manual_review"; reason: string; receivedAmount?: number; fromAddress?: string }
  | { kind: "not_found_yet"; reason: string }
  | { kind: "tx_failed"; reason: string }

export interface Trc20EventLike {
  contract_address?: string
  event_name?: string
  block_timestamp?: number
  result?: { from?: string; to?: string; value?: string }
}

export interface Trc20TxInfoLike {
  id?: string
  blockNumber?: number
  blockTimeStamp?: number
  receipt?: { result?: string }
  // Some responses carry the failure reason instead of a receipt.
  result?: string
}

const BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"

/** Decode a base58check TRON address to its 21-byte hex form (41 + 20 bytes). */
export function tronAddressToHex(address: string): string | null {
  const trimmed = String(address || "").trim()
  if (!/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(trimmed)) return null
  // BigInt base58 decode; 34 chars is tiny, this is exact.
  let value = BigInt(0)
  for (const ch of trimmed) {
    const idx = BASE58_ALPHABET.indexOf(ch)
    if (idx < 0) return null
    value = value * BigInt(58) + BigInt(idx)
  }
  let hex = value.toString(16)
  if (hex.length % 2) hex = `0${hex}`
  // 25 bytes total: 21 payload + 4 checksum. Left-pad if leading zeros ate bytes.
  hex = hex.padStart(50, "0")
  if (hex.length !== 50) return null
  const payload = hex.slice(0, 42)
  if (!payload.startsWith("41")) return null
  return payload.toLowerCase()
}

/** True when an event address (hex 41… or base58 T…) is our wallet. */
export function isOurWallet(eventAddress: string | undefined, ourWalletBase58: string): boolean {
  if (!eventAddress) return false
  const candidate = String(eventAddress).trim()
  if (candidate === ourWalletBase58) return true
  const ourHex = tronAddressToHex(ourWalletBase58)
  if (!ourHex) return false
  return candidate.toLowerCase() === ourHex
}

export function isValidTxid(txid: unknown): txid is string {
  return typeof txid === "string" && /^[0-9a-fA-F]{64}$/.test(txid.trim())
}

export function normalizeTxid(txid: string): string {
  return txid.trim().toLowerCase()
}

/**
 * Decide what to do with a deposit given on-chain data.
 *
 * @param txInfo  walletsolidity gettransactioninfobyid body, or null/{} when
 *                TronGrid does not know the tx (yet / not solidified).
 * @param events  /v1/transactions/{txid}/events `data` array, or null when
 *                the fetch failed (caller treats null as retry, not here).
 */
export function decideTrc20Deposit(input: {
  txInfo: Trc20TxInfoLike | null
  events: Trc20EventLike[] | null
  ourWallet: string
  requestedAmount: number
  minDepositUsdt: number
  nowMs: number
}): Trc20Decision {
  const { txInfo, events, ourWallet, requestedAmount, minDepositUsdt, nowMs } = input

  if (!txInfo || (!txInfo.id && !txInfo.blockNumber)) {
    return { kind: "not_found_yet", reason: "transaction_not_found_or_not_confirmed" }
  }

  const receiptResult = String(txInfo.receipt?.result || "").toUpperCase()
  if (receiptResult && receiptResult !== "SUCCESS") {
    return { kind: "tx_failed", reason: `receipt_${receiptResult.toLowerCase()}` }
  }
  if (!receiptResult) {
    // Solidified info without a receipt result: cannot prove success.
    return { kind: "manual_review", reason: "missing_receipt_result" }
  }

  if (!events || events.length === 0) {
    return { kind: "manual_review", reason: "no_events_for_transaction" }
  }

  const transfers = events.filter((e) => String(e.event_name || "") === "Transfer")
  if (transfers.length === 0) {
    return { kind: "manual_review", reason: "no_transfer_event" }
  }

  const usdtTransfers = transfers.filter(
    (e) => String(e.contract_address || "") === USDT_TRC20_CONTRACT,
  )
  if (usdtTransfers.length === 0) {
    return { kind: "manual_review", reason: "wrong_contract_not_usdt" }
  }

  const toUs = usdtTransfers.filter((e) => isOurWallet(e.result?.to, ourWallet))
  if (toUs.length === 0) {
    return { kind: "manual_review", reason: "wrong_recipient_not_our_wallet" }
  }
  if (toUs.length > 1) {
    // Multiple USDT transfers to us in one tx: do not guess which is the
    // deposit. Admin reviews with the full picture.
    return { kind: "manual_review", reason: "multiple_transfers_to_wallet" }
  }

  const transfer = toUs[0]
  const rawValue = String(transfer.result?.value || "")
  if (!/^\d+$/.test(rawValue)) {
    return { kind: "manual_review", reason: "unreadable_transfer_value" }
  }
  // value is in micro-USDT. Amounts here are <= ~1e6 USDT => raw <= 1e12,
  // exactly representable; still divide via BigInt-safe path.
  const receivedAmount = Number(BigInt(rawValue)) / 10 ** USDT_DECIMALS
  const fromAddress = String(transfer.result?.from || "")

  if (!Number.isFinite(receivedAmount) || receivedAmount <= 0) {
    return { kind: "manual_review", reason: "zero_or_invalid_amount", receivedAmount, fromAddress }
  }

  const txTimeMs = Number(txInfo.blockTimeStamp || transfer.block_timestamp || 0)
  if (!txTimeMs || !Number.isFinite(txTimeMs)) {
    return { kind: "manual_review", reason: "missing_tx_timestamp", receivedAmount, fromAddress }
  }
  if (nowMs - txTimeMs > MAX_TX_AGE_MS) {
    return { kind: "manual_review", reason: "transaction_older_than_7_days", receivedAmount, fromAddress }
  }
  if (txTimeMs - nowMs > 60 * 60 * 1000) {
    return { kind: "manual_review", reason: "transaction_timestamp_in_future", receivedAmount, fromAddress }
  }

  if (receivedAmount < minDepositUsdt) {
    return { kind: "manual_review", reason: "below_minimum_deposit", receivedAmount, fromAddress }
  }
  if (receivedAmount < requestedAmount - AMOUNT_TOLERANCE_USDT) {
    return { kind: "manual_review", reason: "amount_mismatch_less_than_requested", receivedAmount, fromAddress }
  }

  // Credit the actual received amount (never more than received; if the
  // user sent more than requested, the extra is theirs).
  return { kind: "approve", receivedAmount, fromAddress }
}
