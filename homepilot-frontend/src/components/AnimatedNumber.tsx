import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'

const reducedMotion = () =>
  typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Değeri değişince eskisinden yenisine akarak sayar (GSAP). İlk görünen değer animasyonsuz yazılır;
 * hareket azaltma açıksa her zaman doğrudan yeni değer gösterilir.
 */
export function AnimatedNumber({ value, format }: { value: number; format: (n: number) => string }) {
  const [shown, setShown] = useState(value)
  const current = useRef({ n: value })

  useEffect(() => {
    const tween = gsap.to(current.current, {
      n: value,
      duration: reducedMotion() ? 0 : 0.8,
      ease: 'power2.out',
      onUpdate: () => setShown(current.current.n),
    })
    return () => {
      tween.kill()
    }
  }, [value])

  return <>{format(shown)}</>
}
