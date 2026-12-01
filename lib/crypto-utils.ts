import crypto from "crypto"

// Encryption key (32 bytes for AES-256)
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || "zamzam-invest-CHANGE-ME-encryption-key-32"

// Initialization vector length
const IV_LENGTH = 16

/**
 * Encrypts a string using AES-256-CBC
 */
export function encrypt(text: string): string {
  const iv = crypto.randomBytes(IV_LENGTH)
  const cipher = crypto.createCipheriv("aes-256-cbc", Buffer.from(ENCRYPTION_KEY), iv)

  let encrypted = cipher.update(text, "utf8", "hex")
  encrypted += cipher.final("hex")

  // Return IV + encrypted data as a single string
  return iv.toString("hex") + ":" + encrypted
}

/**
 * Decrypts a string that was encrypted with the encrypt function
 */
export function decrypt(text: string): string {
  const textParts = text.split(":")
  const iv = Buffer.from(textParts[0], "hex")
  const encryptedText = textParts[1]

  const decipher = crypto.createDecipheriv("aes-256-cbc", Buffer.from(ENCRYPTION_KEY), iv)

  let decrypted = decipher.update(encryptedText, "hex", "utf8")
  decrypted += decipher.final("utf8")

  return decrypted
}
