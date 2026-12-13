# GLB düzeltme betikleri

Üretilen (ör. Higgsfield) GLB modellerini `homepilot-frontend/public/models/README.md` kurallarına
uydurmak için. Projenin bağımlılığı değiller; ayrı bir klasörde kurulup çalıştırılır:

```bash
mkdir -p /tmp/glb && cd /tmp/glb && npm init -y && npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions
cp <depo>/scripts/glb/*.mjs .
```

| Betik | Ne yapar |
| --- | --- |
| `inspect.mjs a.glb …` | Boyut, taban, üçgen sayısı, doku boyutları |
| `facing.mjs a.glb` | Dört yarı-uzayda nokta yükseklikleri: sırt/başlık hangi tarafta (yüksek taraf = arka) |
| `aci.mjs a.glb yMin yMax` | Ayak izinin Y eksenindeki açısı (en küçük alanlı dönüş). Çapraz üretilmiş modelleri bulur |
| `ust.mjs a.glb yMin` | Üstten kaba ayak izi çizimi (eksenler ayrı ölçeklenir, açıları bozar) |
| `normalize.mjs girdi çıktı yaw eksen hedef` | Y'de `yaw` derece döndürür, ölçekler, tabanı y=0'a ve taban merkezini orijine taşır. `hedef` tek sayıysa `eksen`e göre eşit ölçek, `"x,y,z"` ise eksen başına ölçek |

Çapraz modelde önce `normalize … <açı> x 1` ile hizala, sonra çıktıyı `normalize … 0 x "x,y,z"` ile ölçekle
(ilk geçişin sınır kutusu dönmüş kutudan hesaplandığı için yaklaşık kalır).
