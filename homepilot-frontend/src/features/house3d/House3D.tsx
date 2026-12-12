import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Html, OrbitControls } from '@react-three/drei'
import gsap from 'gsap'
import * as THREE from 'three'
import type { Device, Room } from '../../api/types'
import { hvacStatus } from '../devices/hvac'
import { HOUSE, placeDevices, placeRooms, type Placement, type PlacedRoom } from './layout'
import { describeQuick } from './quickAction'

/** Sahnenin renkleri: arayüzün grafit yönü, tek vurgu amber lamba ışığı. */
const PALETTE = {
  light: {
    floor: '#e9e9ec',
    floorLit: '#f3e6cc',
    wall: '#fbfbfb',
    wallTop: '#d4d4d8',
    wood: '#a8a29e',
    ground: '#d8d8dc',
  },
  dark: {
    floor: '#2a2a2e',
    floorLit: '#3a3226',
    wall: '#3a3a40',
    wallTop: '#55555c',
    wood: '#57534e',
    ground: '#1d1d20',
  },
} as const
type Palette = (typeof PALETTE)[keyof typeof PALETTE]

const LAMP = '#f59e0b'
const HEAT = '#f97316'
const COOL = '#38bdf8'
const TALL = 2.4
const LOW = 0.9
const T = 0.1

export interface House3DProps {
  rooms: Room[]
  theme: 'light' | 'dark'
  /** 0 gece, 1 gündüz (simülasyon saatinden) */
  daylight: number
  reducedMotion: boolean
  onDeviceClick: (device: Device) => void
}

export default function House3D({ rooms, theme, daylight, reducedMotion, onDeviceClick }: House3DProps) {
  const overlay = useRef<HTMLDivElement>(null)
  const palette = PALETTE[theme]
  const placed = useMemo(() => placeRooms(rooms), [rooms])

  return (
    <div className="relative h-full w-full">
      <Canvas
        shadows="percentage"
        dpr={[1, 2]}
        camera={{ position: [9, 9.5, 11], fov: 38 }}
        gl={{ antialias: true }}
      >
        <Lights daylight={daylight} />
        <Intro skip={reducedMotion} />
        {/* Evin oturduğu taban */}
        <mesh position={[0, -0.12, 0]} receiveShadow>
          <boxGeometry args={[HOUSE.w + 0.8, 0.12, HOUSE.d + 0.8]} />
          <meshStandardMaterial color={palette.ground} roughness={1} />
        </mesh>
        {placed.map((p) => (
          <RoomShell
            key={p.room.id}
            placed={p}
            palette={palette}
            overlay={overlay}
            reducedMotion={reducedMotion}
          />
        ))}
        <OuterWalls palette={palette} hasDoor={rooms.some((r) => r.name === 'Koridor')} />
        {placed.map((p) => (
          <RoomDevices
            key={p.room.id}
            placed={p}
            palette={palette}
            overlay={overlay}
            reducedMotion={reducedMotion}
            onDeviceClick={onDeviceClick}
          />
        ))}
        <OrbitControls
          makeDefault
          target={[0, 0, 0.3]}
          minDistance={7}
          maxDistance={26}
          maxPolarAngle={Math.PI / 2.25}
          enablePan={false}
          dampingFactor={0.08}
        />
      </Canvas>
      {/* drei Html etiketleri bu katmana çizilir (React 19 ile aynı anda açılan Canvas'ta boş kalmasınlar diye) */}
      <div ref={overlay} className="pointer-events-none absolute inset-0 overflow-hidden" />
    </div>
  )
}

function Lights({ daylight }: { daylight: number }) {
  const d = daylight
  return (
    <>
      <hemisphereLight args={['#ffffff', '#b7b2a8', 0.25 + 0.95 * d]} />
      <directionalLight
        position={[6, 12, 8]}
        intensity={0.15 + 2.1 * d}
        color={d > 0.5 ? '#fff6e8' : '#9fb3d9'}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
        shadow-bias={-0.0005}
      />
    </>
  )
}

