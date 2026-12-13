import type { ReactNode } from 'react'
import { RoundedBox } from '@react-three/drei'
import type { FurniturePalette } from './furniturePalette'
import { GlbSlot } from './GlbSlot'
import { SurfaceMaterial } from './Surface'
import { Toilet } from './Toilet'
import { livingCenterX } from './layout'
import type { ModelName } from './models'

/*
 * Eşyalar kutulardan kurulur. GlbSlot ile sarılı olanların GLB modeli varsa (models.ts) model görünür,
 * yoksa ya da yüklenemezse kutular kalır. Yuvanın konumu eşyanın zemindeki taban merkezi, önü +Z.
 */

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
  // Yün balıksırtı dokulu, kenarları zeminden hafif kalkık ince halı.
  return (
    <mesh position={[position[0], 0.008, position[1]]} receiveShadow>
      <boxGeometry args={[size[0], 0.016, size[1]]} />
      <SurfaceMaterial surface="rug" size={size} color={color} />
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

function Chair({
  position,
  rotationY,
  p,
  model,
}: {
  position: V3
  rotationY: number
  p: FurniturePalette
  model?: ModelName
}) {
  return (
    <group position={position} rotation-y={rotationY}>
      <GlbSlot name={model}>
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
      </GlbSlot>
    </group>
  )
}

/**
 * Salon: sağ yarıda oturma grubu (ön duvardaki kanepe arka duvardaki TV'ye bakar, arada sehpa ve halı),
 * sol yarıda dört kişilik yemek masası; ön sağ köşede bitki.
 */
function LivingRoom({ x0, z0, w, d, p }: RoomBox) {
  const cx = livingCenterX({ x: x0, w })
  const tx = x0 + 2.2
  const tz = z0 + 2.3
  return (
    <>
      <GlbSlot name="salon_hali" position={[cx, 0, z0 + 2.3]}>
        <Rug position={[cx, z0 + 2.3]} size={[3.2, 2.2]} color={p.rug} />
      </GlbSlot>
      {/* ön duvara yaslı kanepe arka duvardaki TV'ye bakar; grup 180° döndürülür, ölçüler ön duvardan */}
      <group position={[cx, 0, z0 + d]} rotation-y={Math.PI}>
        {/* kanepe: oturak, sırt, iki kol */}
        <GlbSlot name="salon_koltuk" position={[0, 0, 1.25]}>
          <Box position={[0, 0.22, 1.25]} size={[2.4, 0.44, 0.95]} color={p.fabric} radius={0.08} />
          <Box position={[0, 0.6, 0.86]} size={[2.4, 0.6, 0.22]} color={p.fabricDark} radius={0.08} />
          <Box position={[-1.12, 0.38, 1.25]} size={[0.2, 0.42, 0.95]} color={p.fabricDark} radius={0.06} />
          <Box position={[1.12, 0.38, 1.25]} size={[0.2, 0.42, 0.95]} color={p.fabricDark} radius={0.06} />
          <Box position={[-0.55, 0.5, 1.2]} size={[1.0, 0.14, 0.75]} color={p.fabric} radius={0.06} />
          <Box position={[0.55, 0.5, 1.2]} size={[1.0, 0.14, 0.75]} color={p.fabric} radius={0.06} />
        </GlbSlot>
        {/* sehpa */}
        <GlbSlot name="salon_sehpa" position={[0, 0, 2.45]}>
          <Box position={[0, 0.36, 2.45]} size={[1.2, 0.06, 0.6]} color={p.wood} radius={0.02} />
          <Box position={[0, 0.17, 2.45]} size={[1.05, 0.34, 0.45]} color={p.woodDark} radius={0.02} />
        </GlbSlot>
      </group>
      <Plant position={[x0 + w - 0.45, z0 + d - 0.45]} p={p} />
      {w > 7 && (
        <>
          {/* yemek masası: tabla ve dört ayak; iki uzun kenarda ikişer sandalye masaya bakar */}
          <Box position={[tx, 0.74, tz]} size={[1.4, 0.05, 0.85]} color={p.wood} radius={0.02} />
          {[
            [-0.62, -0.35],
            [0.62, -0.35],
            [-0.62, 0.35],
            [0.62, 0.35],
          ].map(([x, z], i) => (
            <Box
              key={i}
              position={[tx + x, 0.36, tz + z]}
              size={[0.06, 0.72, 0.06]}
              color={p.woodDark}
              radius={0.01}
            />
          ))}
          {[-0.35, 0.35].map((x) => (
            <group key={x}>
              <Chair position={[tx + x, 0, tz - 0.65]} rotationY={0} p={p} />
              <Chair position={[tx + x, 0, tz + 0.65]} rotationY={Math.PI} p={p} />
            </group>
          ))}
        </>
      )}
    </>
  )
}

/**
 * Ahşap ranza, kodla: iki yatak üst üste, sağ uçta merdiven, üst katta korkuluk. Kök zeminde, uzun
 * kenarı X boyunca; arkası (−Z) duvara yaslanır, önü (+Z) odaya bakar. Ölçüler metre.
 */
function BunkBed({ p }: { p: FurniturePalette }) {
  const L = 2.0
  const W = 0.95
  const post = (x: number, z: number) => (
    <Box
      key={`${x},${z}`}
      position={[x, 0.8, z]}
      size={[0.07, 1.6, 0.07]}
      color={p.woodDark}
      radius={0.015}
    />
  )
  const deck = (y: number, duvet: string) => (
    <>
      <Box position={[0, y, 0]} size={[L - 0.08, 0.08, W - 0.08]} color={p.wood} radius={0.02} />
      <Box position={[0, y + 0.1, 0]} size={[L - 0.14, 0.12, W - 0.14]} color={p.white} radius={0.05} />
      <Box position={[0.12, y + 0.18, 0]} size={[L - 0.5, 0.06, W - 0.12]} color={duvet} radius={0.03} />
      <Box position={[-L / 2 + 0.28, y + 0.2, 0]} size={[0.34, 0.1, 0.55]} color={p.white} radius={0.04} />
    </>
  )
  return (
    <group>
      {post(-L / 2, -W / 2)}
      {post(L / 2, -W / 2)}
      {post(-L / 2, W / 2)}
      {post(L / 2, W / 2)}
      {deck(0.25, p.kidA)}
      {deck(1.1, p.kidB)}
      {/* üst kat korkuluğu: ön kenarda, merdivene yer bırakır */}
      <Box position={[-0.2, 1.48, W / 2]} size={[L - 0.55, 0.05, 0.04]} color={p.woodDark} radius={0.01} />
      <Box position={[0, 1.48, -W / 2]} size={[L, 0.05, 0.04]} color={p.woodDark} radius={0.01} />
      {/* merdiven: sağ uçta, iki dikme ve beş basamak */}
      {[-0.12, 0.12].map((z) => (
        <Box
          key={z}
          position={[L / 2 + 0.06, 0.7, W / 2 - 0.25 + z]}
          size={[0.04, 1.4, 0.04]}
          color={p.woodDark}
          radius={0.01}
        />
      ))}
      {[0.25, 0.5, 0.75, 1.0, 1.25].map((y) => (
        <Box
          key={y}
          position={[L / 2 + 0.06, y, W / 2 - 0.25]}
          size={[0.04, 0.035, 0.28]}
          color={p.wood}
          radius={0.01}
        />
      ))}
    </group>
  )
}

/**
 * Çocuk odası: arka sol köşede ranza, sağ duvarda küçük çalışma masası ve sandalye, sol önde oyuncak
 * sandığı, ortada renkli yuvarlak kilim. Kapı ön duvarın ortasında (salondan); önü boş kalır.
 */
function KidsRoom({ x0, z0, w, p }: RoomBox) {
  return (
    <>
      <mesh position={[x0 + 1.65, 0.009, z0 + 1.9]} rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[0.85, 48]} />
        <meshStandardMaterial color={p.kidA} roughness={0.95} />
      </mesh>
      <mesh position={[x0 + 1.65, 0.011, z0 + 1.9]} rotation-x={-Math.PI / 2} receiveShadow>
        <ringGeometry args={[0.45, 0.6, 48]} />
        <meshStandardMaterial color={p.kidB} roughness={0.95} />
      </mesh>
      <group position={[x0 + 1.1, 0, z0 + 0.52]}>
        <BunkBed p={p} />
      </group>
      {/* çalışma masası sağ duvarda; sandalye masaya (+X) döner */}
      <Box
        position={[x0 + w - 0.32, 0.6, z0 + 2.0]}
        size={[0.55, 0.04, 0.95]}
        color={p.white}
        radius={0.02}
      />
      <Box position={[x0 + w - 0.32, 0.3, z0 + 1.56]} size={[0.5, 0.6, 0.04]} color={p.wood} radius={0.01} />
      <Box position={[x0 + w - 0.32, 0.3, z0 + 2.44]} size={[0.5, 0.6, 0.04]} color={p.wood} radius={0.01} />
      <group position={[x0 + w - 0.85, 0, z0 + 2.0]} scale={0.85}>
        <Chair position={[0, 0, 0]} rotationY={Math.PI / 2} p={p} />
      </group>
      {/* oyuncak sandığı: gövde ve kapak */}
      <Box position={[x0 + 0.45, 0.2, z0 + 2.75]} size={[0.5, 0.4, 0.7]} color={p.kidB} radius={0.03} />
      <Box
        position={[x0 + 0.45, 0.42, z0 + 2.75]}
        size={[0.54, 0.05, 0.74]}
        color={p.woodDark}
        radius={0.02}
      />
    </>
  )
}

