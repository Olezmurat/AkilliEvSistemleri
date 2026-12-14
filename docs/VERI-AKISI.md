# HomePilot: Veri akışı ve mimari

Bu belge, uygulamadaki verinin nereden geldiğini, nasıl işlendiğini ve veritabanına nasıl kaydedildiğini anlatır. Her bölümde ilgili kodun yeri verilmiştir. Yollar `homepilot-backend/src/main/java/com/homepilot/` altındadır.

## 1. Kısaca

- **Veri gerçek bir sensörden gelmez.** Ev, sunucuda çalışan bir **simülasyon motoru** ile canlandırılır. Sıcaklık, nem, hareket, enerji, güneş üretimi ve batarya değerleri fizik ve olasılık modelleriyle hesaplanır.
- **Simülasyon her 5 saniyede bir adım atar.** Her adımda bütün sensörlerin yeni değeri hesaplanır, değişenler veritabanına yazılır ve açık olan bütün ekranlara anında gönderilir.
- **Kullanıcı bir cihazı açıp kapattığında** komut doğrulanır, veritabanında tek bir işlem (transaction) içinde hem cihazın yeni durumu hem de "kim, neyi, ne zaman yaptı" kaydı yazılır.
- **Veritabanı PostgreSQL 17**'dir. Tablolar Flyway göç dosyalarıyla oluşturulur. SQL'i elle yazıyoruz (Spring `JdbcClient`); JPA/Hibernate kullanılmıyor.

```
 Tarayıcı / Telefon
   │  REST istekleri (/api/v1/...)        ▲  Canlı olaylar (SSE: /api/v1/stream)
   ▼                                      │
 Spring Boot ── Controller ── Service ────┤
   │                │                      │
   │         Simülasyon motoru (5 sn) ── EventBus ── Otomasyon motoru
   ▼                │
 PostgreSQL  ◄──────┘  (sensors, sensor_readings, devices, device_events, ...)
```

## 2. Veritabanı nasıl oluşuyor?

- Tablolar uygulama açılırken **Flyway** ile oluşturulur: `src/main/resources/db/migration/V1__...sql` ile `V18__...sql` arası dosyalar sırayla çalışır.
- Flyway hangi dosyayı çalıştırdığını `flyway_schema_history` tablosunda tutar. Bu yüzden her dosya bir kez çalışır.
- Çalışmış bir göç dosyası değiştirilmez; her değişiklik yeni bir dosyadır. Örneğin `V17` "Şifremi unuttum" sütununu, `V18` ev sahibi kurtarma kodları tablosunu ekler.
- Başlangıç verisi (odalar, cihazlar, sensörler, hazır otomasyonlar) de bu dosyalardadır, örneğin `V2__seed_home.sql` ve `V3__sensors.sql`.

### Tablolar

| Tablo | Ne tutar |
|---|---|
| `users` | Kullanıcılar: kullanıcı adı, BCrypt ile özetlenmiş şifre, rol (OWNER / MEMBER / CHILD), çocuğun odası, şifre sıfırlama isteği |
| `rooms` | Odalar |
| `devices` | Cihazlar. Durum `state` sütununda **JSONB** olarak tutulur (ör. `{"on": true, "brightness": 70}`); `version` sütunu eşzamanlı yazmaları korur |
| `device_events` | Olay kaydı: hangi cihazda, kim (`USER`, `AUTOMATION`, `SCENE`, `SIMULATION`), ne yaptı, ne zaman. Çocuğun engellenen denemeleri de `ACCESS_DENIED` olarak buraya yazılır |
| `sensors` | Sensörler ve **son değerleri** (`last_value`) |
| `sensor_readings` | Sensör geçmişi: her sensör için **dakikalık özet** (ortalama, en düşük, en yüksek) |
| `automation_rules` | Kurallar. Tetikleyici, koşullar ve aksiyonlar JSONB olarak tutulur, ayrıca son çalışma zamanı ve bekleme süresi |
| `scenes` | Sahneler ("Eve geldim", "İyi geceler" gibi) |
| `simulation_settings` | Simülasyon hızı, duraklatma, mevsim ve simüle saat |
| `push_subscriptions` | Telefon bildirim abonelikleri |
| `recovery_codes` | Ev sahibi kurtarma kodları: yalnızca BCrypt özeti ve kullanıldığı zaman |

