import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ambientInvalidate } from '../ambient'

/** Tavan vantilatörü: tavana asılı; açıkken pervane hızıyla (tur/s = hız) döner, kapanınca yavaşlayıp durur. */
export function CeilingFan({ on, speed, animate }: { on: boolean; speed: number; animate: boolean }) {
  const blades = useRef<THREE.Group>(null)
  const spin = useRef(0)
  useFrame(({ invalidate }, delta) => {
    const target = on && animate ? speed * Math.PI * 2 * 0.5 : 0
    spin.current = THREE.MathUtils.damp(spin.current, target, 1.5, Math.min(delta, 1 / 20))
    if (Math.abs(spin.current) < 0.01 && target === 0) {
      spin.current = 0
      return
    }
    if (blades.current) blades.current.rotation.y += spin.current * delta
    ambientInvalidate(invalidate)
  })
  return (
    <group>
      <mesh position={[0, -0.15, 0]}>
        <cylinderGeometry args={[0.015, 0.015, 0.3, 8]} />
        <meshStandardMaterial color="#52525b" metalness={0.6} />
      </mesh>
      <mesh position={[0, -0.34, 0]} castShadow>
        <cylinderGeometry args={[0.09, 0.11, 0.12, 20]} />
        <meshStandardMaterial color="#e7e5e4" roughness={0.4} />
      </mesh>
      <group ref={blades} position={[0, -0.36, 0]}>
        {[0, 1, 2, 3].map((i) => (
          <group key={i} rotation-y={(i * Math.PI) / 2}>
            <mesh position={[0.38, 0, 0]} rotation-x={0.12} castShadow>
              <boxGeometry args={[0.6, 0.012, 0.13]} />
              <meshStandardMaterial color="#a16207" roughness={0.6} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  )
}
