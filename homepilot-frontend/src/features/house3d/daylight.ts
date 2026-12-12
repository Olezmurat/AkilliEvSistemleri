const hourFormat = new Intl.DateTimeFormat('tr-TR', {
  hour: 'numeric',
  minute: 'numeric',
  hourCycle: 'h23',
  timeZone: 'Europe/Istanbul',
})

/** Simülasyon saatinin İstanbul'daki saat değeri, ondalık (13:30 → 13.5). Saat yoksa öğle. */
export function hourOf(simTime: string | undefined): number {
  if (!simTime) return 12
  const parts = hourFormat.formatToParts(new Date(simTime))
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? 12)
  const m = Number(parts.find((p) => p.type === 'minute')?.value ?? 0)
  return h + m / 60
}

const ramp = (x: number) => Math.min(1, Math.max(0, x))

/** Simülasyon saatinden gün ışığı: 06:00–08:00 doğar, 18:00–20:00 batar. */
export function daylightAt(simTime: string | undefined): number {
  const t = hourOf(simTime)
  return ramp((t - 6) / 2) * ramp((20 - t) / 2)
}

export interface Sky {
  /** Güneşin (gece ayın) konumu, evin merkezine göre */
  position: [number, number, number]
  color: string
  intensity: number
  night: boolean
}

const SUN_RISE = 6
const SUN_SET = 20

/**
 * Güneş 06:00'da doğudan (+x) doğar, öğlen evin önünde (+z) tepeye çıkar, 20:00'de batıdan batar.
 * Ufka yakınken turuncu, tepedeyken beyaz. Gece ışığı soğuk ve zayıf ay ışığıdır.
 */
export function skyAt(simTime: string | undefined): Sky {
  const t = hourOf(simTime)
  const light = daylightAt(simTime)
  if (t <= SUN_RISE || t >= SUN_SET) {
    return { position: [-7, 11, -5], color: '#a9bce0', intensity: 0.7, night: true }
  }
  const f = (t - SUN_RISE) / (SUN_SET - SUN_RISE) // 0 doğuş, 1 batış
  const angle = Math.PI * f
  const R = 14
  const elevation = Math.sin(angle)
  const position: [number, number, number] = [Math.cos(angle) * R, 1.5 + elevation * R * 0.85, 7]
  const color = elevation < 0.35 ? '#ffb070' : elevation < 0.6 ? '#ffd9a8' : '#fff6e8'
  return { position, color, intensity: 0.35 + 2.1 * light, night: light < 0.2 }
}
