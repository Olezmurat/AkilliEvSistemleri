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
