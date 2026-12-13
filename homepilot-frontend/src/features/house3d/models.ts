/*
 * 3D sahnenin GLB modelleri. Dosyalar public/models/ altındadır; ayrıntılar public/models/README.md.
 * Bir model yalnızca MODELS'e yazıldıysa yüklenir: listede olmayan için ağ isteği atılmaz, yerine
 * sahnenin kendi kutu modeli çizilir. Yükleme hata verirse de kutu kalır.
 */

export type ModelName =
  | 'salon_koltuk'
  | 'salon_sehpa'
  | 'salon_hali'
  | 'mutfak_masa'
  | 'mutfak_sandalye'
  | 'yatak'
  | 'banyo_lavabo'
  | 'banyo_dus'
  | 'mutfak_buzdolabi'
  | 'kisi_yurume'

/** public/models/ içinde gerçekten bulunan dosyalar. Listede olmayan eşyalar kutu modeliyle çizilir. */
export const MODELS: Partial<Record<ModelName, string>> = {
  salon_koltuk: 'salon_koltuk.glb',
  mutfak_masa: 'mutfak_masa.glb',
  salon_sehpa: 'salon_sehpa.glb',
  mutfak_sandalye: 'mutfak_sandalye.glb',
  banyo_lavabo: 'banyo_lavabo.glb',
  banyo_dus: 'banyo_dus.glb',
  mutfak_buzdolabi: 'mutfak_buzdolabi.glb',
  kisi_yurume: 'kisi_yurume.glb',
}

export function modelUrl(name: ModelName): string | null {
  const file = MODELS[name]
  return file ? `${import.meta.env.BASE_URL}models/${file}` : null
}