/** Yatak odası: başlığı arka duvarda çift kişilik yatak, iki komodin; ön solda çalışma masası. */
function Bedroom({ x0, z0, d, p }: RoomBox) {
  const bx = x0 + 4.4
  return (
    <>
      <Rug position={[bx, z0 + 1.7]} size={[2.6, 1.8]} color={p.rug} />
      {/* yatak: ayak ucu odaya (+Z), başlık arka duvarda */}
      <GlbSlot name="yatak" position={[bx, 0, z0 + 1.15]}>
        <Box position={[bx, 0.2, z0 + 1.15]} size={[1.7, 0.4, 2.1]} color={p.woodDark} radius={0.04} />
        <Box position={[bx, 0.47, z0 + 1.2]} size={[1.62, 0.16, 1.95]} color={p.white} radius={0.07} />
        <Box position={[bx, 0.52, z0 + 1.65]} size={[1.64, 0.1, 1.1]} color={p.fabric} radius={0.05} />
        <Box position={[bx - 0.42, 0.6, z0 + 0.38]} size={[0.62, 0.14, 0.34]} color={p.white} radius={0.06} />
        <Box position={[bx + 0.42, 0.6, z0 + 0.38]} size={[0.62, 0.14, 0.34]} color={p.white} radius={0.06} />
        <Box position={[bx, 0.62, z0 + 0.12]} size={[1.8, 1.0, 0.08]} color={p.woodDark} radius={0.03} />
      </GlbSlot>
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
      {/* sandalye masaya döner: sırtı odaya, oturan masaya (+Z) bakar */}
      <Chair position={[x0 + 1.4, 0, z0 + d - 1.0]} rotationY={0} p={p} />
    </>
  )
}

