import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** Tailwind sınıflarını birleştirir; çakışanlarda sonuncusu kazanır (shadcn kuralı). */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
