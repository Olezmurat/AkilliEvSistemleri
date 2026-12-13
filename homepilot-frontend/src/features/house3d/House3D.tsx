import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Minus, Plus } from 'lucide-react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { CameraControls, CameraControlsImpl, Html, PerformanceMonitor } from '@react-three/drei'
import { Bloom, EffectComposer, N8AO, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import * as THREE from 'three'
import type { Device, Room } from '../../api/types'
import { daylightAt, skyAt } from './daylight'
import { DeviceModel, FloorLamp } from './DeviceModels'
import { Furniture } from './Furniture'
import { FURNITURE, type FurniturePalette } from './furniturePalette'
import { devicePowerW, heatColor, type ViewMode } from './insights'
import {
  CEILING_Y,
  HALL_RECT,
  HOUSE,
  isOutdoor,
  pillarPoints,
  placeDevices,
  placeRooms,
  insidePose,
  wallOpenings,
  type Opening,
  type Placement,
  type PlacedRoom,
} from './layout'
import { describeQuick } from './quickAction'
import { isMower } from '../devices/appliances'
import { EntryWallContext, NightContext } from './nightContext'
import { Ceiling } from './Roof'
import { initialQuality, lowerQuality, QUALITY, type Quality } from './quality'
import { Exterior, EXTERIOR, InteriorWindows } from './Exterior'
import { RobotVacuum } from './appliances/RobotVacuum'
import { Detector } from './appliances/SmallModels'
import {
  CUTAWAY_DISTANCE,
  LOW,
  pillarHeightFor,
  shellFor,
  wallHeightFor,
  type RoomBounds,
  type Shell,
} from './shell'
import { SurfaceMaterial } from './Surface'
import { floorKindOf, type Surface } from './textures'
import { ambientInvalidate, setAmbientFps } from './ambient'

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
    door: '#f2ece4',
    doorFrame: '#c9b8a3',
    pillar: '#ecebe8',
  },
  dark: {
    floorTint: '#6b6b72',
    floorLitTint: '#8a7558',
    floorPlain: '#2a2a2e',
    wall: '#4f4f57',
    wallTop: '#64646c',
    wood: '#57534e',
    ground: '#1d1d20',
    door: '#6e6458',
    doorFrame: '#5a4e42',
    pillar: '#48484f',
  },
} as const
type Palette = (typeof PALETTE)[keyof typeof PALETTE]

