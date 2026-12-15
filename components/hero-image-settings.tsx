'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ImageIcon, Loader2, Upload } from 'lucide-react'
import Image from 'next/image'
import { useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { toast } from '@/components/ui/toast'
import { useUploadFile } from '@/lib/hooks/use-upload-file'
import { useTRPC } from '@/lib/trpc/client'

const FALLBACK_IMAGE = 'https://static.yancey.app/ng9bwfv1-1728444113930.jpeg'

export function HeroImageSettings() {
  const trpc = useTRPC()
  const queryClient = useQueryClient()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)

  const { data, isPending } = useQuery(trpc.admin.heroImage.get.queryOptions())
  const currentUrl = data?.url ?? null

  const saveMutation = useMutation(
    trpc.admin.heroImage.set.mutationOptions({
      onSuccess: () => {
        void queryClient.invalidateQueries(
          trpc.admin.heroImage.get.queryFilter()
        )
        toast.add({
          type: 'success',
          description: 'Hero image updated'
        })
      },
      onError: () =>
        toast.add({
          type: 'error',
          description: 'Failed to save image URL'
        })
    })
  )

  const uploadFile = useUploadFile()

  async function handleFileUpload(file: File) {
    setUploading(true)
    try {
      const publicUrl = await uploadFile(file)
      saveMutation.mutate({ url: publicUrl })
    } catch (error) {
      toast.add({
        type: 'error',
        description: error instanceof Error ? error.message : 'Upload failed'
      })
    } finally {
      setUploading(false)
    }
  }

  const isSaving = saveMutation.isPending
  const isWorking = uploading || isSaving

  if (isPending) {
    return (
      <Card
        role="status"
        aria-label="Loading hero image settings"
        aria-busy="true"
      >
        <CardHeader className="space-y-3">
          <Skeleton className="h-5 w-44" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </CardHeader>
        <CardContent className="space-y-4">
          <Skeleton className="h-48 w-full rounded-lg" />
          <Skeleton className="h-10 w-full rounded-full" />
          <Skeleton className="h-3 w-64 max-w-full" />
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Hero Background Image</CardTitle>
        <CardDescription>
          The full-viewport background image shown on the homepage hero section.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Preview */}
        <div className="bg-muted relative h-48 w-full overflow-hidden rounded-lg border">
          <Image
            src={currentUrl ?? FALLBACK_IMAGE}
            alt="Hero preview"
            fill
            className="object-cover"
            unoptimized
          />
          {!currentUrl && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/40 text-white/70">
              <ImageIcon className="h-8 w-8" />
              <span className="text-xs">Using default image</span>
            </div>
          )}
        </div>

        {/* Upload from file */}
        <div className="space-y-2">
          <Label>Upload new image</Label>
          <div className="flex gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) void handleFileUpload(file)
                e.target.value = ''
              }}
            />
            <Button
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              disabled={isWorking}
              className="w-full"
            >
              {uploading ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Upload className="mr-2 h-4 w-4" />
              )}
              {uploading ? 'Uploading...' : 'Choose file'}
            </Button>
          </div>
        </div>

        {currentUrl && (
          <p className="text-muted-foreground text-xs break-all">
            Current: {currentUrl}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
