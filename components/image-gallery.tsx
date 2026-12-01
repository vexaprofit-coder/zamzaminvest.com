"use client"

import { useState, useEffect } from "react"
import { getFilesInDirectory, deleteFileByUrl } from "@/lib/storage-service"
import { Button } from "@/components/ui/button"
import { Trash2, ExternalLink, Loader2 } from "lucide-react"
import { toast } from "@/components/ui/use-toast"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

interface ImageGalleryProps {
  storagePath: string
  onImageClick?: (url: string) => void
  onImageDelete?: (url: string) => void
  editable?: boolean
  className?: string
}

export function ImageGallery({
  storagePath,
  onImageClick,
  onImageDelete,
  editable = true,
  className = "",
}: ImageGalleryProps) {
  const [images, setImages] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [imageToDelete, setImageToDelete] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    const fetchImages = async () => {
      setLoading(true)
      setError(null)

      try {
        const imageUrls = await getFilesInDirectory(storagePath)
        setImages(imageUrls)
      } catch (error) {
        console.error("Error fetching images:", error)
        setError("Failed to load images. Please try again later.")
      } finally {
        setLoading(false)
      }
    }

    fetchImages()
  }, [storagePath])

  const handleImageClick = (url: string) => {
    if (onImageClick) {
      onImageClick(url)
    } else {
      // Open image in new tab if no click handler provided
      window.open(url, "_blank")
    }
  }

  const confirmDelete = (url: string) => {
    setImageToDelete(url)
    setDeleteDialogOpen(true)
  }

  const handleDelete = async () => {
    if (!imageToDelete) return

    setDeleting(true)

    try {
      await deleteFileByUrl(imageToDelete)

      // Update state to remove the deleted image
      setImages(images.filter((url) => url !== imageToDelete))

      // Call the onImageDelete callback if provided
      if (onImageDelete) {
        onImageDelete(imageToDelete)
      }

      toast({
        title: "Image deleted",
        description: "The image was successfully deleted.",
      })
    } catch (error) {
      console.error("Error deleting image:", error)
      toast({
        title: "Delete failed",
        description: error instanceof Error ? error.message : "There was an error deleting the image.",
        variant: "destructive",
      })
    } finally {
      setDeleting(false)
      setDeleteDialogOpen(false)
      setImageToDelete(null)
    }
  }

  if (loading) {
    return (
      <div className={`flex justify-center items-center py-8 ${className}`}>
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  if (error) {
    return (
      <div className={`text-center py-8 ${className}`}>
        <p className="text-red-500">{error}</p>
        <Button variant="outline" className="mt-4" onClick={() => window.location.reload()}>
          Try Again
        </Button>
      </div>
    )
  }

  if (images.length === 0) {
    return (
      <div className={`text-center py-8 border-2 border-dashed border-gray-200 rounded-lg ${className}`}>
        <p className="text-gray-500">No images found</p>
      </div>
    )
  }

  return (
    <div className={className}>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
        {images.map((url, index) => (
          <div key={index} className="relative group">
            <div className="aspect-square rounded-md overflow-hidden border border-gray-200">
              <img
                src={url || "/placeholder.svg"}
                alt={`Image ${index + 1}`}
                className="w-full h-full object-cover transition-transform group-hover:scale-105"
              />
            </div>

            {editable && (
              <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <Button
                  variant="destructive"
                  size="icon"
                  className="h-8 w-8 rounded-full"
                  onClick={(e) => {
                    e.stopPropagation()
                    confirmDelete(url)
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            )}

            <div className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
              <Button
                variant="secondary"
                size="icon"
                className="h-8 w-8 rounded-full"
                onClick={() => handleImageClick(url)}
              >
                <ExternalLink className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the image.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={deleting} className="bg-red-600 hover:bg-red-700">
              {deleting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