const AMBER = '#f59e0b'
/** Kapı boşluğunun yüksekliği; tam boy duvarda üstüne lento gelir */
const DOOR_H = 2.05
const T = 0.1
const PILLAR = 0.18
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
  const [quality, setQuality] = useState<Quality>(() =>
    initialQuality({
      width: window.innerWidth,
      coarsePointer: window.matchMedia?.('(pointer: coarse)').matches ?? false,
      deviceMemoryGb: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
    }),
  )
  const preset = QUALITY[quality]
  useEffect(() => setAmbientFps(preset.ambientFps), [preset.ambientFps])
  const root = useRef<HTMLDivElement>(null)
  const visible = useOnScreen(root)
  const palette = PALETTE[theme]
  const furniture = FURNITURE[theme]
  const placed = useMemo(() => placeRooms(rooms), [rooms])
  const selected = placed.find((p) => p.room.id === selectedRoomId)
  const night = daylightAt(simTime) < 0.35
  const [close, setClose] = useState(false)
  /** Kapalı eve tıklanınca ya da +/− düğmesiyle: kamera yaklaşır (kesit) ya da evin dışına uzaklaşır */
  const [zoom, setZoom] = useState<{ dir: 'in' | 'out'; n: number }>({ dir: 'in', n: 0 })
  const zoomTo = (dir: 'in' | 'out') => setZoom((z) => ({ dir, n: z.n + 1 }))
  // bahçe seçilince kamera bahçede durup eve bakar: ev kapalı ve çatılı görünür
  const inGarden = selected !== undefined && isOutdoor(selected.room.name)
  const shell: Shell = inGarden
    ? 'outside'
    : shellFor(close ? 0 : Infinity, selected ? selected.room.id : null, mode !== 'normal')
  const inside: RoomBounds | null =
    selected && !inGarden
      ? {
          x0: selected.center[0] - selected.rect.w / 2,
          z0: selected.center[1] - selected.rect.d / 2,
          x1: selected.center[0] + selected.rect.w / 2,
          z1: selected.center[1] + selected.rect.d / 2,
        }
      : null

  return (
    <div
      ref={root}
      className="relative h-full w-full"
      role="img"
      aria-label="Evin 3D görünümü. Sürükleyerek döndürün; yakınlaşmak ve uzaklaşmak için sağ alttaki düğmeleri kullanın. Cihazların listesi aşağıdaki oda kartlarındadır."
    >
      <Canvas
        // ekran dışındayken ya da sekme arka plandayken hiç kare çizilmez
        frameloop={visible ? 'demand' : 'never'}
        shadows="percentage"
        dpr={preset.dpr}
        camera={{ position: [9, 9.5, 11], fov: 38 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        {/* kare hızı düşerse kalite bir kademe iner */}
        <PerformanceMonitor onDecline={() => setQuality(lowerQuality)} />
        <SkyLights simTime={simTime} shadowMap={preset.shadowMap} />
        <Horizon simTime={simTime} />
        <CameraRig inside={selected} skipIntro={reducedMotion} onCloseChange={setClose} zoom={zoom} />
        <Exterior
          visible={shell === 'outside'}
          placed={placed}
          palette={EXTERIOR[theme]}
          night={night}
          animate={!reducedMotion}
          onZoomIn={() => zoomTo('in')}
        />
        {selected && shell === 'inside' && <Ceiling placed={selected} palette={palette} />}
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
            shell={shell}
            inside={inside}
            dimmed={selected !== undefined && selected !== p}
            reducedMotion={reducedMotion}
            onSelect={() => onSelectRoom(p.room.id === selectedRoomId ? null : p.room.id)}
          />
        ))}
        <OuterWalls
          palette={palette}
          hasDoor={rooms.some((r) => r.name === 'Koridor')}
          shell={shell}
          inside={inside}
        />
        <Pillars placed={placed} palette={palette} shell={shell} inside={inside} />
        <InteriorWindows
          shell={shell}
          insideRoom={selected ? selected.room.name : null}
          night={night}
          palette={EXTERIOR[theme]}
        />
        <EntryWallContext.Provider
          value={wallHeightFor(
            shell,
            [hx(HALL_RECT.x), hz(D)],
            [hx(HALL_RECT.x + HALL_RECT.w), hz(D)],
            inside,
            false,
          )}
        >
          <NightContext.Provider value={night}>
            {placed.map((p) => (
              <RoomDevices
                key={p.room.id}
                placed={p}
                palette={palette}
                overlay={overlay}
                mode={mode}
                reducedMotion={reducedMotion}
                lightShadow={p === selected}
                onDeviceClick={onDeviceClick}
                house={placed}
              />
            ))}
          </NightContext.Provider>
        </EntryWallContext.Provider>
        {preset.bloom &&
          // EffectComposer koşullu çocuk sevmez: AO'lu ve AO'suz iki ayrı dizilim
          (preset.ao ? (
            <EffectComposer multisampling={preset.multisampling}>
              <N8AO halfRes quality="medium" aoRadius={0.9} intensity={1.8} distanceFalloff={0.8} />
              <Bloom
                mipmapBlur
                luminanceThreshold={1}
                luminanceSmoothing={0.15}
                intensity={night ? 1.3 : 0.45}
              />
              <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
            </EffectComposer>
          ) : (
            <EffectComposer multisampling={preset.multisampling}>
              <Bloom
                mipmapBlur
                luminanceThreshold={1}
                luminanceSmoothing={0.15}
                intensity={night ? 1.3 : 0.45}
              />
              <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
            </EffectComposer>
          ))}
        <WakeOnShow visible={visible} />
      </Canvas>
      {/* drei Html etiketleri bu katmana çizilir (React 19 ile aynı anda açılan Canvas'ta boş kalmasınlar diye) */}
      <div ref={overlay} className="pointer-events-none absolute inset-0 overflow-hidden" />
      {!selected && (
        <div className="absolute right-3 bottom-3 flex flex-col overflow-hidden rounded-xl border border-neutral-900/10 bg-white/85 shadow-sm backdrop-blur-sm">
          <ZoomButton label="Yakınlaş: evin içini aç" onClick={() => zoomTo('in')}>
            <Plus size={18} aria-hidden />
          </ZoomButton>
          <span className="h-px bg-neutral-900/10" aria-hidden />
          <ZoomButton label="Uzaklaş: evi dışarıdan göster" onClick={() => zoomTo('out')}>
            <Minus size={18} aria-hidden />
          </ZoomButton>
        </div>
      )}
    </div>
  )
}

