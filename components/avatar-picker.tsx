"use client"

import { useEffect, useRef, useState, type ChangeEvent } from "react"
import { doc, serverTimestamp, updateDoc } from "firebase/firestore"
import { updateProfile } from "firebase/auth"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { useToast } from "@/components/ui/use-toast"
import { Camera, Check, Loader2, Trash2 } from "lucide-react"
import { useZamzamLanguage } from "@/components/zamzam-language-provider"
import { getFirebaseAuth, getFirebaseFirestore } from "@/lib/firebase"
import { uploadProfilePicture } from "@/lib/user-settings-service"
import { PRESET_AVATARS, resolveAvatarSrc, type AvatarGender } from "@/lib/avatar"

/**
 * Zamzam Invest — profile photo + preset avatars (2026-12-04, Task F).
 *
 * Photo upload: the image is downscaled client-side to max 512px (JPEG,
 * quality 0.85) and uploaded to Firebase Storage via the existing
 * uploadProfilePicture() helper (profile-pictures/{uid}/…); the download URL
 * is saved as photoURL/profilePicture on users/{uid} and on the Firebase Auth
 * profile. Storage rules already let a user manage their own files.
 *
 * Preset avatar: the preset id is stored as `avatar` on users/{uid}
 * (owner writes are allowed by the Firestore rules). The uploaded photo
 * always takes precedence over the preset — see lib/avatar.ts.
 */

const MAX_DIMENSION = 512

const resizeImage = (file: File): Promise<File> =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      try {
        const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width, img.height))
        const width = Math.max(1, Math.round(img.width * scale))
        const height = Math.max(1, Math.round(img.height * scale))
        const canvas = document.createElement("canvas")
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext("2d")
        if (!ctx) throw new Error("Canvas not supported")
        ctx.drawImage(img, 0, 0, width, height)
        URL.revokeObjectURL(url)
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error("Could not process image"))
              return
            }
            resolve(new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" }))
          },
          "image/jpeg",
          0.85,
        )
      } catch (error) {
        URL.revokeObjectURL(url)
        reject(error)
      }
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error("Could not read image"))
    }
    img.src = url
  })

interface AvatarPickerProps {
  userId: string
  photoURL: string | null
  avatar: string | null
  displayName: string
  onPhotoChange: () => void
  onAvatarChange: (id: string) => void
}

