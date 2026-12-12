import { lazy, Suspense, type ReactNode } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'motion/react'
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router'
import { createQueryClient } from './queryClient'
import { ToastProvider } from './components/Toaster'
import { LoginPage } from './features/auth/LoginPage'
import { RequireAuth } from './features/auth/RequireAuth'
import { useLiveStream } from './features/live/useLiveStream'
import { DemoPanel } from './features/demo/DemoPanel'
import { DashboardPage } from './pages/DashboardPage'

// Grafik kütüphanesi büyük: yalnızca grafik sayfası açılınca indirilir.
const HistoryPage = lazy(() => import('./pages/HistoryPage'))
const AutomationsPage = lazy(() => import('./pages/AutomationsPage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))

/** Oturum açılmış tüm sayfalar: canlı akış sayfa geçişlerinde kopmadan tek bağlantı olarak kalır. */
function SignedInLayout() {
  useLiveStream()
  return (
    <>
      <Outlet />
      <DemoPanel />
    </>
  )
}

const loading = <p className="p-8 text-sm text-neutral-500">Yükleniyor…</p>

export function AppRoutes({ home = <DashboardPage /> }: { home?: ReactNode }) {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <RequireAuth>
            <SignedInLayout />
          </RequireAuth>
        }
      >
        <Route path="/" element={home} />
        <Route
          path="/grafikler"
          element={
            <Suspense fallback={loading}>
              <HistoryPage />
            </Suspense>
          }
        />
        <Route
          path="/ayarlar"
          element={
            <Suspense fallback={loading}>
              <SettingsPage />
            </Suspense>
          }
        />
        <Route
          path="/otomasyonlar"
          element={
            <Suspense fallback={loading}>
              <AutomationsPage />
            </Suspense>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

const queryClient = createQueryClient()

export default function App() {
  return (
    // Hareket azaltma açıksa Magic UI animasyonları yer değiştirmeden yalnızca solar
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </ToastProvider>
      </QueryClientProvider>
    </MotionConfig>
  )
}
