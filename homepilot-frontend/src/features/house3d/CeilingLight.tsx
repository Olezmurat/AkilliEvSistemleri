import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { damp } from './damp'

/*
 * Tavan armatürü: odanın asıl ışığı. Kök tavanın hemen altında, armatür aşağı sarkar. Açıkken
 * difüzör parlar ve aşağıya yumuşak, geniş bir ışık düşer; parlaklık ikisini birlikte ayarlar.
 * Gölgeyi yalnızca içinde bulunulan odanın lambası düşürür (castShadow).
 */
export function CeilingLight({
  on,
  brightness,
  castShadow,
}: {
  on: boolean
  brightness: number
  castShadow: boolean
}) {
  const light = useRef<THREE.PointLight>(null)
  const diffuser = useRef<THREE.MeshStandardMaterial>(null)
  const target = on ? 0.25 + (brightness / 100) * 0.75 : 0
  useFrame(({ invalidate }, delta) => {
    if (light.current)
      light.current.intensity = damp(light.current.intensity, target * 16, 8, delta, invalidate)
    if (diffuser.current)
      diffuser.current.emissiveIntensity = damp(
        diffuser.current.emissiveIntensity,
        target * 2.2,
        8,
        delta,
        invalidate,
      )
  })
  return (
    <group>
      {/* tavan göbeği ve ince askı */}
      <mesh position={[0, -0.01, 0]}>
        <cylinderGeometry args={[0.09, 0.09, 0.02, 24]} />
        <meshStandardMaterial color="#d4d4d8" roughness={0.5} />
      </mesh>
      <mesh position={[0, -0.09, 0]}>
        <cylinderGeometry args={[0.008, 0.008, 0.16, 6]} />
        <meshStandardMaterial color="#52525b" metalness={0.5} roughness={0.4} />
      </mesh>
      {/* yassı disk armatür: üstte metal kasa, altta opal difüzör */}
      <mesh position={[0, -0.19, 0]} castShadow>
        <cylinderGeometry args={[0.3, 0.32, 0.05, 40]} />
        <meshStandardMaterial color="#e4e4e7" metalness={0.3} roughness={0.45} />
      </mesh>
      <mesh position={[0, -0.216, 0]} rotation-x={Math.PI / 2}>
        <circleGeometry args={[0.29, 40]} />
        <meshStandardMaterial
          ref={diffuser}
          color="#fff4dc"
          emissive="#ffd28a"
          emissiveIntensity={0}
          toneMapped={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      <pointLight
        ref={light}
        position={[0, -0.35, 0]}
        color="#ffd9a0"
        intensity={0}
        distance={9}
        decay={1.5}
        castShadow={castShadow}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.002}
      />
    </group>
  )
}
