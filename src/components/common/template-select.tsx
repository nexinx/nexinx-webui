import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useTemplateOptions } from '@/features/resources'
import { t } from '@/i18n'

/** Select value for "let the server choose" (label's rack default, else the newest active template of its size). */
export const AUTO_TEMPLATE = 'auto'

/**
 * Which template a label uses. With [size] only templates for that display size are offered;
 * without it all active templates are listed with their size (the API rejects a size mismatch).
 */
export function TemplateSelect({
  id,
  value,
  onChange,
  size,
  disabled,
  className = 'w-full',
}: {
  id?: string
  value: string
  onChange: (value: string) => void
  size?: string
  disabled?: boolean
  className?: string
}) {
  const templates = useTemplateOptions()
  const options = (templates.data ?? [])
    .filter((tpl) => tpl.is_active && (!size || tpl.size === size))
    .sort((a, b) => a.size.localeCompare(b.size, undefined, { numeric: true }) || a.name.localeCompare(b.name))
  // What "Automatic" picks for this size (unless the label's rack has its own default).
  const fallback = size
    ? (options.find((tpl) => tpl.is_default) ??
      [...options].sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0])
    : undefined
  return (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger id={id} className={className}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={AUTO_TEMPLATE}>
          {t('Automatic')}
          {fallback && <span className="text-muted-foreground">({fallback.name})</span>}
        </SelectItem>
        {options.map((tpl) => (
          <SelectItem key={tpl.id} value={tpl.id}>
            {tpl.name}
            {tpl.is_default && <span className="text-amber-600">★</span>}
            {!size && <span className="text-muted-foreground">{tpl.size}"</span>}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** API value for a TemplateSelect value. */
export const templateIdOf = (value: string) => (value === AUTO_TEMPLATE ? null : value)
