import { useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'

/*
 * Klozet, kodla: hazır CC0 modeli bulunamadı (Kenney'in OBJ'si bozuk, Poly Haven'da yok). Gövde ve
 * hazne döndürülmüş profilden (LatheGeometry) çıkar, oval olsun diye derinlikte uzatılır.
 * Kök zemindeki taban merkezi, önü +Z, ölçüler metre: 0.38 × 0.78 × 0.68 (gerçek klozete yakın).
 */

const v = (x: number, y: number) => new THREE.Vector2(x, y)

/** Zeminden hazne ağzına: tabanda geniş, belde ince, yukarıda haznenin dış kabuğuna açılır. */
const BODY_PROFILE = [
  v(0, 0),
  v(0.13, 0),
  v(0.135, 0.02),
  v(0.115, 0.12),
  v(0.11, 0.2),
  v(0.13, 0.27),
  v(0.165, 0.33),
  v(0.185, 0.37),
  v(0.19, 0.395),
  v(0.175, 0.4),
  // ağızdan içeri: haznenin iç yüzü, suya doğru daralır
  v(0.15, 0.39),
  v(0.1, 0.33),
  v(0.06, 0.29),
  v(0, 0.285),
]

function Glaze({ color }: { color: string }) {
  // sırlı seramik: beyaz, parlak, ince vernik katmanı
  return <meshPhysicalMaterial color={color} roughness={0.18} clearcoat={0.8} clearcoatRoughness={0.1} />
}

export function Toilet({ color }: { color: string }) {
  const body = useMemo(() => new THREE.LatheGeometry(BODY_PROFILE, 48), [])
  return (
    <group>
      {/* gövde + hazne: oval olsun diye Z'de uzatılır, haznenin ağzı öne kayık */}
      <mesh geometry={body} position={[0, 0, 0.06]} scale={[0.95, 1, 1.3]} castShadow receiveShadow>
        <Glaze color={color} />
      </mesh>
      {/* haznedeki su */}
      <mesh position={[0, 0.33, 0.06]} rotation-x={-Math.PI / 2} scale={[0.95, 1.3, 1]}>
        <circleGeometry args={[0.1, 32]} />
        <meshPhysicalMaterial
          color="#cfe6f2"
          roughness={0.02}
          transmission={0.4}
          transparent
          opacity={0.85}
        />
      </mesh>
      {/* oturak halkası ve kapalı kapak */}
      <mesh position={[0, 0.405, 0.07]} rotation-x={-Math.PI / 2} scale={[0.95, 1.3, 1]} castShadow>
        <torusGeometry args={[0.15, 0.028, 12, 48]} />
        <Glaze color={color} />
      </mesh>
      <mesh position={[0, 0.432, 0.065]} scale={[0.95, 1, 1.3]} castShadow>
        <cylinderGeometry args={[0.175, 0.18, 0.018, 48]} />
        <Glaze color={color} />
      </mesh>
      {/* menteşe bloğu */}
      <RoundedBox args={[0.24, 0.05, 0.08]} radius={0.02} position={[0, 0.42, -0.17]} castShadow>
        <Glaze color={color} />
      </RoundedBox>
      {/* rezervuar ve kapağı, arka duvara yaslı */}
      <RoundedBox
        args={[0.42, 0.36, 0.17]}
        radius={0.04}
        smoothness={4}
        position={[0, 0.6, -0.255]}
        castShadow
        receiveShadow
      >
        <Glaze color={color} />
      </RoundedBox>
      <RoundedBox args={[0.44, 0.04, 0.19]} radius={0.015} position={[0, 0.795, -0.255]} castShadow>
        <Glaze color={color} />
      </RoundedBox>
      {/* çift kademeli sifon düğmesi */}
      <mesh position={[0, 0.818, -0.255]}>
        <cylinderGeometry args={[0.028, 0.028, 0.008, 24]} />
        <meshStandardMaterial color="#d4d4d8" metalness={0.9} roughness={0.2} />
      </mesh>
    </group>
  )
}
