import { useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { VacuumState } from '../../../api/types'
import type { PlacedRoom } from '../layout'
import { roomRoute, steer, sweepPath, vacuumTarget, type Point } from '../movement'
import { LAMP } from '../DeviceModels'
import { ambientInvalidate } from '../ambient'

/** m/s: odalar arasında giderken ve şerit şerit süpürürken (gerçek süpürgeler gibi yavaş) */
const TRAVEL_SPEED = 0.3
const SWEEP_SPEED = 0.16
/** rad/s: yerinde dönüş hızı */
const TURN_SPEED = 1.6
/** Şerit aralığı ve duvar payı, metre: çim biçme makinesi daha geniş keser */
const LANES = { vacuum: { lane: 0.4, margin: 0.45 }, mower: { lane: 0.55, margin: 0.5 } } as const

const world = new THREE.Vector3()
const parentTurn = new THREE.Euler()

/**
 * Robot süpürge ve şarj istasyonu. İstasyon cihazın yerinde (salonun sol ön köşesi) durur; süpürge
 * temizlerken kapılardan geçerek sıradaki odaya gider, orada şerit şerit (zikzak) tarar: her şeridin
 * sonunda yerinde dönüp bir şerit kayar. İş bitince istasyona döner. Konum planın merkezine göre
 * tutulur ve sahneye dünya koordinatı olarak yazılır; istasyonun döndürülmüş grubu süpürgeyi
 * döndürmez (eskiden döndürüyordu, süpürge evin dışına çıkıyordu).
 * Hareketi azalt açıksa süpürge hedefinde durağan görünür.
 */
export function RobotVacuum({
  kind = 'vacuum',
  state,
  dock,
  house,
  animate,
}: {
  /** Süpürge evin içinde, çim biçme makinesi bahçede (ikisi de VACUUM türü) */
  kind?: 'vacuum' | 'mower'
  state: VacuumState
  dock: Point
  house: PlacedRoom[]
  animate: boolean
}) {
  const body = useRef<THREE.Group>(null)
  const brush = useRef<THREE.Mesh>(null)
  const pos = useRef<Point>(dock)
  const path = useRef<Point[]>([])
  const goal = useRef<Point>(dock)
  const heading = useRef(0)
  const sweep = useRef<Point[]>([])
  const sweepRoom = useRef<number | null>(null)

  useFrame(({ invalidate }, rawDelta) => {
    const delta = Math.min(rawDelta, 1 / 20)
    const target = vacuumTarget(state, house, dock)
    if (target[0] !== goal.current[0] || target[1] !== goal.current[1]) {
      goal.current = target
      path.current = roomRoute(pos.current, target, house)
      sweep.current = []
      sweepRoom.current = null
    }
    const cleaning = state.status === 'CLEANING'
    const turn = TURN_SPEED * delta
    if (!animate) {
      pos.current = target
      path.current = []
    } else if (path.current.length > 0) {
      const r = steer(pos.current, heading.current, path.current[0], TRAVEL_SPEED * delta, turn)
      pos.current = r.pos
      heading.current = r.heading
      if (r.arrived) path.current = path.current.slice(1)
    } else if (cleaning) {
      const room = house.find((p) => p.room.id === state.roomId)
      if (room) {
        if (sweepRoom.current !== room.room.id || sweep.current.length === 0) {
          // yeni tur: bir öncekinin tersinden başlar ki şeritler gidip gelsin
          const lanes = sweepPath(room, LANES[kind].margin, LANES[kind].lane)
          sweep.current = sweepRoom.current === room.room.id ? lanes.reverse() : lanes
          sweepRoom.current = room.room.id
        }
        const r = steer(pos.current, heading.current, sweep.current[0], SWEEP_SPEED * delta, turn)
        pos.current = r.pos
        heading.current = r.heading
        if (r.arrived) sweep.current = sweep.current.slice(1)
      }
    }
    const g = body.current
    const parent = g?.parent
    if (g && parent) {
      // planın merkezine göre konumu ebeveynin (döndürülmüş, üstüne gelince büyüyen) yerel uzayına çevir
      parent.updateWorldMatrix(true, false)
      world.set(pos.current[0], 0, pos.current[1])
      parent.worldToLocal(world)
      g.position.copy(world)
      parentTurn.setFromRotationMatrix(parent.matrixWorld, 'YXZ')
      g.rotation.y = heading.current - parentTurn.y
    }
    if (brush.current && cleaning && animate) brush.current.rotation.y += delta * 12
    const moving = path.current.length > 0 || cleaning
    if (moving && animate) ambientInvalidate(invalidate)
  })

  const charging = state.status === 'DOCKED' && state.battery < 100
  if (kind === 'mower') {
    return <MowerBody body={body} brush={brush} charging={charging} working={state.status === 'CLEANING'} />
  }
  return (
    <group>
      {/* şarj istasyonu: arkası duvara (−X), önü odaya */}
      <group rotation-y={Math.PI / 2}>
        <mesh position={[0, 0.06, -0.12]} castShadow>
          <boxGeometry args={[0.32, 0.12, 0.1]} />
          <meshStandardMaterial color="#27272a" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.1, -0.066]}>
          <boxGeometry args={[0.05, 0.02, 0.004]} />
          <meshBasicMaterial
            color={charging ? LAMP : state.status === 'DOCKED' ? '#22c55e' : '#3f3f46'}
            toneMapped={false}
          />
        </mesh>
      </group>
      <group ref={body}>
        <mesh position={[0, 0.045, 0]} castShadow>
          <cylinderGeometry args={[0.17, 0.17, 0.08, 32]} />
          <meshStandardMaterial color="#e4e4e7" roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.088, -0.02]}>
          <cylinderGeometry args={[0.05, 0.05, 0.012, 20]} />
          <meshStandardMaterial color="#3f3f46" />
        </mesh>
        {/* önündeki tampon ve dönen yan fırça */}
        <mesh position={[0, 0.045, 0.15]}>
          <boxGeometry args={[0.22, 0.05, 0.04]} />
          <meshStandardMaterial color="#52525b" />
        </mesh>
        <mesh ref={brush} position={[0.12, 0.008, 0.11]}>
          <cylinderGeometry args={[0.05, 0.05, 0.006, 3]} />
          <meshStandardMaterial color="#71717a" />
        </mesh>
        <mesh position={[0, 0.092, 0.08]}>
          <boxGeometry args={[0.04, 0.004, 0.012]} />
          <meshBasicMaterial color={state.status === 'CLEANING' ? '#38bdf8' : '#3f3f46'} toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}

