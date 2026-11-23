import { CameraOffIcon, Loader2Icon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { t } from '@/i18n'

/**
 * Camera barcode scanner (EAN/UPC, Code 128, QR, ...). Uses the back camera on phones.
 * Browsers only allow the camera over HTTPS (or on localhost).
 */
export function CameraScanner({
  open,
  onOpenChange,
  onDetected,
  title = t('Scan with camera'),
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onDetected: (code: string) => void
  title?: string
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t(title)}</DialogTitle>
          <DialogDescription>{t('Point the camera at the barcode. It is read automatically.')}</DialogDescription>
        </DialogHeader>
        {open && (
          <CameraView
            onDetected={(code) => {
              onDetected(code)
              onOpenChange(false)
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function cameraUnavailableReason(): string | null {
  if (typeof window === 'undefined') return null
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia)
    return t('The camera only works over HTTPS. Use a handheld scanner or type the code.')
  return null
}

function CameraView({ onDetected }: { onDetected: (code: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const detectedRef = useRef(onDetected)
  const [error, setError] = useState<string | null>(cameraUnavailableReason)
  const [starting, setStarting] = useState(!cameraUnavailableReason())

  useEffect(() => {
    detectedRef.current = onDetected
  }, [onDetected])

  useEffect(() => {
    if (cameraUnavailableReason()) return
    let stopped = false
    let controls: { stop: () => void } | null = null

    const start = async () => {
      try {
        const { BrowserMultiFormatReader } = await import('@zxing/browser')
        if (stopped || !videoRef.current) return
        const reader = new BrowserMultiFormatReader()
        controls = await reader.decodeFromConstraints(
          { video: { facingMode: { ideal: 'environment' } } },
          videoRef.current,
          (result) => {
            if (!result || stopped) return
            stopped = true
            navigator.vibrate?.(60)
            controls?.stop()
            detectedRef.current(result.getText().trim())
          },
        )
        if (stopped) controls.stop()
      } catch (err) {
        const name = (err as { name?: string }).name
        setError(
          name === 'NotAllowedError'
            ? t('Camera permission was denied. Allow camera access in your browser settings.')
            : name === 'NotFoundError'
              ? t('No camera found on this device.')
              : t('Could not start the camera.'),
        )
      } finally {
        setStarting(false)
      }
    }
    void start()
    return () => {
      stopped = true
      controls?.stop()
    }
  }, [])

  return (
    <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-black">
      {error ? (
        <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-sm text-white/80">
          <CameraOffIcon className="size-8" />
          {error}
        </div>
      ) : (
        <>
          <video ref={videoRef} className="h-full w-full object-cover" muted playsInline />
          <div className="pointer-events-none absolute inset-x-8 top-1/2 h-0.5 -translate-y-1/2 bg-red-500/80 shadow-[0_0_8px_rgba(239,68,68,0.8)]" />
          {starting && (
            <div className="absolute inset-0 flex items-center justify-center">
              <Loader2Icon className="size-8 animate-spin text-white/80" />
            </div>
          )}
        </>
      )}
    </div>
  )
}
