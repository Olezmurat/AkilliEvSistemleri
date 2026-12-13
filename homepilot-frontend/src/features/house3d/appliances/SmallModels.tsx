import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { damp } from '../damp'
import { ambientInvalidate } from '../ambient'

/** Akıllı hoparlör (ayaklı kule): açıkken tepesindeki ışık halkası müzikle soluk alıp verir. */
export function Speaker({ on, animate }: { on: boolean; animate: boolean }) {
  const ring = useRef<THREE.MeshBasicMaterial>(null)
  useFrame(({ clock, invalidate }) => {
    if (!ring.current) return
    ring.current.opacity = on
      ? animate
        ? 0.55 + 0.45 * Math.abs(Math.sin(clock.elapsedTime * 2.4))
        : 1
      : 0.15
    if (on && animate) ambientInvalidate(invalidate)
  })
  return (
    <group>
      <mesh position={[0, 0.45, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.11, 0.9, 24]} />
        <meshStandardMaterial color="#3f3f46" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.905, 0]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.06, 0.09, 32]} />
        <meshBasicMaterial ref={ring} color="#7dd3fc" transparent opacity={0.15} toneMapped={false} />
      </mesh>
    </group>
  )
}

/** Termosifon: duvara asılı tank; açıkken (ısıtırken) gösterge kırmızı yanar. */
export function WaterHeater({ on }: { on: boolean }) {
  return (
    <group>
      <mesh castShadow>
        <cylinderGeometry args={[0.2, 0.2, 0.75, 28]} />
        <meshStandardMaterial color="#f4f4f5" roughness={0.35} />
      </mesh>
      <mesh position={[0, -0.18, 0.2]}>
        <circleGeometry args={[0.03, 16]} />
        <meshBasicMaterial color={on ? '#ef4444' : '#52525b'} toneMapped={!on} />
      </mesh>
      {[-0.08, 0.08].map((x) => (
        <mesh key={x} position={[x, -0.45, 0]}>
          <cylinderGeometry args={[0.012, 0.012, 0.16, 8]} />
          <meshStandardMaterial color="#a1a1aa" metalness={0.8} />
        </mesh>
      ))}
    </group>
  )
}

/** Havlupan: duvara asılı merdiven; açıkken boruları sıcak turuncu kızarır. */
export function TowelRail({ on }: { on: boolean }) {
  const mats = useRef<(THREE.MeshStandardMaterial | null)[]>([])
  useFrame(({ invalidate }, delta) => {
    for (const m of mats.current) {
      if (m) m.emissiveIntensity = damp(m.emissiveIntensity, on ? 0.6 : 0, 3, delta, invalidate)
    }
  })
  const bars = [0.1, 0.25, 0.4, 0.55, 0.7, 0.85]
  return (
    <group position={[0, 0, 0.05]}>
      {[-0.22, 0.22].map((x) => (
        <mesh key={x} position={[x, 0.45, 0]}>
          <cylinderGeometry args={[0.015, 0.015, 0.95, 8]} />
          <meshStandardMaterial color="#e4e4e7" metalness={0.7} roughness={0.25} />
        </mesh>
      ))}
      {bars.map((y, i) => (
        <mesh key={y} position={[0, y, 0]} rotation-z={Math.PI / 2}>
          <cylinderGeometry args={[0.01, 0.01, 0.44, 8]} />
          <meshStandardMaterial
            ref={(m) => void (mats.current[i] = m)}
            color="#e4e4e7"
            emissive="#f97316"
            emissiveIntensity={0}
            metalness={0.6}
            roughness={0.3}
          />
        </mesh>
      ))}
      {/* asılı havlu */}
      <mesh position={[0, 0.5, 0.025]}>
        <boxGeometry args={[0.34, 0.42, 0.02]} />
        <meshStandardMaterial color="#93c5fd" roughness={1} />
      </mesh>
    </group>
  )
}

/**
 * Gaz, duman ya da su kaçak dedektörü. Tavandakiler aşağı bakan diskler; su kaçak sensörü yerde.
 * Alarmda kırmızı ışık saniyede iki kez yanıp söner; su kaçağında yerde birikinti büyür.
 */
export function Detector({
  kind,
  alarm,
  animate,
}: {
  kind: 'ceiling' | 'floor'
  alarm: boolean
  animate: boolean
}) {
  const led = useRef<THREE.MeshBasicMaterial>(null)
  const glow = useRef<THREE.PointLight>(null)
  const puddle = useRef<THREE.Mesh>(null)
  useFrame(({ clock, invalidate }, delta) => {
    const blink = alarm ? (animate ? (Math.sin(clock.elapsedTime * Math.PI * 4) > 0 ? 1 : 0.15) : 1) : 0
    if (led.current)
      led.current.color.set(alarm ? '#ef4444' : '#22c55e').multiplyScalar(alarm ? 1 + blink * 2 : 0.6)
    if (glow.current) glow.current.intensity = blink * 1.2
    if (puddle.current) {
      const s = damp(puddle.current.scale.x, alarm ? 1 : 0.001, 0.8, delta, invalidate)
      puddle.current.scale.setScalar(s)
      puddle.current.visible = s > 0.01
    }
    if (alarm && animate) ambientInvalidate(invalidate)
  })
  const down = kind === 'ceiling'
  return (
    <group>
      <mesh position={[0, down ? -0.02 : 0.015, 0]}>
        <cylinderGeometry args={[0.07, 0.075, 0.035, 24]} />
        <meshStandardMaterial color="#fafafa" roughness={0.4} />
      </mesh>
      <mesh position={[0.03, down ? -0.039 : 0.034, 0]} rotation-x={down ? Math.PI / 2 : -Math.PI / 2}>
        <circleGeometry args={[0.01, 12]} />
        <meshBasicMaterial ref={led} color="#22c55e" toneMapped={false} />
      </mesh>
      <pointLight
        ref={glow}
        position={[0, down ? -0.15 : 0.15, 0]}
        color="#ef4444"
        intensity={0}
        distance={2.5}
        decay={2}
      />
      {!down && (
        <mesh ref={puddle} position={[0, 0.004, 0]} rotation-x={-Math.PI / 2} scale={0.001} visible={false}>
          <circleGeometry args={[0.55, 40]} />
          <meshStandardMaterial color="#60a5fa" transparent opacity={0.45} roughness={0.02} metalness={0.2} />
        </mesh>
      )}
    </group>
  )
}
