import { MaximizeIcon, MinimizeIcon } from 'lucide-react'
import { useSyncExternalStore } from 'react'

import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { t } from '@/i18n'

const subscribe = (cb: () => void) => {
  document.addEventListener('fullscreenchange', cb)
  return () => document.removeEventListener('fullscreenchange', cb)
}
const isFullscreen = () => !!document.fullscreenElement

/** Enter / exit browser fullscreen. Also follows Esc / F11-style exits made outside the button. */
export function FullscreenToggle() {
  const full = useSyncExternalStore(subscribe, isFullscreen, () => false)
  if (!document.fullscreenEnabled) return null

  const toggle = () => {
    const action = full ? document.exitFullscreen() : document.documentElement.requestFullscreen()
    action.catch(() => {
      /* blocked by the browser (e.g. iframe policy): nothing to do */
    })
  }
  const label = full ? t('Exit fullscreen') : t('Fullscreen')

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon" onClick={toggle} aria-label={label} aria-pressed={full}>
          {full ? <MinimizeIcon /> : <MaximizeIcon />}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}