## 3. Sensör verisi nereden geliyor?

Kaynak: `simulation/SimulationTicker.java` (adım), `simulation/model/` (modeller)

`SimulationTicker` her 5 saniyede bir adım atar. Hız 60× ise bir adım simülasyonda 5 dakikaya karşılık gelir. Bir adımda sırasıyla şunlar olur:

1. **Saat ilerler.** Simüle saat (`SimClock`), adım süresi × hız kadar ileri gider.
2. **Dış sıcaklık** (`OutdoorModel`) günlük bir sinüs eğrisinden hesaplanır: en düşük 03:00'te, en yüksek 15:00'te. Aralığı seçilen mevsim belirler (Kış −2…6 °C, Yaz 20…34 °C gibi).
3. **Kapı ve pencereler** (`OccupancyModel`) olasılıkla açılıp kapanır. Giriş kapısı kilitliyse açılmaz.
4. **Oda sıcaklığı** (`RoomClimateModel`) bir önceki sıcaklıktan hesaplanır. Termostat çalışıyorsa oda hedefe çekilir. Çalışmıyorsa oda dış sıcaklığa değil, yalıtımlı bir evin denge sıcaklığına yaklaşır: `21 + (dış − 21) × 0,2`. Böylece dışarısı −2 °C iken ısıtılmayan oda yaklaşık 16 °C'de kalır, dışarıyla aynı olmaz. Pencere açıksa oda doğrudan dış sıcaklığa ve 4 kat hızlı yaklaşır.
5. **Nem, hareket, enerji, güneş:**
   - Nem banyoda ve belirli saatlerde artar.
   - Hareket saatine göre olasılıklıdır.
   - Enerji, açık cihazların güçlerinin toplamıdır (`EnergyModel`).
   - Güneş paneli üretimi gün ışığına bağlıdır (`SolarModel`).
6. **Ev bataryası** (`BatteryModel`, 10 kWh): güneş tüketimden fazlaysa fazlası bataryayı doldurur, azsa batarya evi besler. %20 rezervin altına inmez.
7. **Kendi kendine ilerleyen cihazlar** (`ApplianceModel`): fırın ısınır, çamaşır makinesinin süresi azalır, robot süpürge odadan odaya geçer.

Duman, gaz ve su kaçağı sensörleri kendiliğinden değişmez. Bunlar yalnızca testlerde değer verilerek tetiklenir.

## 4. Sensör değerleri veritabanına nasıl kaydediliyor?

Kaynak: `SimulationTicker.java` (4. adım), `simulation/ReadingAggregator.java`, `sensor/SensorRepository.java`, `sensor/SensorReadingRepository.java`

Her adımda iki ayrı kayıt yapılır.

**a) Son değer: `sensors.last_value`**
- Yeni değer, son kaydedilen değerden belirli bir **eşik** kadar farklıysa yazılır. Eşikler `sensor/SensorType.java` içinde: sıcaklık 0,1 °C, nem %0,5, enerji 1 W, güneş 5 W, batarya %0,5. Açık/kapalı sensörlerde her değişim yazılır.
- Böylece anlamsız küçük oynamalar veritabanını ve ekranları meşgul etmez.
- SQL: `update sensors set last_value = ?, updated_at = ? where id = ?` (toplu çalıştırılır).

**b) Geçmiş: `sensor_readings`**
- Her değer, eşikten bağımsız olarak `ReadingAggregator`'da toplanır. Her sensör için o dakikanın **ortalaması, en düşüğü ve en yükseği** tutulur.
- Dakika bitince özet tabloya yazılır. Aynı dakika iki kez gelirse güncellenir:
  ```sql
  insert into sensor_readings (sensor_id, bucket, avg, min, max) values (?, ?, ?, ?, ?)
  on conflict (sensor_id, bucket) do update
  set avg = excluded.avg,
      min = least(sensor_readings.min, excluded.min),
      max = greatest(sensor_readings.max, excluded.max)
  ```
