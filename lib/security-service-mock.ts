import { Timestamp } from "firebase/firestore"

export interface SecurityLog {
  id: string
  userId: string
  email: string
  event: string
  ipAddress: string
  location?: string
  userAgent: string
  timestamp: Timestamp
  riskLevel: "low" | "medium" | "high"
  details?: any
}

export interface BlockedIP {
  id?: string
  ipAddress: string
  reason: string
  blockedAt: Timestamp
  removedAt?: Timestamp
  blockedBy: string
}

// Mock data for testing
const mockSecurityLogs: SecurityLog[] = [
  {
    id: "1",
    userId: "user123",
    email: "test@example.com",
    event: "login",
    ipAddress: "192.168.1.1",
    location: "New York, US",
    userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
    timestamp: Timestamp.now(),
    riskLevel: "low",
  },
  {
    id: "2",
    userId: "user456",
    email: "admin@zamzaminvest.com",
    event: "failed_login",
    ipAddress: "10.0.0.1",
    location: "London, UK",
    userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)",
    timestamp: Timestamp.now(),
    riskLevel: "medium",
  },
]

const mockBlockedIPs: BlockedIP[] = [
  {
    id: "1",
    ipAddress: "192.168.1.100",
    reason: "Multiple failed login attempts",
    blockedAt: Timestamp.now(),
    blockedBy: "admin",
  },
]

export async function getSecurityLogs(limit = 50): Promise<SecurityLog[]> {
  // Simulate API delay
  await new Promise((resolve) => setTimeout(resolve, 1000))
  return mockSecurityLogs.slice(0, limit)
}

export async function getBlockedIPs(): Promise<BlockedIP[]> {
  await new Promise((resolve) => setTimeout(resolve, 500))
  return mockBlockedIPs
}

export async function addBlockedIP(ipAddress: string, reason: string, blockedBy: string): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 500))
  mockBlockedIPs.push({
    id: Date.now().toString(),
    ipAddress,
    reason,
    blockedAt: Timestamp.now(),
    blockedBy,
  })
}

export async function removeBlockedIP(ipId: string): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 500))
  const ip = mockBlockedIPs.find((ip) => ip.id === ipId)
  if (ip) {
    ip.removedAt = Timestamp.now()
  }
}