/** Açılışta kamera evin üstünden süzülerek yerine iner (hareket azaltma açıksa doğrudan yerinde). */
function Intro({ skip }: { skip: boolean }) {
  const camera = useThree((s) => s.camera)
  useEffect(() => {
    if (skip) return
    const to = camera.position.clone()
    camera.position.set(2, 22, 20)
    const tween = gsap.to(camera.position, { x: to.x, y: to.y, z: to.z, duration: 1.8, ease: 'power3.out' })
    return () => {
      tween.kill()
      camera.position.copy(to)
    }
  }, [camera, skip])
  return null
}

function Wall({
  from,
  to,
  height,
  palette,
}: {
  from: [number, number]
  to: [number, number]
  height: number
  palette: Palette
}) {
  const dx = to[0] - from[0]
  const dz = to[1] - from[1]
  const length = Math.hypot(dx, dz)
  if (length < 0.01) return null
  return (
    <group position={[(from[0] + to[0]) / 2, 0, (from[1] + to[1]) / 2]} rotation-y={-Math.atan2(dz, dx)}>
      <mesh position={[0, height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[length + T, height, T]} />
        <meshStandardMaterial color={palette.wall} roughness={0.9} />
      </mesh>
      <mesh position={[0, height + 0.005, 0]}>
        <boxGeometry args={[length + T, 0.01, T]} />
        <meshStandardMaterial color={palette.wallTop} />
      </mesh>
    </group>
  )
}

const hx = (x: number) => x - HOUSE.w / 2
const hz = (z: number) => z - HOUSE.d / 2

/** Ön ve sağ dış duvarlar; koridor varsa ön duvarda giriş kapısı boşluğu. */
function OuterWalls({ palette, hasDoor }: { palette: Palette; hasDoor: boolean }) {
  return (
    <>
      {hasDoor ? (
        <>
          <Wall from={[hx(0), hz(8)]} to={[hx(6), hz(8)]} height={LOW} palette={palette} />
          <Wall from={[hx(7.5), hz(8)]} to={[hx(11), hz(8)]} height={LOW} palette={palette} />
        </>
      ) : (
        <Wall from={[hx(0), hz(8)]} to={[hx(11), hz(8)]} height={LOW} palette={palette} />
      )}
      <Wall from={[hx(11), hz(0)]} to={[hx(11), hz(8)]} height={LOW} palette={palette} />
    </>
  )
}

function roomTemp(room: Room) {
  return room.sensors.find((s) => s.type === 'TEMPERATURE')?.value
}

/** Zemin, arka ve sol duvar (dış duvarsa yüksek), hareket halkası ve oda etiketi. */
function RoomShell({
  placed,
  palette,
  overlay,
  reducedMotion,
}: {
  placed: PlacedRoom
  palette: Palette
  overlay: RefObject<HTMLDivElement | null>
  reducedMotion: boolean
}) {
  const { room, rect, center } = placed
  const [cx, cz] = center
  const x0 = cx - rect.w / 2
  const z0 = cz - rect.d / 2
  const outside = rect.z < 0
  const lit = room.devices.some((d) => d.type === 'LIGHT' && d.state.on)
  const motion = room.sensors.some((s) => s.type === 'MOTION' && s.value > 0)
  const temp = roomTemp(room)

  return (
    <group>
      <mesh position={[cx, -0.03, cz]} receiveShadow>
        <boxGeometry args={[rect.w, 0.06, rect.d]} />
        <meshStandardMaterial color={lit ? palette.floorLit : palette.floor} roughness={0.85} />
      </mesh>
      <Wall
        from={[x0, z0]}
        to={[x0 + rect.w, z0]}
        height={!outside && rect.z === 0 ? TALL : LOW}
        palette={palette}
      />
      <Wall
        from={[x0, z0]}
        to={[x0, z0 + rect.d]}
        height={!outside && rect.x === 0 ? TALL : LOW}
        palette={palette}
      />
      {outside && (
        <>
          <Wall from={[x0 + rect.w, z0]} to={[x0 + rect.w, z0 + rect.d]} height={LOW} palette={palette} />
          <Wall from={[x0, z0 + rect.d]} to={[x0 + rect.w, z0 + rect.d]} height={LOW} palette={palette} />
        </>
      )}
      {motion && (
        <MotionRing
          position={[cx, 0.01, cz]}
          radius={Math.min(rect.w, rect.d) * 0.32}
          animate={!reducedMotion}
        />
      )}
      <Html
        position={[cx, 0.05, cz + 0.3]}
        center
        portal={overlay as RefObject<HTMLElement>}
        zIndexRange={[10, 0]}
      >
        <div className="flex items-center gap-1.5 whitespace-nowrap rounded-full border border-neutral-900/10 bg-white/85 px-2.5 py-1 text-[11px] font-medium text-neutral-700 shadow-sm backdrop-blur-sm select-none">
          {motion && <span className="size-1.5 rounded-full bg-sky-500" aria-hidden />}
          {room.name}
          {temp !== undefined && (
            <span className="font-mono text-neutral-500 tabular-nums">{temp.toFixed(1)}°</span>
          )}
        </div>
      </Html>
    </group>
  )
}

/** Hareket algılanan odada zeminde genişleyip sönen halka. */
function MotionRing({
  position,
  radius,
  animate,
}: {
  position: [number, number, number]
  radius: number
  animate: boolean
}) {
  const ref = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    if (!ref.current || !animate) return
    const t = (clock.elapsedTime % 2) / 2
    ref.current.scale.setScalar(0.4 + t * 0.8)
    ;(ref.current.material as THREE.MeshBasicMaterial).opacity = 0.45 * (1 - t)
  })
  return (
    <mesh ref={ref} position={position} rotation-x={-Math.PI / 2}>
      <ringGeometry args={[radius * 0.85, radius, 48]} />
      <meshBasicMaterial color="#0ea5e9" transparent opacity={0.3} depthWrite={false} />
    </mesh>
  )
}

