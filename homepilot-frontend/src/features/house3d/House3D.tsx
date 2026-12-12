import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { CameraControls, CameraControlsImpl, Html, PerformanceMonitor } from '@react-three/drei'
import { Bloom, EffectComposer, N8AO, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import * as THREE from 'three'
import type { Device, Room } from '../../api/types'
import { daylightAt, skyAt } from './daylight'
import { DeviceModel } from './DeviceModels'
import { Furniture } from './Furniture'
import { FURNITURE, type FurniturePalette } from './furniturePalette'
import { devicePowerW, heatColor, type ViewMode } from './insights'
import { HOUSE, placeDevices, placeRooms, type Placement, type PlacedRoom } from './layout'
import { describeQuick } from './quickAction'
import { floorKindOf, tileTexture, woodTexture } from './textures'

/** Sahnenin renkleri: arayüzün grafit yönü, tek vurgu amber lamba ışığı. */
const PALETTE = {
  light: {
    floorTint: '#ffffff',
    floorLitTint: '#fff1d6',
    floorPlain: '#e9e9ec',
    wall: '#fbfbfb',
    wallTop: '#d4d4d8',
    wood: '#a8a29e',
    ground: '#d8d8dc',
  },
  dark: {
    floorTint: '#6b6b72',
    floorLitTint: '#8a7558',
    floorPlain: '#2a2a2e',
    wall: '#3a3a40',
    wallTop: '#55555c',
    wood: '#57534e',
    ground: '#1d1d20',
  },
} as const
type Palette = (typeof PALETTE)[keyof typeof PALETTE]

const AMBER = '#f59e0b'
const TALL = 2.4
const LOW = 0.9
const T = 0.1
const nf = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 })

export interface House3DProps {
  rooms: Room[]
  theme: 'light' | 'dark'
  simTime: string | undefined
  reducedMotion: boolean
  mode: ViewMode
  selectedRoomId: number | null
  onSelectRoom: (roomId: number | null) => void
  onDeviceClick: (device: Device) => void
}