/** 44 px dokunma alanlı yakınlaştırma düğmesi (tekerlek ve iki parmağa tek dokunuşla alternatif). */
function ZoomButton({
  label,
  onClick,
  children,
}: {
  label: string
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="grid size-11 place-items-center text-neutral-700 transition-colors duration-150 ease-out hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-neutral-900 active:bg-neutral-200"
    >
      {children}
    </button>
  )
}

/** Sahne yeniden görünür olunca bir kare çizdirir ('never' → 'demand' kendiliğinden çizmez). */
function WakeOnShow({ visible }: { visible: boolean }) {
  const invalidate = useThree((st) => st.invalidate)
  // geliştirmede kare sayacı: boştayken kare çizilmediğini ölçmek için (window.__hpFrames)
  useFrame(() => {
    if (import.meta.env.DEV) {
      const w = window as Window & { __hpFrames?: number }
      w.__hpFrames = (w.__hpFrames ?? 0) + 1
    }
  })
  useEffect(() => {
    if (visible) invalidate()
  }, [visible, invalidate])
  return null
}

/** Öğe ekranda ve sekme önde mi: değilse 3D sahne kare çizmez (pil ve işlemci boşa gitmez). */
function useOnScreen(ref: RefObject<HTMLElement | null>) {
  const [inView, setInView] = useState(true)
  const [shown, setShown] = useState(() => document.visibilityState !== 'hidden')
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin: '100px' })
    io.observe(el)
    return () => io.disconnect()
  }, [ref])
  useEffect(() => {
    const onChange = () => setShown(document.visibilityState !== 'hidden')
    document.addEventListener('visibilitychange', onChange)
    return () => document.removeEventListener('visibilitychange', onChange)
  }, [])
  return inView && shown
}

/** Gökyüzü rengi ve ufuk sisi: bahçenin kenarı göğe karışsın. Gündüz açık mavi, gece lacivert. */
function Horizon({ simTime }: { simTime: string | undefined }) {
  const day = daylightAt(simTime)
  const color = useMemo(
    () =>
      new THREE.Color('#121829').lerp(new THREE.Color('#c9d8e6'), THREE.MathUtils.smoothstep(day, 0.1, 0.7)),
    [day],
  )
  return (
    <>
      <color attach="background" args={[color]} />
      <fog attach="fog" args={[color, 26, 52]} />
    </>
  )
}

/** Güneş simülasyon saatine göre doğudan batıya geçer; gece soğuk ay ışığı. */
const SUN_DISTANCE = 30
const SHADOW_HALF = 19

function SkyLights({ simTime, shadowMap }: { simTime: string | undefined; shadowMap: number }) {
  const sky = skyAt(simTime)
  const day = daylightAt(simTime)
  // Işık aynı yönden ama uzaktan: bahçenin uç köşelerindeki ağaçlar da gölge kamerasının önünde kalsın
  const sun = new THREE.Vector3(...sky.position).setLength(SUN_DISTANCE)
  return (
    <>
      <hemisphereLight args={[day > 0.3 ? '#ffffff' : '#c7d2ea', '#8f8a80', 0.5 + 0.7 * day]} />
      <directionalLight
        position={sun}
        intensity={sky.intensity}
        color={sky.color}
        castShadow
        key={shadowMap}
        shadow-mapSize={[shadowMap, shadowMap]}
        shadow-radius={4}
        // gölge alanı bütün bahçeyi (çitler ±13 m) ve dışındaki ağaçları kapsar; dar olunca
        // köşedeki ağacın gölgesi alanın kenarında keskin bir çizgiyle kesiliyordu
        shadow-camera-left={-SHADOW_HALF}
        shadow-camera-right={SHADOW_HALF}
        shadow-camera-top={SHADOW_HALF}
        shadow-camera-bottom={-SHADOW_HALF}
        shadow-camera-near={1}
        shadow-camera-far={SUN_DISTANCE * 2}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
    </>
  )
}

const { ACTION } = CameraControlsImpl

