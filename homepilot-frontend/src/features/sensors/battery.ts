/*
 * Ev bataryasının durumu (sunucudaki BatteryModel ile aynı sayılar): güneş evin tükettiğinden fazlaysa
 * dolar, azsa eksiği karşılar, %20 rezervin altına inmez (kesinti payı; o noktada ev şebekeden beslenir).
 */

export const BATTERY = { capacityWh: 10_000, reservePct: 20, maxW: 5_000, chargeEfficiency: 0.95 } as const

export type BatteryMode = 'charging' | 'full' | 'supplying' | 'reserve'

export interface BatteryStatus {
  mode: BatteryMode
  /** Kısa açıklama: "Şarj oluyor", "Evi besliyor"… */
  label: string
  /** charging: dolmasına, supplying: rezerve inmesine kalan saat (şimdiki güçle) */
  hours: number | null
}

/** Güneş ve tüketim neredeyse eşitse (±20 W) batarya beklemededir: gürültüde durum titremesin. */
const DEADBAND_W = 20

export function batteryStatus(socPct: number, solarW: number, loadW: number): BatteryStatus {
  const surplus = solarW - loadW
  if (surplus > DEADBAND_W) {
    if (socPct >= 99.5) return { mode: 'full', label: 'Dolu, fazlası şebekeye', hours: null }
    const wh = ((100 - socPct) / 100) * BATTERY.capacityWh
    const hours = wh / (Math.min(surplus, BATTERY.maxW) * BATTERY.chargeEfficiency)
    return { mode: 'charging', label: 'Güneşle doluyor', hours }
  }
  const usableWh = ((socPct - BATTERY.reservePct) / 100) * BATTERY.capacityWh
  if (usableWh <= 0.005 * BATTERY.capacityWh)
    return { mode: 'reserve', label: 'Rezervde, ev şebekeden', hours: null }
  const draw = Math.min(Math.max(-surplus, DEADBAND_W), BATTERY.maxW)
  return { mode: 'supplying', label: 'Evi besliyor', hours: usableWh / draw }
}

/** "~45 dk", "~3,5 sa", "1 günden fazla" */
export function formatHours(h: number): string {
  if (h < 1) return `~${Math.max(1, Math.round(h * 60))} dk`
  if (h >= 24) return '1 günden fazla'
  return `~${(Math.round(h * 2) / 2).toLocaleString('tr-TR')} sa`
}