export default function House3D(props: House3DProps) {
  const { rooms, theme, simTime, reducedMotion, mode, selectedRoomId, onSelectRoom, onDeviceClick } = props
  const overlay = useRef<HTMLDivElement>(null)
  const [effects, setEffects] = useState(true)
  const palette = PALETTE[theme]
  const furniture = FURNITURE[theme]
  const placed = useMemo(() => placeRooms(rooms), [rooms])
  const selected = placed.find((p) => p.room.id === selectedRoomId)
  const night = daylightAt(simTime) < 0.35

  return (
    <div className="relative h-full w-full">
      <Canvas
        frameloop="demand"
        shadows="percentage"
        dpr={[1, 2]}
        camera={{ position: [9, 9.5, 11], fov: 38 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        {/* yavaş cihazda efektler kapanır */}
        <PerformanceMonitor onDecline={() => setEffects(false)} />
        <SkyLights simTime={simTime} />
        <CameraRig focus={selected?.center ?? null} skipIntro={reducedMotion} />
        <mesh position={[0, -0.12, 0]} receiveShadow>
          <boxGeometry args={[HOUSE.w + 0.8, 0.12, HOUSE.d + 0.8]} />
          <meshStandardMaterial color={palette.ground} roughness={1} />
        </mesh>
        <Floors placed={placed} palette={palette} mode={mode} selectedId={selectedRoomId} />
        {placed.map((p) => (
          <RoomShell
            key={p.room.id}
            placed={p}
            palette={palette}
            furniture={furniture}
            overlay={overlay}
            mode={mode}
            dimmed={selected !== undefined && selected !== p}
            reducedMotion={reducedMotion}
            onSelect={() => onSelectRoom(p.room.id === selectedRoomId ? null : p.room.id)}
          />
        ))}
        <OuterWalls palette={palette} hasDoor={rooms.some((r) => r.name === 'Koridor')} />
        {placed.map((p) => (
          <RoomDevices
            key={p.room.id}
            placed={p}
            palette={palette}
            overlay={overlay}
            mode={mode}
            reducedMotion={reducedMotion}
            onDeviceClick={onDeviceClick}
          />
        ))}
        {effects && (
          <EffectComposer multisampling={4}>
            <N8AO halfRes quality="medium" aoRadius={0.9} intensity={1.8} distanceFalloff={0.8} />
            <Bloom
              mipmapBlur
              luminanceThreshold={1}
              luminanceSmoothing={0.15}
              intensity={night ? 1.3 : 0.45}
            />
            <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
          </EffectComposer>
        )}
      </Canvas>
      {/* drei Html etiketleri bu katmana çizilir (React 19 ile aynı anda açılan Canvas'ta boş kalmasınlar diye) */}
      <div ref={overlay} className="pointer-events-none absolute inset-0 overflow-hidden" />
    </div>
  )
}

/** Güneş simülasyon saatine göre doğudan batıya geçer; gece soğuk ay ışığı. */
function SkyLights({ simTime }: { simTime: string | undefined }) {
  const sky = skyAt(simTime)
  const day = daylightAt(simTime)
  return (
    <>
      <hemisphereLight args={[day > 0.3 ? '#ffffff' : '#c7d2ea', '#8f8a80', 0.5 + 0.7 * day]} />
      <directionalLight
        position={sky.position}
        intensity={sky.intensity}
        color={sky.color}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-radius={4}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
        shadow-camera-far={40}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
    </>
  )
}

const { ACTION } = CameraControlsImpl

/**
 * Kamera: açılışta evin üstünden süzülerek iner, bir oda seçilince o odaya yaklaşır, seçim kalkınca
 * bütün evi gösterir. Dar ekranda (dikey) bütün ev sığsın diye daha uzaktan bakar.
 */
function CameraRig({ focus, skipIntro }: { focus: [number, number] | null; skipIntro: boolean }) {
  const ref = useRef<CameraControlsImpl>(null)
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height))
  const far = aspect < 0.9 ? 1.75 : aspect < 1.4 ? 1.35 : 1
  const intro = useRef(!skipIntro)
  const fx = focus?.[0]
  const fz = focus?.[1]

  useEffect(() => {
    const c = ref.current
    if (!c) return
    const animate = !skipIntro
    if (fx !== undefined && fz !== undefined) {
      // Sağda oda paneli açık: hedef sağa kayar ki oda panelin solunda kalsın.
      const shift = 1.3 * far
      void c.setLookAt(fx + shift + 3.6 * far, 6.2 * far, fz + 5.8 * far, fx + shift, 0.2, fz, animate)
      return
    }
    if (intro.current) {
      intro.current = false
      void c.setLookAt(2, 22, 20, 0, 0, 0.3, false)
    }
    void c.setLookAt(9 * far, 9.5 * far, 11 * far, 0, 0, 0.3, animate)
  }, [fx, fz, far, skipIntro])

  return (
    <CameraControls
      ref={ref}
      makeDefault
      minDistance={3.5}
      maxDistance={32}
      maxPolarAngle={Math.PI / 2.2}
      smoothTime={0.6}
      dollyToCursor={false}
      mouseButtons={{ left: ACTION.ROTATE, middle: ACTION.DOLLY, right: ACTION.NONE, wheel: ACTION.DOLLY }}
      touches={{ one: ACTION.TOUCH_ROTATE, two: ACTION.TOUCH_DOLLY, three: ACTION.NONE }}
    />
  )
}

/** İmleç: üstünde durulan tıklanabilir şey sayısı sıfırdan büyükse el işareti. */
let hoverCount = 0
function hoverChange(delta: 1 | -1) {
  hoverCount = Math.max(0, hoverCount + delta)
  document.body.style.cursor = hoverCount > 0 ? 'pointer' : ''
}
function useHoverCursor(hovered: boolean) {
  useEffect(() => {
    if (!hovered) return
    hoverChange(1)
    return () => hoverChange(-1)
  }, [hovered])
}

function roomTemp(room: Room) {
  return room.sensors.find((s) => s.type === 'TEMPERATURE')?.value
}

/** Zeminler: parke ya da fayans; sıcaklık haritasında odanın sıcaklığına göre maviden turuncuya. */
function Floors({
  placed,
  palette,
  mode,
  selectedId,
}: {
  placed: PlacedRoom[]
  palette: Palette
  mode: ViewMode
  selectedId: number | null
}) {
  const base = useMemo(() => ({ wood: woodTexture(), tile: tileTexture() }), [])
  useEffect(() => () => Object.values(base).forEach((t) => t.dispose()), [base])

  return (
    <>
      {placed.map(({ room, rect, center }) => {
        const kind = floorKindOf(room.name)
        const temp = roomTemp(room)
        const lit = room.devices.some((d) => d.type === 'LIGHT' && d.state.on)
        const heat = mode === 'heat'
        const color = heat
          ? temp !== undefined
            ? heatColor(temp)
            : palette.floorPlain
          : lit
            ? palette.floorLitTint
            : palette.floorTint
        return (
          <group key={room.id}>
            <FloorSlab
              texture={heat ? null : base[kind]}
              repeat={kind === 'wood' ? [rect.w / 2.2, rect.d / 2.2] : [rect.w / 1.6, rect.d / 1.6]}
              size={[rect.w, rect.d]}
              position={center}
              color={color}
            />
            {room.id === selectedId && <SelectionOutline size={[rect.w, rect.d]} center={center} />}
          </group>
        )
      })}
    </>
  )
}

