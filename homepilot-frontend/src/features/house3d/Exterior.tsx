import { useMemo, useRef, useState, useEffect } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { damp } from './damp'
import { HALL_RECT, HOUSE, type PlacedRoom } from './layout'
import { TALL } from './shell'
import { SurfaceMaterial } from './Surface'
import { ParkedCar } from './appliances/GardenModels'

/*
 * Evin dışı: sıvalı cephe, denizlikli pencereler, giriş saçağı, kiremit kırma çatı, bahçe ve ağaçlar.
 * Uzaktan ev gerçek bir müstakil ev gibi kapalı görünür. Kamera yaklaşınca (kesit görünümü) çatı
 * havalanıp saydamlaşır, cephe yere gömülür ve evin içi açılır; geri uzaklaşınca tersine kapanır.
 * Gece ışığı yanan odanın pencereleri sarı yanar. Bahçe her halde görünür.
 */

export interface ExteriorPalette {
  plaster: string
  plinth: string
  trim: string
  roof: string
  glass: string
  grass: string
  path: string
  hedge: string
  trunk: string
  leaves: readonly string[]
  car: string
}

export const EXTERIOR: Record<'light' | 'dark', ExteriorPalette> = {
  light: {
    plaster: '#efe5d3',
    plinth: '#8a8277',
    trim: '#fbfaf6',
    roof: '#b05c3e',
    glass: '#7b91a6',
    grass: '#86a65e',
    path: '#cfc7b8',
    hedge: '#4e7a3b',
    trunk: '#6b4f3a',
    leaves: ['#5c8c43', '#6d9e4d', '#4b7838'],
    car: '#e7e5e4',
  },
  dark: {
    plaster: '#b9b0a0',
    plinth: '#5d574f',
    trim: '#d9d6cf',
    roof: '#7f4430',
    glass: '#3c4a58',
    grass: '#4c6337',
    path: '#8c8578',
    hedge: '#2f4a25',
    trunk: '#4a3729',
    leaves: ['#3a5a2c', '#456a33', '#324f27'],
    car: '#a8a29e',
  },
}

const W = HOUSE.w
/** Evin sağ yanındaki garaj yolu (sahne koordinatı): çitteki ikinci boşluktan girer */
const DRIVE = { x0: 9.0, x1: 11.8, z0: -1.5 }
const D = HOUSE.d
const hx = (x: number) => x - W / 2
const hz = (z: number) => z - D / 2

/** İç duvarın dış yüzü planın sınırından 0,05 m dışarıda; cephe kaplaması onun üstüne biner. */
const WALL_OUT = 0.05
const SKIN = 0.06
const SKIN_C = WALL_OUT + SKIN / 2
const SKIN_OUT = WALL_OUT + SKIN
const PLINTH_H = 0.42
const DOOR_TOP = 2.15
/** Çatı: saçak taşması ve eğim */
const EAVE = 0.5
const PITCH = 30 * THREE.MathUtils.DEG2RAD
const ROOF_BASE = TALL + 0.04

type Side = 'front' | 'back' | 'left' | 'right'

interface WindowSpec {
  side: Side
  /** Duvar boyunca plan koordinatı (önde/arkada x, yanlarda z) */
  at: number
  w: number
  h: number
  sill: number
  room: string
  /** İçeride bu pencerenin perdesi var (DeviceModels CurtainWindow: 1,8 m × 1,2 m, denizlik 0,8 m) */
  curtain?: boolean
}

/** Pencereler odaların dış duvarlarında; ıslak hacimlerde küçük ve yüksek. */
const WINDOWS: WindowSpec[] = [
  { side: 'front', at: 1.7, w: 1.2, h: 1.4, sill: 0.9, room: 'Salon' },
  { side: 'front', at: 4.6, w: 2.4, h: 1.9, sill: 0.4, room: 'Salon' },
  { side: 'front', at: 7.6, w: 1.2, h: 1.4, sill: 0.9, room: 'Salon' },
  { side: 'front', at: 12.75, w: 1.4, h: 1.1, sill: 1.1, room: 'Mutfak' },
  { side: 'back', at: 5.5, w: 1.8, h: 1.2, sill: 0.8, room: 'Yatak Odası', curtain: true },
  { side: 'back', at: 8.4, w: 0.9, h: 1.2, sill: 0.8, room: 'Yatak Odası' },
  { side: 'back', at: 10.25, w: 0.6, h: 0.6, sill: 1.5, room: 'Koridor' },
  { side: 'back', at: 12.75, w: 0.8, h: 0.6, sill: 1.55, room: 'Banyo' },
  { side: 'left', at: 1.95, w: 1.8, h: 1.2, sill: 0.8, room: 'Çocuk Odası', curtain: true },
  { side: 'left', at: 6.25, w: 1.8, h: 1.2, sill: 0.8, room: 'Salon', curtain: true },
  { side: 'right', at: 1.75, w: 0.6, h: 0.6, sill: 1.55, room: 'Banyo' },
  { side: 'right', at: 5.75, w: 1.2, h: 1.1, sill: 1.1, room: 'Mutfak' },
]

