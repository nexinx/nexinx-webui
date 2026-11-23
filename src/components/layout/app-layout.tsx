import { Suspense } from 'react'
import { Outlet } from 'react-router-dom'

import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar'

import { AppSidebar } from './app-sidebar'
import { FullscreenToggle } from './fullscreen-toggle'
import { LanguageToggle } from './language-toggle'
import { MqttIndicator } from './mqtt-indicator'
import { PageLoader } from './page-loader'
import { ScrollRestorer } from './scroll-restorer'
import { ThemeToggle } from './theme-toggle'
import { UpdatesIndicator } from './updates-indicator'
import { UserMenu } from './user-menu'

/** The sidebar remembers open/collapsed in the "sidebar_state" cookie; read it back on load. */
function savedSidebarOpen() {
  const m = document.cookie.match(/(?:^|; )sidebar_state=(true|false)/)
  return m ? m[1] === 'true' : true
}

export function AppLayout() {
  return (
    <SidebarProvider defaultOpen={savedSidebarOpen()}>
      <ScrollRestorer />
      <AppSidebar />
      <SidebarInset>
        <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b bg-card/90 px-4 backdrop-blur">
          <SidebarTrigger className="-ml-1" />
          <div className="ml-auto flex items-center gap-1">
            <FullscreenToggle />
            <MqttIndicator />
            <UpdatesIndicator />
            <LanguageToggle />
            <ThemeToggle />
            <UserMenu />
          </div>
        </header>
        <main className="flex-1 p-4 [view-transition-name:page] md:p-6">
          <div className="w-full">
            <Suspense fallback={<PageLoader />}>
              <Outlet />
            </Suspense>
          </div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