function FloorSlab({
  texture,
  repeat,
  size,
  position,
  color,
}: {
  texture: THREE.Texture | null
  repeat: [number, number]
  size: [number, number]
  position: [number, number]
  color: string
}) {
  // Her oda dokunun kendi kopyasını kullanır: tekrar sayısı oda boyutuna göre.
  const map = useMemo(() => {
    if (!texture) return null
    const t = texture.clone()
    t.repeat.set(repeat[0], repeat[1])
    t.needsUpdate = true
    return t
  }, [texture, repeat[0], repeat[1]]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => map?.dispose(), [map])
  return (
    <mesh position={[position[0], -0.03, position[1]]} receiveShadow>
      <boxGeometry args={[size[0], 0.06, size[1]]} />
      <meshStandardMaterial key={map ? 'map' : 'plain'} map={map} color={color} roughness={map ? 0.7 : 0.9} />
    </mesh>
  )
}

/** Seçili odanın zemin kenarında ince amber çizgi. */
function SelectionOutline({ size, center }: { size: [number, number]; center: [number, number] }) {
  const [w, d] = size
  const [cx, cz] = center
  const bars: [number, number, number, number][] = [
    [cx, cz - d / 2 + 0.04, w - 0.1, 0.05],
    [cx, cz + d / 2 - 0.04, w - 0.1, 0.05],
    [cx - w / 2 + 0.04, cz, 0.05, d - 0.1],
    [cx + w / 2 - 0.04, cz, 0.05, d - 0.1],
  ]
  return (
    <>
      {bars.map(([x, z, bw, bd], i) => (
        <mesh key={i} position={[x, 0.012, z]}>
          <boxGeometry args={[bw, 0.01, bd]} />
          <meshBasicMaterial color={[2.2, 1.4, 0.2]} toneMapped={false} />
        </mesh>
      ))}
    </>
  )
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

/** Odanın duvarları, eşyaları, hareket halkası ve etiketi; odaya tıklamak onu seçer. */
function RoomShell({
  placed,
  palette,
  furniture,
  overlay,
  mode,
  dimmed,
  reducedMotion,
  onSelect,
}: {
  placed: PlacedRoom
  palette: Palette
  furniture: FurniturePalette
  overlay: RefObject<HTMLDivElement | null>
  mode: ViewMode
  dimmed: boolean
  reducedMotion: boolean
  onSelect: () => void
}) {
  const { room, rect, center } = placed
  const [cx, cz] = center
  const x0 = cx - rect.w / 2
  const z0 = cz - rect.d / 2
  const outside = rect.z < 0
  const motion = room.sensors.some((s) => s.type === 'MOTION' && s.value > 0)
  const temp = roomTemp(room)
  const watts = room.devices.reduce((sum, d) => sum + devicePowerW(d, temp), 0)
  const [hovered, setHovered] = useState(false)
  useHoverCursor(hovered)

  return (
    <group>
      {/* zemin ve eşyalar için tıklama alanı: zeminin hemen üstünde görünmez bir düzlem */}
      <mesh
        position={[cx, 0.02, cz]}
        rotation-x={-Math.PI / 2}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation()
          if (e.delta <= 4) onSelect()
        }}
        onPointerOver={(e) => {
          e.stopPropagation()
          setHovered(true)
        }}
        onPointerOut={() => setHovered(false)}
      >
        <planeGeometry args={[rect.w, rect.d]} />
        <meshBasicMaterial transparent opacity={hovered ? 0.06 : 0} color={AMBER} depthWrite={false} />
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
      <Furniture name={room.name} x0={x0} z0={z0} w={rect.w} d={rect.d} p={furniture} />
      {motion && (
        <MotionRing
          position={[cx, 0.015, cz]}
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
        <div
          className={`flex items-center gap-1.5 rounded-full border border-neutral-900/10 bg-white/85 px-2.5 py-1 text-[11px] font-medium whitespace-nowrap text-neutral-700 shadow-sm backdrop-blur-sm transition-opacity duration-300 select-none ${dimmed ? 'opacity-40' : ''}`}
        >
          {motion && <span className="size-1.5 rounded-full bg-sky-500" aria-hidden />}
          {room.name}
          {mode === 'energy' ? (
            <span className="font-mono text-lamp-ink tabular-nums">{nf.format(watts)} W</span>
          ) : (
            temp !== undefined && (
              <span className="font-mono text-neutral-500 tabular-nums">{temp.toFixed(1)}°</span>
            )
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
  useFrame(({ clock, invalidate }) => {
    if (!ref.current || !animate) return
    const t = (clock.elapsedTime % 2) / 2
    ref.current.scale.setScalar(0.4 + t * 0.8)
    ;(ref.current.material as THREE.MeshBasicMaterial).opacity = 0.45 * (1 - t)
    invalidate()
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
  mode,
  reducedMotion,
  onDeviceClick,
}: {
  placed: PlacedRoom
  palette: Palette
  overlay: RefObject<HTMLDivElement | null>
  mode: ViewMode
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
          <Pickable
            key={device.id}
            device={device}
            place={place}
            overlay={overlay}
            watts={mode === 'energy' ? devicePowerW(device, temp) : null}
            animate={!reducedMotion}
            onClick={onDeviceClick}
          >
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

const PULSE_Y: Record<Device['type'], number> = {
  LIGHT: 1.2,
  THERMOSTAT: 0,
  CURTAIN: 1.3,
  PLUG: 0.7,
  LOCK: 0.6,
}

/**
 * Tıklanabilir cihaz: imleç üstündeyken hafifçe büyür ve adını, durumunu, ipucunu gösterir. Durumu
 * değişince (kullanıcı, sahne ya da otomasyon) etrafında amber bir dalga yayılır. Enerji modunda
 * harcadığı güç üstünde yazar.
 */
function Pickable({
  device,
  place,
  overlay,
  watts,
  animate,
  onClick,
  children,
}: {
  device: Device
  place: Placement
  overlay: RefObject<HTMLDivElement | null>
  watts: number | null
  animate: boolean
  onClick: (device: Device) => void
  children: ReactNode
}) {
  const [hovered, setHovered] = useState(false)
  const group = useRef<THREE.Group>(null)
  useHoverCursor(hovered)

  useFrame(({ invalidate }, delta) => {
    const g = group.current
    if (!g) return
    const target = hovered ? 1.06 : 1
    const next = THREE.MathUtils.damp(g.scale.x, target, 14, Math.min(delta, 1 / 30))
    g.scale.setScalar(Math.abs(next - target) < 0.001 ? target : next)
    if (g.scale.x !== target) invalidate()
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
      {animate && <ChangePulse version={device.version} y={PULSE_Y[device.type]} />}
      {hovered ? (
        <Html
          position={[0, TOOLTIP_Y[device.type], 0]}
          center
          portal={overlay as RefObject<HTMLElement>}
          zIndexRange={[30, 21]}
        >
          <div className="w-max max-w-56 -translate-y-3 rounded-lg border border-neutral-900/10 bg-white px-3 py-2 text-xs shadow-[0_8px_24px_rgba(0,0,0,0.14)] select-none">
            <p className="font-medium text-neutral-900">{device.name}</p>
            <p className="text-neutral-600 tabular-nums">{status}</p>
            {watts !== null && <p className="text-lamp-ink tabular-nums">{nf.format(watts)} W</p>}
            <p className="mt-1 text-neutral-500">{hint}</p>
          </div>
        </Html>
      ) : (
        watts !== null &&
        watts > 0 && (
          <Html
            position={[0, TOOLTIP_Y[device.type], 0]}
            center
            portal={overlay as RefObject<HTMLElement>}
            zIndexRange={[20, 11]}
          >
            <div className="-translate-y-2 rounded-md bg-neutral-900 px-1.5 py-0.5 whitespace-nowrap font-mono text-[10px] text-white tabular-nums shadow select-none">
              {nf.format(watts)} W
            </div>
          </Html>
        )
      )}
    </group>
  )
}

/** Cihazın sürümü arttığında (durumu değişti) bir saniyelik genişleyen amber küre kabuğu. */
function ChangePulse({ version, y }: { version: number; y: number }) {
  const ref = useRef<THREE.Mesh>(null)
  const first = useRef(version)
  const start = useRef<number | null>(null)
  const invalidate = useThree((s) => s.invalidate)

  useEffect(() => {
    if (version === first.current) return
    // Sahne boştayken saat ilerlemez; dalganın zamanı gerçek saatten ölçülür.
    start.current = performance.now()
    invalidate()
  }, [version, invalidate])

  useFrame(({ invalidate: inv }) => {
    const m = ref.current
    if (!m) return
    if (start.current === null) {
      m.visible = false
      return
    }
    const t = (performance.now() - start.current) / 1100
    if (t >= 1) {
      start.current = null
      m.visible = false
      inv()
      return
    }
    m.visible = true
    m.scale.setScalar(0.3 + t * 1.3)
    ;(m.material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - t) ** 2
    inv()
  })

  return (
    <mesh ref={ref} position={[0, y, 0]} visible={false}>
      <sphereGeometry args={[0.6, 32, 16]} />
      <meshBasicMaterial color={AMBER} transparent opacity={0} depthWrite={false} side={THREE.BackSide} />
    </mesh>
  )
}