function RoomDevices({
  placed,
  palette,
  overlay,
  reducedMotion,
  onDeviceClick,
}: {
  placed: PlacedRoom
  palette: Palette
  overlay: RefObject<HTMLDivElement | null>
  reducedMotion: boolean
  onDeviceClick: (device: Device) => void
}) {
  const places = useMemo(() => placeDevices(placed), [placed])
  const temp = roomTemp(placed.room)
  return (
    <>
      {placed.room.devices.map((device) => {
        const place = places.get(device.id)
        if (!place) return null
        return (
          <Pickable key={device.id} device={device} place={place} overlay={overlay} onClick={onDeviceClick}>
            <DeviceModel device={device} roomTemp={temp} palette={palette} animate={!reducedMotion} />
          </Pickable>
        )
      })}
    </>
  )
}

const TOOLTIP_Y: Record<Device['type'], number> = {
  LIGHT: 1.9,
  THERMOSTAT: 0.5,
  CURTAIN: 2.3,
  PLUG: 1.3,
  LOCK: 1.3,
}

/** Tıklanabilir cihaz: imleç üstündeyken hafifçe büyür ve adını, durumunu, ipucunu gösterir. */
function Pickable({
  device,
  place,
  overlay,
  onClick,
  children,
}: {
  device: Device
  place: Placement
  overlay: RefObject<HTMLDivElement | null>
  onClick: (device: Device) => void
  children: ReactNode
}) {
  const [hovered, setHovered] = useState(false)
  const group = useRef<THREE.Group>(null)

  useEffect(() => {
    document.body.style.cursor = hovered ? 'pointer' : ''
    return () => {
      document.body.style.cursor = ''
    }
  }, [hovered])

  useFrame((_, delta) => {
    if (!group.current) return
    const target = hovered ? 1.06 : 1
    group.current.scale.setScalar(THREE.MathUtils.damp(group.current.scale.x, target, 14, delta))
  })

  const { status, hint } = describeQuick(device)

  return (
    <group position={place.position} rotation-y={place.rotationY}>
      <group
        ref={group}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation()
          if (e.delta > 4) return // sürükleyerek döndürmeyi tıklama sayma
          onClick(device)
        }}
        onPointerOver={(e) => {
          e.stopPropagation()
          setHovered(true)
        }}
        onPointerOut={() => setHovered(false)}
      >
        {children}
      </group>
      {hovered && (
        <Html
          position={[0, TOOLTIP_Y[device.type], 0]}
          center
          portal={overlay as RefObject<HTMLElement>}
          zIndexRange={[20, 11]}
        >
          <div className="w-max max-w-56 -translate-y-3 rounded-lg border border-neutral-900/10 bg-white px-3 py-2 text-xs shadow-[0_8px_24px_rgba(0,0,0,0.14)] select-none">
            <p className="font-medium text-neutral-900">{device.name}</p>
            <p className="text-neutral-600 tabular-nums">{status}</p>
            <p className="mt-1 text-neutral-500">{hint}</p>
          </div>
        </Html>
      )}
    </group>
  )
}

