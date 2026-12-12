import type { Device, Room } from '../../api/types'

/** Metre cinsinden bir dikdörtgen: x sağa, z öne (kameraya) doğru büyür. */
export interface Rect {
  x: number
  z: number
  w: number
  d: number
}

/**
 * Evin kat planı (11 m × 8 m). Arka sırada yatak odası, koridor, banyo; ön sırada salon, koridor,
 * mutfak. Koridor iki sırayı boydan boya keser ve giriş kapısı ön duvarındadır.
 * Planı ortalamak için tüm koordinatlardan evin yarı boyutu çıkarılır.
 */
export const HOUSE = { w: 11, d: 8 } as const

const PLAN: Record<string, Rect> = {
  'Yatak Odası': { x: 0, z: 0, w: 6, d: 3.5 },
  Koridor: { x: 6, z: 0, w: 1.5, d: 8 },
  Banyo: { x: 7.5, z: 0, w: 3.5, d: 3.5 },
  Salon: { x: 0, z: 3.5, w: 6, d: 4.5 },
  Mutfak: { x: 7.5, z: 3.5, w: 3.5, d: 4.5 },
}

/** Planda yeri olmayan odalar (sonradan eklenenler) evin arkasına sırayla dizilir. */
const EXTRA = { w: 3, d: 3, gap: 0.5 }

export interface PlacedRoom {
  room: Room
  rect: Rect
  /** Planın merkezine göre oda merkezi */
  center: [number, number]
}

export function placeRooms(rooms: Room[]): PlacedRoom[] {
  let extra = 0
  return rooms.map((room) => {
    const known = PLAN[room.name]
    const rect = known ?? {
      x: extra++ * (EXTRA.w + EXTRA.gap),
      z: -(EXTRA.d + EXTRA.gap * 2),
      w: EXTRA.w,
      d: EXTRA.d,
    }
    return {
      room,
      rect,
      center: [rect.x + rect.w / 2 - HOUSE.w / 2, rect.z + rect.d / 2 - HOUSE.d / 2],
    }
  })
}

/** Cihazın planın merkezine göre yeri ve (duvara asılıysa) baktığı yön, radyan. */
export interface Placement {
  position: [number, number, number]
  rotationY: number
}

/**
 * Cihazları odanın içine türüne göre yerleştirir: lamba odanın ortasına yakın, klima arka duvara,
 * perde pencereye (salonda sol, diğerlerinde arka dış duvar), priz cihazı arka duvar önüne, kilit kapıya.
 * Aynı türden birden fazla cihaz varsa yan yana kaydırılır.
 */
export function placeDevices(placed: PlacedRoom): Map<number, Placement> {
  const { rect, center } = placed
  const [cx, cz] = center
  const left = cx - rect.w / 2
  const back = cz - rect.d / 2
  const front = cz + rect.d / 2
  const counts = new Map<string, number>()
  const result = new Map<number, Placement>()

  for (const device of placed.room.devices) {
    const i = counts.get(device.type) ?? 0
    counts.set(device.type, i + 1)
    const shift = i * 0.9
    result.set(
      device.id,
      placeOne(device, { cx, cz, left, back, front, rect, shift, name: placed.room.name }),
    )
  }
  return result
}

interface Frame {
  cx: number
  cz: number
  left: number
  back: number
  front: number
  rect: Rect
  shift: number
  name: string
}

function placeOne(device: Device, f: Frame): Placement {
  switch (device.type) {
    case 'LIGHT':
      // Ayaklı lamba: koridor dar olduğu için ortada, diğer odalarda arka sol köşeye yakın.
      return f.name === 'Koridor'
        ? { position: [f.cx, 0, f.cz - 1 + f.shift], rotationY: 0 }
        : { position: [f.left + 0.7 + f.shift, 0, f.back + 0.7], rotationY: 0 }
    case 'THERMOSTAT':
      // Yüksek dış duvar varsa ona asılır (önce arka, sonra sol); yoksa alçak arka duvarın önüne.
      if (f.rect.z === 0) return { position: [f.cx + 0.8 + f.shift, 1.75, f.back + 0.12], rotationY: 0 }
      if (f.rect.x === 0 && f.rect.z >= 0)
        return { position: [f.left + 0.12, 1.75, f.cz - 1.4 + f.shift], rotationY: Math.PI / 2 }
      return { position: [f.cx + 0.8 + f.shift, 0.6, f.back + 0.12], rotationY: 0 }
    case 'CURTAIN':
      return f.name === 'Salon'
        ? { position: [f.left + 0.06, 0, f.cz + 0.5 + f.shift], rotationY: Math.PI / 2 }
        : { position: [f.cx - 1 + f.shift, 0, f.back + 0.06], rotationY: 0 }
    case 'PLUG':
      // Arka duvar önünde, odaya (kameraya) bakar: TV ekranı ve kahve makinesinin ışığı görünür.
      return { position: [f.cx + f.shift, 0, f.back + 0.5], rotationY: 0 }
    case 'LOCK':
      return { position: [f.cx + f.shift, 0, f.front], rotationY: 0 }
  }
}
