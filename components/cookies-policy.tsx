"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Cookie, Shield, BarChart3, Settings } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"

interface CookieConsent {
  necessary: boolean
  analytics: boolean
  marketing: boolean
  preferences: boolean
}

export function CookiesPolicy() {
  const [showBanner, setShowBanner] = useState(false)
  const [showDetails, setShowDetails] = useState(false)
  const [isClient, setIsClient] = useState(false)
  const [consent, setConsent] = useState<CookieConsent>({
    necessary: true, // Always required
    analytics: false,
    marketing: false,
    preferences: false,
  })

  useEffect(() => {
    setIsClient(true)
  }, [])

  useEffect(() => {
    if (!isClient) return

    try {
      // Check if user has already given consent
      const savedConsent = localStorage.getItem("zamzam-invest-cookie-consent")
      const lastShown = localStorage.getItem("zamzam-invest-cookie-last-shown")

      if (!savedConsent) {
        // Show banner for new users after a short delay
        const timer = setTimeout(() => {
          setShowBanner(true)
        }, 2000)
        return () => clearTimeout(timer)
      } else {
        setConsent(JSON.parse(savedConsent))

        // Check if it's been more than 30 days since last shown
        if (lastShown) {
          const lastShownDate = new Date(lastShown)
          const thirtyDaysInMs = 30 * 24 * 60 * 60 * 1000
          if (Date.now() - lastShownDate.getTime() > thirtyDaysInMs) {
            setShowBanner(true)
          }
        }
      }
    } catch (error) {
      console.error("Error accessing localStorage:", error)
      // Fallback: show banner if localStorage is not available
      setShowBanner(true)
    }
  }, [isClient])

  const handleAcceptAll = () => {
    if (!isClient) return

    const fullConsent = {
      necessary: true,
      analytics: true,
      marketing: true,
      preferences: true,
    }
    setConsent(fullConsent)

    try {
      localStorage.setItem("zamzam-invest-cookie-consent", JSON.stringify(fullConsent))
      localStorage.setItem("zamzam-invest-cookie-date", new Date().toISOString())
      localStorage.setItem("zamzam-invest-cookie-last-shown", new Date().toISOString())
    } catch (error) {
      console.error("Error saving to localStorage:", error)
    }

    setShowBanner(false)
    initializeServices(fullConsent)
  }

  const handleAcceptSelected = () => {
    if (!isClient) return

    try {
      localStorage.setItem("zamzam-invest-cookie-consent", JSON.stringify(consent))
      localStorage.setItem("zamzam-invest-cookie-date", new Date().toISOString())
      localStorage.setItem("zamzam-invest-cookie-last-shown", new Date().toISOString())
    } catch (error) {
      console.error("Error saving to localStorage:", error)
    }

    setShowBanner(false)
    setShowDetails(false)
    initializeServices(consent)
  }

  const handleRejectAll = () => {
    if (!isClient) return

    const minimalConsent = {
      necessary: true,
      analytics: false,
      marketing: false,
      preferences: false,
    }
    setConsent(minimalConsent)

    try {
      localStorage.setItem("zamzam-invest-cookie-consent", JSON.stringify(minimalConsent))
      localStorage.setItem("zamzam-invest-cookie-date", new Date().toISOString())
      localStorage.setItem("zamzam-invest-cookie-last-shown", new Date().toISOString())
    } catch (error) {
      console.error("Error saving to localStorage:", error)
    }

    setShowBanner(false)
  }

  const initializeServices = (consentData: CookieConsent) => {
    // Initialize analytics if consented
    if (consentData.analytics && typeof window !== "undefined") {
      // Initialize Google Analytics
      if (window.gtag) {
        window.gtag("consent", "update", {
          analytics_storage: "granted",
        })
      }
      console.log("Analytics initialized")
    }

    // Initialize marketing tools if consented
    if (consentData.marketing && typeof window !== "undefined") {
      // Initialize marketing pixels, etc.
      console.log("Marketing tools initialized")
    }

    // Initialize preferences if consented
    if (consentData.preferences) {
      // Initialize preference-based features
      console.log("Preferences initialized")
    }
  }

  const cookieTypes = [
    {
      id: "necessary",
      name: "Necessary Cookies",
      description: "Essential for the website to function properly. These cannot be disabled.",
      icon: Shield,
      required: true,
      examples: ["Authentication", "Security", "Session management"],
    },
    {
      id: "analytics",
      name: "Analytics Cookies",
      description: "Help us understand how visitors interact with our website.",
      icon: BarChart3,
      required: false,
      examples: ["Page views", "User behavior", "Performance metrics"],
    },
    {
      id: "preferences",
      name: "Preference Cookies",
      description: "Remember your settings and preferences for a better experience.",
      icon: Settings,
      required: false,
      examples: ["Theme settings", "Language preferences", "Layout choices"],
    },
    {
      id: "marketing",
      name: "Marketing Cookies",
      description: "Used to deliver relevant advertisements and track campaign effectiveness.",
      icon: Cookie,
      required: false,
      examples: ["Ad targeting", "Campaign tracking", "Social media integration"],
    },
  ]

  // Don't render on server or if not showing banner
  if (!isClient || !showBanner) return null

  return (
    <>
      {/* Cookie Banner */}
      <div className="fixed bottom-0 left-0 right-0 z-[9999] p-4 bg-background/95 backdrop-blur-sm border-t shadow-lg animate-in slide-in-from-bottom duration-500">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                <Cookie className="h-5 w-5 text-primary" />
                <h3 className="font-semibold">🍪 We use cookies</h3>
              </div>
              <p className="text-sm text-muted-foreground">
                We use cookies to enhance your browsing experience, serve personalized content, and analyze our traffic.
                By clicking "Accept All", you consent to our use of cookies.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => setShowDetails(true)}>
                Customize
              </Button>
              <Button variant="outline" size="sm" onClick={handleRejectAll}>
                Reject All
              </Button>
              <Button size="sm" onClick={handleAcceptAll} className="bg-primary hover:bg-primary/90">
                Accept All
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Detailed Cookie Settings Dialog */}
      <Dialog open={showDetails} onOpenChange={setShowDetails}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Cookie className="h-5 w-5" />
              Cookie Settings
            </DialogTitle>
            <DialogDescription>
              Manage your cookie preferences. You can enable or disable different types of cookies below.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6">
            <div className="grid gap-4">
              {cookieTypes.map((type) => {
                const Icon = type.icon
                return (
                  <Card key={type.id}>
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <Icon className="h-5 w-5 text-primary" />
                          <div>
                            <CardTitle className="text-base">{type.name}</CardTitle>
                            {type.required && (
                              <Badge variant="secondary" className="mt-1">
                                Required
                              </Badge>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center space-x-2">
                          <input
                            type="checkbox"
                            id={type.id}
                            checked={consent[type.id as keyof CookieConsent]}
                            disabled={type.required}
                            onChange={(e) => {
                              if (!type.required) {
                                setConsent((prev) => ({
                                  ...prev,
                                  [type.id]: e.target.checked,
                                }))
                              }
                            }}
                            className="w-4 h-4 text-primary bg-background border-border rounded focus:ring-primary"
                          />
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <CardDescription className="mb-3">{type.description}</CardDescription>
                      <div>
                        <h5 className="text-sm font-medium mb-2">Examples:</h5>
                        <div className="flex flex-wrap gap-1">
                          {type.examples.map((example, index) => (
                            <Badge key={index} variant="outline" className="text-xs">
                              {example}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>

            <div className="bg-muted/50 p-4 rounded-lg">
              <h4 className="font-medium mb-2">Data Processing Information</h4>
              <p className="text-sm text-muted-foreground mb-2">
                Your data is processed in accordance with our Privacy Policy. We collect:
              </p>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>• IP addresses for security and analytics</li>
                <li>• Login timestamps and locations</li>
                <li>• Device and browser information</li>
                <li>• Usage patterns and preferences</li>
              </ul>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowDetails(false)}>
                Cancel
              </Button>
              <Button onClick={handleAcceptSelected}>Save Preferences</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

// Extend Window interface for TypeScript
declare global {
  interface Window {
    gtag: (...args: any[]) => void
  }
}