/**
 * Kamera: açılışta evin üstünden süzülerek iner ve evi dışarıdan (çatılı) gösterir. Bir oda seçilince
 * kapısından içeri uçar ve göz hizasında durur; orada yalnızca yerinde dönerek etrafa bakılır (kaydırma
 * ve yakınlaşma kapalı, eğilme ±35°). Odadan çıkınca kesit görünümüne geri uçar. Dar ekranda (dikey)
 * bütün ev sığsın diye daha uzaktan bakar.
 */
function CameraRig({
  inside,
  skipIntro,
  onCloseChange,
  zoom,
}: {
  inside: PlacedRoom | undefined
  skipIntro: boolean
  /** Her artışta kamera bulunduğu yönden eve yaklaşır (çatı kalkar) ya da evin dışına uzaklaşır */
  zoom: { dir: 'in' | 'out'; n: number }
  /** Kamera evin merkezine yaklaştı mı (kesit görünümü); yalnızca değişince çağrılır */
  onCloseChange: (close: boolean) => void
}) {
  const ref = useRef<CameraControlsImpl>(null)
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height))
  // Ev 11 m genişliğe göre ayarlandı; daha geniş ev için kamera orantılı uzaklaşır.
  const far = (aspect < 0.9 ? 1.75 : aspect < 1.4 ? 1.35 : 1) * (HOUSE.w / 11)
  const intro = useRef(!skipIntro)
  const wasInside = useRef(false)
  const close = useRef(false)
  useFrame(() => {
    const c = ref.current
    if (!c) return
    // 0,5 m pay: sınırda gidip gelince çatı titremesin
    const d = c.distance
    const next = close.current ? d < CUTAWAY_DISTANCE + 0.5 : d < CUTAWAY_DISTANCE - 0.5
    if (next !== close.current) {
      close.current = next
      onCloseChange(next)
    }
  })
  const pose = useMemo(() => (inside ? insidePose(inside) : null), [inside])

  useEffect(() => {
    const c = ref.current
    if (!c) return
    const animate = !skipIntro
    if (pose) {
      // Hedef gözün 1 cm önünde: kamera yerinde döner. Bakış yönü oda merkezine doğru.
      const [px, py, pz] = pose.position
      const [tx, ty, tz] = pose.target
      const len = Math.hypot(tx - px, ty - py, tz - pz) || 1
      const k = 0.01 / len
      wasInside.current = true
      void c.setLookAt(px, py, pz, px + (tx - px) * k, py + (ty - py) * k, pz + (tz - pz) * k, animate)
      return
    }
    if (wasInside.current) {
      // odadan çıkış: kesit görünümüne (çatı kalkık) geri uç
      wasInside.current = false
      void c.setLookAt(6.2 * far, 7.4 * far, 7.6 * far, 0, 0, 0.3, animate)
      return
    }
    if (intro.current) {
      intro.current = false
      void c.setLookAt(2, 22, 20, 0, 0, 0.3, false)
    }
    void c.setLookAt(9 * far, 9.5 * far, 11 * far, 0, 0, 0.3, animate)
  }, [pose, far, skipIntro])

  useEffect(() => {
    const c = ref.current
    if (!c || zoom.n === 0) return
    // bulunduğu yönden süzülür: içeri kesit sınırının epey içine (10 m), dışarı evin bütünü görünecek
    // kadar (kesit sınırının ötesine); çok yatıksa biraz yukarıdan bakar
    const from = c.getPosition(new THREE.Vector3())
    const target = new THREE.Vector3(0, 0, 0.3)
    const dir = from.sub(target).normalize()
    dir.y = Math.max(dir.y, 0.55)
    const distance = zoom.dir === 'in' ? CUTAWAY_DISTANCE - 4 : Math.max(CUTAWAY_DISTANCE + 3, 17 * far)
    dir.normalize().multiplyScalar(distance)
    void c.setLookAt(
      target.x + dir.x,
      target.y + dir.y,
      target.z + dir.z,
      target.x,
      target.y,
      target.z,
      !skipIntro,
    )
  }, [zoom]) // eslint-disable-line react-hooks/exhaustive-deps

  const look = 35 * THREE.MathUtils.DEG2RAD
  const coarse = useMemo(() => window.matchMedia?.('(pointer: coarse)').matches ?? false, [])
  const target = useThree((st) => st.events.connected as HTMLElement | undefined)
  // camera-controls olay katmanına touch-action:none koyar; telefonda tek parmakla dikey kaydırma
  // tarayıcıya kalsın (sayfa aşağı inebilsin). Bu efekt CameraControls'unkinden sonra çalışır.
  useEffect(() => {
    if (coarse && target) target.style.touchAction = 'pan-y'
  }, [coarse, target])
  return (
    <CameraControls
      ref={ref}
      makeDefault
      minDistance={pose ? 0 : 3.5}
      maxDistance={32}
      minPolarAngle={pose ? Math.PI / 2 - look : 0}
      maxPolarAngle={pose ? Math.PI / 2 + look : Math.PI / 2.2}
      dollySpeed={pose ? 0 : 1}
      truckSpeed={pose ? 0 : 2}
      azimuthRotateSpeed={pose ? -0.25 : 1}
      polarRotateSpeed={pose ? -0.25 : 1}
      smoothTime={pose ? 0.45 : 0.6}
      dollyToCursor={false}
      mouseButtons={{ left: ACTION.ROTATE, middle: ACTION.DOLLY, right: ACTION.NONE, wheel: ACTION.DOLLY }}
      // telefonda tek parmak sayfayı kaydırır; döndürmek ve yaklaşmak iki parmakla
      touches={
        coarse
          ? { one: ACTION.NONE, two: ACTION.TOUCH_DOLLY_ROTATE, three: ACTION.NONE }
          : { one: ACTION.TOUCH_ROTATE, two: ACTION.TOUCH_DOLLY, three: ACTION.NONE }
      }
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

/** Buzdolabının sensörleri odanın sıcaklığı ya da kapısı/penceresi sayılmaz. */
const isFridge = (s: { name: string }) => s.name.startsWith('Buzdolabı')

function roomTemp(room: Room) {
  return room.sensors.find((s) => s.type === 'TEMPERATURE' && !isFridge(s))?.value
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
  return (
    <>
      {placed.map(({ room, rect, center }) => {
        if (isOutdoor(room.name)) return null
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
            <FloorSlab surface={heat ? null : kind} size={[rect.w, rect.d]} position={center} color={color} />
            {room.id === selectedId && <SelectionOutline size={[rect.w, rect.d]} center={center} />}
          </group>
        )
      })}
    </>
  )
}

