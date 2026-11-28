import { GripVerticalIcon } from 'lucide-react'
import { useState, type DragEvent, type KeyboardEvent } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from '@/components/ui/sidebar'
import { useAuth } from '@/hooks/use-auth'
import { useNavOrder } from '@/hooks/use-nav-order'
import { isAdmin } from '@/lib/permissions'
import { t } from '@/i18n'
import { cn } from '@/lib/utils'

/** Collapsed sidebar: icon on top, small caption underneath. */
const COMPACT_ITEM = [
  'group-data-[collapsible=icon]:size-auto! group-data-[collapsible=icon]:h-auto! group-data-[collapsible=icon]:w-full!',
  'group-data-[collapsible=icon]:p-0! group-data-[collapsible=icon]:px-1! group-data-[collapsible=icon]:py-2!',
  'group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:gap-1 group-data-[collapsible=icon]:text-center',
  '[&_svg]:size-5! group-data-[collapsible=icon]:[&_svg]:size-6!',
  'group-data-[collapsible=icon]:[&>span:last-child]:w-full group-data-[collapsible=icon]:[&>span:last-child]:whitespace-normal',
  'group-data-[collapsible=icon]:[&>span:last-child]:text-[10px] group-data-[collapsible=icon]:[&>span:last-child]:leading-tight',
  'group-data-[collapsible=icon]:[&>span:last-child]:hyphens-auto group-data-[collapsible=icon]:[&>span:last-child]:break-words',
].join(' ')

export function AppSidebar() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const { setOpenMobile } = useSidebar()
  const nav = useNavOrder()
  const [dragging, setDragging] = useState<string | null>(null)
  const [drop, setDrop] = useState<{ to: string; after: boolean } | null>(null)

  const visible = nav.items.filter((i) => !i.adminOnly || isAdmin(user))

  const onDragOver = (e: DragEvent<HTMLLIElement>, to: string) => {
    if (!dragging) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    const box = e.currentTarget.getBoundingClientRect()
    const after = e.clientY > box.top + box.height / 2
    if (drop?.to !== to || drop.after !== after) setDrop({ to, after })
  }
  const onDrop = (e: DragEvent<HTMLLIElement>) => {
    e.preventDefault()
    if (dragging && drop) nav.move(dragging, drop.to, drop.after)
    setDragging(null)
    setDrop(null)
  }
  /** Alt+Up / Alt+Down moves the focused item (keyboard alternative to dragging). */
  const onKeyDown = (e: KeyboardEvent<HTMLAnchorElement>, to: string) => {
    if (!nav.canReorder || !e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return
    e.preventDefault()
    const i = visible.findIndex((v) => v.to === to)
    const j = e.key === 'ArrowUp' ? i - 1 : i + 1
    if (j < 0 || j >= visible.length) return
    nav.move(to, visible[j]!.to, e.key === 'ArrowDown')
    requestAnimationFrame(() => document.querySelector<HTMLAnchorElement>(`a[data-nav="${to}"]`)?.focus())
  }

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              asChild
              className="hover:bg-transparent active:bg-transparent group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:justify-center"
            >
              <Link to="/dashboard" aria-label={t('Nexinx ePaper home')}>
                {/* Full logo when open, small mark when collapsed; white versions in dark mode. */}
                <span className="contents group-data-[collapsible=icon]:hidden">
                  <img src="/images/logo-blue.png" alt="Nexinx" className="h-7 w-auto dark:hidden" />
                  <img src="/images/logo.png" alt="Nexinx" className="hidden h-7 w-auto dark:block" />
                </span>
                <span className="hidden group-data-[collapsible=icon]:contents">
                  <img src="/images/logo-sm-blue.png" alt="Nexinx" className="h-7 w-auto dark:hidden" />
                  <img src="/images/logo-sm.png" alt="Nexinx" className="hidden h-7 w-auto dark:block" />
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {visible.map((item) => {
                const active = [item.to, ...(item.also ?? [])].some((p) => pathname.startsWith(p))
                return (
                  <SidebarMenuItem
                    key={item.to}
                    // Reordering only when switched on in Settings → Menu.
                    {...(nav.canReorder && {
                      draggable: true,
                      onDragStart: (e: DragEvent<HTMLLIElement>) => {
                        e.dataTransfer.effectAllowed = 'move'
                        e.dataTransfer.setData('text/plain', item.to) // Firefox needs data to start a drag
                        setDragging(item.to)
                      },
                      onDragOver: (e: DragEvent<HTMLLIElement>) => onDragOver(e, item.to),
                      onDrop,
                      onDragEnd: () => {
                        setDragging(null)
                        setDrop(null)
                      },
                    })}
                    className={cn(
                      nav.canReorder && 'cursor-grab active:cursor-grabbing',
                      dragging === item.to && 'opacity-40',
                    )}
                  >
                    {drop?.to === item.to && dragging !== item.to && (
                      // Where the dragged item will land.
                      <span
                        aria-hidden
                        className={cn(
                          'pointer-events-none absolute inset-x-1 z-10 h-0.5 rounded-full bg-primary',
                          drop.after ? '-bottom-0.5' : '-top-0.5',
                        )}
                      />
                    )}
                    {active && (
                      // Selection bar on the sidebar's left edge (the group has 0.5rem padding).
                      <span aria-hidden className="absolute inset-y-1.5 -left-2 w-1 rounded-r-full bg-primary" />
                    )}
                    <SidebarMenuButton
                      asChild
                      isActive={active}
                      className={cn(
                        'data-active:bg-transparent data-active:font-semibold data-active:text-primary data-active:hover:bg-sidebar-accent data-active:hover:text-primary',
                        COMPACT_ITEM,
                      )}
                    >
                      <NavLink
                        to={item.to}
                        draggable={false} // drag the whole item, not the link
                        data-nav={item.to}
                        onClick={() => setOpenMobile(false)}
                        onKeyDown={(e) => onKeyDown(e, item.to)}
                        title={nav.canReorder ? t('Drag to reorder (or Alt+Up / Alt+Down)') : undefined}
                      >
                        <item.icon />
                        <span>{t(item.title)}</span>
                      </NavLink>
                    </SidebarMenuButton>
                    {nav.canReorder && (
                      <GripVerticalIcon
                        aria-hidden
                        className="pointer-events-none absolute top-1/2 right-1 size-3.5 -translate-y-1/2 text-muted-foreground opacity-0 transition-opacity group-hover/menu-item:opacity-60 group-data-[collapsible=icon]:hidden"
                      />
                    )}
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarRail />
    </Sidebar>
  )
}
