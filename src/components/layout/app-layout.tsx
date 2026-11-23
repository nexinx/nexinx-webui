import { Fragment, Suspense } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar'

import { AppSidebar } from './app-sidebar'
import { PageLoader } from './page-loader'
import { FullscreenToggle } from './fullscreen-toggle'
import { LanguageToggle } from './language-toggle'
import { MqttIndicator } from './mqtt-indicator'
import { ThemeToggle } from './theme-toggle'
import { UpdatesIndicator } from './updates-indicator'
import { UserMenu } from './user-menu'
import { t, tk } from '@/i18n'

const LABELS: Record<string, string> = {
  dashboard: tk('Dashboard'),
  templates: tk('Templates'),
  areas: tk('Areas'),
  racks: tk('Racks'),
  users: tk('Users'),
  scan: tk('Scan'),
  labels: tk('Labels'),
  products: tk('Products'),
  stations: tk('Base stations'),
  updates: tk('Updates'),
  settings: tk('Account settings'),
  new: tk('New'),
}

/** Pages that live under another section in the breadcrumb. */
const PARENT: Record<string, string> = { scan: 'labels' }

function Crumbs() {
  const { pathname } = useLocation()
  let parts = pathname.split('/').filter(Boolean)
  if (parts[0] && PARENT[parts[0]]) parts = [PARENT[parts[0]], ...parts]
  return (
    <Breadcrumb>
      <BreadcrumbList>
        {parts.map((part, i) => {
          const to = '/' + parts.slice(0, i + 1).join('/')
          const label = t(LABELS[part] ?? t('Edit'))
          const last = i === parts.length - 1
          return (
            <Fragment key={to}>
              {i > 0 && <BreadcrumbSeparator />}
              <BreadcrumbItem>
                {last ? (
                  <BreadcrumbPage>{label}</BreadcrumbPage>
                ) : (
                  <BreadcrumbLink asChild>
                    <Link to={to}>{label}</Link>
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </Fragment>
          )
        })}
      </BreadcrumbList>
    </Breadcrumb>
  )
}

export function AppLayout() {
  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b bg-background/80 px-4 backdrop-blur">
          <SidebarTrigger className="-ml-1 mr-2" />
          <Crumbs />
          <div className="ml-auto flex items-center gap-1">
            <MqttIndicator />
            <UpdatesIndicator />
            <FullscreenToggle />
            <LanguageToggle />
            <ThemeToggle />
            <UserMenu />
          </div>
        </header>
        <main className="flex-1 p-4 [view-transition-name:page] md:p-6">
          <div className="mx-auto w-full max-w-7xl">
            <Suspense fallback={<PageLoader />}>
              <Outlet />
            </Suspense>
          </div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
