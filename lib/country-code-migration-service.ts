import { collection, getDocs, doc, updateDoc, query, limit, startAfter, orderBy } from "firebase/firestore"
import { db } from "@/lib/firebase"

// Country code mappings for phone number detection
const COUNTRY_CODES = {
  "+1": "US", // United States/Canada
  "+44": "GB", // United Kingdom
  "+91": "IN", // India
  "+92": "PK", // Pakistan
  "+93": "AF", // Afghanistan
  "+86": "CN", // China
  "+81": "JP", // Japan
  "+82": "KR", // South Korea
  "+33": "FR", // France
  "+49": "DE", // Germany
  "+39": "IT", // Italy
  "+34": "ES", // Spain
  "+7": "RU", // Russia
  "+55": "BR", // Brazil
  "+52": "MX", // Mexico
  "+61": "AU", // Australia
  "+64": "NZ", // New Zealand
  "+27": "ZA", // South Africa
  "+20": "EG", // Egypt
  "+966": "SA", // Saudi Arabia
  "+971": "AE", // UAE
  "+974": "QA", // Qatar
  "+965": "KW", // Kuwait
  "+968": "OM", // Oman
  "+973": "BH", // Bahrain
  "+880": "BD", // Bangladesh
  "+94": "LK", // Sri Lanka
  "+95": "MM", // Myanmar
  "+977": "NP", // Nepal
  "+98": "IR", // Iran
  "+90": "TR", // Turkey
  "+62": "ID", // Indonesia
  "+60": "MY", // Malaysia
  "+65": "SG", // Singapore
  "+66": "TH", // Thailand
  "+84": "VN", // Vietnam
  "+63": "PH", // Philippines
  "+234": "NG", // Nigeria
  "+254": "KE", // Kenya
  "+212": "MA", // Morocco
  "+213": "DZ", // Algeria
  "+216": "TN", // Tunisia
  "+218": "LY", // Libya
  "+220": "GM", // Gambia
  "+221": "SN", // Senegal
  "+222": "MR", // Mauritania
  "+223": "ML", // Mali
  "+224": "GN", // Guinea
  "+225": "CI", // Ivory Coast
  "+226": "BF", // Burkina Faso
  "+227": "NE", // Niger
  "+228": "TG", // Togo
  "+229": "BJ", // Benin
  "+230": "MU", // Mauritius
  "+231": "LR", // Liberia
  "+232": "SL", // Sierra Leone
  "+233": "GH", // Ghana
  "+235": "TD", // Chad
  "+236": "CF", // Central African Republic
  "+237": "CM", // Cameroon
  "+238": "CV", // Cape Verde
  "+239": "ST", // São Tomé and Príncipe
  "+240": "GQ", // Equatorial Guinea
  "+241": "GA", // Gabon
  "+242": "CG", // Republic of the Congo
  "+243": "CD", // Democratic Republic of the Congo
  "+244": "AO", // Angola
  "+245": "GW", // Guinea-Bissau
  "+246": "IO", // British Indian Ocean Territory
  "+248": "SC", // Seychelles
  "+249": "SD", // Sudan
  "+250": "RW", // Rwanda
  "+251": "ET", // Ethiopia
  "+252": "SO", // Somalia
  "+253": "DJ", // Djibouti
  "+255": "TZ", // Tanzania
  "+256": "UG", // Uganda
  "+257": "BI", // Burundi
  "+258": "MZ", // Mozambique
  "+260": "ZM", // Zambia
  "+261": "MG", // Madagascar
  "+262": "RE", // Réunion
  "+263": "ZW", // Zimbabwe
  "+264": "NA", // Namibia
  "+265": "MW", // Malawi
  "+266": "LS", // Lesotho
  "+267": "BW", // Botswana
  "+268": "SZ", // Eswatini
  "+269": "KM", // Comoros
}

