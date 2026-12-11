import type { ReactNode } from 'react'
import { Navigate } from 'react-router'
import { useMe } from './useMe'

export function RequireAuth({ children }: { children: ReactNode }) {
  const { data: me, isPending, isError } = useMe()
  if (isPending) {
    return <p className="p-8 text-center text-neutral-500">Yükleniyor…</p>
  }
  if (isError) {
    return (
      <p role="alert" className="p-8 text-center text-red-700">
        Sunucuya ulaşılamıyor. Lütfen sayfayı yenileyin.
      </p>
    )
  }
  if (!me) {
    return <Navigate to="/login" replace />
  }
  return children
}
