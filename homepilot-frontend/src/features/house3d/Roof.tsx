import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { damp } from './damp'
import { CEILING_Y, HOUSE, type PlacedRoom } from './layout'
import { TALL } from './shell'

/*
 * Çatı ve tavan. Uzaktan ev çatılı ve kapalıdır; kamera yaklaşınca çatı ≈400 ms içinde yukarı kalkıp
 * saydamlaşarak kaybolur (kesit görünümü). İçeri girilen odanın tavanı ayrıca çizilir.
 */

const EAVE = 0.3
const SLAB = 0.14

export function Roof({ visible, palette }: { visible: boolean; palette: { wallTop: string; wall: string } }) {
  const group = useRef<THREE.Group>(null)
  const top = useRef<THREE.MeshStandardMaterial>(null)
  const edge = useRef<THREE.MeshStandardMaterial>(null)
  useFrame(({ invalidate }, delta) => {
    const g = group.current
    if (!g) return
    // damp λ=10: ≈400 ms'de hedefe varır
    g.position.y = damp(g.position.y, visible ? 0 : 1.5, 10, delta, invalidate)
    const o = damp(top.current?.opacity ?? 1, visible ? 1 : 0, 10, delta, invalidate)
    if (top.current) top.current.opacity = o
    if (edge.current) edge.current.opacity = o
    g.visible = o > 0.01
  })
  const w = HOUSE.w + 2 * EAVE
  const d = HOUSE.d + 2 * EAVE
  return (
    <group ref={group}>
      {/* düz çatı plakası, saçakla birlikte; üstünde hafif eğimli bir kaplama */}
      <mesh position={[0, TALL + SLAB / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, SLAB, d]} />
        <meshStandardMaterial ref={edge} color={palette.wall} roughness={0.8} transparent />
      </mesh>
      <mesh position={[0, TALL + SLAB + 0.06, 0]} castShadow receiveShadow>
        <boxGeometry args={[w - 0.5, 0.12, d - 0.5]} />
        <meshStandardMaterial ref={top} color={palette.wallTop} roughness={0.9} transparent />
      </mesh>
    </group>
  )
}

/** İçinde bulunulan odanın tavanı: duvarların üstünde, aşağıya bakan yüzü sıvalı beyaz. */
export function Ceiling({ placed, palette }: { placed: PlacedRoom; palette: { wall: string } }) {
  const { rect, center } = placed
  return (
    <mesh position={[center[0], CEILING_Y + 0.03, center[1]]} receiveShadow>
      <boxGeometry args={[rect.w + 0.1, 0.06, rect.d + 0.1]} />
      <meshStandardMaterial color={palette.wall} roughness={0.95} />
    </mesh>
  )
}
