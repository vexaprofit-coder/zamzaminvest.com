"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ArrowLeft, Copy, CheckCircle, AlertTriangle, Smartphone, Monitor, DollarSign } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { useToast } from "@/hooks/use-toast"
import Image from "next/image"
import { ZAMZAM_DEPOSIT, getZamzamTrc20Wallet, isZamzamTrc20WalletConfigured } from "@/lib/zamzam-config"

/**
 * TRC20 wallet — SINGLE SOURCE OF TRUTH: getZamzamTrc20Wallet() (env
 * NEXT_PUBLIC_ZAMZAM_TRC20_WALLET first, then lib/zamzam-config.ts
 * ZAMZAM_DEPOSIT). Never hard-code an address here. Live wallet (Gamca,
 * 2026-12-01 14:35): TN1Q65epxZGQu9KgLjuj9X6ea5YSXmG3WS. QR image
 * ZAMZAM_DEPOSIT.qrImage was decode-verified to encode exactly this address.
 */
const TRC20_WALLET_ADDRESS = getZamzamTrc20Wallet()
const isWalletConfigured = isZamzamTrc20WalletConfigured()

export default function TRC20GuidePage() {
  const router = useRouter()
  const { toast } = useToast()
  const [copied, setCopied] = useState(false)

  const trc20Address = TRC20_WALLET_ADDRESS

  const copyToClipboard = async () => {
    if (!isWalletConfigured) {
      toast({
        title: "Wallet not configured",
        description: "The Zamzam Invest TRC20 wallet address is misconfigured. Please contact support.",
        variant: "destructive",
      })
      return
    }
    try {
      await navigator.clipboard.writeText(trc20Address)
      setCopied(true)
      toast({
        title: "Copied!",
        description: "TRC20 address copied to clipboard",
        duration: 2000,
      })
      setTimeout(() => setCopied(false), 2000)
    } catch (err) {
      toast({
        title: "Error",
        description: "Failed to copy address",
        variant: "destructive",
      })
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center mb-8">
          <Button onClick={() => router.back()} variant="outline" size="sm" className="mr-4">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">TRC20 USDT Sending Guide</h1>
            <p className="text-gray-600 mt-2">Complete step-by-step guide for sending USDT via TRC20 network</p>
          </div>
        </div>

        {/* Important Notice */}
        <Card className="mb-8 border-red-200 bg-red-50">
          <CardHeader>
            <CardTitle className="text-red-800 flex items-center">
              <AlertTriangle className="h-5 w-5 mr-2" />
              ⚠️ CRITICAL: TRC20 Network Only
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 text-red-700">
              <p>
                • <strong>ONLY use TRC20 network</strong> - Other networks will result in permanent loss of funds
              </p>
              <p>
                • <strong>Double-check the address</strong> before sending
              </p>
              <p>
                • <strong>Send the exact amount</strong> as specified in your deposit
              </p>
              <p>
                • <strong>Save your transaction ID</strong> for verification
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Our Address */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="flex items-center">
              <Copy className="h-5 w-5 mr-2" />
              Our TRC20 USDT Address
            </CardTitle>
            <CardDescription>Copy this address to send your USDT</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center space-x-2 mb-4">
              <div className="flex-1 p-3 bg-gray-100 rounded-lg font-mono text-sm break-all">{trc20Address}</div>
              <Button onClick={copyToClipboard} variant="outline" disabled={!isWalletConfigured}>
                {copied ? <CheckCircle className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
              </Button>
            </div>
            {!isWalletConfigured ? (
              <p className="mb-4 text-sm text-emerald-700">
                The Zamzam Invest TRC20 wallet is misconfigured — please contact support before sending any USDT.
              </p>
            ) : null}
            <div className="text-center">
              <div className="bg-white p-4 rounded-lg border inline-block">
                <Image
                  src={ZAMZAM_DEPOSIT.qrImage}
                  alt="Zamzam Invest TRC20 wallet QR code"
                  width={150}
                  height={150}
                  className="mx-auto"
                />
              </div>
              <p className="text-xs text-gray-500 mt-2">QR Code for easy scanning</p>
            </div>
          </CardContent>
        </Card>

        {/* Exchange Guides */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          {/* Binance Guide */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <div className="w-8 h-8 bg-emerald-400 rounded-full flex items-center justify-center mr-3">
                  <span className="text-black font-bold text-sm">B</span>
                </div>
                Binance Exchange
              </CardTitle>
              <CardDescription>How to send USDT from Binance</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-start space-x-3">
                  <div className="bg-blue-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm font-bold">
                    1
                  </div>
                  <div>
                    <p className="font-medium">Open Binance App/Website</p>
                    <p className="text-sm text-gray-600">Log into your Binance account</p>
                  </div>
                </div>

                <div className="flex items-start space-x-3">
                  <div className="bg-blue-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm font-bold">
                    2
                  </div>
                  <div>
                    <p className="font-medium">Go to Wallet → Withdraw</p>
                    <p className="text-sm text-gray-600">Select "Withdraw" from your wallet</p>
                  </div>
                </div>

                <div className="flex items-start space-x-3">
                  <div className="bg-blue-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm font-bold">
                    3
                  </div>
                  <div>
                    <p className="font-medium">Select USDT</p>
                    <p className="text-sm text-gray-600">Choose USDT from the cryptocurrency list</p>
                  </div>
                </div>

                <div className="flex items-start space-x-3">
                  <div className="bg-blue-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm font-bold">
                    4
                  </div>
                  <div>
                    <p className="font-medium">Choose TRC20 Network</p>
                    <p className="text-sm text-gray-600">⚠️ IMPORTANT: Select "TRC20" network only</p>
                  </div>
                </div>

                <div className="flex items-start space-x-3">
                  <div className="bg-blue-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm font-bold">
                    5
                  </div>
                  <div>
                    <p className="font-medium">Enter Our Address</p>
                    <p className="text-sm text-gray-600">Paste our TRC20 address in the recipient field</p>
                  </div>
                </div>

                <div className="flex items-start space-x-3">
                  <div className="bg-blue-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm font-bold">
                    6
                  </div>
                  <div>
                    <p className="font-medium">Enter Amount & Send</p>
                    <p className="text-sm text-gray-600">Enter exact amount and confirm transaction</p>
                  </div>
                </div>

                <div className="flex items-start space-x-3">
                  <div className="bg-blue-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm font-bold">
                    7
                  </div>
                  <div>
                    <p className="font-medium">Save Transaction ID</p>
                    <p className="text-sm text-gray-600">Copy the transaction hash for verification</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Other Exchanges Guide */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <div className="w-8 h-8 bg-gray-600 rounded-full flex items-center justify-center mr-3">
                  <span className="text-white font-bold text-sm">E</span>
                </div>
                Other Exchanges
              </CardTitle>
              <CardDescription>General guide for other exchanges</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-start space-x-3">
                  <div className="bg-green-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm font-bold">
                    1
                  </div>
                  <div>
                    <p className="font-medium">Find Withdraw/Send Option</p>
                    <p className="text-sm text-gray-600">Look for "Withdraw", "Send", or "Transfer"</p>
                  </div>
                </div>

                <div className="flex items-start space-x-3">
                  <div className="bg-green-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm font-bold">
                    2
                  </div>
                  <div>
                    <p className="font-medium">Select USDT/Tether</p>
                    <p className="text-sm text-gray-600">Choose USDT from available cryptocurrencies</p>
                  </div>
                </div>

                <div className="flex items-start space-x-3">
                  <div className="bg-green-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm font-bold">
                    3
                  </div>
                  <div>
                    <p className="font-medium">Choose Network: TRC20</p>
                    <p className="text-sm text-gray-600">⚠️ Select TRC20/TRON network (NOT ERC20 or BEP20)</p>
                  </div>
                </div>

                <div className="flex items-start space-x-3">
                  <div className="bg-green-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm font-bold">
                    4
                  </div>
                  <div>
                    <p className="font-medium">Enter Recipient Address</p>
                    <p className="text-sm text-gray-600">Paste our TRC20 address</p>
                  </div>
                </div>

                <div className="flex items-start space-x-3">
                  <div className="bg-green-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm font-bold">
                    5
                  </div>
                  <div>
                    <p className="font-medium">Enter Amount</p>
                    <p className="text-sm text-gray-600">Enter the exact USDT amount</p>
                  </div>
                </div>

                <div className="flex items-start space-x-3">
                  <div className="bg-green-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm font-bold">
                    6
                  </div>
                  <div>
                    <p className="font-medium">Review & Confirm</p>
                    <p className="text-sm text-gray-600">Double-check all details before confirming</p>
                  </div>
                </div>

                <div className="flex items-start space-x-3">
                  <div className="bg-green-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm font-bold">
                    7
                  </div>
                  <div>
                    <p className="font-medium">Get Transaction Hash</p>
                    <p className="text-sm text-gray-600">Save the transaction ID for our records</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Mobile Wallet Guide */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="flex items-center">
              <Smartphone className="h-5 w-5 mr-2" />
              Mobile Wallets (Trust Wallet, TronLink, etc.)
            </CardTitle>
            <CardDescription>How to send from mobile wallets</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <h4 className="font-medium">Trust Wallet:</h4>
                <ol className="space-y-2 text-sm">
                  <li>1. Open Trust Wallet app</li>
                  <li>2. Tap on USDT (TRC20)</li>
                  <li>3. Tap "Send"</li>
                  <li>4. Scan our QR code or paste address</li>
                  <li>5. Enter amount and confirm</li>
                  <li>6. Save transaction hash</li>
                </ol>
              </div>

              <div className="space-y-4">
                <h4 className="font-medium">TronLink:</h4>
                <ol className="space-y-2 text-sm">
                  <li>1. Open TronLink wallet</li>
                  <li>2. Select USDT token</li>
                  <li>3. Click "Transfer"</li>
                  <li>4. Enter our TRC20 address</li>
                  <li>5. Enter amount and send</li>
                  <li>6. Copy transaction ID</li>
                </ol>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Common Mistakes */}
        <Card className="mb-8 border-emerald-200 bg-emerald-50">
          <CardHeader>
            <CardTitle className="text-emerald-800 flex items-center">
              <AlertTriangle className="h-5 w-5 mr-2" />❌ Common Mistakes to Avoid
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 text-emerald-800">
              <div className="flex items-start space-x-2">
                <span className="text-red-600 font-bold">❌</span>
                <div>
                  <p className="font-medium">Using Wrong Network</p>
                  <p className="text-sm">Don't use ERC20, BEP20, or other networks - only TRC20!</p>
                </div>
              </div>

              <div className="flex items-start space-x-2">
                <span className="text-red-600 font-bold">❌</span>
                <div>
                  <p className="font-medium">Wrong Address</p>
                  <p className="text-sm">Always copy-paste our address, don't type it manually</p>
                </div>
              </div>

              <div className="flex items-start space-x-2">
                <span className="text-red-600 font-bold">❌</span>
                <div>
                  <p className="font-medium">Wrong Amount</p>
                  <p className="text-sm">Send the exact amount specified in your deposit</p>
                </div>
              </div>

              <div className="flex items-start space-x-2">
                <span className="text-red-600 font-bold">❌</span>
                <div>
                  <p className="font-medium">No Transaction Proof</p>
                  <p className="text-sm">Always save your transaction ID and take a screenshot</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Network Fees */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="flex items-center">
              <DollarSign className="h-5 w-5 mr-2" />
              Network Fees Information
            </CardTitle>
            <CardDescription>Understanding TRC20 transaction fees</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="text-center p-4 bg-green-50 rounded-lg">
                <h4 className="font-medium text-green-800">TRC20 (TRON)</h4>
                <p className="text-2xl font-bold text-green-600">~$1-3</p>
                <p className="text-sm text-green-600">Low fees, fast</p>
              </div>

              <div className="text-center p-4 bg-red-50 rounded-lg">
                <h4 className="font-medium text-red-800">ERC20 (Ethereum)</h4>
                <p className="text-2xl font-bold text-red-600">$10-50+</p>
                <p className="text-sm text-red-600">High fees, slow</p>
              </div>

              <div className="text-center p-4 bg-emerald-50 rounded-lg">
                <h4 className="font-medium text-emerald-800">BEP20 (BSC)</h4>
                <p className="text-2xl font-bold text-emerald-600">~$0.50</p>
                <p className="text-sm text-emerald-600">Very low fees</p>
              </div>
            </div>

            <div className="mt-4 p-4 bg-blue-50 rounded-lg">
              <p className="text-sm text-blue-700">
                <strong>Why we use TRC20:</strong> TRC20 offers the best balance of low fees and fast confirmation
                times, making it ideal for deposits. The fees are much lower than Ethereum while maintaining security.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Verification Checklist */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="flex items-center">
              <CheckCircle className="h-5 w-5 mr-2" />
              Pre-Send Verification Checklist
            </CardTitle>
            <CardDescription>Check these before sending your USDT</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex items-center space-x-3">
                <input type="checkbox" className="w-4 h-4" />
                <span>✅ Network is set to TRC20 (not ERC20 or BEP20)</span>
              </div>
              <div className="flex items-center space-x-3">
                <input type="checkbox" className="w-4 h-4" />
                <span>✅ Recipient address matches our TRC20 address exactly</span>
              </div>
              <div className="flex items-center space-x-3">
                <input type="checkbox" className="w-4 h-4" />
                <span>✅ Amount is correct (as specified in your deposit)</span>
              </div>
              <div className="flex items-center space-x-3">
                <input type="checkbox" className="w-4 h-4" />
                <span>✅ You have enough USDT + network fees in your wallet</span>
              </div>
              <div className="flex items-center space-x-3">
                <input type="checkbox" className="w-4 h-4" />
                <span>✅ You're ready to save the transaction ID</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Support */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Monitor className="h-5 w-5 mr-2" />
              Need Help?
            </CardTitle>
            <CardDescription>Get assistance with your deposit</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <p className="text-sm text-gray-600">
                If you're having trouble sending USDT or need assistance, our support team is here to help:
              </p>

              <div className="flex flex-wrap gap-4">
                <Button variant="outline" size="sm">
                  📧 Email Support
                </Button>
                <Button variant="outline" size="sm">
                  💬 Live Chat
                </Button>
                <Button variant="outline" size="sm">
                  📱 Telegram Support
                </Button>
              </div>

              <div className="p-4 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-700">
                  <strong>Before contacting support:</strong> Have your transaction ID, screenshot, and deposit amount
                  ready. This will help us assist you faster.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Back to Deposit Button */}
        <div className="text-center mt-8">
          <Button onClick={() => router.push("/deposit")} className="bg-blue-600 hover:bg-blue-700">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Deposit Page
          </Button>
        </div>
      </div>
    </div>
  )
}