function DeviceModel({
  device,
  roomTemp,
  palette,
  animate,
}: {
  device: Device
  roomTemp?: number
  palette: Palette
  animate: boolean
}) {
  switch (device.type) {
    case 'LIGHT':
      return <FloorLamp on={device.state.on} brightness={device.state.brightness} palette={palette} />
    case 'THERMOSTAT': {
      const status =
        device.state.mode === 'OFF'
          ? null
          : roomTemp === undefined
            ? 'Beklemede'
            : hvacStatus(roomTemp, device.state.mode, device.state.targetTemp)
      return <AirConditioner status={status} animate={animate} />
    }
    case 'CURTAIN':
      return <CurtainWindow position={device.state.position} />
    case 'PLUG':
      return /tv|televizyon/i.test(device.name) ? (
        <Television on={device.state.on} palette={palette} />
      ) : /kahve/i.test(device.name) ? (
        <CoffeeMachine on={device.state.on} palette={palette} animate={animate} />
      ) : (
        <PlugBox on={device.state.on} />
      )
    case 'LOCK':
      return <Door locked={device.state.locked} palette={palette} />
  }
}

/** Ayaklı lamba: açıkken abajur amber parlar ve odaya parlaklığıyla orantılı sıcak ışık verir. */
function FloorLamp({ on, brightness, palette }: { on: boolean; brightness: number; palette: Palette }) {
  const light = useRef<THREE.PointLight>(null)
  const shade = useRef<THREE.MeshStandardMaterial>(null)
  const target = on ? 0.25 + (brightness / 100) * 0.75 : 0
  useFrame((_, delta) => {
    if (light.current)
      light.current.intensity = THREE.MathUtils.damp(light.current.intensity, target * 9, 8, delta)
    if (shade.current)
      shade.current.emissiveIntensity = THREE.MathUtils.damp(
        shade.current.emissiveIntensity,
        target * 2.2,
        8,
        delta,
      )
  })
  return (
    <group>
      <mesh position={[0, 0.02, 0]} castShadow>
        <cylinderGeometry args={[0.22, 0.25, 0.04, 24]} />
        <meshStandardMaterial color="#3f3f46" metalness={0.4} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.75, 0]} castShadow>
        <cylinderGeometry args={[0.02, 0.02, 1.5, 8]} />
        <meshStandardMaterial color="#3f3f46" metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[0, 1.58, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.3, 0.34, 28, 1, true]} />
        <meshStandardMaterial
          ref={shade}
          color={on ? '#fde7b0' : palette.wall}
          emissive={LAMP}
          emissiveIntensity={0}
          side={THREE.DoubleSide}
        />
      </mesh>
      <pointLight
        ref={light}
        position={[0, 1.45, 0]}
        color="#ffc56b"
        intensity={0}
        distance={7}
        decay={1.6}
      />
    </group>
  )
}

