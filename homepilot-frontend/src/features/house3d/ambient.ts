/*
 * Sürekli süren küçük animasyonlar (vantilatör, LED nefesi, buhar, robotlar) için sınırlı kare hızı.
 * Sahne "demand" modunda: her invalidate() bir kare demek. Bu efektler her karede invalidate ederse
 * sahne 60 fps'te, gölge ve efektlerle sürekli çizilir; bilgisayarı yoran budur. Hepsi aynı zamanlayıcıyı
 * paylaşır, böylece kaç efekt olursa olsun saniyede en fazla `fps` kare çizilir. Kamera hareketi ve
 * dokunma gibi etkileşimler doğrudan invalidate() ile tam hızda kalır.
 */

let fps = 30
let pending: ReturnType<typeof setTimeout> | null = null

/** Kalite kademesine göre ortam animasyonlarının kare hızı. */
export function setAmbientFps(value: number) {
  fps = value
}

/** Bir sonraki ortam karesini ister; zaten bekleyen varsa bir şey yapmaz. */
export function ambientInvalidate(invalidate: () => void) {
  if (pending !== null) return
  pending = setTimeout(() => {
    pending = null
    invalidate()
  }, 1000 / fps)
}