export function AvatarPicker({ userId, photoURL, avatar, displayName, onPhotoChange, onAvatarChange }: AvatarPickerProps) {
  const { t } = useZamzamLanguage()
  const { toast } = useToast()
  const [uploading, setUploading] = useState(false)
  const [savingAvatar, setSavingAvatar] = useState<string | null>(null)
  const [removing, setRemoving] = useState(false)
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(photoURL)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setPreviewPhoto(photoURL)
  }, [photoURL])

  const currentSrc = resolveAvatarSrc(previewPhoto, avatar)
  const initials = displayName?.charAt(0) || "U"

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith("image/")) {
      toast({ title: "Invalid file type", description: "Please upload an image file (JPEG, PNG, etc.)", variant: "destructive" })
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      toast({ title: "File too large", description: "Profile picture must be less than 5MB", variant: "destructive" })
      return
    }
    setUploading(true)
    try {
      const resized = await resizeImage(file)
      const downloadUrl = await uploadProfilePicture(userId, resized)
      const db = getFirebaseFirestore()
      if (db) {
        await updateDoc(doc(db, "users", userId), {
          photoURL: downloadUrl,
          profilePicture: downloadUrl,
          updatedAt: serverTimestamp(),
        })
      }
      const auth = getFirebaseAuth()
      if (auth?.currentUser) {
        await updateProfile(auth.currentUser, { photoURL: downloadUrl })
      }
      setPreviewPhoto(downloadUrl)
      onPhotoChange()
      toast({ title: t.user.photoUploaded })
    } catch (error) {
      console.error("Error uploading profile picture:", error)
      toast({
        title: "Upload failed",
        description: error instanceof Error ? error.message : "There was an error uploading your profile picture.",
        variant: "destructive",
      })
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  const handleRemovePhoto = async () => {
    setRemoving(true)
    try {
      const db = getFirebaseFirestore()
      if (db) {
        await updateDoc(doc(db, "users", userId), {
          photoURL: "",
          profilePicture: "",
          updatedAt: serverTimestamp(),
        })
      }
      const auth = getFirebaseAuth()
      if (auth?.currentUser) {
        await updateProfile(auth.currentUser, { photoURL: null })
      }
      setPreviewPhoto(null)
      onPhotoChange()
      toast({ title: t.user.photoRemoved })
    } catch (error) {
      console.error("Error removing profile picture:", error)
      toast({ title: "Could not remove photo", variant: "destructive" })
    } finally {
      setRemoving(false)
    }
  }

  const handleSelectAvatar = async (id: string) => {
    if (id === avatar) return
    setSavingAvatar(id)
    try {
      const db = getFirebaseFirestore()
      if (!db) throw new Error("Firestore not available")
      await updateDoc(doc(db, "users", userId), { avatar: id, updatedAt: serverTimestamp() })
      onAvatarChange(id)
      toast({ title: t.user.avatarSaved })
    } catch (error) {
      console.error("Error saving avatar:", error)
      toast({ title: "Could not save avatar", variant: "destructive" })
    } finally {
      setSavingAvatar(null)
    }
  }

  const renderGroup = (gender: AvatarGender, label: string) => (
    <div key={gender}>
      <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
      <div className="grid grid-cols-4 gap-3 sm:grid-cols-4">
        {PRESET_AVATARS.filter((a) => a.gender === gender).map((preset) => {
          const selected = avatar === preset.id && !previewPhoto
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleSelectAvatar(preset.id)}
              disabled={savingAvatar !== null}
              aria-pressed={selected}
              aria-label={t.user[preset.nameKey as keyof typeof t.user] as string}
              className={`group flex flex-col items-center gap-1.5 rounded-2xl border-2 p-2 transition-colors ${
                selected
                  ? "border-[#C9A227] bg-[#C9A227]/10"
                  : "border-border/60 bg-muted/20 hover:border-[#C9A227]/60"
              }`}
            >
              <span className="relative block h-14 w-14 overflow-hidden rounded-full sm:h-16 sm:w-16">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={preset.src} alt="" className="h-full w-full object-cover" />
                {savingAvatar === preset.id ? (
                  <span className="absolute inset-0 flex items-center justify-center bg-black/50">
                    <Loader2 className="h-5 w-5 animate-spin text-white" />
                  </span>
                ) : selected ? (
                  <span className="absolute bottom-0 right-0 flex h-5 w-5 items-center justify-center rounded-full bg-[#C9A227] text-black">
                    <Check className="h-3 w-3" />
                  </span>
                ) : null}
              </span>
              <span className="text-xs font-medium">{t.user[preset.nameKey as keyof typeof t.user] as string}</span>
            </button>
          )
        })}
      </div>
    </div>
  )

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar className="h-20 w-20 border-2 border-[#E8C15A]/60">
          <AvatarImage src={currentSrc} alt={displayName} />
          <AvatarFallback className="bg-[#E8C15A] text-2xl font-bold text-black">{initials}</AvatarFallback>
        </Avatar>
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => fileInputRef.current?.click()} disabled={uploading || removing} className="h-11">
              {uploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Camera className="mr-2 h-4 w-4" />}
              {previewPhoto ? t.user.changePhoto : t.user.uploadPhoto}
            </Button>
            {previewPhoto ? (
              <Button type="button" variant="ghost" size="sm" onClick={handleRemovePhoto} disabled={uploading || removing} className="h-11">
                {removing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
                {t.user.removePhoto}
              </Button>
            ) : null}
          </div>
          <p className="text-xs text-muted-foreground">{t.user.photoHint}</p>
        </div>
        <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="image/*" className="hidden" disabled={uploading} />
      </div>

      <div className="space-y-4">
        <p className="text-sm font-medium">{t.user.chooseAvatar}</p>
        {renderGroup("male", t.user.avatarMale)}
        {renderGroup("female", t.user.avatarFemale)}
      </div>
    </div>
  )
}
