import type { VacuumState } from '../../api/types'
import { doorways, HOUSE, type PlacedRoom } from './layout'

/*
 * Evde hareket eden şeylerin (robot süpürge) ve giriş kapısının saf hesapları: kapılardan geçen rota, yol
 * boyunca ilerleme ve kapının açık olup olmadığı. Three.js'e ve Canvas'a bağlı değildir; testler doğrudan çağırır.
 */

/** Planın merkezine göre (x, z), metre. */
export type Point = [number, number]

const HALL = 'Koridor'
/** MOTION ve CONTACT 0/1 yayınlanır (sunucu yuvarlar); 0,5 ve üstü "var/açık" sayılır. */
const active = (value: number) => value >= 0.5

/** Koridorun orta çizgisinin x'i; koridor yoksa null. */
export function hallwayX(placed: PlacedRoom[]): number | null {
  return placed.find((p) => p.room.name === HALL)?.center[0] ?? null
}

const near = (a: number, b: number) => Math.abs(a - b) < 0.05

/**
 * Bir noktadan ötekine yürüme rotası (başlangıç hariç ara noktalar). Bütün odalar koridora açılır ve
 * odalar arasındaki duvarlarda boşluk yoktur; bu yüzden kişi önce koridora çıkar, koridor boyunca
 * yürür, sonra hedef odaya girer. Koridor yoksa düz gider.
 */
export function route(from: Point, to: Point, hallX: number | null): Point[] {
  if (near(from[0], to[0]) && near(from[1], to[1])) return []
  if (hallX === null) return [to]
  const points: Point[] = []
  if (!near(from[0], hallX)) points.push([hallX, from[1]])
  if (!near(to[0], hallX)) points.push([hallX, to[1]])
  points.push(to)
  // Aynı noktayı iki kez içermesin (koridor içinde z değişmiyorsa).
  return points.filter((p, i) => i === 0 || !near(p[0], points[i - 1][0]) || !near(p[1], points[i - 1][1]))
}

/** Rota üzerinde `distance` metre ilerler; ulaşılan ara noktalar rotadan düşer. */
export function advance(pos: Point, path: Point[], distance: number): { pos: Point; path: Point[] } {
  let [x, z] = pos
  let rest = path
  let left = distance
  while (rest.length > 0 && left > 0) {
    const [tx, tz] = rest[0]
    const d = Math.hypot(tx - x, tz - z)
    if (d <= left) {
      x = tx
      z = tz
      left -= d
      rest = rest.slice(1)
    } else {
      x += ((tx - x) / d) * left
      z += ((tz - z) / d) * left
      left = 0
    }
  }
  return { pos: [x, z], path: rest }
}

/**
 * Giriş kapısı yalnızca kilit açıkken ve kapı temas sensörü "açık" derken açık görünür. Odada temas
 * sensörü yoksa eski davranış sürer: kilit açılınca kapı açılır.
 */
export function doorOpen(locked: boolean, contact: number | undefined): boolean {
  if (locked) return false
  return contact === undefined ? true : active(contact)
}

/** Süpürgenin gideceği nokta: temizliyorsa o odanın merkezi, değilse istasyon. */
export function vacuumTarget(state: VacuumState, placed: PlacedRoom[], dock: Point): Point {
  if (state.status !== 'CLEANING' || state.roomId === null) return dock
  return placed.find((p) => p.room.id === state.roomId)?.center ?? dock
}

/** Noktanın bulunduğu oda (planın merkezine göre). */
export function roomAt(point: Point, placed: PlacedRoom[]): PlacedRoom | undefined {
  const [x, z] = [point[0] + HOUSE.w / 2, point[1] + HOUSE.d / 2]
  return placed.find(({ rect }) => x >= rect.x && x <= rect.x + rect.w && z >= rect.z && z <= rect.z + rect.d)
}

/** Çocuk odası salona, diğer odalar koridora açılır. */
const PARENT: Record<string, string> = {
  'Çocuk Odası': 'Salon',
  Salon: HALL,
  'Yatak Odası': HALL,
  Banyo: HALL,
  Mutfak: HALL,
}

