import type { ReactNode } from 'react'
import { RoundedBox } from '@react-three/drei'
import type { FurniturePalette } from './furniturePalette'

type V3 = [number, number, number]

function Box({
  position,
  size,
  color,
  radius = 0.04,
  rotationY = 0,
}: {
  position: V3
  size: V3
  color: string
  radius?: number
  rotationY?: number
}) {
  return (
    <RoundedBox
      args={size}
      radius={Math.min(radius, Math.min(...size) / 2 - 0.001)}
      smoothness={3}
      position={position}
      rotation-y={rotationY}
      castShadow
      receiveShadow
    >
      <meshStandardMaterial color={color} roughness={0.85} />
    </RoundedBox>
  )
}

function Rug({
  position,
  size,
  color,
}: {
  position: [number, number]
  size: [number, number]
  color: string
}) {
  return (
    <mesh position={[position[0], 0.006, position[1]]} rotation-x={-Math.PI / 2} receiveShadow>
      <planeGeometry args={size} />
      <meshStandardMaterial color={color} roughness={1} />
    </mesh>
  )
}

function Plant({ position, p }: { position: [number, number]; p: FurniturePalette }) {
  return (
    <group position={[position[0], 0, position[1]]}>
      <mesh position={[0, 0.18, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.12, 0.36, 20]} />
        <meshStandardMaterial color={p.white} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.62, 0]} castShadow>
        <icosahedronGeometry args={[0.32, 1]} />
        <meshStandardMaterial color={p.plant} roughness={0.9} flatShading />
      </mesh>
      <mesh position={[0.12, 0.85, 0.05]} castShadow>
        <icosahedronGeometry args={[0.2, 1]} />
        <meshStandardMaterial color={p.plant} roughness={0.9} flatShading />
      </mesh>
    </group>
  )
}

function Chair({ position, rotationY, p }: { position: V3; rotationY: number; p: FurniturePalette }) {
  return (
    <group position={position} rotation-y={rotationY}>
      <Box position={[0, 0.45, 0]} size={[0.42, 0.05, 0.42]} color={p.wood} radius={0.02} />
      <Box position={[0, 0.72, -0.19]} size={[0.42, 0.5, 0.04]} color={p.wood} radius={0.02} />
      {[
        [-0.18, -0.18],
        [0.18, -0.18],
        [-0.18, 0.18],
        [0.18, 0.18],
      ].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.22, z]} castShadow>
          <cylinderGeometry args={[0.02, 0.02, 0.44, 8]} />
          <meshStandardMaterial color={p.woodDark} />
        </mesh>
      ))}
    </group>
  )
}

/** Salon: ön duvardaki kanepe arka duvardaki TV'ye bakar, arada sehpa ve halı; ön sağ köşede bitki. */
function LivingRoom({ x0, z0, w, d, p }: RoomBox) {
  const cx = x0 + w / 2
  return (
    <>
      <Rug position={[cx, z0 + 2.3]} size={[3.2, 2.2]} color={p.rug} />
      {/* ön duvara yaslı kanepe arka duvardaki TV'ye bakar; grup 180° döndürülür, ölçüler ön duvardan */}
      <group position={[cx, 0, z0 + d]} rotation-y={Math.PI}>
        {/* kanepe: oturak, sırt, iki kol */}
        <Box position={[0, 0.22, 1.25]} size={[2.4, 0.44, 0.95]} color={p.fabric} radius={0.08} />
        <Box position={[0, 0.6, 0.86]} size={[2.4, 0.6, 0.22]} color={p.fabricDark} radius={0.08} />
        <Box position={[-1.12, 0.38, 1.25]} size={[0.2, 0.42, 0.95]} color={p.fabricDark} radius={0.06} />
        <Box position={[1.12, 0.38, 1.25]} size={[0.2, 0.42, 0.95]} color={p.fabricDark} radius={0.06} />
        <Box position={[-0.55, 0.5, 1.2]} size={[1.0, 0.14, 0.75]} color={p.fabric} radius={0.06} />
        <Box position={[0.55, 0.5, 1.2]} size={[1.0, 0.14, 0.75]} color={p.fabric} radius={0.06} />
        {/* sehpa */}
        <Box position={[0, 0.36, 2.45]} size={[1.2, 0.06, 0.6]} color={p.wood} radius={0.02} />
        <Box position={[0, 0.17, 2.45]} size={[1.05, 0.34, 0.45]} color={p.woodDark} radius={0.02} />
      </group>
      <Plant position={[x0 + w - 0.45, z0 + d - 0.45]} p={p} />
    </>
  )
}