/** Zemin döşemesi: dokulu (parke/fayans) ya da sıcaklık haritasında düz renk. */
function FloorSlab({
  surface,
  size,
  position,
  color,
}: {
  surface: Surface | null
  size: [number, number]
  position: [number, number]
  color: string
}) {
  return (
    <mesh position={[position[0], -0.03, position[1]]} receiveShadow>
      <boxGeometry args={[size[0], 0.06, size[1]]} />
      {surface ? (
        <SurfaceMaterial key={surface} surface={surface} size={size} color={color} />
      ) : (
        <meshStandardMaterial key="plain" color={color} roughness={0.9} />
      )}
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

/**
 * Duvar: sıva ya da (ıslak hacimde) seramik dokulu. Planda bu duvarın üstüne düşen iç kapılar için
 * boşluk bırakılır; boşluğa kasa, eşik ve açık duran kanat konur.
 */
function Wall({
  from,
  to,
  height,
  palette,
  surface = 'plaster',
}: {
  from: [number, number]
  to: [number, number]
  height: number
  palette: Palette
  surface?: Surface
}) {
  const dx = to[0] - from[0]
  const dz = to[1] - from[1]
  const length = Math.hypot(dx, dz)
  const openings = useMemo(() => wallOpenings(from, to), [from[0], from[1], to[0], to[1]]) // eslint-disable-line react-hooks/exhaustive-deps
  if (length < 0.01) return null

  // Dolu parçalar: duvarın iki ucu T/2 taşar (köşeler kapansın), kapı boşlukları çıkarılır.
  const pieces: [number, number][] = []
  let start = -length / 2 - T / 2
  for (const o of openings) {
    const a = o.at - length / 2 - o.width / 2
    if (a - start > 0.01) pieces.push([start, a])
    start = a + o.width
  }
  if (length / 2 + T / 2 - start > 0.01) pieces.push([start, length / 2 + T / 2])

  return (
    <group position={[(from[0] + to[0]) / 2, 0, (from[1] + to[1]) / 2]} rotation-y={-Math.atan2(dz, dx)}>
      {pieces.map(([a, b]) => (
        <group key={a} position={[(a + b) / 2, 0, 0]}>
          <mesh position={[0, height / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[b - a, height, T]} />
            <SurfaceMaterial surface={surface} size={[b - a, height]} color={palette.wall} />
          </mesh>
          <mesh position={[0, height + 0.005, 0]}>
            <boxGeometry args={[b - a, 0.01, T]} />
            <meshStandardMaterial color={palette.wallTop} />
          </mesh>
        </group>
      ))}
      {openings.map((o) => (
        <group key={o.at}>
          <Doorway opening={o} x={o.at - length / 2} height={Math.min(height, DOOR_H)} palette={palette} />
          {height > DOOR_H + 0.05 && (
            // tam boy duvarda kapının üstündeki lento
            <mesh position={[o.at - length / 2, (DOOR_H + height) / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[o.width, height - DOOR_H, T]} />
              <SurfaceMaterial surface={surface} size={[o.width, height - DOOR_H]} color={palette.wall} />
            </mesh>
          )}
        </group>
      ))}
    </group>
  )
}

const FRAME = 0.05

/**
 * İç kapı: iki kasa dikmesi, eşik ve menteşesinden 90° açılmış meşe kanat. Kesit görünümünde duvarlar
 * gibi kanat da duvar boyunda kesilir.
 */
function Doorway({
  opening,
  x,
  height,
  palette,
}: {
  opening: Opening
  x: number
  height: number
  palette: Palette
}) {
  const { width, side } = opening
  const leaf = width - 2 * FRAME - 0.01
  const hingeX = x - width / 2 + FRAME
  return (
    <group>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[x + s * (width / 2 - FRAME / 2), (height + 0.02) / 2, 0]} castShadow>
          <boxGeometry args={[FRAME, height + 0.02, T + 0.04]} />
          <SurfaceMaterial surface="oak" size={[FRAME, height]} color={palette.doorFrame} />
        </mesh>
      ))}
      <mesh position={[x, 0.006, 0]} receiveShadow>
        <boxGeometry args={[width - 2 * FRAME, 0.012, T + 0.02]} />
        <meshStandardMaterial color={palette.doorFrame} roughness={0.6} />
      </mesh>
      <group position={[hingeX, 0, side * (T / 2)]}>
        <mesh position={[0.02, height / 2, side * (leaf / 2)]} castShadow receiveShadow>
          <boxGeometry args={[0.04, height - 0.01, leaf]} />
          <SurfaceMaterial surface="oak" size={[leaf, height]} color={palette.door} />
        </mesh>
        <mesh position={[0.06, Math.min(0.95, height - 0.12), side * (leaf - 0.08)]} castShadow>
          <sphereGeometry args={[0.025, 12, 8]} />
          <meshStandardMaterial color="#c9c9cf" metalness={0.9} roughness={0.25} />
        </mesh>
      </group>
    </group>
  )
}

