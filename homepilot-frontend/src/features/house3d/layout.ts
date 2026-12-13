import type { Device, Room } from '../../api/types'

/** Metre cinsinden bir dikdörtgen: x sağa, z öne (kameraya) doğru büyür. */
export interface Rect {
  x: number
  z: number
  w: number
  d: number
}

/**
 * Evin kat planı (14,5 m × 8 m). Arka sırada çocuk odası, yatak odası, koridor, banyo; ön sırada salon,
 * koridor, mutfak. Koridor iki sırayı boydan boya keser ve giriş kapısı ön duvarındadır. Çocuk odası
 * yatak odasının solundadır ve kapısı salona açılır.
 * Planı ortalamak için tüm koordinatlardan evin yarı boyutu çıkarılır.
 */
export const HOUSE = { w: 14.5, d: 8 } as const

const PLAN: Record<string, Rect> = {
  'Çocuk Odası': { x: 0, z: 0, w: 3.5, d: 3.5 },
  'Yatak Odası': { x: 3.5, z: 0, w: 6, d: 3.5 },
  Koridor: { x: 9.5, z: 0, w: 1.5, d: 8 },
  Banyo: { x: 11, z: 0, w: 3.5, d: 3.5 },
  Salon: { x: 0, z: 3.5, w: 9.5, d: 4.5 },
  Mutfak: { x: 11, z: 3.5, w: 3.5, d: 4.5 },
  // ön bahçe: sahanlığın önünden çite kadar çimli alan (Exterior.tsx: çit planda z = 14,5)
  Bahçe: { x: 0.4, z: 10.0, w: 13.7, d: 4.0 },
}

/** Açık hava alanları: duvarı, zemini, tavanı ve köşe direği yoktur; süpürge girmez. */
const OUTDOOR = new Set(['Bahçe'])
export const isOutdoor = (roomName: string) => OUTDOOR.has(roomName)

/**
 * İç kapılar (plan koordinatı). `into` kanadın açıldığı yön (odanın içi). Dört oda koridorun x=9.5 ve
 * x=11'deki duvarlarından, çocuk odası salonla arasındaki z=3.5 duvarından açılır; eşyaların önüne
 * düşmeyecek yerlerde.
 */
interface DoorSpec {
  x: number
  z: number
  width: number
  into: [number, number]
}

const DOORS: DoorSpec[] = [
  { x: 9.5, z: 2.65, width: 0.9, into: [-1, 0] }, // yatak odası
  { x: 9.5, z: 4.4, width: 0.9, into: [-1, 0] }, // salon
  { x: 11, z: 2.6, width: 0.8, into: [1, 0] }, // banyo
  { x: 11, z: 4.4, width: 0.9, into: [1, 0] }, // mutfak
  { x: 1.75, z: 3.5, width: 0.9, into: [0, -1] }, // çocuk odası (salondan)
]

/** Duvardaki bir kapı boşluğu: `at` boşluğun merkezinin duvarın başından uzaklığı. */
/** Kapıların planın merkezine göre yeri ve açıldığı oda yönü (süpürgenin rotası kullanır). */
export function doorways(): { point: [number, number]; into: [number, number] }[] {
  return DOORS.map((d) => ({ point: [d.x - HOUSE.w / 2, d.z - HOUSE.d / 2], into: d.into }))
}

export interface Opening {
  at: number
  width: number
  /** Kanat duvarın yerel +Z yüzüne mi (1) yoksa −Z yüzüne mi (−1) açılır */
  side: 1 | -1
}

/**
 * Planın merkezine göre `from`→`to` duvarının üstüne düşen kapılar. Duvar sahnede
 * rotation-y = −atan2(dz, dx) ile döndürülür; yerel +Z'nin dünyadaki yönü (sin θ, cos θ).
 */
