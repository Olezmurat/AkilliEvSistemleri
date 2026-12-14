import { lazy, Suspense, useEffect, useState, useSyncExternalStore } from 'react'
import { ArrowLeft, Box, ChevronDown, X } from 'lucide-react'
import type { Device, Room } from '../../api/types'
import { Segmented } from '../../components/Segmented'
import { useToast } from '../../components/toast'
import { DeviceCard } from '../devices/DeviceCard'
import { useDeviceCommand } from '../devices/useDeviceCommand'
import { useSimulation } from '../sensors/useSimulation'
import { useTheme } from '../theme/useTheme'
import { daylightAt } from './daylight'
import { heatColor, type ViewMode } from './insights'
import { quickAction } from './quickAction'
import { lowerQuality, QUALITY_OPTIONS, readQuality, saveQuality, type Quality } from './quality'
import ShinyText from '@/components/ShinyText'

// three.js büyük: yalnızca 3D görünüm açılınca indirilir.
const House3D = lazy(() => import('./House3D'))

const STORAGE_KEY = 'homepilot-3d'

const MODES: { value: ViewMode; label: string }[] = [
  { value: 'normal', label: 'Ev' },
  { value: 'heat', label: 'Sıcaklık' },
  { value: 'energy', label: 'Enerji' },
]

/** Sıcaklık haritasının renk ölçeği (16–26 °C). */
function HeatLegend() {
  const stops = [16, 18.5, 21, 23.5, 26].map(heatColor).join(', ')
  return (
    <div className="pointer-events-none absolute bottom-3 left-4 rounded-lg bg-white/90 px-3 py-2 text-[11px] text-neutral-600 shadow-sm backdrop-blur-sm">
      <div
        className="h-1.5 w-40 rounded-full"
        style={{ background: `linear-gradient(to right, ${stops})` }}
      />
      <div className="mt-1 flex justify-between font-mono tabular-nums">
        <span>16°</span>
        <span>21°</span>
        <span>26°</span>
      </div>
    </div>
  )
}

/** İçeri girilen odadan çıkış: kamera kesit görünümüne geri uçar. Esc ve paneli kapatmak da aynı işi yapar. */
export function ExitRoomButton({ roomName, onExit }: { roomName: string; onExit: () => void }) {
  return (
    <button
      type="button"
      onClick={onExit}
      title={`${roomName} odasından çık (Esc)`}
      className="rise absolute top-3 left-3 z-30 flex items-center gap-1.5 rounded-full border border-neutral-900/10 bg-neutral-50/90 px-3 py-1.5 text-sm font-medium text-neutral-800 shadow-[var(--shadow-raise)] backdrop-blur-md hover:bg-white focus-visible:outline-2 focus-visible:outline-lamp"
    >
      <ArrowLeft size={15} aria-hidden />
      Dışarı çık
    </button>
  )
}

/** Seçili odanın cihazları: 3D sahnenin yanında açılan panel, kartlar panodakilerle aynı. */
export function RoomPanel({ room, onClose }: { room: Room; onClose: () => void }) {
  const temp = room.sensors.find((s) => s.type === 'TEMPERATURE')?.value
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <aside
      aria-label={`${room.name} cihazları`}
      className="rise absolute inset-x-3 bottom-3 z-30 flex max-h-[60%] flex-col overflow-hidden rounded-xl border border-neutral-900/10 bg-neutral-50/95 shadow-[0_8px_24px_rgba(0,0,0,0.14)] backdrop-blur-md sm:inset-x-auto sm:top-3 sm:right-3 sm:max-h-none sm:w-80"
    >
      <div className="flex items-center gap-2 border-b border-neutral-900/8 px-4 py-3">
        <h3 className="flex-1 font-medium text-neutral-900">{room.name}</h3>
        {temp !== undefined && (
          <span className="font-mono text-xs text-neutral-500 tabular-nums">{temp.toFixed(1)} °C</span>
        )}
        <button
          type="button"
          aria-label="Odayı kapat"
          onClick={onClose}
          className="rounded-md p-1 text-neutral-500 hover:bg-neutral-900/6 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-neutral-900"
        >
          <X size={16} aria-hidden />
        </button>
      </div>
      <div className="space-y-3 overflow-y-auto p-3">
        {room.devices.length === 0 ? (
          <p className="text-sm text-neutral-500">Bu odada cihaz yok</p>
        ) : (
          room.devices.map((d, i) => <DeviceCard key={d.id} device={d} roomTemp={temp} index={i} />)
        )}
      </div>
    </aside>
  )
}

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
  const [mode, setMode] = useState<ViewMode>('normal')
  const [quality, setQuality] = useState<Quality>(readQuality)
  const chooseQuality = (q: Quality) => {
    setQuality(q)
    saveQuality(q)
  }
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const selected = rooms.find((r) => r.id === selectedId)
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
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-6">
        <Box size={16} aria-hidden className="text-neutral-500" />
        <h2 className="flex-1 text-[15px] font-medium text-neutral-900">Ev</h2>
        {open && (
          <>
            {/* dokunmatikte yalnız kısa ipucu: tek parmak sayfayı kaydırır */}
            <p className="order-last w-full text-xs text-neutral-500 [@media(pointer:fine)]:hidden">
              İki parmakla döndür ve yaklaş · Odaya dokun: içeri gir · Cihaza dokun: aç/kapat
            </p>
            <p className="hidden text-xs text-neutral-500 [@media(pointer:fine)]:xl:block">
              Sürükle: döndür · Eve tıkla ya da +: içini aç · Odaya tıkla: içeri gir · Cihaza tıkla: aç/kapat
            </p>
            <Segmented label="Görünüm" options={MODES} value={mode} onChange={setMode} />
            <Segmented
              label="3D kalitesi"
              options={QUALITY_OPTIONS}
              value={quality}
              onChange={chooseQuality}
            />
          </>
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
            backgroundColor: `color-mix(in oklab, #111530 ${Math.round(night * 88)}%, var(--color-neutral-100))`,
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
              simTime={sim?.simTime}
              mode={mode}
              selectedRoomId={selected ? selected.id : null}
              onSelectRoom={setSelectedId}
              reducedMotion={reducedMotion}
              onDeviceClick={onDeviceClick}
              quality={quality}
              // otomatik düşüş kaydedilmez: bir sonraki açılış yine seçili kademeden başlar
              onDecline={() => setQuality(lowerQuality)}
            />
          </Suspense>
          {mode === 'heat' && <HeatLegend />}
          {selected && <RoomPanel room={selected} onClose={() => setSelectedId(null)} />}
          {selected && <ExitRoomButton roomName={selected.name} onExit={() => setSelectedId(null)} />}
          {night > 0.5 && !selected && (
            <span className="pointer-events-none absolute top-3 right-4 rounded-full bg-[#0d1122]/55 px-2.5 py-1 text-[11px] text-[#e8ebf5]/85">
              Gece
            </span>
          )}
        </div>
      )}
    </section>
  )
}
