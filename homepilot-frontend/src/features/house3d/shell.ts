import { CEILING_Y } from './layout'

/*
 * Evin kabuğu (duvar boyları, çatı, tavan) kameraya göre üç halden birindedir:
 *  - outside: uzaktan, çatılı kapalı ev; bütün duvarlar tam boy
 *  - cutaway: yakından ya da zemini boyayan görünümlerde, çatı kalkar; bugünkü maket (arka ve sol dış
 *    duvarlar tam boy, diğerleri alçak)
 *  - inside: bir odanın içindeyken; o odanın duvarları tam boy ve tavanı kapalı, diğerleri alçak
 */
export type Shell = 'outside' | 'cutaway' | 'inside'

/** Kamera evin merkezine bundan yakınsa çatı kalkar, metre */
export const CUTAWAY_DISTANCE = 14
export const TALL = CEILING_Y
export const LOW = 0.9

/** Planın merkezine göre bir odanın sınırları */
export interface RoomBounds {
  x0: number
  z0: number
  x1: number
  z1: number
}

export function shellFor(cameraDistance: number, insideRoomId: number | null, paintsFloor: boolean): Shell {
  if (insideRoomId !== null) return 'inside'
  if (paintsFloor || cameraDistance < CUTAWAY_DISTANCE) return 'cutaway'
  return 'outside'
}

const near = (a: number, b: number) => Math.abs(a - b) < 0.02

/** Eksene paralel duvar parçası odanın bir kenarının üstünde ve o kenarla örtüşüyor mu */
export function onRoomBoundary(from: [number, number], to: [number, number], r: RoomBounds): boolean {
  const overlaps = (a0: number, a1: number, lo: number, hi: number) =>
    Math.min(Math.max(a0, a1), hi) - Math.max(Math.min(a0, a1), lo) > 0.05
  if (near(from[0], to[0])) {
    return (near(from[0], r.x0) || near(from[0], r.x1)) && overlaps(from[1], to[1], r.z0, r.z1)
  }
  if (near(from[1], to[1])) {
    return (near(from[1], r.z0) || near(from[1], r.z1)) && overlaps(from[0], to[0], r.x0, r.x1)
  }
  return false
}

/**
 * Duvarın boyu. `cutawayTall`: kesit görünümünde bu duvar yüksek mi (arka ya da sol dış duvar).
 * `inside`: içinde bulunulan odanın sınırları (yalnızca 'inside' halinde kullanılır).
 */
export function wallHeightFor(
  shell: Shell,
  from: [number, number],
  to: [number, number],
  inside: RoomBounds | null,
  cutawayTall: boolean,
): number {
  if (shell === 'outside') return TALL
  if (shell === 'inside') return inside && onRoomBoundary(from, to, inside) ? TALL : LOW
  return cutawayTall ? TALL : LOW
}

/** Köşe direğinin boyu: içerideyken yalnızca o odanın köşeleri tam boy. */
export function pillarHeightFor(
  shell: Shell,
  point: [number, number],
  inside: RoomBounds | null,
  cutawayTall: boolean,
): number {
  if (shell === 'outside') return TALL
  if (shell === 'inside') {
    if (!inside) return LOW
    const [x, z] = point
    const onX = near(x, inside.x0) || near(x, inside.x1)
    const onZ = near(z, inside.z0) || near(z, inside.z1)
    const inX = x > inside.x0 - 0.02 && x < inside.x1 + 0.02
    const inZ = z > inside.z0 - 0.02 && z < inside.z1 + 0.02
    return (onX && inZ) || (onZ && inX) ? TALL : LOW
  }
  return cutawayTall ? TALL : LOW
}
