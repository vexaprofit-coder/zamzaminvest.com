/**
 * Zamzam Invest — TronGrid read-only client for TRC20 deposit verification
 * (2026-12-13). Server-side only.
 *
 * Works without an API key (public rate limits); set TRONGRID_API_KEY in
 * the environment to raise limits — it is sent as the TRON-PRO-API-KEY
 * header when present. Every failure throws TronGridUnavailableError so
 * the caller can tell the user to retry and leave the deposit untouched
 * for manual review.
 */
import type { Trc20EventLike, Trc20TxInfoLike } from "@/lib/trc20-verify"

export class TronGridUnavailableError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "TronGridUnavailableError"
  }
}

const TRONGRID_BASE = "https://api.trongrid.io"
const FETCH_TIMEOUT_MS = 10_000

async function tronGridFetch(path: string, init?: RequestInit): Promise<any> {
  const apiKey = (process.env.TRONGRID_API_KEY || "").trim()
  let res: Response
  try {
    res = await fetch(`${TRONGRID_BASE}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(apiKey ? { "TRON-PRO-API-KEY": apiKey } : {}),
        ...(init?.headers || {}),
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      cache: "no-store",
    })
  } catch (error: any) {
    throw new TronGridUnavailableError(`TronGrid request failed: ${error?.message || error}`)
  }
  if (res.status === 429 || res.status >= 500) {
    throw new TronGridUnavailableError(`TronGrid unavailable (HTTP ${res.status})`)
  }
  if (!res.ok) {
    throw new TronGridUnavailableError(`TronGrid error (HTTP ${res.status})`)
  }
  try {
    return await res.json()
  } catch {
    throw new TronGridUnavailableError("TronGrid returned unreadable response")
  }
}

/**
 * Solidified transaction info. Returns null when TronGrid does not know
 * the tx yet or it is not solidified (empty object response) — the
 * caller reports "not found yet, try again in a minute".
 */
export async function fetchSolidifiedTxInfo(txid: string): Promise<Trc20TxInfoLike | null> {
  const body = await tronGridFetch("/walletsolidity/gettransactioninfobyid", {
    method: "POST",
    body: JSON.stringify({ value: txid }),
  })
  if (!body || typeof body !== "object" || (!body.id && !body.blockNumber)) return null
  return body as Trc20TxInfoLike
}

/** Decoded events for a transaction (Transfer events included). */
export async function fetchTxEvents(txid: string): Promise<Trc20EventLike[]> {
  const body = await tronGridFetch(`/v1/transactions/${encodeURIComponent(txid)}/events`)
  const data = Array.isArray(body?.data) ? body.data : []
  return data as Trc20EventLike[]
}
