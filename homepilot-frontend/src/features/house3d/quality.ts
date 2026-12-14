/*
 * 3D sahnenin kalite kademeleri. Ağır olanlar: ortam gölgelemesi (N8AO), parlama (Bloom), çoklu örnekleme
 * ve yüksek piksel yoğunluğu. Telefonda düşük, bilgisayarda orta başlar (yüksek yalnızca elle seçilir:
 * dizüstünde ilk saniyelerin takılmasını önler). Kare hızı düşerse PerformanceMonitor bir kademe indirir
 * (geri çıkmaz: ileri geri gidip titremesin). Kullanıcı 3D panelinden kademeyi elle de seçebilir.
 */

export type Quality = 'high' | 'medium' | 'low'

export interface QualityPreset {
  /** Canvas piksel yoğunluğu aralığı */
  dpr: [number, number]
  /** Parlama ve ton eşleme (postprocessing) */
  bloom: boolean
  /** Ortam gölgelemesi: en pahalı efekt */
  ao: boolean
  multisampling: number
  shadowMap: number
  /** Vantilatör, LED, robot gibi sürekli animasyonların kare hızı */
  ambientFps: number
}

export const QUALITY: Record<Quality, QualityPreset> = {
  high: { dpr: [1, 1.75], bloom: true, ao: true, multisampling: 2, shadowMap: 2048, ambientFps: 30 },
  medium: { dpr: [1, 1.25], bloom: true, ao: false, multisampling: 0, shadowMap: 1024, ambientFps: 24 },
  low: { dpr: [1, 1], bloom: false, ao: false, multisampling: 0, shadowMap: 1024, ambientFps: 15 },
}

/** Başlangıç kademesi: dokunmatik/dar ekran ya da az bellekli cihaz düşük, diğerleri orta. */
export function initialQuality(env: {
  width: number
  coarsePointer: boolean
  deviceMemoryGb?: number
}): Quality {
  if (env.coarsePointer || env.width < 768) return 'low'
  if (env.deviceMemoryGb !== undefined && env.deviceMemoryGb <= 4) return 'low'
  return 'medium'
}

export const QUALITY_OPTIONS: { value: Quality; label: string }[] = [
  { value: 'low', label: 'Düşük' },
  { value: 'medium', label: 'Orta' },
  { value: 'high', label: 'Yüksek' },
]

const QUALITY_KEY = 'homepilot.3d.quality'

/** Elle seçilmiş kademe varsa o, yoksa cihaza göre başlangıç kademesi. */
export function readQuality(): Quality {
  try {
    const saved = localStorage.getItem(QUALITY_KEY)
    if (saved === 'low' || saved === 'medium' || saved === 'high') return saved
  } catch {
    /* gizli sekme: tercih okunamaz */
  }
  return initialQuality({
    width: window.innerWidth,
    coarsePointer: window.matchMedia?.('(pointer: coarse)').matches ?? false,
    deviceMemoryGb: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
  })
}

export function saveQuality(q: Quality) {
  try {
    localStorage.setItem(QUALITY_KEY, q)
  } catch {
    /* gizli sekme: tercih saklanmaz */
  }
}

/** Bir kademe aşağı; en düşükte kalır. */
export function lowerQuality(q: Quality): Quality {
  return q === 'high' ? 'medium' : 'low'
}
