# 3D modeller (GLB)

Panodaki 3D evin eşyaları ve evdeki kişi. Bu klasörde olmayan eşyalar `Furniture.tsx` içindeki
kutu modelleriyle, kişi de basit bir yer tutucu figürle çiziliyor. Klozetin GLB yuvası yok: CC0 modeli
bulunamadı (Kenney OBJ'si bozuk, Poly Haven'da yok), `Toilet.tsx` içinde kodla çiziliyor. Hangi dosyaların olduğu en alttaki
tabloda yazar.

## Bir model nasıl devreye girer

1. GLB dosyasını bu klasöre aşağıdaki adla koy.
2. `src/features/house3d/models.ts` içindeki `MODELS` nesnesine ekle, örn. `salon_koltuk: 'salon_koltuk.glb'`.
3. Listede olmayan model için istek atılmaz. Listede olup yüklenemeyen modelin yerinde kutu kalır.

## Beklenen dosyalar

| Ad | Ne | Sahnedeki yeri |
| --- | --- | --- |
| `kisi_yurume.glb` | Rig'li kişi, yürüme döngüsü (klip adında `walk` / `yuru` geçmeli; yoksa ilk klip oynar) | Hareketli odanın merkezi, boşta koridor |
| `salon_koltuk.glb` | Üç kişilik kanepe | Salon, ön duvara yaslı |
| `salon_sehpa.glb` | Orta sehpa | Salon, kanepenin önü |
| `salon_hali.glb` | Halı (şu an yok: halılar yün dokulu ince levha, bkz. `public/textures`; GLB'ye gerek görülmedi) | Salon |
| `mutfak_masa.glb` | Yuvarlak masa (Ø ≈ 1 m) | Mutfak |
| `mutfak_sandalye.glb` | Sandalye (masada iki kopya) | Mutfak |
| `mutfak_buzdolabi.glb` | Buzdolabı | Mutfak, arka sağ köşe |
| `yatak.glb` | Çift kişilik yatak (şu an yok: düz ahşap başlıklı kutu yatak tercih edildi, döşemeli model kaldırıldı) | Yatak odası, başlık arka duvarda |
| `banyo_lavabo.glb` | Dolaplı lavabo (aynalı olabilir) | Banyo, sağ duvar |
| `banyo_dus.glb` | Duş kabini (yoksa küvet kutusu kalır) | Banyo, arka duvar |

## Kurallar

- **Ölçek metre.** Model gerçek boyutunda olmalı. Sahne GLB'yi ölçeklemez.
- **Y yukarı.** glTF Y-up'tır. Blender'dan (Z-up) export ederken "+Y Up" açık olmalı.
- **Kök noktası:** eşyanın zemindeki taban merkezi (y = 0).
- **Ön yüz +Z yönüne** bakar. Kanepede oturulan taraf, yatakta ayak ucu, lavaboda önü, kişide yüzü.
  Sahne modeli gerekli yöne kendisi çevirir.
- Her eşya **ayrı GLB**, evin tamamı tek dosya değil. **Parça başına 5 MB altı**, düşük poly, mümkünse tek doku atlası.
- Malzeme Principled BSDF, yani glTF metallic-roughness. **Draco kullanma.** Draco çözücüsü dış CDN'den
  inerdi, bu yüzden kapalı. Sıkıştırma gerekirse meshopt kullan (`gltf-transform meshopt`).
- Işık, kamera ve sahne nesneleri GLB'ye girmesin.

## Kaynak ve lisans

Her model eklendiğinde buraya bir satır yaz:

| Dosya | Kaynak | Model adı | Lisans | Not |
| --- | --- | --- | --- | --- |
| `salon_koltuk.glb` | Higgsfield, Hyper3D Rodin Gen-2.5 Fast (metinden 3D) | Üç kişilik açık gri kumaş kanepe | Kullanıcının Higgsfield hesabıyla üretildi | 2.3 × 0.88 × 1.0 m'ye eksen başına ölçeklendi, taban merkezi orijinde |
| `mutfak_masa.glb` | Higgsfield, Hyper3D Rodin Gen-2.5 Fast (metinden 3D) | Tek ayaklı yuvarlak meşe masa | Kullanıcının Higgsfield hesabıyla üretildi | Ø 1.0 m'ye eşit ölçeklendi (yükseklik 0.68 m) |
| `salon_sehpa.glb` | [Poly Haven](https://polyhaven.com/a/modern_coffee_table_01) | modern_coffee_table_01 (1k) | CC0 | Gerçek ölçüsünde (1.2 × 0.39 × 0.6 m), uzun kenarı X'e gelsin diye 90° çevrildi |
| `mutfak_sandalye.glb` | [Poly Haven](https://polyhaven.com/a/dining_chair_02) | dining_chair_02 (1k) | CC0 | 0.92 m yüksekliğe eşit ölçeklendi (gerçek ölçüye yakın) |
| `banyo_lavabo.glb` | [Kenney Furniture Pack](https://opengameart.org/content/furniture-kit) | bathroomSink | CC0 | OBJ → GLB (`obj2gltf`), 0.6 m genişliğe eşit ölçeklendi |
| `banyo_dus.glb` | [Kenney Furniture Pack](https://opengameart.org/content/furniture-kit) | shower | CC0 | OBJ → GLB, 0.95 m genişliğe eşit ölçeklendi (yükseklik 1.85 m) |
| `mutfak_buzdolabi.glb` | [Kenney Furniture Pack](https://opengameart.org/content/furniture-kit) | kitchenFridge | CC0 | OBJ → GLB, 1.8 m yüksekliğe eşit ölçeklendi |
| `kisi_yurume.glb` | [Quaternius, Animated Human](https://opengameart.org/content/animated-human-low-poly) | Animated Human (FBX) | CC0 | three.js FBXLoader + GLTFExporter ile çevrildi; `ClothedLightSkin.png` dokusu, 1.75 m boy, yalnızca `Walk` ve `Idle` klipleri |
