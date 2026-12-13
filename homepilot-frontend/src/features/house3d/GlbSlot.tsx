import { Component, Suspense, type ReactNode } from 'react'
import { modelUrl, type ModelName } from './models'
import { useModelCopy } from './useModelCopy'

type V3 = [number, number, number]

/** Model yüklenemezse (dosya yok, bozuk) yedeği gösterir; sahnenin geri kalanı etkilenmez. */
class ModelBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

/**
 * Bir eşyanın yeri: GLB kayıtlıysa onu yükler, yüklenirken ve yüklenemezse `children` (kutu modeli)
 * görünür. GLB'nin kökü eşyanın zemindeki taban merkezidir, önü +Z'ye bakar, ölçü metredir.
 */
export function GlbSlot({
  name,
  position = [0, 0, 0],
  rotationY = 0,
  children,
}: {
  name: ModelName | undefined
  position?: V3
  rotationY?: number
  children: ReactNode
}) {
  const url = name ? modelUrl(name) : null
  if (!url) return <>{children}</>
  return (
    <ModelBoundary fallback={children}>
      <Suspense fallback={children}>
        <group position={position} rotation-y={rotationY}>
          <GlbModel url={url} />
        </group>
      </Suspense>
    </ModelBoundary>
  )
}

function GlbModel({ url }: { url: string }) {
  const { object } = useModelCopy(url)
  return <primitive object={object} />
}
