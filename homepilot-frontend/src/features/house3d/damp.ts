import * as THREE from 'three'

const EPS = 0.002

/** Değeri hedefe yumuşakça yaklaştırır; varmadıysa yeni kare ister (frameloop="demand"). */
export function damp(current: number, target: number, lambda: number, delta: number, invalidate: () => void) {
  // Boşta beklerken kare çizilmez; ilk karenin uzun süresi geçişi atlatmasın diye sınırlanır.
  const next = THREE.MathUtils.damp(current, target, lambda, Math.min(delta, 1 / 30))
  if (Math.abs(next - target) > EPS) invalidate()
  return Math.abs(next - target) > EPS ? next : target
}
