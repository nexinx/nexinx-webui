import { ImageIcon, ImagePlusIcon, Loader2Icon, StarIcon, XIcon } from 'lucide-react'
import { useRef, useState, type DragEvent } from 'react'
import { toast } from 'sonner'

import { useMediaUrl, useUploadProductImages } from '@/features/resources'
import { t } from '@/i18n'
import { getErrorMessage } from '@/lib/api'
import { cn } from '@/lib/utils'

const MAX_IMAGES = 10
const ACCEPT = 'image/png,image/jpeg,image/webp,image/gif'

/** Thumbnail of a stored product image (fetched with the user's session). */
export function ProductImage({ path, className, alt = '' }: { path: string; className?: string; alt?: string }) {
  const img = useMediaUrl(path)
  if (!img.data)
    return (
      <div className={cn('flex items-center justify-center bg-muted text-muted-foreground', className)}>
        {img.isLoading ? <Loader2Icon className="size-4 animate-spin" /> : <ImageIcon className="size-5" />}
      </div>
    )
  return <img src={img.data} alt={alt} className={cn('object-contain', className)} draggable={false} />
}

/**
 * Product images: upload (click or drop), remove, and choose the main image (the first one,
 * used by `{image}` in templates). Files are uploaded right away; the paths are saved with the product.
 */
export function ProductImagesField({
  value,
  onChange,
  disabled,
}: {
  value: string[]
  onChange: (paths: string[]) => void
  disabled?: boolean
}) {
  const upload = useUploadProductImages()
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const free = MAX_IMAGES - value.length

  const add = async (files: File[]) => {
    const images = files.filter((f) => f.type.startsWith('image/'))
    if (!images.length) return
    if (images.length > free) toast.warning(t('Only {n} more image(s) can be added', { n: free }))
    const batch = images.slice(0, free)
    if (!batch.length) return
    try {
      const res = await upload.mutateAsync(batch)
      onChange([...value, ...res.paths])
      if (res.errors.length) {
        // each error is "file name: message" -> translate the message part
        const lines = res.errors.map((e) => {
          const i = e.lastIndexOf(': ')
          return i < 0 ? t(e) : `${e.slice(0, i)}: ${t(e.slice(i + 2))}`
        })
        toast.error(lines.join('\n'))
      }
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    if (!disabled) void add(Array.from(e.dataTransfer.files))
  }

  const remove = (path: string) => onChange(value.filter((p) => p !== path))
  const makeMain = (path: string) => onChange([path, ...value.filter((p) => p !== path)])

  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">{t('Images')}</span>
        <span className="text-xs text-muted-foreground tabular-nums">
          {value.length} / {MAX_IMAGES}
        </span>
      </div>
      <div
        className={cn(
          'flex flex-wrap gap-3 rounded-lg border border-dashed p-3 transition-colors',
          dragging && 'border-primary bg-primary/5',
        )}
        onDragOver={(e) => {
          e.preventDefault()
          if (!disabled) setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        {value.map((path, i) => (
          <div key={path} className="group relative size-24 overflow-hidden rounded-md border bg-white">
            <ProductImage path={path} className="size-full" alt={t('Product image {n}', { n: i + 1 })} />
            {i === 0 && (
              <span className="absolute bottom-1 left-1 rounded bg-primary px-1.5 py-0.5 text-[10px] font-medium text-primary-foreground">
                {t('Main')}
              </span>
            )}
            {!disabled && (
              <div className="absolute top-1 right-1 flex gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                {i > 0 && (
                  <button
                    type="button"
                    onClick={() => makeMain(path)}
                    className="flex size-6 items-center justify-center rounded-full bg-card/90 shadow-sm hover:text-primary"
                    aria-label={t('Make main image')}
                    title={t('Make main image')}
                  >
                    <StarIcon className="size-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => remove(path)}
                  className="flex size-6 items-center justify-center rounded-full bg-card/90 shadow-sm hover:text-destructive"
                  aria-label={t('Remove image')}
                  title={t('Remove image')}
                >
                  <XIcon className="size-3.5" />
                </button>
              </div>
            )}
          </div>
        ))}

        {free > 0 && !disabled && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={upload.isPending}
            className="flex size-24 flex-col items-center justify-center gap-1 rounded-md border border-dashed text-xs text-muted-foreground transition-colors hover:border-primary hover:text-primary"
          >
            {upload.isPending ? <Loader2Icon className="size-5 animate-spin" /> : <ImagePlusIcon className="size-5" />}
            {upload.isPending ? t('Uploading…') : t('Add images')}
          </button>
        )}
        {!value.length && (
          <p className="self-center text-xs text-muted-foreground">
            {t('Drop images here or click “Add images”. PNG, JPEG, WebP or GIF, up to 8 MB each.')}
          </p>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        multiple
        className="hidden"
        onChange={(e) => {
          void add(Array.from(e.target.files ?? []))
          e.target.value = ''
        }}
      />
    </div>
  )
}
