import * as THREE from 'three'

/*
 * Yüzey dokuları: Poly Haven'ın CC0 PBR dokuları (1k), public/textures/ altında. Her yüzeyde renk,
 * normal ve pürüzlülük haritası var. Renk haritası temanın rengiyle çarpılır; dokular orta tonlu
 * olduğu için bir parlaklık çarpanı (gain) alır. Sıva gri ve lekeli bir dokudur: ortalaması beyaza çekilip temanın
 * duvar rengine yaklaşır, lekeleri kontrastı düşürülerek yumuşatılır (contrast).
 * Kaynak listesi: public/textures/README.md
 */

export type Surface = 'wood' | 'tile' | 'plaster' | 'wallTile' | 'rug' | 'oak'

interface SurfaceSpec {
  /** Poly Haven doku adı (renk, normal ve pürüzlülük haritası bu adla) */
  file: string
  /** Dokunun bir tekrarının gerçek boyu, metre (Poly Haven'ın verdiği ölçü) */
  tile: number
  /** Temanın rengine uygulanan parlaklık çarpanı */
  gain: number
  /**
   * Renk haritasının kontrastı (1 = olduğu gibi). Altında doku ortalamasına göre normalize edilir ve
   * lekeleri bu oranda yumuşatılır: kirli görünen sıvadan yalnızca hafif bir dalgalanma kalır.
   */
  contrast?: number
}

export const SURFACES: Record<Surface, SurfaceSpec> = {
  wood: { file: 'herringbone_parquet', tile: 1.6, gain: 1.2 },
  // bej seramik zemin karosu, 1.9 m'lik tekrar
  tile: { file: 'interior_tiles', tile: 1.9, gain: 1.2 },
  // ince beyaz sıva, 1 m'lik tekrar
  plaster: { file: 'white_plaster_02', tile: 1, gain: 1, contrast: 0.25 },
  // dikey dizilmiş uzun beyaz duvar seramiği, 1.27 m'lik tekrar; koyu derzi açılsın diye kontrast düşük
  wallTile: { file: 'long_white_tiles', tile: 1.27, gain: 1.04, contrast: 0.45 },
  rug: { file: 'poly_wool_herringbone', tile: 0.8, gain: 1.5 },
  oak: { file: 'oak_wood_planks', tile: 1.2, gain: 1.25 },
}

const softened = new Map<string, THREE.Texture>()

/**
 * Renk haritasının kontrastı düşürülmüş kopyası: her piksel doku ortalamasına bölünür (ortalama 1 olur),
 * sapması `contrast` oranında küçültülür. Sonuç ortalaması temanın rengine eşit, hafif dalgalı bir doku.
 * Aynı dosya için tek kopya paylaşılır.
 */
export function softenedTexture(source: THREE.Texture, file: string, contrast: number): THREE.Texture {
  const cached = softened.get(file)
  if (cached) return cached
  const image = source.image as CanvasImageSource & { width: number; height: number }
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  const g = canvas.getContext('2d', { willReadFrequently: true })
  if (g) {
    g.drawImage(image, 0, 0)
    const data = g.getImageData(0, 0, canvas.width, canvas.height)
    const px = data.data
    const mean = [0, 0, 0]
    for (let i = 0; i < px.length; i += 4) for (let c = 0; c < 3; c++) mean[c] += px[i + c]
    const n = px.length / 4
    // renk sapması da atılır: her kanal aynı (gri) dalgalanmayı alır
    const avg = (mean[0] + mean[1] + mean[2]) / (3 * n) || 1
    for (let i = 0; i < px.length; i += 4) {
      const lum = (px[i] + px[i + 1] + px[i + 2]) / 3 / avg
      const v = Math.max(0, Math.min(255, Math.round(232 * (1 + (lum - 1) * contrast))))
      px[i] = px[i + 1] = px[i + 2] = v
    }
    g.putImageData(data, 0, 0)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  softened.set(file, texture)
  return texture
}

/** Yüzeyin haritalarının adresleri, sırasıyla: [normal, pürüzlülük, renk] */
export function surfaceUrls(surface: Surface): string[] {
  const base = `${import.meta.env.BASE_URL}textures/${SURFACES[surface].file}`
  return [`${base}_nor.jpg`, `${base}_rough.jpg`, `${base}_diff.jpg`]
}

export type FloorKind = 'wood' | 'tile'

/** Islak hacimler fayans, diğer odalar parke. */
export function floorKindOf(roomName: string): FloorKind {
  return /banyo|mutfak|tuvalet|wc/i.test(roomName) ? 'tile' : 'wood'
}
