import { CameraIcon, ScanLineIcon } from 'lucide-react'
import { forwardRef, useCallback, useState, type KeyboardEvent } from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

import { CameraScanner } from './camera-scanner'
import { t } from '@/i18n'

/**
 * Input for barcode scanners. Handheld USB/Bluetooth scanners "type" the code and press Enter,
 * so the value is submitted on Enter. The camera button scans with the device camera.
 */
export const ScanInput = forwardRef<
  HTMLInputElement,
  {
    id?: string
    value: string
    onChange: (value: string) => void
    onScan: (code: string) => void
    placeholder?: string
    disabled?: boolean
    autoFocus?: boolean
    className?: string
    cameraTitle?: string
    'aria-invalid'?: boolean
  }
>(function ScanInput(
  { id, value, onChange, onScan, placeholder, disabled, autoFocus, className, cameraTitle, ...rest },
  ref,
) {
  const [cameraOpen, setCameraOpen] = useState(false)

  const submit = useCallback(
    (code: string) => {
      const v = code.trim()
      if (v) onScan(v)
    },
    [onScan],
  )

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === 'Tab') {
      if (value.trim()) {
        e.preventDefault()
        submit(value)
      }
    }
  }

  return (
    <div className={cn('flex gap-2', className)}>
      <div className="relative flex-1">
        <ScanLineIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          ref={ref}
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={placeholder && t(placeholder)}
          disabled={disabled}
          autoFocus={autoFocus}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          inputMode="text"
          className="h-11 pl-9 font-mono text-base"
          aria-invalid={rest['aria-invalid']}
        />
      </div>
      <Button
        type="button"
        variant="outline"
        className="h-11"
        onClick={() => setCameraOpen(true)}
        disabled={disabled}
        aria-label={t('Scan with camera')}
      >
        <CameraIcon />
        <span className="hidden sm:inline">{t('Camera')}</span>
      </Button>
      <CameraScanner
        open={cameraOpen}
        onOpenChange={setCameraOpen}
        title={cameraTitle && t(cameraTitle)}
        onDetected={(code) => {
          onChange(code)
          submit(code)
        }}
      />
    </div>
  )
})