export function wallOpenings(from: [number, number], to: [number, number]): Opening[] {
  const dx = to[0] - from[0]
  const dz = to[1] - from[1]
  const length = Math.hypot(dx, dz)
  if (length < 0.01) return []
  const ux = dx / length
  const uz = dz / length
  const theta = -Math.atan2(dz, dx)
  const nx = Math.sin(theta)
  const nz = Math.cos(theta)
  const result: Opening[] = []
  for (const d of DOORS) {
    const px = d.x - HOUSE.w / 2 - from[0]
    const pz = d.z - HOUSE.d / 2 - from[1]
    const at = px * ux + pz * uz
    const off = Math.abs(px * uz - pz * ux)
    if (off > 0.02 || at - d.width / 2 < -0.01 || at + d.width / 2 > length + 0.01) continue
    result.push({ at, width: d.width, side: d.into[0] * nx + d.into[1] * nz >= 0 ? 1 : -1 })
  }
  return result.sort((a, b) => a.at - b.at)
}

/**
 * Duvar köşelerindeki direkler: planlı odaların köşe noktaları, planın merkezine göre. Arka ya da sol
 * dış duvara düşen direk yüksek duvar boyunda (`tall`), diğerleri alçak duvar boyunda.
 */
export function pillarPoints(placed: PlacedRoom[]): { x: number; z: number; tall: boolean }[] {
  const seen = new Map<string, { x: number; z: number; tall: boolean }>()
  for (const { rect, room } of placed) {
    if (rect.z < 0 || isOutdoor(room.name)) continue
    for (const x of [rect.x, rect.x + rect.w]) {
      for (const z of [rect.z, rect.z + rect.d]) {
        const key = `${x.toFixed(2)},${z.toFixed(2)}`
        if (!seen.has(key))
          seen.set(key, { x: x - HOUSE.w / 2, z: z - HOUSE.d / 2, tall: x === 0 || z === 0 })
      }
    }
  }
  return [...seen.values()]
}

/** Planda yeri olmayan odalar (sonradan eklenenler) evin arkasına sırayla dizilir. */
const EXTRA = { w: 3, d: 3, gap: 0.5 }

export interface PlacedRoom {
  room: Room
  rect: Rect
  /** Planın merkezine göre oda merkezi */
  center: [number, number]
}

/** Koridorun plandaki dikdörtgeni: giriş kapısı ön duvarda bu aralıkta açılır. */
export const HALL_RECT: Rect = PLAN.Koridor

/** Giriş kapısından bahçe kapısına uzanan taş yolun x'i, planın merkezine göre */
const HALL_PATH_X = HALL_RECT.x + HALL_RECT.w / 2 - HOUSE.w / 2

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

/**
 * Geniş salonda oturma grubunun (kanepe, sehpa, TV) merkezinin x'i: sağ yarıda, sağ duvardan 3,25 m.
 * Sol yarıda yemek masası durur. Dar odada merkez. `rect` hangi koordinattaysa sonuç da o koordinatta.
 */
export function livingCenterX(rect: Pick<Rect, 'x' | 'w'>): number {
  return rect.w > 7 ? rect.x + rect.w - 3.25 : rect.x + rect.w / 2
}

/** Tavan yüksekliği, metre: tavan lambaları, dedektörler ve vantilatör buraya asılır */
export const CEILING_Y = 2.6

/** Yatak odasındaki çalışma masasının üst yüzeyinin yüksekliği, metre */
export const DESK_TOP = 0.745

