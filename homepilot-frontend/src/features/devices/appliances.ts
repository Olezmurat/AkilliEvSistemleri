import type { VacuumStatus, WasherProgram } from '../../api/types'

/** Çamaşır ve bulaşık makinesi programları; sunucudaki süreler (dk) ile aynı sırada. */
export const PROGRAM_LABELS: Record<WasherProgram, string> = {
  ECO: 'Eko',
  NORMAL: 'Normal',
  HIZLI: 'Hızlı',
  YOGUN: 'Yoğun',
}

export const VACUUM_LABELS: Record<VacuumStatus, string> = {
  DOCKED: 'İstasyonda',
  CLEANING: 'Temizliyor',
  RETURNING: 'İstasyona dönüyor',
}

/** Robot çim biçme makinesi de süpürge türündendir (VACUUM); yalnızca bahçeyi gezer. */
export const isMower = (name: string) => /çim/i.test(name)

const MOWER_LABELS: Record<VacuumStatus, string> = { ...VACUUM_LABELS, CLEANING: 'Biçiyor' }

/** Cihazın adına göre durum etiketleri: süpürge "Temizliyor", çim biçme makinesi "Biçiyor". */
export function vacuumLabels(name: string): Record<VacuumStatus, string> {
  return isMower(name) ? MOWER_LABELS : VACUUM_LABELS
}

/** 72 → "1 sa 12 dk", 39,2 → "40 dk" (kalan süre yukarı yuvarlanır) */
export function formatMinutes(min: number): string {
  const total = Math.ceil(min)
  const h = Math.floor(total / 60)
  const m = total % 60
  if (h === 0) return `${m} dk`
  return m === 0 ? `${h} sa` : `${h} sa ${m} dk`
}

/** Fırın ve vantilatör sınırları; sunucudaki CommandValidator ile aynı. */
export const OVEN_MIN = 50
export const OVEN_MAX = 250
export const OVEN_STEP = 25

/** Pil sunucuda ondalıklı ilerler; ekranda tam yüzde gösterilir. */
export const batteryText = (battery: number) => `%${Math.round(battery)}`