/** Yatak odası: başlığı arka duvarda çift kişilik yatak, iki komodin; ön solda çalışma masası. */
function Bedroom({ x0, z0, d, p }: RoomBox) {
  const bx = x0 + 4.4
  return (
    <>
      <Rug position={[bx, z0 + 1.7]} size={[2.6, 1.8]} color={p.rug} />
      <Box position={[bx, 0.2, z0 + 1.15]} size={[1.7, 0.4, 2.1]} color={p.woodDark} radius={0.04} />
      <Box position={[bx, 0.47, z0 + 1.2]} size={[1.62, 0.16, 1.95]} color={p.white} radius={0.07} />
      <Box position={[bx, 0.52, z0 + 1.65]} size={[1.64, 0.1, 1.1]} color={p.fabric} radius={0.05} />
      <Box position={[bx - 0.42, 0.6, z0 + 0.38]} size={[0.62, 0.14, 0.34]} color={p.white} radius={0.06} />
      <Box position={[bx + 0.42, 0.6, z0 + 0.38]} size={[0.62, 0.14, 0.34]} color={p.white} radius={0.06} />
      <Box position={[bx, 0.62, z0 + 0.12]} size={[1.8, 1.0, 0.08]} color={p.woodDark} radius={0.03} />
      <Box position={[bx - 1.2, 0.25, z0 + 0.32]} size={[0.42, 0.5, 0.4]} color={p.wood} radius={0.03} />
      <Box position={[bx + 1.2, 0.25, z0 + 0.32]} size={[0.42, 0.5, 0.4]} color={p.wood} radius={0.03} />
      {/* çalışma köşesi */}
      <Box position={[x0 + 1.4, 0.72, z0 + d - 0.42]} size={[1.2, 0.05, 0.6]} color={p.wood} radius={0.02} />
      <Box
        position={[x0 + 0.85, 0.36, z0 + d - 0.42]}
        size={[0.06, 0.72, 0.56]}
        color={p.woodDark}
        radius={0.01}
      />
      <Box
        position={[x0 + 1.95, 0.36, z0 + d - 0.42]}
        size={[0.06, 0.72, 0.56]}
        color={p.woodDark}
        radius={0.01}
      />
      <Chair position={[x0 + 1.4, 0, z0 + d - 1.0]} rotationY={Math.PI} p={p} />
    </>
  )
}

/** Banyo: arka duvarda küvet, sağ duvarda lavabo ve klozet, paspas. */
function Bathroom({ x0, z0, w, p }: RoomBox) {
  return (
    <>
      <group position={[x0 + 2.5, 0, z0 + 0.48]}>
        <Box position={[0, 0.28, 0]} size={[1.7, 0.56, 0.75]} color={p.white} radius={0.12} />
        <mesh position={[0, 0.5, 0]}>
          <boxGeometry args={[1.5, 0.08, 0.56]} />
          <meshStandardMaterial color="#9fc7e3" roughness={0.1} metalness={0.1} />
        </mesh>
      </group>
      <group position={[x0 + w - 0.3, 0, z0 + 1.9]}>
        <Box position={[0, 0.42, 0]} size={[0.45, 0.84, 0.6]} color={p.wood} radius={0.03} />
        <Box position={[0, 0.88, 0]} size={[0.44, 0.08, 0.5]} color={p.white} radius={0.04} />
        <mesh position={[0.2, 1.4, 0]}>
          <boxGeometry args={[0.03, 0.7, 0.5]} />
          <meshStandardMaterial color="#cfe3ef" roughness={0.05} metalness={0.6} />
        </mesh>
      </group>
      <group position={[x0 + w - 0.38, 0, z0 + 2.9]}>
        <Box position={[0, 0.2, 0]} size={[0.55, 0.4, 0.38]} color={p.white} radius={0.12} />
        <Box position={[0.22, 0.55, 0]} size={[0.14, 0.5, 0.38]} color={p.white} radius={0.05} />
      </group>
      <Rug position={[x0 + 2.4, z0 + 1.15]} size={[0.9, 0.5]} color={p.fabric} />
    </>
  )
}

