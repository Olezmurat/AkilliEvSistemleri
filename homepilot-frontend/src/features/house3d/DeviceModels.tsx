import { useContext, useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import type { Device } from '../../api/types'
import { hvacStatus } from '../devices/hvac'
import { CeilingLight } from './CeilingLight'
import { damp } from './damp'
import { DesktopComputer } from './DesktopComputer'
import { doorOpen } from './movement'
import { EntryWallContext, NightContext } from './nightContext'
import { EvCharger, GardenLights, NightLight } from './appliances/GardenModels'
import { Fridge, Hood, Oven } from './appliances/KitchenModels'
import { Washer } from './appliances/Washer'
import { CeilingFan } from './appliances/CeilingFan'
import { Speaker, TowelRail, WaterHeater } from './appliances/SmallModels'
import { ambientInvalidate } from './ambient'

/*
 * Cihazların 3D modelleri. Sahne yalnızca bir şey değişirken çizilir (frameloop="demand"): yumuşak
 * geçişler hedefe varana kadar, sürekli hareketler (hava akışı, buhar) görünür kaldıkça yeni kare ister.
 * Işık saçan yüzeyler toneMapped={false} ile 1'in üstüne çıkar; Bloom yalnızca onları parlatır.
 */

export const LAMP = '#f59e0b'
export const HEAT = '#f97316'
export const COOL = '#38bdf8'

export interface DevicePalette {
  wall: string
  wood: string
}

export function DeviceModel({
  device,
  roomTemp,
  contact,
  palette,
  animate,
  castShadow = false,
}: {
  device: Device
  /** Tavan lambası gölge düşürür mü: yalnızca içinde bulunulan odada */
  castShadow?: boolean
  roomTemp?: number
  /** Temas sensörü (1 açık): giriş kapısı kilidinde kapının, buzdolabında kapağın */
  contact?: number
  palette: DevicePalette
  animate: boolean
}) {
  switch (device.type) {
    case 'LIGHT':
      if (/bahçe/i.test(device.name))
        return <GardenLights on={device.state.on} brightness={device.state.brightness} />
      if (/gece lambas/i.test(device.name))
        return <NightLight on={device.state.on} brightness={device.state.brightness} />
      return (
        <CeilingLight on={device.state.on} brightness={device.state.brightness} castShadow={castShadow} />
      )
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
      return /bilgisayar/i.test(device.name) ? (
        <DesktopComputer on={device.state.on} />
      ) : /tv|televizyon/i.test(device.name) ? (
        <Television on={device.state.on} palette={palette} />
      ) : /kahve/i.test(device.name) ? (
        <CoffeeMachine on={device.state.on} palette={palette} animate={animate} />
      ) : /buzdolab/i.test(device.name) ? (
        <Fridge on={device.state.on} doorOpen={(contact ?? 0) >= 0.5} />
      ) : /davlumbaz/i.test(device.name) ? (
        <Hood on={device.state.on} />
      ) : /hoparl/i.test(device.name) ? (
        <Speaker on={device.state.on} animate={animate} />
      ) : /termosifon/i.test(device.name) ? (
        <WaterHeater on={device.state.on} />
      ) : /havlupan/i.test(device.name) ? (
        <TowelRail on={device.state.on} />
      ) : /şarj/i.test(device.name) ? (
        <EvCharger on={device.state.on} animate={animate} />
      ) : (
        <PlugBox on={device.state.on} />
      )
    case 'LOCK':
      return (
        <Door locked={device.state.locked} open={doorOpen(device.state.locked, contact)} palette={palette} />
      )
    case 'OVEN':
      return <Oven on={device.state.on} currentTemp={device.state.currentTemp} animate={animate} />
    case 'WASHER':
      return (
        <Washer
          kind={/bulaşık/i.test(device.name) ? 'dish' : 'laundry'}
          running={device.state.running}
          animate={animate}
        />
      )
    case 'FAN':
      return <CeilingFan on={device.state.on} speed={device.state.speed} animate={animate} />
    case 'VACUUM':
      // süpürge odalar arasında gezdiği için House3D onu RobotVacuum ile kendisi çizer
      return null
  }
}

/** Ayaklı lamba: açıkken abajur parlar (gece bloom ile hale yapar) ve odaya parlaklığıyla orantılı sıcak ışık verir. */
/** Ayaklı süs lambası: odanın tavan lambası açıkken onunla birlikte, daha kısık yanar. */
export function FloorLamp({
  on,
  brightness,
  palette,
}: {
  on: boolean
  brightness: number
  palette: DevicePalette
}) {
  const light = useRef<THREE.PointLight>(null)
  const shade = useRef<THREE.MeshStandardMaterial>(null)
  const bulb = useRef<THREE.MeshBasicMaterial>(null)
  const target = on ? 0.25 + (brightness / 100) * 0.75 : 0
  useFrame(({ invalidate }, delta) => {
    if (light.current)
      light.current.intensity = damp(light.current.intensity, target * 9, 8, delta, invalidate)
    if (shade.current)
      shade.current.emissiveIntensity = damp(
        shade.current.emissiveIntensity,
        target * 1.6,
        8,
        delta,
        invalidate,
      )
    if (bulb.current) bulb.current.opacity = damp(bulb.current.opacity, on ? 1 : 0, 8, delta, invalidate)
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
          toneMapped={false}
        />
      </mesh>
      {/* abajurun altında görünen ampul: bloom'un kaynağı */}
      <mesh position={[0, 1.46, 0]}>
        <sphereGeometry args={[0.07, 16, 12]} />
        <meshBasicMaterial ref={bulb} color={[4, 2.6, 1]} toneMapped={false} transparent opacity={0} />
      </mesh>
      <pointLight ref={light} position={[0, 1.4, 0]} color="#ffc56b" intensity={0} distance={7} decay={1.6} />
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
          emissiveIntensity={active ? 3 : status ? 0.5 : 0}
          toneMapped={!active}
        />
      </mesh>
      {active && <Airflow color={color} animate={animate} />}
    </group>
  )
}

const FLOW = Array.from({ length: 10 }, (_, i) => ({ x: (i % 5) * 0.16 - 0.32, offset: i * 0.37 }))

function Airflow({ color, animate }: { color: string; animate: boolean }) {
  const refs = useRef<(THREE.Mesh | null)[]>([])
  useFrame(({ clock, invalidate }) => {
    if (!animate) return
    FLOW.forEach((p, i) => {
      const m = refs.current[i]
      if (!m) return
      const t = (clock.elapsedTime * 0.55 + p.offset) % 1
      m.position.set(p.x, -0.2 - t * 0.9, 0.18 + t * 0.6)
      ;(m.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - t)
    })
    ambientInvalidate(invalidate)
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
/** Dışarıdan görünen camı ve perdenin dıştan görünüşü cephededir (Exterior.tsx). */
function CurtainWindow({ position }: { position: number }) {
  const left = useRef<THREE.Mesh>(null)
  const right = useRef<THREE.Mesh>(null)
  const W = 1.8
  const closed = 1 - position / 100
  const night = useContext(NightContext)
  useFrame(({ invalidate }, delta) => {
    for (const [m, side] of [
      [left.current, -1],
      [right.current, 1],
    ] as const) {
      if (!m) continue
      const w = damp(m.scale.x, Math.max(0.12, closed), 6, delta, invalidate)
      m.scale.x = w
      m.position.x = side * (W / 2 - (w * W) / 4)
    }
  })
  return (
    <group>
      {/* pencere çerçevesi ve camı */}
      <mesh position={[0, 1.4, -0.01]}>
        <boxGeometry args={[W + 0.12, 1.32, 0.03]} />
        <meshStandardMaterial color="#e4e4e7" roughness={0.5} />
      </mesh>
      <mesh position={[0, 1.4, 0.01]}>
        <boxGeometry args={[W, 1.2, 0.02]} />
        <meshStandardMaterial
          color={night ? '#1e2a44' : '#bfdbfe'}
          emissive={night ? '#0f172a' : '#93c5fd'}
          emissiveIntensity={night ? 0.4 : 0.25}
          roughness={0.1}
          metalness={0.1}
        />
      </mesh>
      <mesh position={[0, 1.4, 0.025]}>
        <boxGeometry args={[0.03, 1.2, 0.01]} />
        <meshStandardMaterial color="#e4e4e7" />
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

function Television({ on, palette }: { on: boolean; palette: DevicePalette }) {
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
          emissiveIntensity={on ? 1.8 : 0}
          toneMapped={!on}
        />
      </mesh>
      {on && (
        <pointLight position={[0, 0.85, 0.4]} color="#93c5fd" intensity={2.5} distance={3.5} decay={2} />
      )}
    </group>
  )
}

function CoffeeMachine({ on, palette, animate }: { on: boolean; palette: DevicePalette; animate: boolean }) {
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
          emissiveIntensity={on ? 4 : 0}
          toneMapped={!on}
        />
      </mesh>
      {on && <Steam animate={animate} />}
    </group>
  )
}

function Steam({ animate }: { animate: boolean }) {
  const refs = useRef<(THREE.Mesh | null)[]>([])
  useFrame(({ clock, invalidate }) => {
    if (!animate) return
    refs.current.forEach((m, i) => {
      if (!m) return
      const t = (clock.elapsedTime * 0.4 + i / 4) % 1
      m.position.set(Math.sin(t * 6 + i) * 0.04, 1.35 + t * 0.6, 0)
      m.scale.setScalar(0.6 + t)
      ;(m.material as THREE.MeshBasicMaterial).opacity = 0.35 * (1 - t)
    })
    ambientInvalidate(invalidate)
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
          emissiveIntensity={on ? 4 : 0}
          toneMapped={!on}
        />
      </mesh>
    </group>
  )
}

/**
 * Giriş kapısı: temas sensörü "açık" deyince menteşesinden içeri döner; kilitliyken hep kapalıdır.
 * Tokmaktaki ışık kırmızı (kilitli) ya da yeşil.
 */
function Door({ locked, open, palette }: { locked: boolean; open: boolean; palette: DevicePalette }) {
  const leaf = useRef<THREE.Group>(null)
  const panel = useRef<THREE.Group>(null)
  const W = 1.3
  const H = 2.08
  // kesit görünümünde duvar alçalınca kanat da onunla birlikte alçalır (duvarın üstünden taşmasın)
  const wall = useContext(EntryWallContext)
  const height = Math.min(H, wall - 0.02)
  const invalidate = useThree((s) => s.invalidate)
  // Yalnızca temas değişince hiçbir three özelliği değişmez; dönüşü başlatmak için kare istenir.
  useEffect(() => invalidate(), [open, invalidate])
  useFrame(({ invalidate }, delta) => {
    if (leaf.current)
      leaf.current.rotation.y = damp(leaf.current.rotation.y, open ? 1.15 : 0, 6, delta, invalidate)
    if (panel.current) panel.current.scale.y = damp(panel.current.scale.y, height / H, 8, delta, invalidate)
  })
  const color = locked ? '#ef4444' : '#22c55e'
  return (
    <group position={[-W / 2, 0, 0]}>
      <group ref={leaf}>
        <group ref={panel}>
          <mesh position={[W / 2, 1.04, 0]} castShadow>
            <boxGeometry args={[W, H, 0.06]} />
            <meshStandardMaterial color={palette.wood} roughness={0.7} />
          </mesh>
        </group>
        <mesh position={[W - 0.15, Math.min(1.0, height - 0.12), 0.04]}>
          <sphereGeometry args={[0.04, 16, 16]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={3} toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}
