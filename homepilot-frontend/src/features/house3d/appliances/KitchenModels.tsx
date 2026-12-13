import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { damp } from '../damp'
import { ambientInvalidate } from '../ambient'

/*
 * Mutfak cihazları. Hepsi yerel +Z'ye (odaya) bakar; tezgâhtaki cihazların ön yüzü tezgâhın ön
 * yüzüyle (yerel z = 0,3) hizalıdır.
 */

const STEEL = '#c8ccd2'
const GLASS = '#1c1917'
const EMBER = '#fb923c'

/** Ankastre fırın ve üstündeki ocak: açıkken camı fırının sıcaklığıyla turuncu yanar, içi aydınlanır. */
export function Oven({ on, currentTemp, animate }: { on: boolean; currentTemp: number; animate: boolean }) {
  const glass = useRef<THREE.MeshStandardMaterial>(null)
  const light = useRef<THREE.PointLight>(null)
  const heat = Math.max(0, Math.min(1, (currentTemp - 30) / 200))
  useFrame(({ clock, invalidate }, delta) => {
    // sıcakken hafifçe titreşen kor ışığı
    const flicker = on && animate ? 1 + Math.sin(clock.elapsedTime * 7) * 0.06 : 1
    if (glass.current)
      glass.current.emissiveIntensity = damp(
        glass.current.emissiveIntensity,
        heat * 2.2 * flicker,
        4,
        delta,
        invalidate,
      )
    if (light.current)
      light.current.intensity = damp(light.current.intensity, heat * 1.6 * flicker, 4, delta, invalidate)
    if (on && animate && heat > 0.05) ambientInvalidate(invalidate)
  })
  return (
    <group>
      <mesh position={[0, 0.45, 0.303]}>
        <boxGeometry args={[0.58, 0.6, 0.012]} />
        <meshStandardMaterial color={STEEL} metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.42, 0.311]}>
        <boxGeometry args={[0.46, 0.36, 0.006]} />
        <meshStandardMaterial
          ref={glass}
          color={GLASS}
          emissive={EMBER}
          emissiveIntensity={0}
          roughness={0.15}
          toneMapped={false}
        />
      </mesh>
      {/* tutamak ve ekran şeridi */}
      <mesh position={[0, 0.66, 0.325]}>
        <boxGeometry args={[0.42, 0.022, 0.022]} />
        <meshStandardMaterial color="#71717a" metalness={0.8} roughness={0.25} />
      </mesh>
      <mesh position={[0.18, 0.72, 0.311]}>
        <boxGeometry args={[0.12, 0.035, 0.004]} />
        <meshBasicMaterial color={on ? EMBER : '#3f3f46'} toneMapped={!on} />
      </mesh>
      <pointLight
        ref={light}
        position={[0, 0.42, 0.45]}
        color={EMBER}
        intensity={0}
        distance={1.6}
        decay={2}
      />
      {/* ocak: tezgâhın üstünde siyah cam, dört göz */}
      <mesh position={[0, 0.952, 0]}>
        <boxGeometry args={[0.56, 0.008, 0.5]} />
        <meshStandardMaterial color={GLASS} roughness={0.1} metalness={0.2} />
      </mesh>
      {[
        [-0.13, -0.11],
        [0.13, -0.11],
        [-0.13, 0.12],
        [0.13, 0.12],
      ].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.957, z]} rotation-x={-Math.PI / 2}>
          <ringGeometry args={[0.06, 0.075, 28]} />
          <meshBasicMaterial color="#52525b" />
        </mesh>
      ))}
    </group>
  )
}

/** Buzdolabı: kapı temas sensörü açık derken kapı 70° açılır, iç ışık yanar. Çalışırken ön ekranı mavi. */
export function Fridge({ on, doorOpen }: { on: boolean; doorOpen: boolean }) {
  const door = useRef<THREE.Group>(null)
  const inner = useRef<THREE.PointLight>(null)
  useFrame(({ invalidate }, delta) => {
    if (door.current)
      door.current.rotation.y = damp(door.current.rotation.y, doorOpen ? -1.22 : 0, 5, delta, invalidate)
    if (inner.current)
      inner.current.intensity = damp(inner.current.intensity, doorOpen && on ? 1.4 : 0, 8, delta, invalidate)
  })
  return (
    <group>
      <mesh position={[0, 0.9, -0.02]} castShadow receiveShadow>
        <boxGeometry args={[0.7, 1.8, 0.66]} />
        <meshStandardMaterial color="#e7e5e4" roughness={0.35} />
      </mesh>
      {/* iç hacim: kapı açılınca görünen aydınlık raflar */}
      <mesh position={[0, 0.95, 0.312]}>
        <planeGeometry args={[0.6, 1.6]} />
        <meshStandardMaterial
          color="#f8fafc"
          emissive="#eef6ff"
          emissiveIntensity={doorOpen && on ? 0.9 : 0.05}
        />
      </mesh>
      {[0.5, 0.9, 1.3].map((y) => (
        <mesh key={y} position={[0, y, 0.3]}>
          <boxGeometry args={[0.58, 0.012, 0.04]} />
          <meshStandardMaterial color="#cbd5e1" transparent opacity={0.8} />
        </mesh>
      ))}
      <pointLight ref={inner} position={[0, 1.1, 0.5]} color="#e0f2fe" intensity={0} distance={2} decay={2} />
      {/* kapı arka köşedeki menteşesinden döner */}
      <group ref={door} position={[-0.35, 0, 0.33]}>
        <mesh position={[0.35, 0.9, 0.025]} castShadow>
          <boxGeometry args={[0.7, 1.78, 0.05]} />
          <meshStandardMaterial color="#f4f4f5" roughness={0.3} />
        </mesh>
        <mesh position={[0.62, 1.15, 0.065]}>
          <boxGeometry args={[0.025, 0.5, 0.03]} />
          <meshStandardMaterial color="#a1a1aa" metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh position={[0.35, 1.5, 0.052]}>
          <boxGeometry args={[0.12, 0.05, 0.004]} />
          <meshBasicMaterial color={on ? '#38bdf8' : '#3f3f46'} toneMapped={!on} />
        </mesh>
      </group>
    </group>
  )
}

/** Davlumbaz: duvara asılı baca; açıkken altındaki lambalar ocağı aydınlatır. */
export function Hood({ on }: { on: boolean }) {
  const light = useRef<THREE.SpotLight>(null)
  useFrame(({ invalidate }, delta) => {
    if (light.current)
      light.current.intensity = damp(light.current.intensity, on ? 3 : 0, 8, delta, invalidate)
  })
  return (
    <group>
      <mesh position={[0, 0.06, 0]} castShadow>
        <boxGeometry args={[0.6, 0.12, 0.5]} />
        <meshStandardMaterial color={STEEL} metalness={0.75} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.45, -0.1]}>
        <boxGeometry args={[0.26, 0.7, 0.26]} />
        <meshStandardMaterial color={STEEL} metalness={0.75} roughness={0.28} />
      </mesh>
      {[-0.15, 0.15].map((x) => (
        <mesh key={x} position={[x, -0.002, 0.05]} rotation-x={Math.PI / 2}>
          <circleGeometry args={[0.035, 16]} />
          <meshBasicMaterial color={on ? '#fff7e6' : '#52525b'} toneMapped={!on} />
        </mesh>
      ))}
      <spotLight
        ref={light}
        position={[0, -0.02, 0.05]}
        angle={0.7}
        penumbra={0.6}
        distance={1.6}
        color="#fff1d6"
        intensity={0}
      />
    </group>
  )
}
