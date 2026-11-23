import {
  FlowerIcon,
  LayoutDashboardIcon,
  MapPinnedIcon,
  PackageIcon,
  RadioTowerIcon,
  ServerIcon,
  TabletIcon,
  UsersIcon,
  type LucideIcon,
} from 'lucide-react'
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
import { isAdmin } from '@/lib/permissions'
import { t, tk } from '@/i18n'
import { cn } from '@/lib/utils'

interface NavItem {
  title: string
  to: string
  icon: LucideIcon
  adminOnly?: boolean
  /** Other routes that belong to this section (keep it highlighted there). */
  also?: string[]
}

const NAV: NavItem[] = [
  { title: tk('Dashboard'), to: '/dashboard', icon: LayoutDashboardIcon },
  { title: tk('Templates'), to: '/templates', icon: FlowerIcon },
  { title: tk('Products'), to: '/products', icon: PackageIcon },
  { title: tk('Labels'), to: '/labels', icon: TabletIcon, also: ['/scan'] },
  { title: tk('Areas'), to: '/areas', icon: MapPinnedIcon },
  { title: tk('Racks'), to: '/racks', icon: ServerIcon },
  { title: tk('Base stations'), to: '/stations', icon: RadioTowerIcon },
  { title: tk('Users'), to: '/users', icon: UsersIcon, adminOnly: true },
]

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
              {NAV.filter((i) => !i.adminOnly || isAdmin(user)).map((item) => {
                const active = [item.to, ...(item.also ?? [])].some((p) => pathname.startsWith(p))
                return (
                  <SidebarMenuItem key={item.to}>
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
                      <NavLink to={item.to} onClick={() => setOpenMobile(false)}>
                        <item.icon />
                        <span>{t(item.title)}</span>
                      </NavLink>
                    </SidebarMenuButton>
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
