"use client"

/**
 * Admin inbox: received support@/info@ mail + reply/compose.
 * Data via /api/admin/inbox (Resend inbound webhook -> admin_inbox).
 */
import { useCallback, useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/use-toast"
import { getFirebaseAuth } from "@/lib/firebase"
import { Inbox, RefreshCw, Reply, Send } from "lucide-react"

type InboxEmail = {
  id: string
  from: string
  to: string[]
  subject: string
  text: string
  read: boolean
  receivedAt: string | null
  repliedAt: string | null
  source?: string
}

const api = async (init?: RequestInit) => {
  const auth = getFirebaseAuth()
  const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
  const res = await fetch("/api/admin/inbox", {
    ...init,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data?.error || "Inbox request failed")
  return data
}

export function AdminInbox() {
  const { toast } = useToast()
  const [emails, setEmails] = useState<InboxEmail[]>([])
  const [openId, setOpenId] = useState<string | null>(null)
  const [from, setFrom] = useState("support@zamzaminvest.com")
  const [to, setTo] = useState("")
  const [subject, setSubject] = useState("")
  const [text, setText] = useState("")
  const [replyToId, setReplyToId] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [tab, setTab] = useState<"receiving" | "send">("receiving")

  const load = useCallback(async () => {
    try {
      const data = await api()
      setEmails(data.emails || [])
    } catch {
      // Inbox empty until Resend receiving is configured; stay quiet.
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const open = async (email: InboxEmail) => {
    setOpenId(openId === email.id ? null : email.id)
    if (!email.read) {
      setEmails((prev) => prev.map((e) => (e.id === email.id ? { ...e, read: true } : e)))
      api({ method: "POST", body: JSON.stringify({ action: "mark-read", id: email.id }) }).catch(() => {})
    }
  }

  const startReply = (email: InboxEmail) => {
    setTab("send")
    setReplyToId(email.id)
    setTo(email.from.replace(/.*<([^>]+)>.*/, "$1"))
    setSubject(email.subject.startsWith("Re:") ? email.subject : `Re: ${email.subject}`)
    setFrom(email.to?.includes("info@zamzaminvest.com") ? "info@zamzaminvest.com" : "support@zamzaminvest.com")
  }

  const send = async () => {
    setSending(true)
    try {
      await api({ method: "POST", body: JSON.stringify({ action: "send", from, to, subject, text, replyToId }) })
      toast({ title: "Email sent", description: `From ${from} to ${to}` })
      setTo("")
      setSubject("")
      setText("")
      setReplyToId(null)
      load()
    } catch (error: any) {
      toast({ title: "Send failed", description: error?.message, variant: "destructive" })
    } finally {
      setSending(false)
    }
  }

  const unread = emails.filter((e) => !e.read).length

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          <Inbox className="h-5 w-5" /> Email (support@ / info@)
          {unread > 0 && <span className="rounded-full bg-rose-500 px-2 py-0.5 text-xs text-white">{unread} new</span>}
        </CardTitle>
        <Button variant="outline" size="sm" onClick={load}>
          <RefreshCw className="mr-1 h-4 w-4" /> Refresh
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2" role="tablist" aria-label="Email">
          <Button size="sm" variant={tab === "receiving" ? "default" : "outline"} onClick={() => setTab("receiving")} role="tab" aria-selected={tab === "receiving"}>
            <Inbox className="mr-1 h-4 w-4" /> Receiving{unread > 0 ? ` (${unread} new)` : ""}
          </Button>
          <Button size="sm" variant={tab === "send" ? "default" : "outline"} onClick={() => setTab("send")} role="tab" aria-selected={tab === "send"}>
            <Send className="mr-1 h-4 w-4" /> Send
          </Button>
        </div>
        {tab === "receiving" && (emails.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No received email yet. Every email to support@zamzaminvest.com and info@zamzaminvest.com, and every
            contact-form message, will appear here in Receiving.
          </p>
        ) : (
          <div className="divide-y">
            {emails.map((email) => (
              <div key={email.id} className="py-3">
                <button className="w-full text-left" onClick={() => open(email)}>
                  <div className="flex items-center justify-between gap-2">
                    <span className={email.read ? "font-normal" : "font-bold"}>{email.from}</span>
                    <span className="text-xs text-muted-foreground">
                      {email.receivedAt ? new Date(email.receivedAt).toLocaleString() : ""}
                    </span>
                  </div>
                  <div className="text-sm">
                    {email.subject} <span className="text-xs text-muted-foreground">→ {email.to?.join(", ")}</span>
                    {email.source === "contact-form" && <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs font-semibold text-amber-800">Contact form</span>}
                    {email.repliedAt && <span className="ml-2 text-xs text-emerald-600">Replied</span>}
                  </div>
                </button>
                {openId === email.id && (
                  <div className="mt-2 space-y-2">
                    <pre className="whitespace-pre-wrap rounded bg-muted p-3 text-sm">{email.text || "(no text body)"}</pre>
                    <Button size="sm" variant="outline" onClick={() => startReply(email)}>
                      <Reply className="mr-1 h-4 w-4" /> Reply
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        ))}

        {tab === "send" && (
        <div className="space-y-2">
          <div className="text-sm font-semibold">{replyToId ? "Reply" : "Send email"}</div>
          <div className="flex gap-2">
            {["support@zamzaminvest.com", "info@zamzaminvest.com"].map((sender) => (
              <Button key={sender} size="sm" variant={from === sender ? "default" : "outline"} onClick={() => setFrom(sender)}>
                {sender}
              </Button>
            ))}
          </div>
          <Input placeholder="To (user email)" value={to} onChange={(e) => setTo(e.target.value)} />
          <Input placeholder="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
          <Textarea placeholder="Message" rows={5} value={text} onChange={(e) => setText(e.target.value)} />
          <Button onClick={send} disabled={sending || !to || !subject || !text}>
            <Send className="mr-1 h-4 w-4" /> {sending ? "Sending..." : "Send"}
          </Button>
        </div>
        )}
      </CardContent>
    </Card>
  )
}