- **Neden her 5 saniyede bir satır değil?** Dakikalık özet, satır sayısını büyük ölçüde azaltır ve grafikler için yeterlidir. Simülasyon hızlıyken bir adım birkaç simüle dakikayı kapsar; o zaman her dakika için ayrı bir özet yazılır. Uygulama kapanırken yarım kalan dakika da yazılır (`flush`).

Grafik sayfası bu tablodan okur (`sensor/ReadingsController.java`).

## 5. Enerji tüketimi nasıl hesaplanıyor?

Kaynak: `energy/EnergyController.java`, `SensorReadingRepository.energy`

- Enerji sensörünün dakikalık ortalama gücü (W) kullanılır. Bir dakikalık enerji: `ortalama W × 1/60 saat`.
- Saatlik veya günlük toplam şu sorguyla hesaplanır:
  ```sql
  sum(avg) / 60.0 / 1000.0 as kwh
  ```
- "Son 24 saat" saatlik, "Son 7 gün" günlük gruplanır.

## 6. Kullanıcı bir cihaza dokununca ne oluyor?

Kaynak: `device/DeviceController.java` → `DeviceAccess` → `DeviceCommandService` → `CommandValidator` → `DeviceRepository`, `event/DeviceEventRepository.java`

1. Ekran `POST /api/v1/devices/{id}/commands` gönderir, örneğin `{"action":"SET_POWER","value":true}`.
2. **Yetki:** Giriş yapılmış mı? Çocuk hesabıysa cihaz kendi odasında mı? (`DeviceAccess`; değilse 403.)
3. **Doğrulama:** `CommandValidator` komutun bu cihaz türüne uygun olup olmadığına ve değerin aralıkta olup olmadığına bakar (ör. parlaklık 0–100). Sonra yeni durumu üretir.
4. **Kayıt, tek işlem içinde:**
   ```sql
   update devices set state = cast(:state as jsonb), version = version + 1, updated_at = :at
   where id = :id and version = :expectedVersion
   ```
   ```sql
   insert into device_events (device_id, actor_type, actor_id, action, payload, created_at) values (...)
   ```
   `version` koşulu **iyimser kilitleme** (optimistic locking) sağlar. İki kişi aynı anda değiştirirse ikincisi "Cihaz durumu değişti, tekrar deneyin" (409) alır, veri bozulmaz.
5. **Yayın:** `DeviceUpdatedEvent` olay yoluna (`EventBus`) bırakılır. Bunu iki taraf dinler: canlı yayın (7. bölüm) ve otomasyon motoru (8. bölüm).

Bütün değişiklikler tek bir "motor iş parçacığı" üzerinde sırayla yapılır (`SimulationEngine`). Bu sayede simülasyon ile kullanıcı komutu aynı anda aynı cihazı bozamaz. Evin anlık durumunun bir kopyası bellekte de tutulur (`HomeState`); okumalar hızlıdır, kalıcı kayıt yine veritabanındadır.

## 7. Değişiklik ekrana nasıl anında geliyor?

Kaynak: `stream/SseHub.java`, `stream/StreamController.java`; ön yüzde `homepilot-frontend/src/features/live/useLiveStream.ts`

- Tarayıcı açılışta `/api/v1/stream` adresine **Server-Sent Events (SSE)** bağlantısı açar. Bu tek yönlü, sürekli açık bir HTTP bağlantısıdır.
- Sunucu olayları adlarıyla gönderir: `device.updated`, `sensor.updated`, `simulation.updated`, `automation.fired`.
- Ön yüz gelen veriyi doğrudan önbelleğe (TanStack Query) yazar. Sayfa yeniden istek atmadan güncellenir. Bir telefonda lambayı açarsanız bilgisayardaki ekranda da anında yanar.
- Bağlantı koparsa tarayıcı yeniden bağlanır ve veriyi tazeler.

## 8. Otomasyonlar nasıl çalışıyor?