/** Duvar köşelerinde kare direkler: duvar birleşimlerini örter, evin iskeletini belli eder. */
function Pillars({
  placed,
  palette,
  shell,
  inside,
}: {
  placed: PlacedRoom[]
  palette: Palette
  shell: Shell
  inside: RoomBounds | null
}) {
  const points = useMemo(() => pillarPoints(placed), [placed])
  return (
    <>
      {points.map((p) => {
        const h = pillarHeightFor(shell, [p.x, p.z], inside, p.tall) + 0.04
        return (
          <mesh key={`${p.x},${p.z}`} position={[p.x, h / 2, p.z]} castShadow receiveShadow>
            <boxGeometry args={[PILLAR, h, PILLAR]} />
            <SurfaceMaterial surface="plaster" size={[PILLAR, h]} color={palette.pillar} />
          </mesh>
        )
      })}
    </>
  )
}

const hx = (x: number) => x - HOUSE.w / 2
const hz = (z: number) => z - HOUSE.d / 2
const W = HOUSE.w
const D = HOUSE.d

/** Ön ve sağ dış duvarlar; koridor varsa ön duvarda giriş kapısı boşluğu. */
function OuterWalls({
  palette,
  hasDoor,
  shell,
  inside,
}: {
  palette: Palette
  hasDoor: boolean
  shell: Shell
  inside: RoomBounds | null
}) {
  const h = (from: [number, number], to: [number, number]) => wallHeightFor(shell, from, to, inside, false)
  return (
    <>
      {hasDoor ? (
        <>
          <Wall
            from={[hx(0), hz(D)]}
            to={[hx(HALL_RECT.x), hz(D)]}
            height={h([hx(0), hz(D)], [hx(HALL_RECT.x), hz(D)])}
            palette={palette}
          />
          <Wall
            from={[hx(HALL_RECT.x + HALL_RECT.w), hz(D)]}
            to={[hx(W), hz(D)]}
            height={h([hx(HALL_RECT.x + HALL_RECT.w), hz(D)], [hx(W), hz(D)])}
            palette={palette}
          />
        </>
      ) : (
        <Wall
          from={[hx(0), hz(D)]}
          to={[hx(W), hz(D)]}
          height={h([hx(0), hz(D)], [hx(W), hz(D)])}
          palette={palette}
        />
      )}
      <Wall
        from={[hx(W), hz(0)]}
        to={[hx(W), hz(D)]}
        height={h([hx(W), hz(0)], [hx(W), hz(D)])}
        palette={palette}
      />
    </>
  )
}