/**
 * Her cephenin sahnedeki yeri. Yerel +X duvar boyunca, yerel +Z dışarı bakar. `u` bir plan
 * koordinatını yerel X'e çevirir.
 */
const SIDES: Record<Side, { pos: [number, number]; rot: number; len: number; u: (p: number) => number }> = {
  front: { pos: [0, D / 2 + SKIN_C], rot: 0, len: W, u: (p) => hx(p) },
  back: { pos: [0, -D / 2 - SKIN_C], rot: Math.PI, len: W, u: (p) => -hx(p) },
  left: { pos: [-W / 2 - SKIN_C, 0], rot: -Math.PI / 2, len: D, u: (p) => hz(p) },
  right: { pos: [W / 2 + SKIN_C, 0], rot: Math.PI / 2, len: D, u: (p) => -hz(p) },
}

/** Giriş kapısının ön cephedeki boşluğu, yerel X */
const DOOR_GAP: [number, number] = [hx(HALL_RECT.x), hx(HALL_RECT.x + HALL_RECT.w)]

export function Exterior({
  visible,
  placed,
  palette,
  night,
  animate,
  onZoomIn,
}: {
  /** Uzak görünüm: cephe ayakta ve çatı yerinde */
  visible: boolean
  placed: PlacedRoom[]
  palette: ExteriorPalette
  night: boolean
  /** Hareketi azalt kapalıysa geçişler süzülür; açıksa anında olur */
  animate: boolean
  /** Kapalı eve tıklanınca kamera yaklaşsın */
  onZoomIn: () => void
}) {
  const facade = useRef<THREE.Group>(null)
  const [hovered, setHovered] = useState(false)
  useEffect(() => {
    if (!hovered || !visible) return
    document.body.style.cursor = 'zoom-in'
    return () => {
      document.body.style.cursor = ''
    }
  }, [hovered, visible])

  useFrame(({ invalidate }, delta) => {
    const g = facade.current
    if (!g) return
    // cephe yere gömülür (zemin onu örter); λ=5 ≈ 0,8 s
    const down = visible ? 0 : -(TALL + 0.2)
    g.position.y = animate ? damp(g.position.y, down, 5, delta, invalidate) : down
    g.visible = g.position.y > -(TALL + 0.15)
  })

  const lit = useMemo(() => {
    const on = new Set<string>()
    for (const { room } of placed) {
      if (room.devices.some((d) => d.type === 'LIGHT' && d.state.on)) on.add(room.name)
    }
    return on
  }, [placed])
  /** Perdesi yarıdan çok kapalı odalar: dıştan camın ardında kumaş görünür */
  const curtained = useMemo(() => {
    const closed = new Set<string>()
    for (const { room } of placed) {
      if (room.devices.some((d) => d.type === 'CURTAIN' && d.state.position < 50)) closed.add(room.name)
    }
    return closed
  }, [placed])

  const click = (e: ThreeEvent<MouseEvent>) => {
    if (!visible) return
    e.stopPropagation()
    if (e.delta <= 4) onZoomIn()
  }
  const over = (e: ThreeEvent<PointerEvent>) => {
    if (!visible) return
    e.stopPropagation()
    setHovered(true)
  }

  return (
    <>
      <Garden palette={palette} />
      <group onClick={click} onPointerOver={over} onPointerOut={() => setHovered(false)}>
        <group ref={facade}>
          {(Object.keys(SIDES) as Side[]).map((side) => (
            <FacadeSide
              key={side}
              side={side}
              palette={palette}
              lit={lit}
              curtained={curtained}
              night={night}
            />
          ))}
        </group>
        <HipRoof visible={visible} palette={palette} animate={animate} />
      </group>
    </>
  )
}

