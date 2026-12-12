import * as THREE from 'three'

/**
 * Zemin dokuları kodla çizilir (dosya indirilmez, internet gerekmez). Doku açık tonludur; temanın
 * rengi malzemenin color değeriyle çarpılarak koyu temada da kullanılır.
 */
function canvasTexture(
  size: number,
  draw: (g: CanvasRenderingContext2D, size: number) => void,
): THREE.Texture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const g = canvas.getContext('2d')
  if (g) draw(g, size)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.anisotropy = 4
  return texture
}

/** Sabit tohumlu rastgele: doku her açılışta aynı görünsün. */
function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

/** Parke: 8 sıra tahta, her tahta hafif farklı ton, kaydırılmış ek yerleri. */
export function woodTexture(): THREE.Texture {
  return canvasTexture(512, (g, size) => {
    const rand = seeded(7)
    const rows = 8
    const h = size / rows
    for (let r = 0; r < rows; r++) {
      let x = -rand() * 200
      while (x < size) {
        const len = 180 + rand() * 160
        const tone = 196 + Math.round(rand() * 26)
        g.fillStyle = `rgb(${tone}, ${Math.round(tone * 0.82)}, ${Math.round(tone * 0.62)})`
        g.fillRect(x, r * h, len, h)
        // damar çizgileri
        g.strokeStyle = 'rgba(90, 60, 30, 0.08)'
        for (let i = 0; i < 4; i++) {
          const y = r * h + 6 + rand() * (h - 12)
          g.beginPath()
          g.moveTo(x, y)
          g.bezierCurveTo(x + len / 3, y + 3, x + (2 * len) / 3, y - 3, x + len, y)
          g.stroke()
        }
        g.fillStyle = 'rgba(70, 45, 20, 0.35)'
        g.fillRect(x, r * h, 1.5, h)
        x += len
      }
      g.fillStyle = 'rgba(70, 45, 20, 0.3)'
      g.fillRect(0, r * h, size, 1.5)
    }
  })
}

/** Fayans: 4×4 açık karo, ince derz. */
export function tileTexture(): THREE.Texture {
  return canvasTexture(256, (g, size) => {
    const rand = seeded(11)
    const n = 4
    const c = size / n
    g.fillStyle = '#bdbdc2'
    g.fillRect(0, 0, size, size)
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const tone = 236 + Math.round(rand() * 10)
        g.fillStyle = `rgb(${tone}, ${tone}, ${tone + 2})`
        g.fillRect(i * c + 2, j * c + 2, c - 4, c - 4)
      }
    }
  })
}

export type FloorKind = 'wood' | 'tile'

/** Islak hacimler fayans, diğer odalar parke. */
export function floorKindOf(roomName: string): FloorKind {
  return /banyo|mutfak|tuvalet|wc/i.test(roomName) ? 'tile' : 'wood'
}
