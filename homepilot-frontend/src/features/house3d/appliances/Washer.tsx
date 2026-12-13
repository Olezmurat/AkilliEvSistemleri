import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { LAMP } from '../DeviceModels'
import { ambientInvalidate } from '../ambient'

/**
 * Çamaşır makinesi (`kind="laundry"`, önden yüklemeli, tamburu çalışırken döner) ya da ankastre bulaşık
 * makinesi (`kind="dish"`, tezgâh altında, çalışırken durum ışığı nabız gibi yanar). Yerel +Z'ye bakar.
 */
export function Washer({
  kind,
  running,
  animate,
}: {
  kind: 'laundry' | 'dish'
  running: boolean
  animate: boolean
}) {
  const drum = useRef<THREE.Group>(null)
  const led = useRef<THREE.MeshBasicMaterial>(null)
  useFrame(({ clock, invalidate }, delta) => {
    if (!running) return
    if (drum.current && animate) drum.current.rotation.z += delta * Math.PI * 2 * 1.2
    if (led.current) led.current.opacity = animate ? 0.55 + 0.45 * Math.sin(clock.elapsedTime * 3) : 1
    if (animate) ambientInvalidate(invalidate)
  })
  if (kind === 'dish')
    return (
      <group>
        <mesh position={[0, 0.44, 0.303]}>
          <boxGeometry args={[0.58, 0.8, 0.012]} />
          <meshStandardMaterial color="#d4d4d8" metalness={0.6} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.79, 0.318]}>
          <boxGeometry args={[0.4, 0.02, 0.02]} />
          <meshStandardMaterial color="#71717a" metalness={0.8} roughness={0.25} />
        </mesh>
        <mesh position={[0.22, 0.06, 0.31]}>
          <boxGeometry args={[0.05, 0.012, 0.004]} />
          <meshBasicMaterial ref={led} color={running ? LAMP : '#3f3f46'} transparent toneMapped={!running} />
        </mesh>
      </group>
    )
  return (
    <group>
      <mesh position={[0, 0.425, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.6, 0.85, 0.58]} />
        <meshStandardMaterial color="#f4f4f5" roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.78, 0.292]}>
        <boxGeometry args={[0.56, 0.1, 0.006]} />
        <meshStandardMaterial color="#e4e4e7" />
      </mesh>
      <mesh position={[0.18, 0.78, 0.297]}>
        <boxGeometry args={[0.1, 0.035, 0.004]} />
        <meshBasicMaterial ref={led} color={running ? LAMP : '#3f3f46'} transparent toneMapped={!running} />
      </mesh>
      {/* kapak halkası, camın ardında dönen tambur */}
      <mesh position={[0, 0.4, 0.295]}>
        <torusGeometry args={[0.18, 0.03, 12, 36]} />
        <meshStandardMaterial color="#a1a1aa" metalness={0.7} roughness={0.25} />
      </mesh>
      <group ref={drum} position={[0, 0.4, 0.27]}>
        <mesh rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.16, 0.16, 0.02, 32]} />
          <meshStandardMaterial color="#3f3f46" roughness={0.6} />
        </mesh>
        {[0, 1, 2].map((i) => (
          <mesh
            key={i}
            position={[Math.cos((i * 2 * Math.PI) / 3) * 0.08, Math.sin((i * 2 * Math.PI) / 3) * 0.08, 0.015]}
          >
            <boxGeometry args={[0.09, 0.05, 0.01]} />
            <meshStandardMaterial color={['#60a5fa', '#f472b6', '#facc15'][i]} roughness={0.9} />
          </mesh>
        ))}
      </group>
      <mesh position={[0, 0.4, 0.3]}>
        <circleGeometry args={[0.16, 32]} />
        <meshStandardMaterial color="#bfdbfe" transparent opacity={0.25} roughness={0.05} />
      </mesh>
    </group>
  )
}
