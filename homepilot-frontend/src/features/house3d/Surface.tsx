import { Suspense, useEffect, useMemo } from 'react'
import { useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { softenedTexture, SURFACES, surfaceUrls, type Surface } from './textures'

interface SurfaceProps {
  surface: Surface
  /** Yüzeyin dokulu iki kenarının boyu, metre: tekrar sayısı bundan hesaplanır */
  size: [number, number]
  color: string
  roughness?: number
}

/**
 * Dokulu malzeme. Dokular inerken (ya da inmezse) aynı renkte düz malzeme görünür, sahne beklemez.
 * Bir mesh'in içine malzeme olarak konur.
 */
export function SurfaceMaterial(props: SurfaceProps) {
  return (
    <Suspense fallback={<meshStandardMaterial color={props.color} roughness={props.roughness ?? 0.9} />}>
      <TexturedMaterial {...props} />
    </Suspense>
  )
}

function TexturedMaterial({ surface, size, color, roughness = 1 }: SurfaceProps) {
  const spec = SURFACES[surface]
  const source = useTexture(surfaceUrls(surface))
  const rx = size[0] / spec.tile
  const ry = size[1] / spec.tile
  // Her yüzey dokunun kendi kopyasını kullanır (görüntü ortak): tekrar sayısı yüzeyin boyuna göre.
  const maps = useMemo(
    () =>
      source.map((t, i) => {
        const base = i === 2 && spec.contrast !== undefined ? softenedTexture(t, spec.file, spec.contrast) : t
        const c = base.clone()
        c.wrapS = c.wrapT = THREE.RepeatWrapping
        c.repeat.set(rx, ry)
        // sırası: normal, pürüzlülük, renk
        c.colorSpace = i === 2 ? THREE.SRGBColorSpace : THREE.NoColorSpace
        c.anisotropy = 4
        c.needsUpdate = true
        return c
      }),
    [source, spec.file, spec.contrast, rx, ry],
  )
  useEffect(() => () => maps.forEach((m) => m.dispose()), [maps])
  const gain = spec.gain
  const tint = useMemo(() => new THREE.Color(color).multiplyScalar(gain), [color, gain])
  const [normalMap, roughnessMap, map] = maps
  return (
    <meshStandardMaterial
      map={map}
      normalMap={normalMap}
      roughnessMap={roughnessMap}
      roughness={roughness}
      color={tint}
    />
  )
}
