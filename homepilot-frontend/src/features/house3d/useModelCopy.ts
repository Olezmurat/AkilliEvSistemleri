import { useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'

/**
 * GLB'yi yükler ve kendi kopyasını verir (aynı model birden çok yerde kullanılabilir; iskelet de
 * kopyalanır). Kopya gölge atar ve alır. Yüklenirken askıya alır, hata verirse fırlatır.
 */
export function useModelCopy(url: string) {
  // Draco ve meshopt kapalı: Draco çözücüsü dış CDN'den inerdi, meshopt'unki WebAssembly'dir ve
  // sunucunun CSP'si (script-src 'self') WebAssembly derlemeyi engeller. Modeller sıkıştırmasız gelir.
  const gltf = useGLTF(url, false, false)
  const object = useMemo(() => {
    const copy = cloneSkinned(gltf.scene)
    copy.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true
        o.receiveShadow = true
      }
    })
    return copy
  }, [gltf.scene])
  const invalidate = useThree((s) => s.invalidate)
  // Sahne boştayken yüklenen model de görünsün.
  useEffect(() => invalidate(), [object, invalidate])
  return { object, animations: gltf.animations }
}