/** Bir cephe: sıva, taş subasman, korniş bandı, pencereler; önde giriş kapısı ve saçağı. */
function FacadeSide({
  side,
  palette,
  lit,
  curtained,
  night,
}: {
  side: Side
  palette: ExteriorPalette
  lit: Set<string>
  curtained: Set<string>
  night: boolean
}) {
  const s = SIDES[side]
  // köşeler kapansın diye iki uç da kaplama kalınlığı kadar taşar
  const half = s.len / 2 + SKIN_OUT
  const gaps: [number, number][] = side === 'front' ? [DOOR_GAP] : []
  const pieces: [number, number][] = []
  let start = -half
  for (const [a, b] of gaps) {
    pieces.push([start, a])
    start = b
  }
  pieces.push([start, half])

  return (
    <group position={[s.pos[0], 0, s.pos[1]]} rotation-y={s.rot}>
      {pieces.map(([a, b]) => (
        <group key={a} position={[(a + b) / 2, 0, 0]}>
          <mesh position={[0, TALL / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[b - a, TALL, SKIN]} />
            <SurfaceMaterial surface="plaster" size={[b - a, TALL]} color={palette.plaster} />
          </mesh>
          {/* taş subasman: cepheden biraz taşar */}
          <mesh position={[0, PLINTH_H / 2, 0.025]} castShadow receiveShadow>
            <boxGeometry args={[b - a + 0.05, PLINTH_H, SKIN + 0.05]} />
            <meshStandardMaterial color={palette.plinth} roughness={0.95} />
          </mesh>
          {/* korniş bandı */}
          <mesh position={[0, TALL - 0.08, 0.02]}>
            <boxGeometry args={[b - a + 0.04, 0.12, SKIN + 0.04]} />
            <meshStandardMaterial color={palette.trim} roughness={0.7} />
          </mesh>
        </group>
      ))}
      {side === 'front' && <Entrance palette={palette} night={night} />}
      {WINDOWS.filter((w) => w.side === side).map((w) => (
        <Window
          key={w.at}
          spec={w}
          x={s.u(w.at)}
          palette={palette}
          lit={lit.has(w.room) && night}
          glow={lit.has(w.room)}
          drawn={w.curtain === true && curtained.has(w.room)}
        />
      ))}
    </group>
  )
}

const FRAME = 0.07
/** DeviceModels CurtainWindow'daki perde kumaşıyla aynı renk */
const CURTAIN_FABRIC = '#d6cfc4'

/** Pencere: beyaz doğrama, kayıtlı cam, taş denizlik. Işığı yanan odanın camı sıcak renkte parlar. */
function Window({
  spec,
  x,
  palette,
  lit,
  glow,
  drawn,
}: {
  spec: WindowSpec
  x: number
  palette: ExteriorPalette
  /** Perde kapalı: camın ardında kumaş; gece ışık perdeden süzülür */
  drawn: boolean
  /** Gece ve oda ışığı açık: cam parlar */
  lit: boolean
  /** Gündüz ışık açıksa cam hafifçe ısınır */
  glow: boolean
}) {
  const { w, h, sill } = spec
  const z = SKIN / 2
  const cy = sill + h / 2
  const bars: [number, number, number, number][] = [
    [0, sill + h - FRAME / 2, w, FRAME],
    [0, sill + FRAME / 2, w, FRAME],
    [-w / 2 + FRAME / 2, cy, FRAME, h],
    [w / 2 - FRAME / 2, cy, FRAME, h],
  ]
  if (w > 0.9) bars.push([0, cy, 0.045, h - FRAME])
  if (h > 1.2) bars.push([0, sill + h * 0.68, w - FRAME, 0.045])
  return (
    <group position={[x, 0, z]}>
      {/* cam: hafif içeride; doğrama öne taşar */}
      <mesh position={[0, cy, 0.006]}>
        <boxGeometry args={[w - 0.02, h - 0.02, 0.01]} />
        {drawn ? (
          <meshStandardMaterial
            color={CURTAIN_FABRIC}
            roughness={1}
            emissive={lit ? '#ffb86b' : '#000000'}
            emissiveIntensity={lit ? 1.1 : 0}
            toneMapped={!lit}
          />
        ) : lit ? (
          <meshStandardMaterial
            color="#3b2f1f"
            emissive="#ffc77a"
            emissiveIntensity={2.4}
            roughness={0.3}
            toneMapped={false}
          />
        ) : (
          <meshStandardMaterial
            color={glow ? '#a9a089' : palette.glass}
            roughness={0.12}
            metalness={0.25}
            emissive={glow ? '#ffd9a0' : '#000000'}
            emissiveIntensity={glow ? 0.25 : 0}
          />
        )}
      </mesh>
      {bars.map(([bx, by, bw, bh], i) => (
        <mesh key={i} position={[bx, by, 0.03]} castShadow>
          <boxGeometry args={[bw, bh, 0.05]} />
          <meshStandardMaterial color={palette.trim} roughness={0.5} />
        </mesh>
      ))}
      <mesh position={[0, sill - 0.03, 0.06]} castShadow receiveShadow>
        <boxGeometry args={[w + 0.18, 0.06, 0.14]} />
        <meshStandardMaterial color={palette.path} roughness={0.8} />
      </mesh>
      {/* lento çizgisi */}
      <mesh position={[0, sill + h + 0.05, 0.012]}>
        <boxGeometry args={[w + 0.12, 0.1, 0.025]} />
        <meshStandardMaterial color={palette.trim} roughness={0.7} />
      </mesh>
    </group>
  )
}

/** Giriş: kapı üstü dolgu, kasa, saçak, aplik ve iki basamaklı sahanlık. Kapı kanadı kilit cihazıdır. */
function Entrance({ palette, night }: { palette: ExteriorPalette; night: boolean }) {
  const [a, b] = DOOR_GAP
  const cx = (a + b) / 2
  const gw = b - a
  return (
    <group>
      <mesh position={[cx, (DOOR_TOP + TALL) / 2, 0]} castShadow>
        <boxGeometry args={[gw, TALL - DOOR_TOP, SKIN]} />
        <SurfaceMaterial surface="plaster" size={[gw, TALL - DOOR_TOP]} color={palette.plaster} />
      </mesh>
      {/* kasa */}
      {[a + 0.04, b - 0.04].map((x) => (
        <mesh key={x} position={[x, DOOR_TOP / 2, 0.03]} castShadow>
          <boxGeometry args={[0.08, DOOR_TOP, SKIN + 0.06]} />
          <meshStandardMaterial color={palette.trim} roughness={0.5} />
        </mesh>
      ))}
      <mesh position={[cx, DOOR_TOP - 0.04, 0.03]}>
        <boxGeometry args={[gw, 0.08, SKIN + 0.06]} />
        <meshStandardMaterial color={palette.trim} roughness={0.5} />
      </mesh>
      {/* saçak: ince beton plak ve iki konsol */}
      <mesh position={[cx, DOOR_TOP + 0.28, 0.55]} castShadow receiveShadow>
        <boxGeometry args={[gw + 0.9, 0.08, 1.05]} />
        <meshStandardMaterial color={palette.trim} roughness={0.6} />
      </mesh>
      {[a - 0.3, b + 0.3].map((x) => (
        <mesh key={x} position={[x, DOOR_TOP + 0.14, 0.4]} rotation-x={0.75} castShadow>
          <boxGeometry args={[0.04, 0.04, 0.55]} />
          <meshStandardMaterial color="#3f3f46" metalness={0.6} roughness={0.4} />
        </mesh>
      ))}
      {/* aplik */}
      <mesh position={[b + 0.32, 1.85, 0.07]}>
        <boxGeometry args={[0.12, 0.22, 0.1]} />
        <meshStandardMaterial
          color="#2a2a2e"
          emissive={night ? '#ffcf8a' : '#000000'}
          emissiveIntensity={night ? 3 : 0}
          toneMapped={!night}
        />
      </mesh>
      {night && <pointLight position={[b + 0.32, 1.85, 0.4]} intensity={1.2} distance={4} color="#ffcf8a" />}
      {/* sahanlık ve basamak */}
      <mesh position={[cx, 0.09, 0.75]} castShadow receiveShadow>
        <boxGeometry args={[gw + 1.0, 0.18, 1.4]} />
        <meshStandardMaterial color={palette.path} roughness={0.85} />
      </mesh>
      <mesh position={[cx, 0.045, 1.6]} receiveShadow>
        <boxGeometry args={[gw + 0.6, 0.09, 0.4]} />
        <meshStandardMaterial color={palette.path} roughness={0.85} />
      </mesh>
    </group>
  )
}

/** Kiremit dokusu: kaydırmalı sıralar, her kiremidin alt kenarı gölgeli. */
function useTileTexture(color: string) {
  return useMemo(() => {
    const size = 256
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const ctx = canvas.getContext('2d')
    const tex = new THREE.CanvasTexture(canvas)
    if (!ctx) return tex
    const base = new THREE.Color(color)
    const rows = 8
    const cols = 6
    const rh = size / rows
    const cw = size / cols
    for (let r = 0; r < rows; r++) {
      const off = r % 2 === 0 ? 0 : cw / 2
      for (let c = -1; c <= cols; c++) {
        const x = c * cw + off
        const y = r * rh
        const tint = base.clone().offsetHSL(0, 0, ((Math.sin(r * 12.9 + c * 78.2) * 43758.5453) % 1) * 0.05)
        const g = ctx.createLinearGradient(0, y, 0, y + rh)
        g.addColorStop(0, `#${tint.clone().offsetHSL(0, 0, 0.06).getHexString()}`)
        g.addColorStop(0.8, `#${tint.getHexString()}`)
        g.addColorStop(1, `#${tint.clone().offsetHSL(0, 0, -0.18).getHexString()}`)
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.roundRect(x + 1, y, cw - 2, rh - 1, [0, 0, cw * 0.35, cw * 0.35])
        ctx.fill()
      }
    }
    tex.colorSpace = THREE.SRGBColorSpace
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    tex.anisotropy = 8
    return tex
  }, [color])
}

/**
 * Kırma çatı geometrisi: dikdörtgenin dört yanından eğimle yükselen, mahyası uzun kenara paralel çatı.
 * UV metre cinsinden (saçak boyunca, eğim boyunca) / `tile`.
 */
function hipRoofGeometry(w: number, d: number, pitch: number, tile: number) {
  const h = (d / 2) * Math.tan(pitch)
  const r = w / 2 - d / 2
  const slope = Math.hypot(d / 2, h)
  const hipSlope = Math.hypot(d / 2, h)
  const pos: number[] = []
  const uv: number[] = []
  const tri = (pts: [number, number, number][], uvs: [number, number][]) => {
    for (const p of pts) pos.push(...p)
    for (const t of uvs) uv.push(t[0] / tile, t[1] / tile)
  }
  // ön ve arka yamuklar (yerel X boyunca, simetrik)
  for (const s of [1, -1]) {
    const A: [number, number, number] = [-s * (w / 2), 0, s * (d / 2)]
    const B: [number, number, number] = [s * (w / 2), 0, s * (d / 2)]
    const C: [number, number, number] = [s * r, h, 0]
    const Dp: [number, number, number] = [-s * r, h, 0]
    tri(
      [A, B, C],
      [
        [-w / 2, 0],
        [w / 2, 0],
        [r, slope],
      ],
    )
    tri(
      [A, C, Dp],
      [
        [-w / 2, 0],
        [r, slope],
        [-r, slope],
      ],
    )
  }
  // yan üçgenler
  for (const s of [1, -1]) {
    const E: [number, number, number] = [s * (w / 2), 0, s * (d / 2)]
    const F: [number, number, number] = [s * (w / 2), 0, -s * (d / 2)]
    const G: [number, number, number] = [s * r, h, 0]
    tri(
      [E, F, G],
      [
        [-d / 2, 0],
        [d / 2, 0],
        [0, hipSlope],
      ],
    )
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.computeVertexNormals()
  return { geometry: g, height: h }
}

/** Çatı yüksekliği evin bir (x, z) noktasında (bacayı oturtmak için) */
function roofHeightAt(x: number, z: number, w: number, d: number, h: number) {
  const tan = h / (d / 2)
  const fromEave = Math.min(d / 2 - Math.abs(z), w / 2 - Math.abs(x))
  return Math.max(0, fromEave * tan)
}

/**
 * Kiremit kırma çatı: saçak altı tavanı, beyaz alın tahtası, baca. Kesit görünümüne geçerken ≈0,7 s
 * içinde 3,5 m havalanıp saydamlaşır; geri dönünce yerine oturur.
 */
function HipRoof({
  visible,
  palette,
  animate,
}: {
  visible: boolean
  palette: ExteriorPalette
  animate: boolean
}) {
  const group = useRef<THREE.Group>(null)
  const mats = useRef<THREE.MeshStandardMaterial[]>([])
  const w = W + 2 * EAVE
  const d = D + 2 * EAVE
  const tex = useTileTexture(palette.roof)
  const { geometry, height } = useMemo(() => hipRoofGeometry(w, d, PITCH, 1.1), [w, d])
  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => tex.dispose(), [tex])

  useEffect(() => {
    const found = new Set<THREE.MeshStandardMaterial>()
    group.current?.traverse((o) => {
      const m = (o as THREE.Mesh).material
      if (m instanceof THREE.MeshStandardMaterial) found.add(m)
    })
    mats.current = [...found]
  })

  useFrame(({ invalidate }, delta) => {
    const g = group.current
    if (!g) return
    const lift = visible ? 0 : 3.5
    g.position.y = animate ? damp(g.position.y, lift, 6, delta, invalidate) : lift
    const first = mats.current[0]
    const o = animate ? damp(first?.opacity ?? 1, visible ? 1 : 0, 6, delta, invalidate) : visible ? 1 : 0
    for (const m of mats.current) {
      m.opacity = o
      m.transparent = o < 0.999
      m.depthWrite = o > 0.5
    }
    g.visible = o > 0.01
  })
  const chimney: [number, number] = [hx(5.6), hz(1.6)]
  const chimneyBase = roofHeightAt(chimney[0], chimney[1], w, d, height)

  return (
    <group ref={group}>
      <mesh geometry={geometry} position={[0, ROOF_BASE, 0]} castShadow receiveShadow>
        <meshStandardMaterial map={tex} roughness={0.75} side={THREE.DoubleSide} />
      </mesh>
      {/* saçak altı: evi yukarıdan kapatan düz tavan */}
      <mesh position={[0, ROOF_BASE - 0.02, 0]} receiveShadow>
        <boxGeometry args={[w, 0.04, d]} />
        <meshStandardMaterial color={palette.trim} roughness={0.9} />
      </mesh>
      {/* alın tahtası */}
      {[
        [0, d / 2, w + 0.04, 0.04],
        [0, -d / 2, w + 0.04, 0.04],
        [w / 2, 0, 0.04, d],
        [-w / 2, 0, 0.04, d],
      ].map(([x, z, bw, bd], i) => (
        <mesh key={i} position={[x, ROOF_BASE + 0.02, z]} castShadow>
          <boxGeometry args={[bw, 0.16, bd]} />
          <meshStandardMaterial color={palette.trim} roughness={0.6} />
        </mesh>
      ))}
      {/* mahya */}
      <mesh position={[0, ROOF_BASE + height + 0.03, 0]} rotation-z={Math.PI / 2} castShadow>
        <cylinderGeometry args={[0.07, 0.07, w - d + 0.1, 10]} />
        <meshStandardMaterial color={palette.roof} roughness={0.8} />
      </mesh>
      <SolarArray width={w} depth={d} />
      {/* baca */}
      <group position={[chimney[0], ROOF_BASE + chimneyBase, chimney[1]]}>
        <mesh position={[0, 0.45, 0]} castShadow>
          <boxGeometry args={[0.55, 1.5, 0.55]} />
          <meshStandardMaterial color={palette.plaster} roughness={0.9} />
        </mesh>
        <mesh position={[0, 1.24, 0]} castShadow>
          <boxGeometry args={[0.68, 0.08, 0.68]} />
          <meshStandardMaterial color={palette.plinth} roughness={0.8} />
        </mesh>
      </group>
    </group>
  )
}

/** Çim dokusu: ince taneli yeşil gürültü. */
function useGrassTexture(color: string) {
  return useMemo(() => {
    const size = 128
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const ctx = canvas.getContext('2d')
    const tex = new THREE.CanvasTexture(canvas)
    if (!ctx) return tex
    const base = new THREE.Color(color)
    ctx.fillStyle = `#${base.getHexString()}`
    ctx.fillRect(0, 0, size, size)
    let seed = 7
    const rnd = () => {
      seed = (seed * 16807) % 2147483647
      return seed / 2147483647
    }
    for (let i = 0; i < 2600; i++) {
      const c = base.clone().offsetHSL((rnd() - 0.5) * 0.03, 0, (rnd() - 0.5) * 0.12)
      ctx.fillStyle = `#${c.getHexString()}`
      ctx.fillRect(rnd() * size, rnd() * size, 1 + rnd() * 2, 1 + rnd() * 3)
    }
    tex.colorSpace = THREE.SRGBColorSpace
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(46, 46)
    tex.anisotropy = 8
    return tex
  }, [color])
}

/** Bahçe: çim, girişten bahçe kapısına taş yol, çit, ağaçlar ve cephe önünde çalılar. */
function Garden({ palette }: { palette: ExteriorPalette }) {
  const grass = useGrassTexture(palette.grass)
  useEffect(() => () => grass.dispose(), [grass])
  const doorX = hx(HALL_RECT.x + HALL_RECT.w / 2)
  const front = D / 2 + SKIN_OUT
  const stones = useMemo(() => {
    const out: [number, number, number][] = []
    for (let i = 0; i < 9; i++) {
      out.push([doorX + Math.sin(i * 0.7) * 0.18, front + 2.15 + i * 0.68, (i % 2 === 0 ? 1 : -1) * 0.06])
    }
    return out
  }, [doorX, front])
  const LOT = { x: 13, zBack: -9, zFront: 10.5 }
  const hedges: [number, number, number, number][] = [
    [0, LOT.zBack, LOT.x * 2, 0.5],
    [-LOT.x, (LOT.zBack + LOT.zFront) / 2, 0.5, LOT.zFront - LOT.zBack],
    [LOT.x, (LOT.zBack + LOT.zFront) / 2, 0.5, LOT.zFront - LOT.zBack],
    // önde bahçe kapısı için boşluk
    [(-LOT.x + doorX - 0.8) / 2, LOT.zFront, doorX - 0.8 + LOT.x, 0.5],
    [(doorX + 0.8 + DRIVE.x0) / 2, LOT.zFront, DRIVE.x0 - doorX - 0.8, 0.5],
    [(DRIVE.x1 + LOT.x) / 2, LOT.zFront, LOT.x - DRIVE.x1, 0.5],
  ]
  const trees: [number, number, number][] = [
    [-10.3, -6.4, 1.15],
    [-10.6, 6.8, 0.95],
    [10.4, -6.6, 1.05],
    [-8.7, 8.7, 0.85],
    [-4.5, -7.3, 0.8],
    [-11.6, 1.2, 0.8],
  ]
  const bushes: [number, number, number][] = [
    [hx(3.1), front + 0.55, 0.42],
    [hx(6.1), front + 0.55, 0.38],
    [hx(8.6), front + 0.5, 0.34],
    [hx(14.0), front + 0.5, 0.36],
    [-W / 2 - 0.6, hz(3.6), 0.4],
    [W / 2 + 0.6, hz(3.6), 0.38],
  ]
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.006, 0]} receiveShadow>
        <circleGeometry args={[70, 64]} />
        <meshStandardMaterial map={grass} roughness={1} />
      </mesh>
      {stones.map(([x, z, r], i) => (
        <mesh key={i} position={[x, 0.01, z]} rotation-y={r} receiveShadow>
          <boxGeometry args={[0.9, 0.04, 0.5]} />
          <meshStandardMaterial color={palette.path} roughness={0.9} />
        </mesh>
      ))}
      {hedges.map(([x, z, w, d], i) => (
        <mesh key={i} position={[x, 0.42, z]} castShadow receiveShadow>
          <boxGeometry args={[w, 0.84, d]} />
          <meshStandardMaterial color={palette.hedge} roughness={1} />
        </mesh>
      ))}
      {/* garaj yolu ve şarj olan araç */}
      <mesh
        rotation-x={-Math.PI / 2}
        position={[(DRIVE.x0 + DRIVE.x1) / 2, 0.004, (DRIVE.z0 + LOT.zFront) / 2]}
        receiveShadow
      >
        <planeGeometry args={[DRIVE.x1 - DRIVE.x0, LOT.zFront - DRIVE.z0]} />
        <meshStandardMaterial color={palette.path} roughness={0.95} />
      </mesh>
      <group position={[(DRIVE.x0 + DRIVE.x1) / 2 + 0.1, 0, 3.0]}>
        <ParkedCar color={palette.car} />
      </group>
      {trees.map(([x, z, s], i) => (
        <Tree key={i} position={[x, z]} scale={s} palette={palette} seed={i} />
      ))}
      {bushes.map(([x, z, s], i) => (
        <mesh key={i} position={[x, s * 0.7, z]} scale={[s * 1.3, s, s * 1.1]} castShadow>
          <icosahedronGeometry args={[1, 1]} />
          <meshStandardMaterial color={palette.leaves[i % palette.leaves.length]} roughness={1} flatShading />
        </mesh>
      ))}
    </group>
  )
}