/** Bilgisayar prizi yatak odasında masanın üstündeki masaüstü bilgisayarı besler. */
export function onDesk(device: Device, roomName: string): boolean {
  return device.type === 'PLUG' && /bilgisayar/i.test(device.name) && roomName === 'Yatak Odası'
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
    const named = byName(device, { left, back, front, rect, cx, cz })
    if (named) {
      result.set(device.id, named)
      continue
    }
    if (onDesk(device, placed.room.name)) {
      // Yatak odasındaki çalışma masasının üstü (Furniture.tsx: masa sol duvardan 1.4 m, ön duvardan
      // 0.42 m, üstü 0.745 m); ekran odaya, sandalyeye (−Z) bakar. Kaydırma sayımına girmez.
      result.set(device.id, { position: [left + 1.4, DESK_TOP, front - 0.42], rotationY: Math.PI })
      continue
    }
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

/**
 * Adıyla belli bir yeri olan cihazlar (tür sayımına girmez). Mutfakta tezgâh sağ duvar boyunca uzanır
 * (Furniture.tsx: tezgâh z0+1.0 … z0+3.0, eviye z0+2.3), buzdolabı arka sağ köşede. Banyoda duş arka
 * duvarın sağında, lavabo ve klozet sağ duvarda; sol arka köşe boş.
 */
function byName(
  device: Device,
  f: Pick<Frame, 'left' | 'back' | 'front' | 'rect' | 'cx' | 'cz'>,
): Placement | undefined {
  const right = f.left + f.rect.w
  const faceLeft = -Math.PI / 2 // sağ duvardaki cihazın ön yüzü odaya (−X)
  switch (device.name) {
    case 'Buzdolabı':
      return { position: [right - 0.42, 0, f.back + 0.45], rotationY: faceLeft }
    case 'Fırın':
      return { position: [right - 0.35, 0, f.back + 1.45], rotationY: faceLeft }
    case 'Davlumbaz':
      return { position: [right - 0.3, 1.75, f.back + 1.45], rotationY: faceLeft }
    case 'Bulaşık Makinesi':
      return { position: [right - 0.35, 0, f.back + 2.75], rotationY: faceLeft }
    case 'Tavan Vantilatörü':
      return { position: [livingCenterX({ x: f.left, w: f.rect.w }), CEILING_Y, f.cz + 0.4], rotationY: 0 }
    case 'Akıllı Hoparlör':
      return { position: [livingCenterX({ x: f.left, w: f.rect.w }) + 1.15, 0, f.back + 0.4], rotationY: 0 }
    // Bahçe: planın merkezine göre mutlak yerler (Exterior.tsx bahçe düzeniyle uyumlu)
    case 'Gece Lambası':
      // çocuk odasında ranzanın sağında, arka duvardaki prize takılı; odaya bakar
      return { position: [f.left + 2.45, 0.32, f.back + 0.05], rotationY: 0 }
    case 'Robot Çim Biçme Makinesi':
      // istasyon bahçenin sol ön köşesinde, çite yakın
      return { position: [f.left + 0.5, 0, f.front - 0.5], rotationY: Math.PI / 2 }
    case 'Bahçe Aydınlatması':
      // taş yolun başı (giriş sahanlığının önü); lambalar yol boyunca sıralanır
      return { position: [HALL_PATH_X, 0, f.back], rotationY: 0 }
    case 'Araç Şarj İstasyonu':
      // evin sağ yanında, garaj yolundaki aracın yanında duvara yakın direk
      return { position: [HOUSE.w / 2 + 0.75, 0, 1.2], rotationY: Math.PI / 2 }
    case 'Robot Süpürge':
      // istasyon salonun sol ön köşesinde; süpürge buradan çıkar (RobotVacuum kendi konumunu çizer)
      return { position: [f.left + 0.35, 0, f.front - 0.35], rotationY: Math.PI / 2 }
    case 'Termosifon':
      return { position: [f.left + 1.25, 1.55, f.back + 0.2], rotationY: 0 }
    case 'Havlupan':
      return { position: [f.left + 0.06, 0.55, f.back + 1.45], rotationY: Math.PI / 2 }
    case 'Çamaşır Makinesi':
      return { position: [f.left + 0.42, 0, f.back + 0.42], rotationY: 0 }
    default:
      return undefined
  }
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
      // Tavan armatürü: oda merkezinde, tavanın hemen altında. Ayaklı lambalar süs (Furniture.tsx).
      return { position: [f.cx + f.shift, CEILING_Y - 0.05, f.cz], rotationY: 0 }
    case 'THERMOSTAT':
      // Yüksek dış duvar varsa ona asılır (önce arka, sonra sol); yoksa alçak arka duvarın önüne.
      if (f.rect.z === 0) return { position: [f.cx + 0.8 + f.shift, 1.75, f.back + 0.12], rotationY: 0 }
      if (f.rect.x === 0 && f.rect.z >= 0)
        return { position: [f.left + 0.12, 1.75, f.cz - 1.4 + f.shift], rotationY: Math.PI / 2 }
      return { position: [f.cx + 0.8 + f.shift, 0.6, f.back + 0.12], rotationY: 0 }
    case 'CURTAIN':
      // Salonda ve çocuk odasında pencere sol dış duvarda (çocuk odasının arka duvarında ranza var).
      return f.name === 'Salon' || f.name === 'Çocuk Odası'
        ? {
            position: [f.left + 0.06, 0, f.cz + (f.name === 'Salon' ? 0.5 : 0.2) + f.shift],
            rotationY: Math.PI / 2,
          }
        : { position: [f.cx - 1 + f.shift, 0, f.back + 0.06], rotationY: 0 }
    case 'PLUG':
      // Arka duvar önünde, odaya (kameraya) bakar: TV ekranı ve kahve makinesinin ışığı görünür. Salonda
      // oturma grubunun karşısında.
      return {
        position: [
          (f.name === 'Salon' ? livingCenterX({ x: f.left, w: f.rect.w }) : f.cx) + f.shift,
          0,
          f.back + 0.5,
        ],
        rotationY: 0,
      }
    case 'LOCK':
      return { position: [f.cx + f.shift, 0, f.front], rotationY: 0 }
    // Adı tanınmayan yeni cihazlar: arka duvar önünde, yan yana
    case 'OVEN':
    case 'WASHER':
    case 'FAN':
    case 'VACUUM':
      return { position: [f.cx - 0.9 + f.shift, 0, f.back + 0.45], rotationY: 0 }
  }
}