/** Robot çim biçme makinesi: yeşil gövde, iki büyük arka tekerlek, alttaki dönen bıçak; şarj tabanı çimde. */
function MowerBody({
  body,
  brush,
  charging,
  working,
}: {
  body: RefObject<THREE.Group | null>
  brush: RefObject<THREE.Mesh | null>
  charging: boolean
  working: boolean
}) {
  return (
    <group>
      {/* şarj tabanı ve küçük kulesi */}
      <group rotation-y={Math.PI / 2}>
        <mesh position={[0, 0.012, 0.15]} receiveShadow>
          <boxGeometry args={[0.6, 0.024, 0.7]} />
          <meshStandardMaterial color="#3f3f46" roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.14, -0.15]} castShadow>
          <boxGeometry args={[0.34, 0.26, 0.12]} />
          <meshStandardMaterial color="#27272a" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.22, -0.088]}>
          <boxGeometry args={[0.06, 0.02, 0.004]} />
          <meshBasicMaterial color={charging ? LAMP : '#22c55e'} toneMapped={false} />
        </mesh>
      </group>
      <group ref={body}>
        <mesh position={[0, 0.13, 0]} castShadow>
          <boxGeometry args={[0.46, 0.14, 0.62]} />
          <meshStandardMaterial color="#3f7d3a" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.215, -0.04]} castShadow>
          <boxGeometry args={[0.34, 0.05, 0.36]} />
          <meshStandardMaterial color="#1f2a1e" roughness={0.4} />
        </mesh>
        {/* durdurma düğmesi */}
        <mesh position={[0, 0.245, -0.04]}>
          <cylinderGeometry args={[0.04, 0.04, 0.012, 16]} />
          <meshStandardMaterial color="#dc2626" />
        </mesh>
        {[-1, 1].map((sx) => (
          <mesh key={sx} position={[sx * 0.25, 0.1, -0.2]} rotation-z={Math.PI / 2} castShadow>
            <cylinderGeometry args={[0.1, 0.1, 0.06, 20]} />
            <meshStandardMaterial color="#18181b" roughness={0.9} />
          </mesh>
        ))}
        {[-1, 1].map((sx) => (
          <mesh key={sx} position={[sx * 0.18, 0.05, 0.24]} rotation-z={Math.PI / 2}>
            <cylinderGeometry args={[0.05, 0.05, 0.04, 14]} />
            <meshStandardMaterial color="#18181b" roughness={0.9} />
          </mesh>
        ))}
        <mesh ref={brush} position={[0, 0.03, 0.05]}>
          <cylinderGeometry args={[0.16, 0.16, 0.008, 3]} />
          <meshStandardMaterial color="#a1a1aa" metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.2, 0.3]}>
          <boxGeometry args={[0.2, 0.02, 0.012]} />
          <meshBasicMaterial color={working ? '#86efac' : '#3f3f46'} toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}
