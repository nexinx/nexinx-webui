import {
  LayoutDashboardIcon,
  LayoutTemplateIcon,
  MapPinnedIcon,
  PackageIcon,
  RadioTowerIcon,
  ServerIcon,
  TagsIcon,
  UsersIcon,
  type LucideIcon,
} from 'lucide-react'
import { Link, NavLink, useLocation } from 'react-router-dom'

import { Logo } from '@/components/common/logo'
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

interface NavItem {
  title: string
  to: string
  icon: LucideIcon
  adminOnly?: boolean
  /** Other routes that belong to this section (keep it highlighted there). */
  also?: string[]
}

const NAV: NavItem[] = [
  { title: 'Dashboard', to: '/dashboard', icon: LayoutDashboardIcon },
  { title: 'Templates', to: '/templates', icon: LayoutTemplateIcon },
  { title: 'Products', to: '/products', icon: PackageIcon },
  { title: 'Labels', to: '/labels', icon: TagsIcon, also: ['/scan'] },
  { title: 'Areas', to: '/areas', icon: MapPinnedIcon },
  { title: 'Racks', to: '/racks', icon: ServerIcon },
  { title: 'Base stations', to: '/stations', icon: RadioTowerIcon },
  { title: 'Users', to: '/users', icon: UsersIcon, adminOnly: true },
]

export function AppSidebar() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const { setOpenMobile } = useSidebar()

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link to="/dashboard" aria-label="Nexinx ePaper home">
                <Logo />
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
                      tooltip={item.title}
                      className="data-active:bg-transparent data-active:font-semibold data-active:text-primary data-active:hover:bg-sidebar-accent data-active:hover:text-primary"
                    >
                      <NavLink to={item.to} onClick={() => setOpenMobile(false)}>
                        <item.icon />
                        <span>{item.title}</span>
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
