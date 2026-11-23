import { ArrowLeftIcon } from 'lucide-react'
import { Link } from 'react-router-dom'

import { setNavDirection } from '@/lib/transition'
import { cn } from '@/lib/utils'

/** Round "back" button with its destination written underneath; slides back with a view transition. */
export function BackLink({ to, label, className }: { to: string; label: string; className?: string }) {
  return (
    <Link
      to={to}
      viewTransition
      onClick={() => setNavDirection('back')}
      aria-label={`Back to ${label}`}
      className={cn(
        'group flex w-fit flex-col items-center gap-1.5 rounded-lg text-xs font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50',
        className,
      )}
    >
      <span className="flex size-11 items-center justify-center rounded-full border bg-background shadow-xs transition-[background-color,transform] duration-200 group-hover:-translate-x-0.5 group-hover:bg-accent">
        <ArrowLeftIcon className="size-5" />
      </span>
      {label}
    </Link>
  )
}
