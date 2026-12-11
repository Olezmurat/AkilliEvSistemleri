import { createContext, useContext } from 'react'

export type ToastLevel = 'INFO' | 'WARNING'
export interface ToastInput {
  message: string
  level?: ToastLevel
}

export const ToastContext = createContext<(t: ToastInput) => void>(() => {})

/** Bildirim gösterir; sağlayıcı yoksa sessizce yok sayılır. */
export function useToast() {
  return useContext(ToastContext)
}