/** Göz hizası, metre: içeri girilen odada kameranın yüksekliği */
export const EYE_Y = 1.6

/**
 * Odaya girildiğinde kameranın duruşu: odanın kapısının 1,2 m içinde (açık kapı kanadının önünde kalmasın), göz hizasında, oda merkezine
 * bakar. Kapısı bulunamayan odada ön duvarın ortasından 0,6 m içeride. Planın merkezine göre.
 */
const INSET = 1.2

export function insidePose(placed: PlacedRoom): {
  position: [number, number, number]
  target: [number, number, number]
} {
  const { rect, center } = placed
  const cx = rect.x + rect.w / 2
  const cz = rect.z + rect.d / 2
  if (isOutdoor(placed.room.name)) {
    // çitin biraz gerisinde, yüksekçe durup bahçeyle birlikte evin önüne bakar
    return {
      position: [center[0] + 3, EYE_Y + 2.4, rect.z + rect.d + 3.5 - HOUSE.d / 2],
      target: [0, 0.8, center[1] - 1.5],
    }
  }
  const onEdge = (d: DoorSpec) => {
    const onX = Math.abs(d.x - rect.x) < 0.02 || Math.abs(d.x - (rect.x + rect.w)) < 0.02
    const onZ = Math.abs(d.z - rect.z) < 0.02 || Math.abs(d.z - (rect.z + rect.d)) < 0.02
    return (onX && d.z > rect.z && d.z < rect.z + rect.d) || (onZ && d.x > rect.x && d.x < rect.x + rect.w)
  }
  const door = DOORS.find(onEdge)
  let px = cx
  let pz = rect.z + rect.d - 0.6
  if (door) {
    // kapının normali boyunca odanın içine doğru
    const [ix, iz] = door.into
    const sign = (cx - door.x) * ix + (cz - door.z) * iz >= 0 ? 1 : -1
    px = door.x + sign * ix * INSET
    pz = door.z + sign * iz * INSET
  }
  return {
    position: [px - HOUSE.w / 2, EYE_Y, pz - HOUSE.d / 2],
    target: [center[0], 1.2, center[1]],
  }
}