/** Mutfak: arka sağ köşede buzdolabı, sağ duvar boyunca tezgâh, ortada yuvarlak masa ve iki sandalye. */
function Kitchen({ x0, z0, w, p }: RoomBox) {
  return (
    <>
      <Box position={[x0 + w - 0.42, 0.9, z0 + 0.45]} size={[0.7, 1.8, 0.7]} color={p.white} radius={0.05} />
      <mesh position={[x0 + w - 0.78, 1.15, z0 + 0.62]}>
        <boxGeometry args={[0.02, 0.5, 0.03]} />
        <meshStandardMaterial color={p.metal} metalness={0.7} roughness={0.3} />
      </mesh>
      <Box position={[x0 + w - 0.35, 0.45, z0 + 2.0]} size={[0.6, 0.9, 2.0]} color={p.white} radius={0.02} />
      <Box
        position={[x0 + w - 0.35, 0.92, z0 + 2.0]}
        size={[0.64, 0.05, 2.04]}
        color={p.woodDark}
        radius={0.01}
      />
      <mesh position={[x0 + w - 0.35, 0.95, z0 + 2.3]}>
        <boxGeometry args={[0.4, 0.02, 0.5]} />
        <meshStandardMaterial color={p.metal} metalness={0.8} roughness={0.25} />
      </mesh>
      <group position={[x0 + 1.4, 0, z0 + 2.2]}>
        <mesh position={[0, 0.74, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.5, 0.5, 0.05, 40]} />
          <meshStandardMaterial color={p.wood} roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.37, 0]} castShadow>
          <cylinderGeometry args={[0.05, 0.08, 0.72, 12]} />
          <meshStandardMaterial color={p.woodDark} />
        </mesh>
        <Chair position={[-0.62, 0, 0]} rotationY={Math.PI / 2} p={p} />
        <Chair position={[0.62, 0, 0]} rotationY={-Math.PI / 2} p={p} />
      </group>
    </>
  )
}

/** Koridor: yolluk halı ve kapı yanında askılık. */
function Hallway({ x0, z0, w, d, p }: RoomBox) {
  return (
    <>
      <Rug position={[x0 + w / 2, z0 + d - 2.2]} size={[0.8, 3.2]} color={p.rug} />
      <group position={[x0 + w - 0.28, 0, z0 + d - 0.55]}>
        <mesh position={[0, 0.85, 0]} castShadow>
          <cylinderGeometry args={[0.025, 0.025, 1.7, 8]} />
          <meshStandardMaterial color={p.woodDark} />
        </mesh>
        <mesh position={[0, 0.02, 0]}>
          <cylinderGeometry args={[0.18, 0.2, 0.04, 16]} />
          <meshStandardMaterial color={p.woodDark} />
        </mesh>
        <Box position={[0.02, 1.35, 0]} size={[0.16, 0.55, 0.3]} color={p.fabricDark} radius={0.06} />
      </group>
    </>
  )
}

interface RoomBox {
  x0: number
  z0: number
  w: number
  d: number
  p: FurniturePalette
}

const BY_NAME: Record<string, (props: RoomBox) => ReactNode> = {
  Salon: LivingRoom,
  'Yatak Odası': Bedroom,
  Banyo: Bathroom,
  Mutfak: Kitchen,
  Koridor: Hallway,
}

/** Odanın eşyaları; planda tanımlı olmayan (sonradan eklenen) odalar boş kalır. */
export function Furniture({ name, ...box }: RoomBox & { name: string }) {
  const Room = BY_NAME[name]
  return Room ? <Room {...box} /> : null
}
