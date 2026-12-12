import { lazy, Suspense, useState, useSyncExternalStore } from 'react'
import { Box, ChevronDown } from 'lucide-react'
import type { Device, Room } from '../../api/types'
import { useToast } from '../../components/toast'
import { useDeviceCommand } from '../devices/useDeviceCommand'
import { useSimulation } from '../sensors/useSimulation'
import { useTheme } from '../theme/useTheme'
import { daylightAt } from './daylight'
import { quickAction } from './quickAction'
import ShinyText from '@/components/ShinyText'

// three.js büyük: yalnızca 3D görünüm açılınca indirilir.
const House3D = lazy(() => import('./House3D'))

const STORAGE_KEY = 'homepilot-3d'

let webgl: boolean | undefined
/** Tarayıcı WebGL çizebiliyor mu (test ortamında ve eski cihazlarda çizemez). */
function supportsWebGL(): boolean {
  if (webgl === undefined) {
    try {
      const canvas = document.createElement('canvas')
      webgl =
        typeof WebGLRenderingContext !== 'undefined' &&
        !!(canvas.getContext('webgl2') ?? canvas.getContext('webgl'))
    } catch {
      webgl = false
    }
  }
  return webgl
}

const motionQuery = '(prefers-reduced-motion: reduce)'
function useReducedMotion() {
  return useSyncExternalStore(
    (cb) => {
      const m = typeof window.matchMedia === 'function' ? window.matchMedia(motionQuery) : null
      m?.addEventListener('change', cb)
      return () => m?.removeEventListener('change', cb)
    },
    () => typeof window.matchMedia === 'function' && window.matchMedia(motionQuery).matches,
  )
}

function readOpen() {
  try {
    return localStorage.getItem(STORAGE_KEY) !== 'closed'
  } catch {
    return true
  }
}

/** Panodaki canlı 3D ev: cihazlar odalarında, durumları anlık; cihaza tıklamak onu açar/kapatır. */
export function HouseView({ rooms }: { rooms: Room[] }) {
  const [open, setOpen] = useState(readOpen)
  const { resolved } = useTheme()
  const { data: sim } = useSimulation()
  const reducedMotion = useReducedMotion()
  const command = useDeviceCommand()
  const toast = useToast()

  if (!supportsWebGL()) return null

  const daylight = daylightAt(sim?.simTime)
  const night = 1 - daylight
  const toggle = () => {
    setOpen(!open)
    try {
      localStorage.setItem(STORAGE_KEY, open ? 'closed' : 'open')
    } catch {
      /* gizli sekme: tercih saklanmaz */
    }
  }
  const onDeviceClick = (device: Device) =>
    command.mutate(quickAction(device), {
      onError: (e) => toast({ message: `${device.name}: ${e.message}`, level: 'WARNING' }),
    })

  return (
    <section
      aria-label="3D ev görünümü"
      className="overflow-hidden rounded-xl border border-neutral-900/8 bg-white"
    >
      <div className="flex items-center gap-3 px-5 py-3 sm:px-6">
        <Box size={16} aria-hidden className="text-neutral-500" />
        <h2 className="flex-1 text-[15px] font-medium text-neutral-900">Ev</h2>
        {open && (
          <p className="hidden text-xs text-neutral-500 md:block">
            Sürükle: döndür · Tekerlek: yakınlaştır · Cihaza tıkla: aç/kapat
          </p>
        )}
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          className="flex items-center gap-1 rounded-lg px-2 py-1 text-[13px] text-neutral-600 transition-colors duration-150 ease-out hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-neutral-900"
        >
          {open ? 'Gizle' : '3D göster'}
          <ChevronDown
            size={14}
            aria-hidden
            className={`transition-transform duration-200 ease-out ${open ? 'rotate-180' : ''}`}
          />
        </button>
      </div>
      {open && (
        <div
          className="relative isolate h-[340px] border-t border-neutral-900/8 transition-[background-color] duration-1000 ease-out sm:h-[460px]"
          style={{
            backgroundColor: `color-mix(in oklab, #12141b ${Math.round(night * 88)}%, var(--color-neutral-100))`,
          }}
        >
          <Suspense
            fallback={
              <p className="p-6 text-sm">
                <ShinyText text="3D ev hazırlanıyor…" color="#8a8a90" shineColor="#f59e0b" speed={1.6} />
              </p>
            }
          >
            <House3D
              rooms={rooms}
              theme={resolved}
              daylight={daylight}
              reducedMotion={reducedMotion}
              onDeviceClick={onDeviceClick}
            />
          </Suspense>
          {night > 0.5 && (
            <span className="pointer-events-none absolute top-3 right-4 rounded-full bg-black/40 px-2.5 py-1 text-[11px] text-white/80">
              Gece
            </span>
          )}
        </div>
      )}
    </section>
  )
}
