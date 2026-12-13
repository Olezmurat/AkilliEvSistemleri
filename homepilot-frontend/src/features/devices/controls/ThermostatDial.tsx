import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import type { ThermostatMode } from '../../../api/types'

/*
 * Termostat kadranı: 270°'lik yay üzerinde 0,5 °C'lik çentikler. Hedefe kadar olan çentikler modun
 * rengiyle yanar (ısıtma bakır, soğutma buz mavisi, otomatik kehribar); oda sıcaklığı yayın üstünde
 * küçük bir nokta. Sürükleyerek ya da ok tuşlarıyla ayarlanır; sürükleme bırakılınca tek komut gider.
 * Ortadaki rakamlar mekanik sayaç gibi kayar.
 */

const SIZE = 176
const R = 70
const START = 135
const SWEEP = 270

export const MODE_COLOR: Record<ThermostatMode, string> = {
  OFF: 'var(--color-neutral-400)',
  HEAT: '#EA580C',
  COOL: '#38BDF8',
  AUTO: '#F59E0B',
}

const toRad = (deg: number) => (deg * Math.PI) / 180
const polar = (deg: number, r: number): [number, number] => [
  SIZE / 2 + r * Math.cos(toRad(deg)),
  SIZE / 2 + r * Math.sin(toRad(deg)),
]

export function ThermostatDial({
  value,
  min,
  max,
  step,
  mode,
  roomTemp,
  onChange,
}: {
  value: number
  min: number
  max: number
  step: number
  mode: ThermostatMode
  roomTemp?: number
  onChange: (next: number) => void
}) {
  const [draft, setDraft] = useState<number | null>(null)
  const svg = useRef<SVGSVGElement>(null)
  const shown = draft ?? value
  const color = MODE_COLOR[mode]
  const angleOf = (v: number) => START + ((v - min) / (max - min)) * SWEEP
  const snap = (v: number) => Math.min(max, Math.max(min, Math.round(v / step) * step))

  const valueAt = (e: PointerEvent) => {
    const box = svg.current?.getBoundingClientRect()
    if (!box) return shown
    const dx = e.clientX - (box.left + box.width / 2)
    const dy = e.clientY - (box.top + box.height / 2)
    // yayın başından (135°) saat yönünde açı; alttaki boşlukta en yakın uca yapışır
    let a = (Math.atan2(dy, dx) * 180) / Math.PI - START
    a = ((a % 360) + 360) % 360
    if (a > SWEEP) a = a > SWEEP + (360 - SWEEP) / 2 ? 0 : SWEEP
    return snap(min + (a / SWEEP) * (max - min))
  }

  const commit = (next: number) => {
    setDraft(null)
    if (next !== value) onChange(next)
  }

  const onKey = (e: KeyboardEvent) => {
    const delta =
      e.key === 'ArrowUp' || e.key === 'ArrowRight' ? step : e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? -step : 0
    if (delta === 0) return
    e.preventDefault()
    commit(snap(value + delta))
  }

  const ticks = []
  for (let v = min; v <= max + 1e-9; v += step) {
    const a = angleOf(v)
    const major = Math.abs(v - Math.round(v)) < 1e-9 && Math.round(v) % 2 === 0
    const [x1, y1] = polar(a, R - (major ? 9 : 6))
    const [x2, y2] = polar(a, R)
    const lit = mode !== 'OFF' && v <= shown + 1e-9
    ticks.push(
      <line
        key={v}
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        strokeWidth={major ? 2 : 1.25}
        strokeLinecap="round"
        style={{
          stroke: lit ? color : 'var(--color-neutral-300)',
          opacity: lit ? 1 : 0.7,
          transition: 'stroke 200ms ease-out, opacity 200ms ease-out',
        }}
      />,
    )
  }
  const [kx, ky] = polar(angleOf(shown), R + 9)
  const room = roomTemp !== undefined && roomTemp >= min && roomTemp <= max ? polar(angleOf(roomTemp), R + 9) : null

  return (
    <div className="relative mx-auto select-none" style={{ width: SIZE, height: SIZE }}>
      <svg
        ref={svg}
        width={SIZE}
        height={SIZE}
        role="slider"
        tabIndex={0}
        aria-label="Hedef sıcaklık"
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={shown}
        aria-valuetext={`${format(shown)} °C`}
        onKeyDown={onKey}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          setDraft(valueAt(e))
        }}
        onPointerMove={(e) => {
          if (draft !== null) setDraft(valueAt(e))
        }}
        onPointerUp={(e) => commit(valueAt(e))}
        onPointerCancel={() => setDraft(null)}
        className="touch-none rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900"
        style={{ cursor: draft === null ? 'grab' : 'grabbing' }}
      >
        {ticks}
        {room && (
          <circle cx={room[0]} cy={room[1]} r={2.5} style={{ fill: 'var(--color-neutral-500)' }}>
            <title>Oda sıcaklığı</title>
          </circle>
        )}
        {/* tutamak: hedefin hizasında, yayın dışında */}
        <circle
          cx={kx}
          cy={ky}
          r={5}
          style={{ fill: color, transition: draft === null ? 'cx 200ms ease-out, cy 200ms ease-out' : 'none' }}
        />
      </svg>
      <div className="pointer-events-none absolute inset-0 grid place-items-center">
        <div className="text-center">
          <SlidingNumber value={shown} />
          <div className="mt-0.5 text-[11px] text-neutral-500">
            {roomTemp !== undefined ? `Oda ${format(roomTemp)} °C` : 'Hedef'}
          </div>
        </div>
      </div>
    </div>
  )
}

const format = (t: number) => t.toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

/** Her basamak ayrı kayar: değişen rakam yukarı ya da aşağı yuvarlanır (≤220 ms, kesilebilir). */
function SlidingNumber({ value }: { value: number }) {
  const reduce = useReducedMotion()
  const prev = useRef(value)
  const up = value >= prev.current
  useEffect(() => {
    prev.current = value
  }, [value])
  const text = format(value)
  return (
    <div className="flex items-baseline justify-center font-mono text-3xl font-medium text-neutral-900 tabular-nums">
      {[...text].map((ch, i) => (
        <span
          key={i}
          className={`relative inline-block overflow-hidden ${/\d/.test(ch) ? '' : '-mx-[0.22em]'}`}
          style={{ height: '1.15em' }}
        >
          <AnimatePresence initial={false} mode="popLayout">
            <motion.span
              key={ch}
              className="inline-block"
              initial={reduce ? false : { y: up ? '100%' : '-100%', opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={reduce ? { opacity: 0 } : { y: up ? '-100%' : '100%', opacity: 0 }}
              transition={{ duration: reduce ? 0 : 0.22, ease: [0.2, 0, 0, 1] }}
            >
              {ch}
            </motion.span>
          </AnimatePresence>
        </span>
      ))}
      <span className="ml-1 text-base text-neutral-500">°C</span>
    </div>
  )
}
