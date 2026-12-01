"use client"

import { useState, useRef, type ChangeEvent } from "react"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { toast } from "@/components/ui/use-toast"
import { Camera, Loader2 } from "lucide-react"
import { uploadFile } from "@/lib/storage-service"

interface ProfilePictureUploadProps {
  currentImageUrl?: string
  userId: string
  onUploadComplete: (url: string) => void
  size?: "sm" | "md" | "lg" | "xl"
}

export function ProfilePictureUpload({
  currentImageUrl,
  userId,
  onUploadComplete,
  size = "lg",
}: ProfilePictureUploadProps) {
  const [uploading, setUploading] = useState(false)
  const [imageUrl, setImageUrl] = useState(currentImageUrl || "")
  const fileInputRef = useRef<HTMLInputElement>(null)

  const sizeClasses = {
    sm: "h-16 w-16",
    md: "h-24 w-24",
    lg: "h-32 w-32",
    xl: "h-40 w-40",
  }

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Validate file type
    if (!file.type.startsWith("image/")) {
      toast({
        title: "Invalid file type",
        description: "Please upload an image file (JPEG, PNG, etc.)",
        variant: "destructive",
      })
      return
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: "Profile picture must be less than 5MB",
        variant: "destructive",
      })
      return
    }

    setUploading(true)

    try {
      // Upload to Firebase Storage
      const storagePath = `users/${userId}/profile`
      const downloadUrl = await uploadFile(file, storagePath)

      // Update state and call callback
      setImageUrl(downloadUrl)
      onUploadComplete(downloadUrl)

      toast({
        title: "Profile picture updated",
        description: "Your profile picture has been successfully updated.",
      })
    } catch (error) {
      console.error("Error uploading profile picture:", error)
      toast({
        title: "Upload failed",
        description: error instanceof Error ? error.message : "There was an error uploading your profile picture.",
        variant: "destructive",
      })
    } finally {
      setUploading(false)
      if (fileInputRef.current) {
        fileInputRef.current.value = ""
      }
    }
  }

  const getInitials = () => {
    // Default fallback
    return "U"
  }

  return (
    <div className="flex flex-col items-center">
      <div className="relative">
        <Avatar className={`${sizeClasses[size]} border-2 border-primary`}>
          <AvatarImage src={imageUrl || "/placeholder.svg"} alt="Profile picture" />
          <AvatarFallback>{getInitials()}</AvatarFallback>
        </Avatar>

        <div className="absolute bottom-0 right-0">
          <Button
            variant="secondary"
            size="icon"
            className="h-8 w-8 rounded-full shadow-md"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
          >
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/*"
        className="hidden"
        disabled={uploading}
      />

      {uploading && <p className="text-xs text-gray-500 mt-2">Uploading...</p>}
    </div>
  )
}