Kaynak: `automation/AutomationEngine.java`, `TriggerMatcher.java`, `ConditionEvaluator.java`

Bir kural üç parçadan oluşur, hepsi `automation_rules` tablosunda JSONB olarak durur:
- **Tetikleyici:** sensör eşiği ("Salon sıcaklığı 26 °C'nin üstüne çıkınca"), cihaz durumu ya da saat.
- **Koşullar:** ek şartlar, örneğin "08:00–23:00 arası".
- **Aksiyonlar:** cihaz komutu ve/veya bildirim.

İşleyiş şöyle:
1. Otomasyon motoru olay yolunu dinler. Sensör değişince yalnızca o sensörle ilgili kurallar değerlendirilir.
2. Sensör tetikleyicileri **eşiği geçtiği anda** bir kez çalışır, eşiğin üstünde kaldığı sürece tekrar etmez.
3. Kuralın **bekleme süresi** (`cooldown_seconds`) dolmadıysa çalışmaz.
4. Aksiyonlar, kullanıcı komutlarıyla aynı yoldan (`DeviceCommandService.applyOnEngine`) uygulanır. Olay kaydına `AUTOMATION` olarak geçer.
5. Bir kuralın sonucu başka bir kuralı tetikleyebilir. Sonsuz döngüyü önlemek için zincir 3 seviyede durdurulur.
6. Bildirim aksiyonu ekrana uyarı olarak düşer, telefon aboneliği varsa Web Push olarak da gider (`push/PushNotifier.java`).

## 9. Eski veriler ne oluyor?

Kaynak: `maintenance/RetentionJob.java`

Her gece 03:30'da çalışan bir iş, 30 günden eski sensör özetlerini ve 90 günden eski olay kayıtlarını siler. Yaş, simüle saate göre hesaplanır. Böylece veritabanı sınırsız büyümez.

## 10. Güvenlik

Kaynak: `config/SecurityConfig.java`, `auth/`

- **Giriş:** Oturum (session) tabanlıdır. Şifreler **BCrypt** ile (maliyet 12) özetlenerek saklanır; düz metin şifre hiçbir yerde tutulmaz.
- **Kaba kuvvet koruması:** Art arda hatalı girişten sonra hesap 15 dakika kilitlenir (`LoginAttemptLimiter`).
- **CSRF koruması:** Yazma isteklerinde `X-XSRF-TOKEN` başlığı zorunludur.
- **Roller sunucuda denetlenir:** Ayarlar ve kullanıcılar yalnızca ev sahibine açıktır. Çocuk yalnızca kendi odasını yönetir. Ekranda bir düğmeyi gizlemek yetmez; istek sunucuda reddedilir.
- **Şifremi unuttum:** E-posta sunucusu yok. İstek ev sahibinin Ayarlar sayfasına düşer, ev sahibi yeni şifreyi belirler. Kullanıcı adı yanlış olsa da aynı yanıt verilir; böylece var olan kullanıcı adları denenerek bulunamaz.
- **Ev sahibi kurtarma:** Ev sahibi şifresini unutursa önce evdeki diğer ev sahibi sıfırlar. Başka ev sahibi yoksa Ayarlar'dan önceden alınmış tek seferlik kurtarma kodu kullanılır (kodların yalnızca BCrypt özeti saklanır, hatalı denemeler girişle aynı kilide tabidir). Kod da yoksa sunucuya erişimi olan kişi `HOMEPILOT_ADMIN_RESET=true` ile fiziksel sıfırlama yapar.
- **Engellenen denemeler kayda geçer:** Çocuk izni olmayan bir cihazı kullanmaya çalışırsa istek 403 ile reddedilir ve olay geçmişine yazılır.

## 11. Veritabanını canlı göstermek için sorgular

Bu bilgisayarda `psql` kurulu değil. Sorguları IntelliJ IDEA'nın **Database** sekmesinden ya da **DBeaver** ile çalıştırabilirsiniz.

Bağlantı bilgileri:

| Bilgi | Değer |
|---|---|
| Sunucu | `localhost:5432` |
| Veritabanı | `homepilot_yerel` (yerel çalıştırma) ya da `homepilot` (geliştirme) |
| Kullanıcı / şifre | `homepilot` / `homepilot_dev` |