/** Süs ayaklı lambaların yeri: [sol duvardan x, arka duvardan z], oda genişliği ve derinliğine göre. */
const FLOOR_LAMP_SPOT: Record<string, [(w: number) => number, (d: number) => number]> = {
  // kanepenin sağ kolunun yanında okuma lambası, köşedeki bitkiyle arasında (eskiden klimanın altındaydı)
  Salon: [(w) => w - 1.6, (d) => d - 0.4],
  'Yatak Odası': [() => 0.7, () => 0.7],
  'Çocuk Odası': [(w) => w - 0.35, () => 0.35],
}

/** Odanın duvarları, eşyaları, hareket halkası ve etiketi; odaya tıklamak onu seçer. */
function RoomShell({
  placed,
  palette,
  furniture,
  overlay,
  mode,
  shell,
  inside,
  dimmed,
  reducedMotion,
  onSelect,
}: {
  placed: PlacedRoom
  palette: Palette
  furniture: FurniturePalette
  overlay: RefObject<HTMLDivElement | null>
  mode: ViewMode
  shell: Shell
  inside: RoomBounds | null
  dimmed: boolean
  reducedMotion: boolean
  onSelect: () => void
}) {
  const { room, rect, center } = placed
  const [cx, cz] = center
  const x0 = cx - rect.w / 2
  const z0 = cz - rect.d / 2
  const outside = rect.z < 0
  /** Açık hava (bahçe): duvarı ve eşyası yok, yalnızca tıklama alanı, cihazlar ve etiket */
  const open = isOutdoor(room.name)
  // Islak hacimlerde (banyo, mutfak) duvarlar seramik, diğerlerinde sıva.
  const wallSurface: Surface = floorKindOf(room.name) === 'tile' ? 'wallTile' : 'plaster'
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
      {!open && (
        <>
          <Wall
            from={[x0, z0]}
            to={[x0 + rect.w, z0]}
            height={wallHeightFor(shell, [x0, z0], [x0 + rect.w, z0], inside, !outside && rect.z === 0)}
            palette={palette}
            surface={wallSurface}
          />
          <Wall
            from={[x0, z0]}
            to={[x0, z0 + rect.d]}
            height={wallHeightFor(shell, [x0, z0], [x0, z0 + rect.d], inside, !outside && rect.x === 0)}
            palette={palette}
            surface={wallSurface}
          />
        </>
      )}
      {outside && (
        <>
          <Wall
            from={[x0 + rect.w, z0]}
            to={[x0 + rect.w, z0 + rect.d]}
            height={LOW}
            palette={palette}
            surface={wallSurface}
          />
          <Wall
            from={[x0, z0 + rect.d]}
            to={[x0 + rect.w, z0 + rect.d]}
            height={LOW}
            palette={palette}
            surface={wallSurface}
          />
        </>
      )}
      <Furniture name={room.name} x0={x0} z0={z0} w={rect.w} d={rect.d} p={furniture} />
      {(() => {
        // Süs ayaklı lamba: odanın tavan lambasıyla birlikte, %30 güçle yanar.
        const spot = FLOOR_LAMP_SPOT[room.name]
        const lamp = room.devices.find((dv) => dv.type === 'LIGHT')
        if (!spot) return null
        return (
          <group position={[x0 + spot[0](rect.w), 0, z0 + spot[1](rect.d)]}>
            <FloorLamp
              on={lamp?.type === 'LIGHT' && lamp.state.on}
              brightness={lamp?.type === 'LIGHT' ? lamp.state.brightness * 0.3 : 0}
              palette={palette}
            />
          </group>
        )
      })()}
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
          className={`flex items-center gap-1.5 rounded-full border border-neutral-900/10 bg-white/85 px-2.5 py-1 text-[11px] font-medium whitespace-nowrap text-neutral-700 shadow-sm backdrop-blur-sm transition-opacity duration-500 select-none ${shell === 'outside' && !open ? 'opacity-0' : dimmed ? 'opacity-40' : ''}`}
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
    ambientInvalidate(invalidate)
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
  lightShadow,
  onDeviceClick,
  house,
}: {
  /** Bütün odalar: robot süpürge odalar arasında gezer */
  house: PlacedRoom[]
  placed: PlacedRoom
  palette: Palette
  overlay: RefObject<HTMLDivElement | null>
  mode: ViewMode
  reducedMotion: boolean
  /** Bu odanın tavan lambası gölge düşürür mü (içinde bulunulan oda) */
  lightShadow: boolean
  onDeviceClick: (device: Device) => void
}) {
  const places = useMemo(() => placeDevices(placed), [placed])
  const temp = roomTemp(placed.room)
  const contact = placed.room.sensors.find((s) => s.type === 'CONTACT' && !isFridge(s))?.value
  const fridgeDoor = placed.room.sensors.find((s) => s.type === 'CONTACT' && isFridge(s))?.value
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
            {device.type === 'VACUUM' ? (
              <RobotVacuum
                kind={isMower(device.name) ? 'mower' : 'vacuum'}
                state={device.state}
                dock={[place.position[0], place.position[2]]}
                house={house}
                animate={!reducedMotion}
              />
            ) : (
              <DeviceModel
                device={device}
                roomTemp={temp}
                contact={device.type === 'PLUG' && /buzdolab/i.test(device.name) ? fridgeDoor : contact}
                palette={palette}
                animate={!reducedMotion}
                castShadow={lightShadow}
              />
            )}
          </Pickable>
        )
      })}
      <RoomDetectors placed={placed} animate={!reducedMotion} />
    </>
  )
}

