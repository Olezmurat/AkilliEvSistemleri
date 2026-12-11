import { lazy, Suspense, type ReactNode } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { createQueryClient } from './queryClient'
import { ToastProvider } from './components/Toaster'
import { LoginPage } from './features/auth/LoginPage'
import { RequireAuth } from './features/auth/RequireAuth'
import { DashboardPage } from './pages/DashboardPage'

// Grafik kütüphanesi büyük: yalnızca grafik sayfası açılınca indirilir.
const HistoryPage = lazy(() => import('./pages/HistoryPage'))
const AutomationsPage = lazy(() => import('./pages/AutomationsPage'))

export function AppRoutes({ home = <DashboardPage /> }: { home?: ReactNode }) {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/" element={<RequireAuth>{home}</RequireAuth>} />
      <Route
        path="/grafikler"
        element={
          <RequireAuth>
            <Suspense fallback={<p className="p-6 text-slate-500">Yükleniyor…</p>}>
              <HistoryPage />
            </Suspense>
          </RequireAuth>
        }
      />
      <Route
        path="/otomasyonlar"
        element={
          <RequireAuth>
            <Suspense fallback={<p className="p-6 text-slate-500">Yükleniyor…</p>}>
              <AutomationsPage />
            </Suspense>
          </RequireAuth>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

const queryClient = createQueryClient()

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </ToastProvider>
    </QueryClientProvider>
  )
}