// Country names mapping
const COUNTRY_NAMES = {
  US: "United States",
  GB: "United Kingdom",
  IN: "India",
  PK: "Pakistan",
  AF: "Afghanistan",
  CN: "China",
  JP: "Japan",
  KR: "South Korea",
  FR: "France",
  DE: "Germany",
  IT: "Italy",
  ES: "Spain",
  RU: "Russia",
  BR: "Brazil",
  MX: "Mexico",
  AU: "Australia",
  NZ: "New Zealand",
  ZA: "South Africa",
  EG: "Egypt",
  SA: "Saudi Arabia",
  AE: "UAE",
  QA: "Qatar",
  KW: "Kuwait",
  OM: "Oman",
  BH: "Bahrain",
  BD: "Bangladesh",
  LK: "Sri Lanka",
  MM: "Myanmar",
  NP: "Nepal",
  IR: "Iran",
  TR: "Turkey",
  ID: "Indonesia",
  MY: "Malaysia",
  SG: "Singapore",
  TH: "Thailand",
  VN: "Vietnam",
  PH: "Philippines",
  NG: "Nigeria",
  KE: "Kenya",
  MA: "Morocco",
  DZ: "Algeria",
  TN: "Tunisia",
  LY: "Libya",
  GM: "Gambia",
  SN: "Senegal",
  MR: "Mauritania",
  ML: "Mali",
  GN: "Guinea",
  CI: "Ivory Coast",
  BF: "Burkina Faso",
  NE: "Niger",
  TG: "Togo",
  BJ: "Benin",
  MU: "Mauritius",
  LR: "Liberia",
  SL: "Sierra Leone",
  GH: "Ghana",
  TD: "Chad",
  CF: "Central African Republic",
  CM: "Cameroon",
  CV: "Cape Verde",
  ST: "São Tomé and Príncipe",
  GQ: "Equatorial Guinea",
  GA: "Gabon",
  CG: "Republic of the Congo",
  CD: "Democratic Republic of the Congo",
  AO: "Angola",
  GW: "Guinea-Bissau",
  IO: "British Indian Ocean Territory",
  SC: "Seychelles",
  SD: "Sudan",
  RW: "Rwanda",
  ET: "Ethiopia",
  SO: "Somalia",
  DJ: "Djibouti",
  TZ: "Tanzania",
  UG: "Uganda",
  BI: "Burundi",
  MZ: "Mozambique",
  ZM: "Zambia",
  MG: "Madagascar",
  RE: "Réunion",
  ZW: "Zimbabwe",
  NA: "Namibia",
  MW: "Malawi",
  LS: "Lesotho",
  BW: "Botswana",
  SZ: "Eswatini",
  KM: "Comoros",
}

export interface MigrationStatus {
  totalUsers: number
  usersWithWrongCountryCode: number
  usersFixed: number
  usersWithErrors: number
  progress: number
  isComplete: boolean
  errors: string[]
  lastProcessedUser?: string
}

/**
 * Detects the correct country code from a phone number
 */
export function detectCountryCodeFromPhone(phone: string): string {
  if (!phone || typeof phone !== "string") {
    return "+1" // Default fallback
  }

  // Clean the phone number
  const cleanPhone = phone.replace(/\s+/g, "").replace(/[^\d+]/g, "")

  // If phone already starts with +, try to match it
  if (cleanPhone.startsWith("+")) {
    // Sort by length (longest first) to match longer codes first
    const sortedCodes = Object.keys(COUNTRY_CODES).sort((a, b) => b.length - a.length)

    for (const code of sortedCodes) {
      if (cleanPhone.startsWith(code)) {
        return code
      }
    }
  }

  // If no + prefix, try to detect based on patterns
  if (cleanPhone.length >= 10) {
    // Pakistan patterns
    if (cleanPhone.match(/^(92|03\d{9}|3\d{9})/)) {
      return "+92"
    }
    // India patterns
    if (cleanPhone.match(/^(91|[6-9]\d{9})/)) {
      return "+91"
    }
    // Saudi Arabia patterns
    if (cleanPhone.match(/^(966|5\d{8})/)) {
      return "+966"
    }
    // UAE patterns
    if (cleanPhone.match(/^(971|5\d{8})/)) {
      return "+971"
    }
    // Bangladesh patterns
    if (cleanPhone.match(/^(880|1[3-9]\d{8})/)) {
      return "+880"
    }
    // US/Canada patterns
    if (cleanPhone.match(/^1?[2-9]\d{9}$/)) {
      return "+1"
    }
  }

  return "+1" // Default fallback
}

/**
 * Gets the country name from country code
 */
export function getCountryName(countryCode: string): string {
  const code = countryCode.replace("+", "")
  const country = COUNTRY_CODES[`+${code}` as keyof typeof COUNTRY_CODES]
  return COUNTRY_NAMES[country as keyof typeof COUNTRY_NAMES] || "Unknown"
}

/**
 * Fixes country codes for all users in batches
 */
