# Yüzey dokuları

3D evin zemin, duvar, halı ve kapı dokuları. Hepsi [Poly Haven](https://polyhaven.com) kaynaklı,
lisansı **CC0**. 1k JPG olarak indirildi. Hangi yüzeyin hangi dokuyu kullandığı
`src/features/house3d/textures.ts` içindeki `SURFACES` tablosunda yazar.

Her doku için `<ad>_diff.jpg` (renk), `<ad>_nor.jpg` (normal, OpenGL) ve `<ad>_rough.jpg` (pürüzlülük) var.
Renk haritası temanın rengiyle çarpılır. Sıva ile duvar seramiğinin renk haritası tarayıcıda yumuşatılır
(`softenedTexture`, `contrast` alanı). Doku ortalaması beyaza çekilir, lekeler ve koyu derzler
açılır. Böylece Poly Haven'ın gri ve kirli görünen sıvası temiz beyaz bir duvara döner.

| Dosya adı | Poly Haven | Bir tekrar | Kullanıldığı yer |
| --- | --- | --- | --- |
| `herringbone_parquet` | [herringbone_parquet](https://polyhaven.com/a/herringbone_parquet) | 1.6 m | Salon, yatak odası, koridor zemini |
| `interior_tiles` | [interior_tiles](https://polyhaven.com/a/interior_tiles) | 1.9 m | Banyo ve mutfak zemini (bej seramik, çapraz döşeme) |
| `white_plaster_02` | [white_plaster_02](https://polyhaven.com/a/white_plaster_02) | 1.0 m | Duvarlar ve direkler (kontrast 0.25) |
| `long_white_tiles` | [long_white_tiles](https://polyhaven.com/a/long_white_tiles) | 1.27 m | Banyo ve mutfak iç duvarları (kontrast 0.45) |
| `poly_wool_herringbone` | [poly_wool_herringbone](https://polyhaven.com/a/poly_wool_herringbone) | 0.8 m | Halılar, paspas, yolluk |
| `oak_wood_planks` | [oak_wood_planks](https://polyhaven.com/a/oak_wood_planks) | 1.2 m | İç kapı kanatları ve kasaları |
