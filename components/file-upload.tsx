"use client"

import { useState, useRef, type ChangeEvent } from "react"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { toast } from "@/components/ui/use-toast"
import { UploadCloud, X, File, ImageIcon, FileText, Film, Music, Archive } from "lucide-react"
import { uploadFile, uploadMultipleFiles } from "@/lib/storage-service"

interface FileUploadProps {
  onUploadComplete: (urls: string[]) => void
  storagePath: string
  maxFiles?: number
  maxSizeMB?: number
  acceptedFileTypes?: string
  multiple?: boolean
  className?: string
}

export function FileUpload({
  onUploadComplete,
  storagePath,
  maxFiles = 5,
  maxSizeMB = 5,
  acceptedFileTypes = "*",
  multiple = false,
  className = "",
}: FileUploadProps) {
  const [files, setFiles] = useState<File[]>([])
  const [previews, setPreviews] = useState<Array<string | null>>([])
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const maxSizeBytes = maxSizeMB * 1024 * 1024

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || [])

    // Check number of files
    if (selectedFiles.length > maxFiles) {
      toast({
        title: "Too many files",
        description: `You can only upload a maximum of ${maxFiles} files at once.`,
        variant: "destructive",
      })
      return
    }

    // Check file sizes
    const oversizedFiles = selectedFiles.filter((file) => file.size > maxSizeBytes)
    if (oversizedFiles.length > 0) {
      toast({
        title: "File too large",
        description: `Some files exceed the maximum size of ${maxSizeMB}MB.`,
        variant: "destructive",
      })
      return
    }

    // Create previews for images
    const newPreviews = selectedFiles.map((file) => {
      if (file.type.startsWith("image/")) {
        return URL.createObjectURL(file)
      }
      return null
    })

    setFiles(selectedFiles)
    setPreviews(newPreviews)

    // Auto-upload files immediately
    if (selectedFiles.length > 0) {
      await handleAutoUpload(selectedFiles)
    }
  }

  const handleAutoUpload = async (filesToUpload: File[]) => {
    setUploading(true)
    setProgress(0)

    try {
      let urls: string[] = []

      if (multiple) {
        // Simulate progress for multiple files
        const progressInterval = setInterval(() => {
          setProgress((prev) => Math.min(prev + 5, 90))
        }, 100)

        urls = await uploadMultipleFiles(filesToUpload, storagePath)

        clearInterval(progressInterval)
        setProgress(100)
      } else {
        // Simulate progress for single file
        const progressInterval = setInterval(() => {
          setProgress((prev) => Math.min(prev + 10, 90))
        }, 100)

        const url = await uploadFile(filesToUpload[0], storagePath)
        urls = [url]

        clearInterval(progressInterval)
        setProgress(100)
      }

      toast({
        title: "Upload complete",
        description: `Successfully uploaded ${filesToUpload.length} file(s).`,
      })

      onUploadComplete(urls)

      // Clean up
      setTimeout(() => {
        setFiles([])
        setPreviews([])
        setProgress(0)
        if (fileInputRef.current) {
          fileInputRef.current.value = ""
        }
      }, 2000)
    } catch (error) {
      console.error("Upload error:", error)
      toast({
        title: "Upload failed",
        description: error instanceof Error ? error.message : "There was an error uploading your file(s).",
        variant: "destructive",
      })
    } finally {
      setUploading(false)
    }
  }

  const removeFile = (index: number) => {
    const newFiles = [...files]
    newFiles.splice(index, 1)
    setFiles(newFiles)

    const newPreviews = [...previews]
    const previewUrl = newPreviews[index]
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl)
    }
    newPreviews.splice(index, 1)
    setPreviews(newPreviews)
  }

  const getFileIcon = (file: File) => {
    if (file.type.startsWith("image/")) return <ImageIcon className="h-6 w-6 text-blue-500" />
    if (file.type.startsWith("video/")) return <Film className="h-6 w-6 text-purple-500" />
    if (file.type.startsWith("audio/")) return <Music className="h-6 w-6 text-green-500" />
    if (file.type.startsWith("text/")) return <FileText className="h-6 w-6 text-emerald-500" />
    if (file.type.includes("zip") || file.type.includes("rar") || file.type.includes("tar"))
      return <Archive className="h-6 w-6 text-orange-500" />
    return <File className="h-6 w-6 text-gray-500" />
  }

  return (
    <div className={`space-y-4 ${className}`}>
      <div
        className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:bg-gray-50 transition-colors cursor-pointer"
        onClick={() => fileInputRef.current?.click()}
      >
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          accept={acceptedFileTypes}
          multiple={multiple}
          className="hidden"
          disabled={uploading}
        />
        <UploadCloud className="mx-auto h-12 w-12 text-gray-400" />
        <p className="mt-2 text-sm text-gray-600">
          <span className="font-medium text-primary">Click to upload</span> or drag and drop
        </p>
        <p className="text-xs text-gray-500 mt-1">
          Files will upload automatically • {multiple ? `Up to ${maxFiles} files` : "Single file"} (max {maxSizeMB}MB
          each)
        </p>
        {acceptedFileTypes !== "*" && (
          <p className="text-xs text-gray-500 mt-1">
            Accepted formats: {acceptedFileTypes.replace(/\./g, "").replace(/,/g, ", ")}
          </p>
        )}
      </div>

      {files.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-medium">Selected files ({files.length})</p>
          <ul className="space-y-2">
            {files.map((file, index) => (
              <li key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded-md">
                <div className="flex items-center space-x-2">
                  {getFileIcon(file)}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{file.name}</p>
                    <p className="text-xs text-gray-500">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                  </div>
                </div>
                {previews[index] && (
                  <div className="h-10 w-10 rounded overflow-hidden mr-2">
                    <img
                      src={previews[index] || "/placeholder.svg"}
                      alt="Preview"
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={(e) => {
                    e.stopPropagation()
                    removeFile(index)
                  }}
                  disabled={uploading}
                >
                  <X className="h-4 w-4" />
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {uploading && (
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span>Auto-uploading...</span>
            <span>{progress}%</span>
          </div>
          <Progress value={progress} className="h-2" />
        </div>
      )}

      {progress === 100 && !uploading && (
        <div className="text-center text-green-600 text-sm font-medium">✅ Upload completed successfully!</div>
      )}
    </div>
  )
}