/**
 * Banyo: arka duvarda küvet (modeli gelirse yerine duş kabini), sağ duvarda lavabo ve klozet, paspas.
 */
function Bathroom({ x0, z0, w, p }: RoomBox) {
  return (
    <>
      <group position={[x0 + 2.5, 0, z0 + 0.48]}>
        <GlbSlot name="banyo_dus">
          <Box position={[0, 0.28, 0]} size={[1.7, 0.56, 0.75]} color={p.white} radius={0.12} />
          <mesh position={[0, 0.5, 0]}>
            <boxGeometry args={[1.5, 0.08, 0.56]} />
            <meshStandardMaterial color="#9fc7e3" roughness={0.1} metalness={0.1} />
          </mesh>
        </GlbSlot>
      </group>
      {/* lavabo sağ duvarda, odaya (−X) bakar */}
      <group position={[x0 + w - 0.3, 0, z0 + 1.9]}>
        <GlbSlot name="banyo_lavabo" rotationY={-Math.PI / 2}>
          <Box position={[0, 0.42, 0]} size={[0.45, 0.84, 0.6]} color={p.wood} radius={0.03} />
          <Box position={[0, 0.88, 0]} size={[0.44, 0.08, 0.5]} color={p.white} radius={0.04} />
          <mesh position={[0.2, 1.4, 0]}>
            <boxGeometry args={[0.03, 0.7, 0.5]} />
            <meshStandardMaterial color="#cfe3ef" roughness={0.05} metalness={0.6} />
          </mesh>
        </GlbSlot>
      </group>
      {/* klozet sağ duvarda, rezervuarı duvara yaslı, odaya (−X) bakar */}
      <group position={[x0 + w - 0.36, 0, z0 + 2.9]} rotation-y={-Math.PI / 2}>
        <Toilet color={p.white} />
      </group>
      <Rug position={[x0 + 2.4, z0 + 1.15]} size={[0.9, 0.5]} color={p.fabric} />
    </>
  )
}

/** Mutfak: arka sağ köşede buzdolabı, sağ duvar boyunca tezgâh, ortada yuvarlak masa ve iki sandalye. */
function Kitchen({ x0, z0, w, p }: RoomBox) {
  return (
    <>
      {/* buzdolabı artık bir cihaz (V12): DeviceModels/Fridge arka sağ köşeye çizer */}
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
        <GlbSlot name="mutfak_masa">
          <mesh position={[0, 0.74, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.5, 0.5, 0.05, 40]} />
            <meshStandardMaterial color={p.wood} roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.37, 0]} castShadow>
            <cylinderGeometry args={[0.05, 0.08, 0.72, 12]} />
            <meshStandardMaterial color={p.woodDark} />
          </mesh>
        </GlbSlot>
        <Chair position={[-0.62, 0, 0]} rotationY={Math.PI / 2} p={p} model="mutfak_sandalye" />
        <Chair position={[0.62, 0, 0]} rotationY={-Math.PI / 2} p={p} model="mutfak_sandalye" />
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
  'Çocuk Odası': KidsRoom,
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