/** Alçak poligonlu ağaç: gövde ve üç top yaprak kümesi. */
function Tree({
  position,
  scale,
  palette,
  seed,
}: {
  position: [number, number]
  scale: number
  palette: ExteriorPalette
  seed: number
}) {
  const blobs: [number, number, number, number][] = [
    [0, 2.5, 0, 1.25],
    [0.6, 2.1, 0.3, 0.9],
    [-0.5, 2.2, -0.35, 0.95],
    [0.1, 3.2, -0.1, 0.8],
  ]
  return (
    <group position={[position[0], 0, position[1]]} scale={scale} rotation-y={seed * 1.7}>
      <mesh position={[0, 0.9, 0]} castShadow>
        <cylinderGeometry args={[0.11, 0.17, 1.8, 8]} />
        <meshStandardMaterial color={palette.trunk} roughness={1} />
      </mesh>
      {blobs.map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]} castShadow>
          <icosahedronGeometry args={[r, 1]} />
          <meshStandardMaterial
            color={palette.leaves[(i + seed) % palette.leaves.length]}
            roughness={1}
            flatShading
          />
        </mesh>
      ))}
    </group>
  )
}

/**
 * Dıştaki pencerelerin içeriden görünüşü (perdeli olanlar hariç: onları DeviceModels çizer). Kesit
 * görünümünde yalnızca yüksek kalan arka ve sol dış duvarlarda; bir odanın içindeyken o odanın bütün
 * duvarlarında görünür. Gündüz cam açık mavi, gece koyu lacivert.
 */