/**
 * Odanın alarm sensörleri: gaz ve duman dedektörü tavanda (lambanın yanında), su kaçak sensörü yerde
 * çamaşır makinesinin önünde. Alarmda (değer 1) kırmızı yanıp söner; su kaçağında yerde su birikir.
 */
function RoomDetectors({ placed, animate }: { placed: PlacedRoom; animate: boolean }) {
  const [cx, cz] = placed.center
  const left = cx - placed.rect.w / 2
  const back = cz - placed.rect.d / 2
  return (
    <>
      {placed.room.sensors.map((s) => {
        if (s.type !== 'GAS' && s.type !== 'SMOKE' && s.type !== 'WATER_LEAK') return null
        const floor = s.type === 'WATER_LEAK'
        const position: [number, number, number] = floor
          ? [left + 0.95, 0, back + 0.85]
          : [
              cx + Math.min(0.8, placed.rect.w / 2 - 0.3),
              CEILING_Y,
              cz - Math.min(1.5, placed.rect.d / 2 - 0.4),
            ]
        return (
          <group key={s.id} position={position}>
            <Detector kind={floor ? 'floor' : 'ceiling'} alarm={s.value >= 0.5} animate={animate} />
          </group>
        )
      })}
    </>
  )
}

const TOOLTIP_Y: Record<Device['type'], number> = {
  LIGHT: -0.55,
  THERMOSTAT: 0.5,
  CURTAIN: 2.3,
  PLUG: 1.3,
  LOCK: 1.3,
  OVEN: 1.15,
  WASHER: 1.1,
  FAN: -0.7,
  VACUUM: 0.45,
}

const PULSE_Y: Record<Device['type'], number> = {
  LIGHT: -0.3,
  THERMOSTAT: 0,
  CURTAIN: 1.3,
  PLUG: 0.7,
  LOCK: 0.6,
  OVEN: 0.5,
  WASHER: 0.45,
  FAN: -0.36,
  VACUUM: 0.08,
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