/** Duvar tipi klima: çalışırken ışık şeridi turuncu (ısıtma) ya da mavi (soğutma) yanar, hava akışı görünür. */
function AirConditioner({ status, animate }: { status: string | null; animate: boolean }) {
  const active = status === 'Isıtıyor' || status === 'Soğutuyor'
  const color = status === 'Isıtıyor' ? HEAT : status === 'Soğutuyor' ? COOL : '#a1a1aa'
  return (
    <group>
      <mesh castShadow>
        <boxGeometry args={[0.95, 0.3, 0.22]} />
        <meshStandardMaterial color="#f4f4f5" roughness={0.4} />
      </mesh>
      <mesh position={[0, -0.1, 0.112]}>
        <boxGeometry args={[0.7, 0.025, 0.005]} />
        <meshStandardMaterial
          color={status ? color : '#52525b'}
          emissive={status ? color : '#000000'}
          emissiveIntensity={active ? 2.4 : status ? 0.4 : 0}
        />
      </mesh>
      {active && <Airflow color={color} animate={animate} />}
    </group>
  )
}

const FLOW = Array.from({ length: 10 }, (_, i) => ({ x: (i % 5) * 0.16 - 0.32, offset: i * 0.37 }))

function Airflow({ color, animate }: { color: string; animate: boolean }) {
  const refs = useRef<(THREE.Mesh | null)[]>([])
  useFrame(({ clock }) => {
    if (!animate) return
    FLOW.forEach((p, i) => {
      const m = refs.current[i]
      if (!m) return
      const t = (clock.elapsedTime * 0.55 + p.offset) % 1
      m.position.set(p.x, -0.2 - t * 0.9, 0.18 + t * 0.6)
      ;(m.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - t)
    })
  })
  return (
    <>
      {FLOW.map((p, i) => (
        <mesh key={i} ref={(m) => void (refs.current[i] = m)} position={[p.x, -0.4, 0.3]}>
          <sphereGeometry args={[0.035, 8, 8]} />
          <meshBasicMaterial color={color} transparent opacity={0.4} depthWrite={false} />
        </mesh>
      ))}
    </>
  )
}

/** Pencere ve perde: konum 100 tamamen açık, 0 kapalı; iki kanat yanlara toplanır. */
function CurtainWindow({ position }: { position: number }) {
  const left = useRef<THREE.Mesh>(null)
  const right = useRef<THREE.Mesh>(null)
  const W = 1.8
  const closed = 1 - position / 100
  useFrame((_, delta) => {
    for (const [m, side] of [
      [left.current, -1],
      [right.current, 1],
    ] as const) {
      if (!m) continue
      const w = THREE.MathUtils.damp(m.scale.x, Math.max(0.12, closed), 6, delta)
      m.scale.x = w
      m.position.x = side * (W / 2 - (w * W) / 4)
    }
  })
  return (
    <group>
      <mesh position={[0, 1.4, 0]}>
        <boxGeometry args={[W, 1.2, 0.02]} />
        <meshStandardMaterial
          color="#bfdbfe"
          emissive="#93c5fd"
          emissiveIntensity={0.25}
          roughness={0.1}
          metalness={0.1}
        />
      </mesh>
      <mesh position={[0, 2.06, 0.04]}>
        <boxGeometry args={[W + 0.3, 0.04, 0.04]} />
        <meshStandardMaterial color="#71717a" metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh ref={left} position={[-W / 4, 1.25, 0.07]} castShadow>
        <boxGeometry args={[W / 2, 1.6, 0.04]} />
        <meshStandardMaterial color="#d6cfc4" roughness={1} />
      </mesh>
      <mesh ref={right} position={[W / 4, 1.25, 0.07]} castShadow>
        <boxGeometry args={[W / 2, 1.6, 0.04]} />
        <meshStandardMaterial color="#d6cfc4" roughness={1} />
      </mesh>
    </group>
  )
}