export function InteriorWindows({
  shell,
  insideRoom,
  night,
  palette,
}: {
  shell: 'outside' | 'cutaway' | 'inside'
  insideRoom: string | null
  night: boolean
  palette: ExteriorPalette
}) {
  if (shell === 'outside') return null
  const shown = WINDOWS.filter(
    (w) =>
      !w.curtain && (shell === 'inside' ? w.room === insideRoom : w.side === 'back' || w.side === 'left'),
  )
  // iç duvarın iç yüzü planın sınırından WALL_OUT içeride; cephe grubunun yerel +Z'si dışarı bakar
  const z = -SKIN_C - WALL_OUT - 0.006
  return (
    <>
      {shown.map((w) => {
        const s = SIDES[w.side]
        const cy = w.sill + w.h / 2
        return (
          <group key={`${w.side}${w.at}`} position={[s.pos[0], 0, s.pos[1]]} rotation-y={s.rot}>
            <group position={[s.u(w.at), 0, z]} rotation-y={Math.PI}>
              <mesh position={[0, cy, -0.004]}>
                <boxGeometry args={[w.w + 0.1, w.h + 0.1, 0.012]} />
                <meshStandardMaterial color={palette.trim} roughness={0.5} />
              </mesh>
              <mesh position={[0, cy, 0.004]}>
                <boxGeometry args={[w.w - 0.04, w.h - 0.04, 0.006]} />
                <meshStandardMaterial
                  color={night ? '#1e2a44' : '#bfdbfe'}
                  emissive={night ? '#0f172a' : '#93c5fd'}
                  emissiveIntensity={night ? 0.4 : 0.3}
                  roughness={0.1}
                />
              </mesh>
              {w.w > 0.9 && (
                <mesh position={[0, cy, 0.009]}>
                  <boxGeometry args={[0.035, w.h - 0.04, 0.008]} />
                  <meshStandardMaterial color={palette.trim} />
                </mesh>
              )}
              <mesh position={[0, w.sill - 0.02, 0.06]} receiveShadow>
                <boxGeometry args={[w.w + 0.16, 0.04, 0.14]} />
                <meshStandardMaterial color={palette.trim} roughness={0.6} />
              </mesh>
            </group>
          </group>
        )
      })}
    </>
  )
}

