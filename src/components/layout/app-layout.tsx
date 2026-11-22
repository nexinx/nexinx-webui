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
import { Separator } from '@/components/ui/separator'
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar'

import { AppSidebar } from './app-sidebar'
import { PageLoader } from './page-loader'
import { MqttIndicator } from './mqtt-indicator'
import { ThemeToggle } from './theme-toggle'

const LABELS: Record<string, string> = {
  dashboard: 'Dashboard',
  templates: 'Templates',
  areas: 'Areas',
  racks: 'Racks',
  users: 'Users',
  scan: 'Scan',
  labels: 'Labels',
  products: 'Products',
  stations: 'Base stations',
  updates: 'Updates',
  settings: 'Account settings',
  new: 'New',
}

function Crumbs() {
  const { pathname } = useLocation()
  const parts = pathname.split('/').filter(Boolean)
  return (
    <Breadcrumb>
      <BreadcrumbList>
        {parts.map((part, i) => {
          const to = '/' + parts.slice(0, i + 1).join('/')
          const label = LABELS[part] ?? 'Edit'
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
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-2 data-[orientation=vertical]:h-4" />
          <Crumbs />
          <div className="ml-auto flex items-center gap-1">
            <MqttIndicator />
            <ThemeToggle />
          </div>
        </header>
        <main className="flex-1 p-4 md:p-6">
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