function chain(name: string): string[] {
  const out = [name]
  while (PARENT[out[out.length - 1]]) out.push(PARENT[out[out.length - 1]])
  return out
}

/** Kapı eşiğinin iki yanında, duvardan bu kadar uzakta durulur (kanada sürtmesin) */
const CLEAR = 0.45

/**
 * Bir odadan ötekine kapılardan geçen rota (başlangıç hariç). Önce ortak üst odaya (koridor ya da
 * salon) çıkar, sonra hedef odaya iner; her kapıda eşiğin iki yanındaki noktalardan geçer. Aynı
 * odada ya da plan dışı odada düz gider.
 */
export function roomRoute(from: Point, to: Point, placed: PlacedRoom[]): Point[] {
  const a = roomAt(from, placed)?.room.name
  const b = roomAt(to, placed)?.room.name
  if (!a || !b || a === b) return [to]
  const up = chain(a)
  const down = chain(b)
  const common = up.find((r) => down.includes(r))
  if (!common) return [to]
  const rooms = [...up.slice(0, up.indexOf(common) + 1), ...down.slice(0, down.indexOf(common)).reverse()]
  const doors = doorways()
  const points: Point[] = []
  for (let i = 0; i + 1 < rooms.length; i++) {
    for (const { point, into } of doors) {
      const p: Point = [point[0] + into[0] * CLEAR, point[1] + into[1] * CLEAR]
      const q: Point = [point[0] - into[0] * CLEAR, point[1] - into[1] * CLEAR]
      const [pr, qr] = [roomAt(p, placed)?.room.name, roomAt(q, placed)?.room.name]
      if (pr === rooms[i] && qr === rooms[i + 1]) points.push(p, q)
      else if (qr === rooms[i] && pr === rooms[i + 1]) points.push(q, p)
      else continue
      break
    }
  }
  points.push(to)
  return points
}

/**
 * Robot süpürgenin odadaki tarama rotası: gerçek süpürgeler gibi şerit şerit (zikzak). Şeritler odanın
 * uzun kenarına paraleldir, aralarında `spacing` metre; duvarlara `margin` metreden fazla yaklaşmaz.
 */
export function sweepPath(placed: PlacedRoom, margin: number, spacing: number): Point[] {
  const [cx, cz] = placed.center
  const hw = Math.max(0.05, placed.rect.w / 2 - margin)
  const hd = Math.max(0.05, placed.rect.d / 2 - margin)
  const alongX = placed.rect.w >= placed.rect.d
  const [long, short] = alongX ? [hw, hd] : [hd, hw]
  const lanes = Math.max(1, Math.floor((2 * short) / spacing) + 1)
  const points: Point[] = []
  for (let i = 0; i < lanes; i++) {
    const s = -short + i * spacing
    const [a, b] = i % 2 === 0 ? [-long, long] : [long, -long]
    for (const l of [a, b]) points.push(alongX ? [cx + l, cz + s] : [cx + s, cz + l])
  }
  return points
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

/**
 * Süpürgeyi hedefe doğru bir kare ilerletir: önce yerinde döner (en çok `turn` radyan), burnu hedefe
 * ~10° yaklaşınca ileri gider (en çok `step` metre). Yön three.js'teki gibi atan2(dx, dz).
 */
export function steer(
  pos: Point,
  heading: number,
  target: Point,
  step: number,
  turn: number,
): { pos: Point; heading: number; arrived: boolean } {
  const dx = target[0] - pos[0]
  const dz = target[1] - pos[1]
  const dist = Math.hypot(dx, dz)
  if (dist < 1e-3) return { pos: target, heading, arrived: true }
  const diff = wrap(Math.atan2(dx, dz) - heading)
  const next = heading + Math.sign(diff) * Math.min(Math.abs(diff), turn)
  if (Math.abs(wrap(Math.atan2(dx, dz) - next)) > 0.18) return { pos, heading: next, arrived: false }
  if (dist <= step) return { pos: target, heading: next, arrived: true }
  return { pos: [pos[0] + (dx / dist) * step, pos[1] + (dz / dist) * step], heading: next, arrived: false }
}
