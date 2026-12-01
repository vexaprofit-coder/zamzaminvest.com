// @ts-nocheck
import * as functions from "firebase-functions"
import * as admin from "firebase-admin"
import * as nodemailer from "nodemailer"

// Initialize Firebase Admin SDK
admin.initializeApp()
const db = admin.firestore()

// Configure Nodemailer transporter using environment variables
// IMPORTANT: Set these environment variables in your Firebase project!
// firebase functions:config:set mail.host="your_smtp_host" mail.port="your_smtp_port" mail.user="your_smtp_user" mail.pass="your_smtp_password"
const transporter = nodemailer.createTransport({
  host: functions.config().mail.host,
  port: functions.config().mail.port,
  secure: functions.config().mail.port == 465, // true for 465, false for other ports
  auth: {
    user: functions.config().mail.user,
    pass: functions.config().mail.pass,
  },
})

/**
 * Cloud Function to send emails from the 'mail' Firestore collection.
 * This function triggers whenever a new document is created in the 'mail' collection.
 */
export const sendQueuedEmail = functions.firestore.document("mail/{mailId}").onCreate(async (snapshot, context) => {
  const mailData = snapshot.data()

  if (!mailData) {
    console.log("No mail data found in snapshot.")
    return null
  }

  const mailId = context.params.mailId
  const mailRef = db.collection("mail").doc(mailId)

  try {
    // Update status to 'sending'
    await mailRef.update({
      "delivery.state": "SENDING",
      "delivery.attempts": admin.firestore.FieldValue.increment(1),
      "delivery.startTime": admin.firestore.FieldValue.serverTimestamp(),
    })

    const mailOptions = {
      from: functions.config().mail.from_email || "noreply@yourdomain.com", // Set a default or use another env var
      to: mailData.to,
      subject: mailData.subject,
      html: mailData.html,
      text: mailData.text,
    }

    await transporter.sendMail(mailOptions)

    // Update status to 'sent'
    await mailRef.update({
      "delivery.state": "SENT",
      "delivery.endTime": admin.firestore.FieldValue.serverTimestamp(),
      "delivery.error": null,
    })
    console.log(`Email ${mailId} sent successfully to ${mailData.to}`)
    return null
  } catch (error: any) {
    console.error(`Failed to send email ${mailId} to ${mailData.to}:`, error)

    // Update status to 'error'
    await mailRef.update({
      "delivery.state": "ERROR",
      "delivery.endTime": admin.firestore.FieldValue.serverTimestamp(),
      "delivery.error": error.message || "Unknown error",
    })
    return null
  }
})
