import { useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { DESK_TOP } from './layout'

/*
 * Masaüstü bilgisayar, kodla: masanın üstünde monitör, klavye ve fare; masanın altında kasa.
 * Kök masanın üst yüzeyinin merkezi, önü (ekranın baktığı yön) +Z, ölçüler metre.
 * Açıkken ekranda masaüstü görüntüsü yanar, odaya hafif mavi ışık vurur ve kasanın güç ışığı yanar.
 */

const BODY = '#23262f'
const KEYS = '#2f333e'

/** Ekrandaki masaüstü: çivitten amber'e geçen duvar kâğıdı, üç simge ve görev çubuğu. Bir kez çizilir. */
function desktopTexture(): THREE.Texture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 300
  const g = canvas.getContext('2d')
  if (g) {
    const sky = g.createLinearGradient(0, 0, 512, 300)
    sky.addColorStop(0, '#3b3f9e')
    sky.addColorStop(0.55, '#6d5bd0')
    sky.addColorStop(1, '#f59e0b')
    g.fillStyle = sky
    g.fillRect(0, 0, 512, 300)
    g.fillStyle = 'rgba(255,255,255,0.85)'
    for (let i = 0; i < 3; i++) g.fillRect(22, 22 + i * 52, 34, 34)
    g.fillStyle = 'rgba(12,14,30,0.7)'
    g.fillRect(0, 272, 512, 28)
    g.fillStyle = '#fbbf24'
    g.fillRect(10, 279, 14, 14)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

export function DesktopComputer({ on }: { on: boolean }) {
  const screen = useMemo(() => desktopTexture(), [])
  return (
    <group>
      {/* monitör: ayak tabanı, boyun, panel ve ekran */}
      <RoundedBox args={[0.24, 0.014, 0.17]} radius={0.006} position={[0, 0.007, -0.1]} castShadow>
        <meshStandardMaterial color={BODY} metalness={0.4} roughness={0.4} />
      </RoundedBox>
      <mesh position={[0, 0.15, -0.13]} castShadow>
        <boxGeometry args={[0.05, 0.28, 0.025]} />
        <meshStandardMaterial color={BODY} metalness={0.4} roughness={0.4} />
      </mesh>
      <RoundedBox args={[0.62, 0.38, 0.035]} radius={0.012} position={[0, 0.39, -0.1]} castShadow>
        <meshStandardMaterial color={BODY} roughness={0.35} />
      </RoundedBox>
      <mesh position={[0, 0.395, -0.081]}>
        <planeGeometry args={[0.58, 0.33]} />
        {on ? (
          <meshStandardMaterial
            map={screen}
            emissive="#ffffff"
            emissiveMap={screen}
            emissiveIntensity={1.3}
            toneMapped={false}
          />
        ) : (
          <meshStandardMaterial color="#0b0d16" roughness={0.15} metalness={0.2} />
        )}
      </mesh>
      {on && (
        <pointLight position={[0, 0.4, 0.35]} color="#a5b4fc" intensity={1.4} distance={2.2} decay={2} />
      )}

      {/* klavye ve fare */}
      <RoundedBox args={[0.44, 0.02, 0.14]} radius={0.006} position={[-0.03, 0.01, 0.13]} castShadow>
        <meshStandardMaterial color={KEYS} roughness={0.6} />
      </RoundedBox>
      <RoundedBox args={[0.06, 0.028, 0.1]} radius={0.013} position={[0.29, 0.014, 0.13]} castShadow>
        <meshStandardMaterial color={KEYS} roughness={0.5} />
      </RoundedBox>

      {/* kasa: masanın altında, sağ ayağın içinde; önünde güç ışığı */}
      <group position={[0.36, -DESK_TOP, -0.02]}>
        <RoundedBox args={[0.2, 0.44, 0.42]} radius={0.015} position={[0, 0.22, 0]} castShadow receiveShadow>
          <meshStandardMaterial color={BODY} roughness={0.45} metalness={0.2} />
        </RoundedBox>
        <mesh position={[0, 0.38, 0.211]}>
          <circleGeometry args={[0.012, 16]} />
          <meshStandardMaterial
            color={on ? '#f59e0b' : '#3f3f46'}
            emissive={on ? '#f59e0b' : '#000000'}
            emissiveIntensity={on ? 4 : 0}
            toneMapped={!on}
          />
        </mesh>
      </group>
    </group>
  )
}
