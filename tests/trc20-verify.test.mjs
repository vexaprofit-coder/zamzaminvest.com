/**
 * Unit tests for lib/trc20-verify.ts pure decision logic.
 * Run: node --experimental-strip-types --test tests/trc20-verify.test.mjs
 * Fixtures mirror TronGrid shapes: walletsolidity gettransactioninfobyid
 * body + /v1/transactions/{txid}/events data array (hex addresses).
 */
import { test } from "node:test"
import assert from "node:assert/strict"

import {
  decideTrc20Deposit,
  isValidTxid,
  tronAddressToHex,
  USDT_TRC20_CONTRACT,
} from "../lib/trc20-verify.ts"

const OUR_WALLET = "TN1Q65epxZGQu9KgLjuj9X6ea5YSXmG3WS"
const OUR_HEX = tronAddressToHex(OUR_WALLET)
const SENDER_HEX = "41" + "11".repeat(20)
const NOW = 1_800_000_000_000

const txInfo = (overrides = {}) => ({
  id: "a".repeat(64),
  blockNumber: 70000000,
  blockTimeStamp: NOW - 60_000,
  receipt: { result: "SUCCESS" },
  ...overrides,
})

const transferEvent = (overrides = {}) => ({
  contract_address: USDT_TRC20_CONTRACT,
  event_name: "Transfer",
  block_timestamp: NOW - 60_000,
  result: { from: SENDER_HEX, to: OUR_HEX, value: "100000000" }, // 100 USDT
  ...overrides,
})

const decide = (overrides = {}) =>
  decideTrc20Deposit({
    txInfo: txInfo(),
    events: [transferEvent()],
    ourWallet: OUR_WALLET,
    requestedAmount: 100,
    minDepositUsdt: 100,
    nowMs: NOW,
    ...overrides,
  })

test("exact amount approves and credits received", () => {
  const d = decide()
  assert.equal(d.kind, "approve")
  assert.equal(d.receivedAmount, 100)
})

test("fee-short within 1 USDT tolerance approves at received amount", () => {
  const d = decide({
    requestedAmount: 500,
    events: [transferEvent({ result: { from: SENDER_HEX, to: OUR_HEX, value: "499500000" } })],
  })
  assert.equal(d.kind, "approve")
  assert.equal(d.receivedAmount, 499.5)
})

test("fee-short below the 100 minimum still goes to manual review", () => {
  // Spec: auto-approve only when received >= minimum AND >= requested - 1.
  const d = decide({
    events: [transferEvent({ result: { from: SENDER_HEX, to: OUR_HEX, value: "99500000" } })],
  })
  assert.equal(d.kind, "manual_review")
  assert.equal(d.reason, "below_minimum_deposit")
})

test("sent more than requested credits the full received amount", () => {
  const d = decide({
    events: [transferEvent({ result: { from: SENDER_HEX, to: OUR_HEX, value: "150000000" } })],
  })
  assert.equal(d.kind, "approve")
  assert.equal(d.receivedAmount, 150)
})

test("base58 recipient address also matches", () => {
  const d = decide({
    events: [transferEvent({ result: { from: SENDER_HEX, to: OUR_WALLET, value: "100000000" } })],
  })
  assert.equal(d.kind, "approve")
})

test("amount mismatch beyond tolerance goes to manual review", () => {
  const d = decide({
    requestedAmount: 500,
    events: [transferEvent({ result: { from: SENDER_HEX, to: OUR_HEX, value: "100000000" } })],
  })
  assert.equal(d.kind, "manual_review")
  assert.equal(d.reason, "amount_mismatch_less_than_requested")
  assert.equal(d.receivedAmount, 100)
})

test("below minimum deposit goes to manual review", () => {
  const d = decide({
    requestedAmount: 50,
    events: [transferEvent({ result: { from: SENDER_HEX, to: OUR_HEX, value: "50000000" } })],
  })
  assert.equal(d.kind, "manual_review")
  assert.equal(d.reason, "below_minimum_deposit")
})

test("wrong contract (not USDT) goes to manual review", () => {
  const d = decide({ events: [transferEvent({ contract_address: "TXLAQ63Xg1NAzckPwKHvzw7CSEmLMEqcdj" })] })
  assert.equal(d.kind, "manual_review")
  assert.equal(d.reason, "wrong_contract_not_usdt")
  assert.equal(d.receivedAmount, undefined)
})

test("wrong recipient goes to manual review without received amount", () => {
  const d = decide({
    events: [transferEvent({ result: { from: SENDER_HEX, to: "41" + "22".repeat(20), value: "100000000" } })],
  })
  assert.equal(d.kind, "manual_review")
  assert.equal(d.reason, "wrong_recipient_not_our_wallet")
  assert.equal(d.receivedAmount, undefined)
})

test("failed transaction is reported, never credited", () => {
  const d = decide({ txInfo: txInfo({ receipt: { result: "REVERT" } }) })
  assert.equal(d.kind, "tx_failed")
})

test("unknown / unconfirmed transaction is not_found_yet", () => {
  assert.equal(decide({ txInfo: null, events: null }).kind, "not_found_yet")
  assert.equal(decide({ txInfo: {}, events: [] }).kind, "not_found_yet")
})

test("old transaction (>7 days) goes to manual review", () => {
  const d = decide({ txInfo: txInfo({ blockTimeStamp: NOW - 8 * 24 * 60 * 60 * 1000 }) })
  assert.equal(d.kind, "manual_review")
  assert.equal(d.reason, "transaction_older_than_7_days")
})

test("multiple transfers to wallet in one tx goes to manual review", () => {
  const d = decide({ events: [transferEvent(), transferEvent()] })
  assert.equal(d.kind, "manual_review")
  assert.equal(d.reason, "multiple_transfers_to_wallet")
})

test("missing receipt result goes to manual review", () => {
  const d = decide({ txInfo: txInfo({ receipt: {} }) })
  assert.equal(d.kind, "manual_review")
})

test("txid format validation", () => {
  assert.equal(isValidTxid("a".repeat(64)), true)
  assert.equal(isValidTxid("A1".repeat(32)), true)
  assert.equal(isValidTxid("xyz"), false)
  assert.equal(isValidTxid("g".repeat(64)), false)
  assert.equal(isValidTxid("a".repeat(63)), false)
  assert.equal(isValidTxid(123), false)
})
