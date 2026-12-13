/*
 * 3D sahnenin kalite kademeleri. Ağır olanlar: ortam gölgelemesi (N8AO), parlama (Bloom), çoklu örnekleme
 * ve yüksek piksel yoğunluğu. Telefonda düşük, bilgisayarda yüksek başlar; kare hızı düşerse
 * PerformanceMonitor bir kademe indirir (geri çıkmaz: ileri geri gidip titremesin).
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

/** Başlangıç kademesi: dokunmatik/dar ekran ya da az bellekli cihaz düşük, diğerleri yüksek. */
export function initialQuality(env: {
  width: number
  coarsePointer: boolean
  deviceMemoryGb?: number
}): Quality {
  if (env.coarsePointer || env.width < 768) return 'low'
  if (env.deviceMemoryGb !== undefined && env.deviceMemoryGb <= 4) return 'medium'
  return 'high'
}

/** Bir kademe aşağı; en düşükte kalır. */
export function lowerQuality(q: Quality): Quality {
  return q === 'high' ? 'medium' : 'low'
}