```sql
-- Sensörlerin son değerleri
select r.name as oda, s.name, s.type, s.last_value, s.unit, s.updated_at
from sensors s left join rooms r on r.id = s.room_id
order by r.name, s.name;

-- Bir sensörün dakikalık geçmişi (en yeni 10 dakika)
select bucket, round(avg::numeric, 2) as ortalama, min, max
from sensor_readings
where sensor_id = (select id from sensors where name = 'Salon Sıcaklığı')
order by bucket desc limit 10;

-- Cihazların anlık durumu (JSONB)
select d.name, d.type, d.state, d.version from devices d order by d.name;

-- Kim neyi değiştirdi (son 20 olay)
select e.created_at, d.name as cihaz, e.actor_type, u.username, e.action, e.payload
from device_events e
join devices d on d.id = e.device_id
left join users u on e.actor_type = 'USER' and u.id = e.actor_id
order by e.created_at desc limit 20;

-- Saatlik enerji tüketimi (kWh), son 24 kayıt
select date_trunc('hour', bucket) as saat, round((sum(avg) / 60 / 1000)::numeric, 3) as kwh
from sensor_readings
where sensor_id = (select id from sensors where type = 'ENERGY' limit 1)
group by 1 order by 1 desc limit 24;

-- Şifreler düz metin değil, BCrypt özeti
select username, role, left(password_hash, 7) || '…' as sifre_ozeti from users;

-- Hangi göç dosyaları çalıştı
select version, description, installed_on from flyway_schema_history order by installed_rank;
```

Canlı gösterim önerisi: Uygulamada bir lambayı açın, sonra "kim neyi değiştirdi" sorgusunu çalıştırın. Az önceki işlem kullanıcı adıyla birlikte en üstte görünür.

## 12. Olası sorular ve kısa yanıtlar

**Bu veriler gerçek mi?**
Hayır, simülasyon. Gerçek bir evde sensörler bu değerleri gönderirdi. Uygulamanın geri kalanı (kayıt, grafik, otomasyon, canlı yayın) aynı kalırdı; yalnızca `SimulationTicker`'ın yerini cihazlardan gelen veri alırdı.

**Veritabanına ne sıklıkla yazılıyor?**
Simülasyon 5 saniyede bir adım atar. Son değerler yalnızca eşikten fazla değiştiyse yazılır. Geçmiş, sensör başına dakikada bir satırdır.

**Neden JPA değil de SQL?**
Sorguları doğrudan görmek ve kontrol etmek için. Örneğin `on conflict ... do update` (upsert) ve iyimser kilitleme tek satır SQL'dir.

**Cihaz durumu neden JSONB?**
Her cihaz türünün alanları farklı: lambada parlaklık, termostatta hedef sıcaklık, süpürgede batarya ve oda. Tek tabloda esnek tutmak için JSONB kullandık. Hangi alanların geçerli olduğunu `CommandValidator` denetler.

**İki kişi aynı anda aynı cihaza basarsa?**
Komutlar tek bir iş parçacığında sırayla işlenir. Ayrıca veritabanındaki `version` koşulu, arada değişmiş bir duruma yazılmasını engeller.

**Sunucu kapanıp açılırsa veriler kaybolur mu?**
Hayır. Cihaz durumları, sensörlerin son değerleri, geçmiş, kurallar ve simüle saat veritabanındadır; açılışta oradan yüklenir. Yalnızca açık oturumlar (girişler) bellektedir, yeniden giriş gerekir.

**Ekran nasıl yenilenmeden güncelleniyor?**
SSE ile. Sunucu her değişikliği açık bağlantılara iter, ön yüz önbelleğini günceller.

**Testler gerçek veritabanıyla mı çalışıyor?**
Evet. Sunucu testleri ayrı bir `homepilot_test` PostgreSQL veritabanında çalışır. GitHub Actions her gönderimde aynı testleri bir PostgreSQL 17 konteyneriyle tekrarlar.
