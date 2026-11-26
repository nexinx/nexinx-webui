import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'

import { AppLayout } from '@/components/layout/app-layout'
import { PageLoader } from '@/components/layout/page-loader'
import { GuestOnly, RequireAuth, RequireRole } from '@/components/layout/route-guards'

const LoginPage = lazy(() => import('@/pages/auth/login-page'))
const RegisterPage = lazy(() => import('@/pages/auth/register-page'))
const DashboardPage = lazy(() => import('@/pages/dashboard-page'))
const TemplatesPage = lazy(() => import('@/pages/templates/templates-page'))
const TemplateEditorPage = lazy(() => import('@/pages/templates/template-editor-page'))
const AreasPage = lazy(() => import('@/pages/areas/areas-page'))
const RacksPage = lazy(() => import('@/pages/racks/racks-page'))
const UsersPage = lazy(() => import('@/pages/users/users-page'))
const ProductsPage = lazy(() => import('@/pages/products/products-page'))
const LabelsPage = lazy(() => import('@/pages/labels/labels-page'))
const ScanPage = lazy(() => import('@/pages/scan/scan-page'))
const StationsPage = lazy(() => import('@/pages/stations/stations-page'))
const UpdatesPage = lazy(() => import('@/pages/updates/updates-page'))
const SettingsPage = lazy(() => import('@/pages/settings/settings-page'))
const NotFoundPage = lazy(() => import('@/pages/not-found-page'))

export default function App() {
  return (
    <Suspense fallback={<PageLoader fullScreen />}>
      <Routes>
        <Route element={<GuestOnly />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>

        <Route element={<RequireAuth />}>
          <Route element={<AppLayout />}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/templates" element={<TemplatesPage />} />
            <Route path="/templates/new" element={<TemplateEditorPage />} />
            <Route path="/templates/:id" element={<TemplateEditorPage />} />
            <Route path="/areas" element={<AreasPage />} />
            <Route path="/racks" element={<RacksPage />} />
            <Route path="/scan" element={<ScanPage />} />
            <Route path="/labels" element={<LabelsPage />} />
            <Route path="/products" element={<ProductsPage />} />
            <Route path="/stations" element={<StationsPage />} />
            <Route path="/updates" element={<UpdatesPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route element={<RequireRole roles={['admin', 'superadmin']} />}>
              <Route path="/users" element={<UsersPage />} />
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  )
}
