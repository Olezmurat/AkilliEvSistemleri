import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { damp } from '../damp'
import { LAMP } from '../DeviceModels'
import { ambientInvalidate } from '../ambient'

/*
 * Bahçe cihazları (taş yol boyunca alçak direk lambalar, garaj yolundaki araç şarj istasyonu) ve çocuk
 * odasındaki gece lambası.
 * Konumlar cihazın yerine göredir (layout.ts byName).
 */

/** Yol lambalarının cihaz yerine göre konumu: taş yolun iki yanında üç çift */
const BOLLARDS: [number, number][] = [
  [-0.75, 0.7],
  [0.75, 0.7],
  [-0.75, 2.3],
  [0.75, 2.3],
  [-0.75, 3.9],
  [0.75, 3.9],
]

/** Bahçe aydınlatması: açıkken başlıkları sıcak beyaz yanar, yola hafif ışık düşer. */
export function GardenLights({ on, brightness }: { on: boolean; brightness: number }) {
  const level = on ? brightness / 100 : 0
  return (
    <group>
      {BOLLARDS.map(([x, z]) => (
        <group key={`${x},${z}`} position={[x, 0, z]}>
          <mesh position={[0, 0.3, 0]} castShadow>
            <cylinderGeometry args={[0.05, 0.06, 0.6, 12]} />
            <meshStandardMaterial color="#2a2a2e" metalness={0.5} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.63, 0]}>
            <cylinderGeometry args={[0.065, 0.065, 0.06, 16]} />
            <meshStandardMaterial
              color={on ? '#fff3d6' : '#52525b'}
              emissive={on ? LAMP : '#000000'}
              emissiveIntensity={on ? 5 * level : 0}
              toneMapped={!on}
            />
          </mesh>
          <mesh position={[0, 0.675, 0]}>
            <cylinderGeometry args={[0.08, 0.08, 0.02, 16]} />
            <meshStandardMaterial color="#2a2a2e" metalness={0.5} roughness={0.4} />
          </mesh>
        </group>
      ))}
      {on && <pointLight position={[0, 0.9, 2.3]} intensity={4.5 * level} distance={7} color="#ffd9a0" />}
    </group>
  )
}

/**
 * Araç şarj istasyonu: ince direk, ekranlı kutu, halka LED. Şarj sürerken LED yavaşça nefes alır ve
 * kablo araca bağlıdır; kapalıyken kablo direğe sarılı durur.
 */
export function EvCharger({ on, animate }: { on: boolean; animate: boolean }) {
  const ring = useRef<THREE.MeshStandardMaterial>(null)
  useFrame(({ clock, invalidate }, delta) => {
    const m = ring.current
    if (!m) return
    const target = on ? (animate ? 1.6 + Math.sin(clock.elapsedTime * 2.4) * 0.9 : 1.6) : 0
    m.emissiveIntensity = on && animate ? target : damp(m.emissiveIntensity, target, 8, delta, invalidate)
    if (on && animate) ambientInvalidate(invalidate)
  })
  return (
    <group>
      <mesh position={[0, 0.02, 0]} receiveShadow>
        <boxGeometry args={[0.36, 0.04, 0.36]} />
        <meshStandardMaterial color="#a1a1aa" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.6, 0]} castShadow>
        <boxGeometry args={[0.12, 1.2, 0.12]} />
        <meshStandardMaterial color="#e4e4e7" roughness={0.4} />
      </mesh>
      <mesh position={[0, 1.05, 0.08]} castShadow>
        <boxGeometry args={[0.26, 0.36, 0.08]} />
        <meshStandardMaterial color="#27272a" roughness={0.35} />
      </mesh>
      <mesh position={[0, 1.1, 0.123]}>
        <torusGeometry args={[0.06, 0.012, 8, 28]} />
        <meshStandardMaterial
          ref={ring}
          color="#0f172a"
          emissive="#22c55e"
          emissiveIntensity={on ? 1.6 : 0}
          toneMapped={false}
        />
      </mesh>
      {on ? (
        // kablo direkten araca: aşağı sarkan yay
        <mesh castShadow>
          <tubeGeometry
            args={[
              new THREE.CatmullRomCurve3([
                new THREE.Vector3(0.06, 0.95, 0.12),
                new THREE.Vector3(0.1, 0.25, 0.5),
                new THREE.Vector3(0.05, 0.35, 1.05),
                new THREE.Vector3(0, 0.75, 1.35),
              ]),
              24,
              0.018,
              6,
              false,
            ]}
          />
          <meshStandardMaterial color="#18181b" roughness={0.7} />
        </mesh>
      ) : (
        <mesh position={[0, 0.7, 0.14]} rotation-x={Math.PI / 2}>
          <torusGeometry args={[0.1, 0.018, 6, 20]} />
          <meshStandardMaterial color="#18181b" roughness={0.7} />
        </mesh>
      )}
    </group>
  )
}

/** Garaj yolunda park etmiş elektrikli otomobil: alçak poligonlu gövde, kabin camı, tekerlekler. */
export function ParkedCar({ color }: { color: string }) {
  const wheels: [number, number][] = [
    [-0.78, 1.35],
    [0.78, 1.35],
    [-0.78, -1.35],
    [0.78, -1.35],
  ]
  return (
    <group>
      <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.75, 0.55, 4.3]} />
        <meshStandardMaterial color={color} metalness={0.55} roughness={0.32} />
      </mesh>
      <mesh position={[0, 0.98, -0.2]} castShadow>
        <boxGeometry args={[1.5, 0.45, 2.2]} />
        <meshStandardMaterial color="#1c2230" metalness={0.3} roughness={0.12} />
      </mesh>
      {/* farlar ve stoplar */}
      {[-0.6, 0.6].map((x) => (
        <group key={x}>
          <mesh position={[x, 0.58, 2.151]}>
            <boxGeometry args={[0.38, 0.08, 0.01]} />
            <meshStandardMaterial color="#e5e7eb" emissive="#ffffff" emissiveIntensity={0.3} />
          </mesh>
          <mesh position={[x, 0.62, -2.151]}>
            <boxGeometry args={[0.38, 0.07, 0.01]} />
            <meshStandardMaterial color="#7f1d1d" emissive="#b91c1c" emissiveIntensity={0.4} />
          </mesh>
        </group>
      ))}
      {wheels.map(([x, z]) => (
        <mesh key={`${x},${z}`} position={[x, 0.32, z]} rotation-z={Math.PI / 2} castShadow>
          <cylinderGeometry args={[0.32, 0.32, 0.24, 20]} />
          <meshStandardMaterial color="#141416" roughness={0.9} />
        </mesh>
      ))}
    </group>
  )
}

/** Prize takılan gece lambası: küçük kubbe, açıkken kehribar yanar ve yakınına loş ışık verir. */
export function NightLight({ on, brightness }: { on: boolean; brightness: number }) {
  const level = on ? Math.max(0.15, brightness / 100) : 0
  return (
    <group>
      <mesh position={[0, 0, 0.012]}>
        <boxGeometry args={[0.08, 0.12, 0.024]} />
        <meshStandardMaterial color="#f4f4f5" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0, 0.03]} rotation-x={Math.PI / 2}>
        <sphereGeometry args={[0.045, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial
          color={on ? '#fff1cf' : '#e4e4e7'}
          emissive={on ? LAMP : '#000000'}
          emissiveIntensity={on ? 3 * level : 0}
          toneMapped={!on}
        />
      </mesh>
      {on && <pointLight position={[0, 0.05, 0.25]} intensity={1.4 * level + 0.3} distance={2.4} color="#ffc98a" />}
    </group>
  )
}