/**
 * Güneş panelleri: ön (güneye bakan) eğimde iki sıra, beşer panel. Eğimin üstünde, yüzeye paralel;
 * yerel Y yüzeyin dış normali (rotation-x = eğim açısı).
 */
function SolarArray({ width, depth }: { width: number; depth: number }) {
  const ridgeHalf = width / 2 - depth / 2
  const cols = 5
  const panelW = 1.05
  const panelL = 1.65
  const gap = 0.06
  const rows = [1.35, 1.35 + panelL + gap]
  const startX = -((cols * panelW + (cols - 1) * gap) / 2) + panelW / 2
  return (
    <group position={[0, ROOF_BASE, depth / 2]} rotation-x={PITCH}>
      {rows.flatMap((s) =>
        Array.from({ length: cols }, (_, i) => {
          const x = startX + i * (panelW + gap)
          if (Math.abs(x) + panelW / 2 > ridgeHalf + 1.2) return null
          return (
            <group key={`${s}-${i}`} position={[x, 0.06, -s]}>
              <mesh castShadow>
                <boxGeometry args={[panelW, 0.04, panelL]} />
                <meshStandardMaterial color="#c7cbd1" metalness={0.8} roughness={0.35} />
              </mesh>
              <mesh position={[0, 0.021, 0]}>
                <boxGeometry args={[panelW - 0.05, 0.004, panelL - 0.05]} />
                <meshStandardMaterial color="#1a2742" metalness={0.5} roughness={0.18} />
              </mesh>
            </group>
          )
        }),
      )}
    </group>
  )
}