function Television({ on, palette }: { on: boolean; palette: Palette }) {
  return (
    <group>
      <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.6, 0.44, 0.4]} />
        <meshStandardMaterial color={palette.wood} roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.85, 0]} castShadow>
        <boxGeometry args={[1.3, 0.76, 0.05]} />
        <meshStandardMaterial color="#18181b" roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.85, 0.027]}>
        <planeGeometry args={[1.22, 0.68]} />
        <meshStandardMaterial
          color={on ? '#60a5fa' : '#09090b'}
          emissive={on ? '#3b82f6' : '#000000'}
          emissiveIntensity={on ? 1.6 : 0}
        />
      </mesh>
      {on && (
        <pointLight position={[0, 0.85, 0.4]} color="#93c5fd" intensity={2.5} distance={3.5} decay={2} />
      )}
    </group>
  )
}

function CoffeeMachine({ on, palette, animate }: { on: boolean; palette: Palette; animate: boolean }) {
  return (
    <group>
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.4, 0.9, 0.6]} />
        <meshStandardMaterial color={palette.wood} roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.1, 0]} castShadow>
        <boxGeometry args={[0.32, 0.4, 0.3]} />
        <meshStandardMaterial color="#27272a" metalness={0.5} roughness={0.35} />
      </mesh>
      <mesh position={[0.08, 1.2, 0.152]}>
        <circleGeometry args={[0.025, 16]} />
        <meshStandardMaterial
          color={on ? LAMP : '#3f3f46'}
          emissive={on ? LAMP : '#000000'}
          emissiveIntensity={on ? 3 : 0}
        />
      </mesh>
      {on && <Steam animate={animate} />}
    </group>
  )
}

function Steam({ animate }: { animate: boolean }) {
  const refs = useRef<(THREE.Mesh | null)[]>([])
  useFrame(({ clock }) => {
    if (!animate) return
    refs.current.forEach((m, i) => {
      if (!m) return
      const t = (clock.elapsedTime * 0.4 + i / 4) % 1
      m.position.set(Math.sin(t * 6 + i) * 0.04, 1.35 + t * 0.6, 0)
      m.scale.setScalar(0.6 + t)
      ;(m.material as THREE.MeshBasicMaterial).opacity = 0.35 * (1 - t)
    })
  })
  return (
    <>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} ref={(m) => void (refs.current[i] = m)} position={[0, 1.4 + i * 0.12, 0]}>
          <sphereGeometry args={[0.05, 10, 10]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.3} depthWrite={false} />
        </mesh>
      ))}
    </>
  )
}

function PlugBox({ on }: { on: boolean }) {
  return (
    <group>
      <mesh position={[0, 0.2, 0]} castShadow>
        <boxGeometry args={[0.4, 0.4, 0.4]} />
        <meshStandardMaterial color="#e4e4e7" />
      </mesh>
      <mesh position={[0, 0.3, 0.202]}>
        <circleGeometry args={[0.03, 16]} />
        <meshStandardMaterial
          color={on ? LAMP : '#52525b'}
          emissive={on ? LAMP : '#000000'}
          emissiveIntensity={on ? 3 : 0}
        />
      </mesh>
    </group>
  )
}

/** Giriş kapısı: kilit açılınca menteşesinden içeri döner; tokmaktaki ışık kırmızı (kilitli) ya da yeşil. */
function Door({ locked, palette }: { locked: boolean; palette: Palette }) {
  const leaf = useRef<THREE.Group>(null)
  const W = 1.3
  useFrame((_, delta) => {
    if (leaf.current)
      leaf.current.rotation.y = THREE.MathUtils.damp(leaf.current.rotation.y, locked ? 0 : 1.15, 6, delta)
  })
  const color = locked ? '#ef4444' : '#22c55e'
  return (
    <group position={[-W / 2, 0, 0]}>
      <group ref={leaf}>
        <mesh position={[W / 2, 0.55, 0]} castShadow>
          <boxGeometry args={[W, 1.1, 0.06]} />
          <meshStandardMaterial color={palette.wood} roughness={0.7} />
        </mesh>
        <mesh position={[W - 0.15, 0.55, 0.04]}>
          <sphereGeometry args={[0.04, 16, 16]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={2} />
        </mesh>
      </group>
    </group>
  )
}
