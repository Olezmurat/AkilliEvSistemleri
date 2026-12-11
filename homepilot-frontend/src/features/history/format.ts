import { formatNumber } from '../sensors/useSensors'

const ZONE = 'Europe/Istanbul'

const time = new Intl.DateTimeFormat('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: ZONE })
const dayTime = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: ZONE,
})
const day = new Intl.DateTimeFormat('tr-TR', { weekday: 'short', day: 'numeric', timeZone: ZONE })

export const formatTime = (iso: string) => time.format(new Date(iso))
export const formatDayTime = (iso: string) => dayTime.format(new Date(iso))
export const formatDay = (iso: string) => day.format(new Date(iso))

/** Enerji değerleri (eksen, ipucu, toplam) hep iki ondalıkla: düşük tüketim "0,0" görünmesin. */
export const formatKwh = (v: number) => formatNumber(v, 2)

/**
 * Sıfırdan başlayan, eşit aralıklı eksen değerleri (1-2-5 adımları, yaklaşık dört aralık).
 * Adım hiçbir zaman 0,01'in altına inmez: iki ondalıkla gösterilince "0,03 / 0,05" gibi düzensiz görünmesin.
 */
export function niceTicks(max: number): number[] {
  const MIN_STEP = 0.01
  if (!(max > 0)) return [0, MIN_STEP]
  const raw = max / 4
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = Math.max(
    MIN_STEP,
    [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw)!,
  )
  const ticks = [0]
  while (ticks[ticks.length - 1] < max) {
    ticks.push(Math.round(ticks.length * step * 1e6) / 1e6)
  }
  return ticks
}

/**
 * Sensör grafiği ekseninin ondalık sayısı: değerler 2 birimden dar bir aralıkta kalıyorsa bir ondalık
 * (tam sayıya yuvarlanınca aynı etiket iki kez yazılmasın, tek etiket de kalmasın), genişse tam sayı.
 */
export function axisDigits(points: { min: number; max: number }[]): 0 | 1 {
  if (points.length === 0) return 0
  const low = Math.min(...points.map((p) => p.min))
  const high = Math.max(...points.map((p) => p.max))
  return high - low < 2 ? 1 : 0
}