export async function fixUserCountryCodes(): Promise<MigrationStatus> {
  const status: MigrationStatus = {
    totalUsers: 0,
    usersWithWrongCountryCode: 0,
    usersFixed: 0,
    usersWithErrors: 0,
    progress: 0,
    isComplete: false,
    errors: [],
  }

  try {
    console.log("🚀 Starting country code migration...")

    // Get total user count first
    const totalUsersSnapshot = await getDocs(collection(db, "users"))
    status.totalUsers = totalUsersSnapshot.size

    console.log(`📊 Total users to process: ${status.totalUsers}`)

    // Process users in batches
    const batchSize = 50
    let lastDoc = null
    let processedCount = 0

    while (true) {
      // Build query
      let userQuery = query(collection(db, "users"), orderBy("email"), limit(batchSize))

      if (lastDoc) {
        userQuery = query(collection(db, "users"), orderBy("email"), startAfter(lastDoc), limit(batchSize))
      }

      const snapshot = await getDocs(userQuery)

      if (snapshot.empty) {
        break
      }

      console.log(`📦 Processing batch of ${snapshot.size} users...`)

      // Process each user in the batch
      for (const userDoc of snapshot.docs) {
        try {
          const userData = userDoc.data()
          const userId = userDoc.id
          processedCount++

          // Check if user has phone number
          if (!userData.phone) {
            continue
          }

          // Detect correct country code
          const currentCountryCode = userData.countryCode || "+1"
          const detectedCountryCode = detectCountryCodeFromPhone(userData.phone)

          // Check if country code needs fixing
          if (currentCountryCode !== detectedCountryCode) {
            status.usersWithWrongCountryCode++

            console.log(
              `🔧 Fixing user ${userData.email}: ${currentCountryCode} → ${detectedCountryCode} (phone: ${userData.phone})`,
            )

            // Update user document
            await updateDoc(doc(db, "users", userId), {
              countryCode: detectedCountryCode,
              countryCodeFixed: true,
              countryCodeFixedAt: new Date(),
              detectedCountry: COUNTRY_CODES[detectedCountryCode as keyof typeof COUNTRY_CODES] || "US",
            })

            status.usersFixed++
          }

          // Update progress
          status.progress = Math.round((processedCount / status.totalUsers) * 100)
          status.lastProcessedUser = userData.email
        } catch (error) {
          console.error(`❌ Error processing user ${userDoc.id}:`, error)
          status.usersWithErrors++
          status.errors.push(
            `User ${userDoc.id}: ${error instanceof Error ? error.message : "Unknown processing error"}`,
          )
        }
      }

      // Set last document for pagination
      lastDoc = snapshot.docs[snapshot.docs.length - 1]

      console.log(`✅ Processed ${processedCount}/${status.totalUsers} users (${status.progress}%)`)
    }

    status.isComplete = true
    status.progress = 100

    console.log("🎉 Country code migration completed!")
    console.log(`📊 Summary:`)
    console.log(`   - Total users: ${status.totalUsers}`)
    console.log(`   - Users with wrong country codes: ${status.usersWithWrongCountryCode}`)
    console.log(`   - Users fixed: ${status.usersFixed}`)
    console.log(`   - Users with errors: ${status.usersWithErrors}`)

    return status
  } catch (error) {
    console.error("❌ Error in country code migration:", error)
    status.errors.push(`Migration error: ${error instanceof Error ? error.message : "Unknown migration error"}`)
    throw error
  }
}

/**
 * Gets the current migration status
 */
export async function getCountryCodeMigrationStatus(): Promise<MigrationStatus> {
  const status: MigrationStatus = {
    totalUsers: 0,
    usersWithWrongCountryCode: 0,
    usersFixed: 0,
    usersWithErrors: 0,
    progress: 0,
    isComplete: false,
    errors: [],
  }

  try {
    console.log("📊 Getting country code migration status...")

    // Get all users
    const usersSnapshot = await getDocs(collection(db, "users"))
    status.totalUsers = usersSnapshot.size

    let usersWithWrongCountryCode = 0
    let usersFixed = 0

    // Check each user
    for (const userDoc of usersSnapshot.docs) {
      const userData = userDoc.data()

      if (!userData.phone) {
        continue
      }

      const currentCountryCode = userData.countryCode || "+1"
      const detectedCountryCode = detectCountryCodeFromPhone(userData.phone)

      if (currentCountryCode !== detectedCountryCode) {
        usersWithWrongCountryCode++
      }

      if (userData.countryCodeFixed) {
        usersFixed++
      }
    }

    status.usersWithWrongCountryCode = usersWithWrongCountryCode
    status.usersFixed = usersFixed
    status.isComplete = usersWithWrongCountryCode === 0
    status.progress =
      status.totalUsers > 0
        ? Math.round(((status.totalUsers - usersWithWrongCountryCode) / status.totalUsers) * 100)
        : 100

    console.log("✅ Migration status retrieved:")
    console.log(`   - Total users: ${status.totalUsers}`)
    console.log(`   - Users with wrong country codes: ${status.usersWithWrongCountryCode}`)
    console.log(`   - Users already fixed: ${status.usersFixed}`)
    console.log(`   - Progress: ${status.progress}%`)

    return status
  } catch (error) {
    console.error("❌ Error getting migration status:", error)
    status.errors.push(`Status error: ${error instanceof Error ? error.message : "Unknown status error"}`)
    throw error
  }
}
