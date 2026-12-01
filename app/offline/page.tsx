"use client"

import { Card, CardContent } from "@/components/ui/card"
import { WifiOff } from 'lucide-react'
import { Button } from "@/components/ui/button"

export default function OfflinePage() {
  const handleRetry = () => {
    if (typeof window !== 'undefined') {
      window.location.reload()
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-b from-background to-secondary/20">
      <Card className="max-w-md w-full">
        <CardContent className="p-8 text-center">
          <div className="mb-6 flex justify-center">
            <div className="rounded-full bg-muted p-6">
              <WifiOff className="h-12 w-12 text-muted-foreground" />
            </div>
          </div>
          
          <h1 className="text-2xl font-bold mb-3">You&apos;re Offline</h1>
          
          <p className="text-muted-foreground mb-6">
            It looks like you&apos;re not connected to the internet. 
            Some features may not be available until you reconnect.
          </p>

          <div className="space-y-3">
            <Button 
              className="w-full" 
              onClick={handleRetry}
            >
              Try Again
            </Button>
            
            <p className="text-sm text-muted-foreground">
              Zamzam Invest will automatically reconnect when you&apos;re back online
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
