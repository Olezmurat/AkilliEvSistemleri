// Ders sunumu slaytlarını üretir: docs/sunum/HomePilot-sunum.pptx
// Doğrudan çalıştırmayın; scripts/sunum-slaytlar.sh pptxgenjs'i geçici klasöre kurar, sayıları toplar
// ve bu dosyayı çalıştırır. Kullanım: node sunum-slaytlar.mjs <depo kökü> <vitest json>
import pptxgen from 'pptxgenjs'
import JSZip from 'jszip'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

const ROOT = path.resolve(process.argv[2] ?? '.')
const VITEST_JSON = process.argv[3]
const at = (...p) => path.join(ROOT, ...p)

// ---- Sayılar: depodan okunur, elle yazılmaz ----
function backendTests() {
  const dir = at('homepilot-backend', 'target', 'surefire-reports')
  let total = 0
  for (const f of fs.readdirSync(dir).filter((f) => f.startsWith('TEST-') && f.endsWith('.xml'))) {
    const m = fs.readFileSync(path.join(dir, f), 'utf8').match(/<testsuite[^>]*\btests="(\d+)"/)
    if (m) total += Number(m[1])
  }
  return total
}
function lineCoverage() {
  const rows = fs.readFileSync(at('homepilot-backend', 'target', 'site', 'jacoco', 'jacoco.csv'), 'utf8').trim().split('\n')
  const head = rows[0].split(',')
  const missed = head.indexOf('LINE_MISSED')
  const covered = head.indexOf('LINE_COVERED')
  let m = 0
  let c = 0
  for (const r of rows.slice(1)) {
    const cols = r.split(',')
    m += Number(cols[missed])
    c += Number(cols[covered])
  }
  return Math.floor((c / (m + c)) * 100)
}
const frontendTests = () => JSON.parse(fs.readFileSync(VITEST_JSON, 'utf8')).numTotalTests
const migrations = () => fs.readdirSync(at('homepilot-backend', 'src', 'main', 'resources', 'db', 'migration')).filter((f) => /^V\d+__.*\.sql$/.test(f)).length
function bundleKb() {
  const dir = at('homepilot-frontend', 'dist', 'assets')
  const js = fs.readdirSync(dir).find((f) => /^index-.*\.js$/.test(f))
  return (zlib.gzipSync(fs.readFileSync(path.join(dir, js))).length / 1000).toFixed(0) // Vite çıktısıyla aynı birim (kB = 1000 bayt)
}
const seedCount = (re) => (fs.readFileSync(at('homepilot-backend', 'src', 'main', 'java', 'com', 'homepilot', 'demo', 'DemoStartState.java'), 'utf8').match(re) ?? []).length

const N = {
  backend: backendTests(),
  frontend: frontendTests(),
  coverage: lineCoverage(),
  migrations: migrations(),
  bundle: bundleKb(),
  devices: seedCount(/entry\(\s*"[^"]+",\s*"\{/g),
  sensors: seedCount(/entry\(\s*"[^"]+",\s*-?\d/g),
}
console.log('Sayılar:', JSON.stringify(N))

// ---- Görünüm: uygulamanın grafit + amber dili ----
const INK = '171717' // koyu zemin, ana yazı
const TEXT = '262626'
const MUTED = '737373'
const SOFT = 'A3A3A3'
const LINE = 'E5E5E5'
const PAPER = 'FAFAFA'
const CARD = 'FFFFFF'
const AMBER = 'F59E0B'
const AMBER_INK = 'B45309' // açık zeminde amber yazı (kontrast)
const DARK_CARD = '262626'
const SANS = 'Segoe UI'
const MONO = 'Consolas'

const pres = new pptxgen()
pres.layout = 'LAYOUT_16x9' // 10 × 5.625 in
pres.title = 'HomePilot — ders sunumu'
pres.theme = { headFontFace: SANS, bodyFontFace: SANS }

pres.defineSlideMaster({
  title: 'ICERIK',
  background: { color: PAPER },
  objects: [
    { text: { text: 'HomePilot', options: { x: 0.5, y: 5.2, w: 3, h: 0.25, fontFace: MONO, fontSize: 9, color: SOFT, margin: 0 } } },
    {
      placeholder: {
        options: { name: 'title', type: 'title', x: 0.75, y: 0.38, w: 8.75, h: 0.5, fontFace: SANS, fontSize: 24, color: TEXT, bold: false, margin: 0, valign: 'middle', align: 'left' },
        text: '',
      },
    },
  ],
  slideNumber: { x: 9.1, y: 5.2, w: 0.4, h: 0.25, fontFace: MONO, fontSize: 9, color: SOFT, align: 'right' },
})
pres.defineSlideMaster({ title: 'KOYU', background: { color: INK }, objects: [] })

const box = (o) => ({ isTextBox: true, margin: 0, fontFace: SANS, color: TEXT, valign: 'top', ...o })
const lines = (items) => items.map((t, i) => ({ text: t, options: { breakLine: i < items.length - 1 } }))
const shadow = () => ({ type: 'outer', color: '000000', opacity: 0.08, blur: 6, offset: 1, angle: 90 })

function card(slide, { x, y, w, h, fill = CARD, border = LINE, name }) {
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.08, fill: { color: fill }, line: { color: border, width: 0.75 }, objectName: name })
}
function arrow(slide, { x, y, w = 0, h = 0, color = MUTED, dash }) {
  slide.addShape(pres.shapes.LINE, { x, y, w, h, line: { color, width: 1.25, endArrowType: 'triangle', dashType: dash } })
}
function screenshot(slide, file, { x, y, w, h }) {
  slide.addImage({ path: at('docs', 'sunum', 'ekran', file), x, y, w, h, rounding: false, shadow: shadow(), altText: file })
}
function content(title, notes) {
  const s = pres.addSlide({ masterName: 'ICERIK' })
  // İmza: başlığın yanında yanan lamba noktası (uygulamadaki "ışık açık" noktası)
  s.addShape(pres.shapes.OVAL, { x: 0.5, y: 0.565, w: 0.13, h: 0.13, fill: { color: AMBER }, line: { color: AMBER, width: 0 }, objectName: 'lamba' })
  s.addText(title, { placeholder: 'title', align: 'left' })
  s.addNotes(notes)
  return s
}

// 1 · Başlık
{
  const s = pres.addSlide({ masterName: 'KOYU' })
  s.addShape(pres.shapes.OVAL, { x: 0.75, y: 1.62, w: 0.16, h: 0.16, fill: { color: AMBER }, line: { color: AMBER, width: 0 } })
  s.addText('HomePilot', box({ x: 0.75, y: 1.85, w: 4.2, h: 0.8, fontSize: 40, color: 'FAFAFA' }))
  s.addText('Gerçek donanım olmadan çalışan akıllı ev: canlı pano, kurallar, sahneler ve telefon bildirimleri', box({ x: 0.75, y: 2.7, w: 3.9, h: 0.9, fontSize: 15, color: SOFT }))
  s.addText('Ders projesi · Aralık 2026', box({ x: 0.75, y: 4.6, w: 3.9, h: 0.3, fontFace: MONO, fontSize: 11, color: AMBER }))
  screenshot(s, 'pano.png', { x: 5.0, y: 1.3, w: 4.5, h: 2.53 })
  s.addNotes(
    'HomePilot, bir evin cihazlarını ve sensörlerini yazılımda canlandırıp yöneten bir web uygulaması. Bu sunumda ürünü değil mühendisliği anlatacağım: mimari, simülasyon, kural motoru, güvenlik, test ve dağıtım. Ardından altı dakikalık canlı demo var.',
  )
}

// 2 · Kapsam ve hedef dışı
{
  const s = content(
    'Kapsam ve hedef dışı',
    `Kapsamı bilinçli dar tuttum: tek ev, ${N.devices} cihaz, ${N.sensors} sensör. Gerçek donanım yok; bunun yerine fiziksel davranışı taklit eden bir simülasyon var. Böylece bütün katmanlar (veritabanı, sunucu, canlı akış, arayüz, telefon) gerçek bir ürün gibi çalışıyor ama ekipman gerekmiyor.`,
  )
  card(s, { x: 0.5, y: 1.2, w: 4.35, h: 3.75, name: 'kapsam' })
  s.addText('Kapsam', box({ x: 0.8, y: 1.45, w: 3.8, h: 0.35, fontSize: 16, color: TEXT }))
  s.addText(
    [
      `Simüle ev: ${N.devices} cihaz, ${N.sensors} sensör, odalar`,
      'Canlı pano ve elle kontrol',
      'Kurallar ve sahneler',
      'Sensör geçmişi, enerji ve olay kaydı',
      'Ev sahibi ve üye rolleri',
      'Telefona eklenen uygulama ve bildirimler',
    ].map((t, i, a) => ({ text: t, options: { bullet: { indent: 14 }, breakLine: i < a.length - 1 } })),
    box({ x: 0.8, y: 1.95, w: 3.85, h: 2.8, fontSize: 14, paraSpaceAfter: 6 }),
  )
  card(s, { x: 5.15, y: 1.2, w: 4.35, h: 3.75, fill: 'F5F5F5', name: 'hedef-disi' })
  s.addText('Hedef dışı', box({ x: 5.45, y: 1.45, w: 3.8, h: 0.35, fontSize: 16, color: MUTED }))
  s.addText(
    ['Gerçek cihaz bağlantısı (Zigbee, MQTT)', 'Bulut hesabı ve çoklu ev', 'Sesli asistan', 'Mobil mağaza uygulaması'].map((t, i, a) => ({
      text: t,
      options: { bullet: { indent: 14 }, breakLine: i < a.length - 1 },
    })),
    box({ x: 5.45, y: 1.95, w: 3.85, h: 2.8, fontSize: 14, color: MUTED, paraSpaceAfter: 6 }),
  )
}

// 3 · Mimari
{
  const s = content(
    'Mimari: modüler monolit, tek JAR',
    `Tek bir Spring Boot uygulaması; içinde özellik bazlı paketler. Ön yüz de aynı JAR'ın içinde sunuluyor, kurulum tek dosya. İstemci komutları REST ile gönderiyor, değişiklikler ise SSE ile bütün açık istemcilere itiliyor; WebSocket'e gerek kalmadı çünkü akış tek yönlü. Veritabanı PostgreSQL 17, şema ${N.migrations} Flyway göçüyle sürümleniyor.`,
  )
  // İstemci
  card(s, { x: 0.5, y: 1.55, w: 2.1, h: 1.55, name: 'istemci' })
  s.addText('Tarayıcı / telefon', box({ x: 0.7, y: 1.72, w: 1.8, h: 0.3, fontSize: 13 }))
  s.addText('React 19, TanStack Query, PWA', box({ x: 0.7, y: 2.05, w: 1.75, h: 0.9, fontSize: 11, color: MUTED }))
  // Caddy
  card(s, { x: 3.3, y: 1.55, w: 1.3, h: 1.55, name: 'caddy' })
  s.addText('Caddy', box({ x: 3.45, y: 1.72, w: 1.1, h: 0.3, fontSize: 13 }))
  s.addText('HTTPS, sıkıştırma', box({ x: 3.45, y: 2.05, w: 1.05, h: 0.9, fontSize: 11, color: MUTED }))
  // Oklar
  arrow(s, { x: 2.65, y: 2.05, w: 0.6 })
  s.addText('REST', box({ x: 2.6, y: 1.75, w: 0.7, h: 0.25, fontSize: 9, color: MUTED, align: 'center', fontFace: MONO }))
  s.addShape(pres.shapes.LINE, { x: 2.65, y: 2.65, w: 0.6, h: 0, flipH: true, line: { color: AMBER, width: 1.25, endArrowType: 'triangle' } })
  s.addText('SSE', box({ x: 2.6, y: 2.72, w: 0.7, h: 0.25, fontSize: 9, color: AMBER_INK, align: 'center', fontFace: MONO }))
  arrow(s, { x: 4.65, y: 2.33, w: 0.4 })
  // Uygulama
  card(s, { x: 5.1, y: 1.2, w: 4.4, h: 2.65, name: 'spring' })
  s.addText('Spring Boot 4 · tek JAR', box({ x: 5.3, y: 1.35, w: 4, h: 0.3, fontSize: 13 }))
  const mods = ['auth', 'user', 'room', 'device', 'sensor', 'simulation', 'automation', 'scene', 'event', 'energy', 'stream', 'push', 'demo']
  mods.forEach((m, i) => {
    const col = i % 4
    const row = Math.floor(i / 4)
    const x = 5.3 + col * 1.02
    const y = 1.8 + row * 0.48
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w: 0.92, h: 0.36, rectRadius: 0.05, fill: { color: m === 'simulation' || m === 'automation' ? 'FEF3C7' : 'F5F5F5' }, line: { color: LINE, width: 0.5 } })
    s.addText(m, box({ x, y, w: 0.92, h: 0.36, fontSize: 10, fontFace: MONO, align: 'center', valign: 'middle', color: TEXT }))
  })
  // Veritabanı
  arrow(s, { x: 7.3, y: 3.9, h: 0.38 })
  card(s, { x: 5.1, y: 4.32, w: 4.4, h: 0.7, name: 'postgres' })
  s.addText([
    { text: 'PostgreSQL 17', options: { fontSize: 13, color: TEXT } },
    { text: `   ${N.migrations} Flyway göçü · JdbcClient`, options: { fontSize: 11, color: MUTED } },
  ], box({ x: 5.3, y: 4.32, w: 4.1, h: 0.7, valign: 'middle' }))
  s.addText('Komutlar REST ile gider; sonuç aynı anda bütün açık ekranlara SSE ile gelir', box({ x: 0.5, y: 3.5, w: 4.2, h: 0.8, fontSize: 12, color: MUTED }))
}

// 4 · Simülasyon modeli
{
  const s = content(
    'Simülasyon modeli',
    'Evin bütün durumu tek bir iş parçacığında değişiyor: kullanıcı komutları, kurallar ve fizik adımı aynı kuyruğa giriyor. Bu sayede kilit ve yarış durumu yok; her şey sırayla oluyor. Fizik her 5 saniyede bir adım atıyor: sıcaklık dış havaya, açık pencereye ve klimaya göre değişiyor. Ölçümler dakikalık en düşük, ortalama ve en yüksek olarak özetlenip yazılıyor; veritabanı şişmiyor. Simüle saat hiçbir zaman geri gitmiyor; sunum modu bile bir sonraki günün 17:55\'ine ilerliyor.',
  )
  const rows = [
    ['1', 'yazıcı iş parçacığı', 'Komutlar, kurallar ve fizik aynı kuyrukta; kilit yok'],
    ['5 sn', 'adım', 'Sıcaklık dış havaya, pencereye ve klimaya göre'],
    ['1 dk', 'özet', 'En düşük, ortalama, en yüksek; ham ölçüm saklanmaz'],
    ['→', 'saat yalnızca ileri', 'Değişmez kural; hız 1–60 kat'],
  ]
  rows.forEach(([v, k, d], i) => {
    const y = 1.25 + i * 0.95
    s.addText(v, box({ x: 0.5, y, w: 1.1, h: 0.5, fontFace: MONO, fontSize: 24, color: i === 0 ? AMBER_INK : TEXT }))
    s.addText(k, box({ x: 1.65, y: y + 0.02, w: 2.5, h: 0.3, fontSize: 13, color: TEXT }))
    s.addText(d, box({ x: 1.65, y: y + 0.34, w: 2.6, h: 0.5, fontSize: 11, color: MUTED }))
  })
  screenshot(s, 'grafik.png', { x: 4.6, y: 1.3, w: 4.9, h: 2.76 })
  s.addText('Sunumun 4. adımı: salon 19 °C\'nin altına iner, klima ısıtır', box({ x: 4.6, y: 4.2, w: 4.9, h: 0.3, fontSize: 11, color: MUTED }))
}

// 5 · Kural motoru
{
  const s = content(
    'Kural motoru',
    'Kurallar tetikleyici, koşul ve aksiyondan oluşuyor. Motor olay akışını dinliyor ve aksiyonları simülasyonla aynı iş parçacığında uyguluyor. Eşik tetikleyicisi yalnızca eşiğin geçildiği anda çalışıyor; sıcaklık 18,9 ile 18,8 arasında gidip gelirken her adımda bildirim yağmıyor. Bekleme süresi aynı kuralın kısa sürede tekrar çalışmasını engelliyor. Kurallar önbellekte tutuluyor, değişince yeniden yükleniyor.',
  )
  const steps = [
    ['Olay', ['sensör', 'cihaz', 'saat']],
    ['Tetikleyici', ['eşik geçişi', 'cihaz durumu', 'saat']],
    ['Koşullar', ['saat aralığı', 'cihaz durumu', 'sensör değeri']],
    ['Aksiyonlar', ['cihaz komutu', 'sahne', 'bildirim']],
  ]
  steps.forEach(([t, d], i) => {
    const x = 0.5 + i * 2.33
    card(s, { x, y: 1.3, w: 1.95, h: 1.2, name: `kural-${i}` })
    s.addText(t, box({ x: x + 0.18, y: 1.45, w: 1.65, h: 0.3, fontSize: 14 }))
    s.addText(lines(d), box({ x: x + 0.18, y: 1.8, w: 1.65, h: 0.65, fontSize: 11, color: MUTED }))
    if (i < steps.length - 1) arrow(s, { x: x + 2.0, y: 1.9, w: 0.28 })
  })
  card(s, { x: 0.5, y: 2.85, w: 5.5, h: 1.25, fill: DARK_CARD, border: DARK_CARD, name: 'ornek-kural' })
  s.addText(
    [
      { text: 'Salon Sıcaklığı < 19', options: { color: 'FAFAFA', breakLine: true } },
      { text: '→ Salon Kliması: ISITMA, 22 °C', options: { color: AMBER, breakLine: true } },
      { text: '→ Bildirim · bekleme 60 sn', options: { color: SOFT } },
    ],
    box({ x: 0.75, y: 3.0, w: 5.1, h: 1.0, fontFace: MONO, fontSize: 13, paraSpaceAfter: 2 }),
  )
  screenshot(s, 'bildirim.png', { x: 6.3, y: 2.85, w: 3.2, h: 1.8 })
  s.addText('Eşik yalnızca geçildiği anda tetiklenir; bekleme süresi tekrarı keser', box({ x: 0.5, y: 4.3, w: 5.5, h: 0.5, fontSize: 12, color: MUTED }))
}

// 6 · Güvenlik
{
  const s = content(
    'Güvenlik',
    'Oturum çerezle tutuluyor, her değiştiren istek CSRF belirteci istiyor. Şifreler BCrypt ile saklanıyor. Ev sahibi ve üye rolleri sunucuda denetleniyor; arayüzde gizlemek yeterli sayılmıyor. İçerik Güvenlik Politikası başlığı dışarıdan betik yüklenmesini engelliyor. Push aboneliğinde sunucu yalnızca bilinen dört push servisine istek atıyor; böylece abonelik adresiyle iç ağa istek attırılamıyor (SSRF). VAPID özel anahtarı ortam değişkeninde; depoda, kayıtlarda ve API\'de yok.',
  )
  const items = [
    ['Oturum + CSRF', 'Çerezli oturum; değiştiren her istek XSRF belirteci ister'],
    ['BCrypt', 'Şifreler tek yönlü özetle saklanır'],
    ['Roller', 'Ev sahibi ve üye; @PreAuthorize ile sunucuda'],
    ['CSP başlığı', 'Yalnızca kendi kaynaklarından betik ve stil'],
    ['Push izin listesi', 'Yalnızca 4 bilinen push servisi (SSRF önlemi)'],
    ['VAPID anahtarı', 'Ortam değişkeninde; depoda ve kayıtlarda yok'],
  ]
  items.forEach(([t, d], i) => {
    const col = i % 3
    const row = Math.floor(i / 3)
    const x = 0.5 + col * 3.05
    const y = 1.25 + row * 1.85
    card(s, { x, y, w: 2.85, h: 1.6, name: `guvenlik-${i}` })
    s.addShape(pres.shapes.OVAL, { x: x + 0.22, y: y + 0.3, w: 0.1, h: 0.1, fill: { color: AMBER }, line: { color: AMBER, width: 0 } })
    s.addText(t, box({ x: x + 0.42, y: y + 0.2, w: 2.3, h: 0.32, fontSize: 14 }))
    s.addText(d, box({ x: x + 0.22, y: y + 0.65, w: 2.45, h: 0.8, fontSize: 12, color: MUTED }))
  })
}

// 7 · Test ve CI
{
  const s = content(
    'Test ve sürekli entegrasyon',
    `Arka uçta ${N.backend}, ön yüzde ${N.frontend} test var. Arka uç testleri sahte veritabanı yerine gerçek PostgreSQL 17 ile çalışıyor; her test sınıfı şemayı Flyway ile sıfırdan kuruyor. Satır kapsamı yüzde ${N.coverage}; yüzde 70'in altına inerse derleme kırılıyor. GitHub Actions her gönderimde arka uç doğrulamasını, ön yüzün lint, tip denetimi, test ve derlemesini çalıştırıp tek JAR üretiyor. Başlangıç JavaScript paketi sıkıştırılmış ${N.bundle} KB.`,
  )
  const stats = [
    [String(N.backend), 'arka uç testi', 'gerçek PostgreSQL 17'],
    [String(N.frontend), 'ön yüz testi', 'Vitest + Testing Library'],
    [`%${N.coverage}`, 'satır kapsamı', 'eşik %70, altı derlemeyi kırar'],
    [`${N.bundle} KB`, 'başlangıç paketi', 'gzip; grafikler ayrı yüklenir'],
  ]
  stats.forEach(([v, k, d], i) => {
    const x = 0.5 + i * 2.3
    card(s, { x, y: 1.25, w: 2.1, h: 1.75, name: `istatistik-${i}` })
    s.addText(v, box({ x: x + 0.2, y: 1.4, w: 1.8, h: 0.65, fontFace: MONO, fontSize: 30, color: i === 2 ? AMBER_INK : TEXT }))
    s.addText(k, box({ x: x + 0.2, y: 2.1, w: 1.8, h: 0.3, fontSize: 13 }))
    s.addText(d, box({ x: x + 0.2, y: 2.42, w: 1.8, h: 0.5, fontSize: 11, color: MUTED }))
  })
  s.addText('GitHub Actions', box({ x: 0.5, y: 3.35, w: 3, h: 0.3, fontSize: 13, color: MUTED }))
  const ci = ['PostgreSQL 17 servisi', 'mvn verify', 'lint, test, derleme', 'tek JAR']
  ci.forEach((t, i) => {
    const x = 0.5 + i * 2.3
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 3.8, w: 1.95, h: 0.55, rectRadius: 0.06, fill: { color: i === ci.length - 1 ? INK : CARD }, line: { color: i === ci.length - 1 ? INK : LINE, width: 0.75 } })
    s.addText(t, box({ x, y: 3.8, w: 1.95, h: 0.55, fontSize: 10, fontFace: MONO, align: 'center', valign: 'middle', color: i === ci.length - 1 ? 'FAFAFA' : TEXT }))
    if (i < ci.length - 1) arrow(s, { x: x + 2.0, y: 4.075, w: 0.25 })
  })
}

// 8 · Dağıtım
{
  const s = content(
    'Dağıtım',
    'Ev sunucusunda üç parça var: Caddy dışarıya HTTPS ile açılıyor ve sertifikayı kendisi alıyor; uygulama yalnızca 127.0.0.1\'de dinliyor ve systemd servisi olarak çalışıyor, çökerse yeniden başlıyor; PostgreSQL aynı makinede. SSE akışı için Caddy\'de sıkıştırma ve tamponlama kapalı, yoksa canlı güncellemeler gecikiyor. Kurulum adımları deploy/KURULUM.md\'de.',
  )
  const nodes = [
    ['İnternet', ['telefon', 'tarayıcı']],
    ['Caddy', ['otomatik HTTPS', 'port 443']],
    ['homepilot.service', ['systemd', '127.0.0.1:8080', 'tek JAR']],
    ['PostgreSQL 17', ['aynı makine']],
  ]
  nodes.forEach(([t, d], i) => {
    const x = 0.5 + i * 2.33
    card(s, { x, y: 1.6, w: 1.95, h: 1.35, fill: i === 2 ? INK : CARD, border: i === 2 ? INK : LINE, name: `dagitim-${i}` })
    s.addText(t, box({ x: x + 0.18, y: 1.78, w: 1.7, h: 0.35, fontSize: i === 2 ? 12 : 13, color: i === 2 ? 'FAFAFA' : TEXT, fontFace: i === 2 ? MONO : SANS }))
    s.addText(lines(d), box({ x: x + 0.18, y: 2.15, w: 1.65, h: 0.7, fontSize: 11, color: i === 2 ? SOFT : MUTED }))
    if (i < nodes.length - 1) arrow(s, { x: x + 2.0, y: 2.27, w: 0.28 })
  })
  s.addText(
    [
      { text: 'SSE akışı sıkıştırılmaz ve tamponlanmaz', options: { bullet: { indent: 14 }, breakLine: true } },
      { text: 'Uygulama dışarıya kapalı; yalnızca Caddy\'ye açık', options: { bullet: { indent: 14 }, breakLine: true } },
      { text: 'Ön yüz JAR içinde; güncelleme tek dosya değişimi', options: { bullet: { indent: 14 } } },
    ],
    box({ x: 0.5, y: 3.4, w: 8.5, h: 1.3, fontSize: 14, paraSpaceAfter: 6 }),
  )
}

// 9 · Telefon uygulaması ve bildirimler
{
  const s = content(
    'Telefon uygulaması ve bildirimler',
    'Uygulama PWA: telefonda ana ekrana ekleniyor, tam ekran açılıyor; servis çalışanı bağlantı yokken çevrimdışı sayfasını gösteriyor. Bildirimler Web Push ile geliyor: içerik RFC 8291\'e göre uçtan uca şifreleniyor, sunucu kendini VAPID ile (RFC 8292) tanıtıyor. Uygulama kapalıyken de bildirim düşüyor. Kullanıcı başına en çok 10 abonelik tutuluyor; süresi dolan abonelikler siliniyor.',
  )
  const pts = [
    ['PWA', 'Ana ekrana eklenir, tam ekran açılır; çevrimdışı sayfası'],
    ['Web Push', 'RFC 8291 şifreleme, RFC 8292 VAPID kimliği'],
    ['Uygulama kapalıyken', 'Kural bildirimi servis çalışanına düşer'],
    ['Sınırlar', 'Kullanıcı başına 10 abonelik; süresi dolanlar silinir'],
  ]
  pts.forEach(([t, d], i) => {
    const y = 1.25 + i * 0.9
    s.addShape(pres.shapes.OVAL, { x: 0.55, y: y + 0.11, w: 0.1, h: 0.1, fill: { color: AMBER }, line: { color: AMBER, width: 0 } })
    s.addText(t, box({ x: 0.8, y, w: 5, h: 0.32, fontSize: 14 }))
    s.addText(d, box({ x: 0.8, y: y + 0.34, w: 5.2, h: 0.4, fontSize: 12, color: MUTED }))
  })
  screenshot(s, 'telefon.png', { x: 7.2, y: 0.95, w: 1.95, h: 4.22 })
  s.addText('Üye, telefonda', box({ x: 6.0, y: 4.8, w: 1.1, h: 0.3, fontSize: 10, color: MUTED, align: 'right' }))
}

// 10 · Demo
{
  const s = content(
    'Canlı demo',
    'Şimdi uygulamaya geçiyorum. Ayarlar\'dan "Sunumu başlat" evi her seferinde aynı başlangıca getiriyor: 17:55, kış, sunum kuralları. Sol alttaki panel adımları ve ne söyleyeceğimi gösteriyor; sunum kumandasındaki ok tuşu bir sonraki adıma geçiriyor. Demo aksarsa bu slayttaki video aynı akışın kaydı.',
  )
  const mp4 = at('docs', 'sunum', 'demo.mp4')
  const video = fs.existsSync(mp4) ? mp4 : at('docs', 'sunum', 'demo.webm')
  const cover = 'image/png;base64,' + fs.readFileSync(at('docs', 'sunum', 'ekran', 'pano.png')).toString('base64')
  s.addMedia({ type: 'video', path: video, cover, x: 0.5, y: 1.15, w: 5.9, h: 3.32 })
  s.addText('Yedek video: canlı demo aksarsa', box({ x: 0.5, y: 4.6, w: 5.9, h: 0.3, fontSize: 11, color: MUTED }))
  const titles = ['Akşam', 'Elle kontrol', 'Hareket', 'Soğuma', 'İyi geceler', 'Geçmiş', 'Kapanış']
  titles.forEach((t, i) => {
    const y = 1.2 + i * 0.47
    s.addText(String(i + 1), box({ x: 6.85, y, w: 0.35, h: 0.35, fontFace: MONO, fontSize: 13, color: AMBER_INK, valign: 'middle' }))
    s.addText(t, box({ x: 7.25, y, w: 2.2, h: 0.35, fontSize: 14, valign: 'middle' }))
  })
}

// 11 · Öğrenilenler ve sonraki adımlar
{
  const s = pres.addSlide({ masterName: 'KOYU' })
  s.addShape(pres.shapes.OVAL, { x: 0.5, y: 0.56, w: 0.13, h: 0.13, fill: { color: AMBER }, line: { color: AMBER, width: 0 } })
  s.addText('Öğrenilenler ve sonraki adımlar', box({ x: 0.75, y: 0.38, w: 8.75, h: 0.5, fontSize: 24, color: 'FAFAFA', valign: 'middle' }))
  const col = (x, title, items, color) => {
    card(s, { x, y: 1.25, w: 4.35, h: 3.6, fill: DARK_CARD, border: '404040', name: title })
    s.addText(title, box({ x: x + 0.3, y: 1.5, w: 3.8, h: 0.35, fontSize: 16, color }))
    s.addText(
      items.map((t, i, a) => ({ text: t, options: { bullet: { indent: 14 }, breakLine: i < a.length - 1 } })),
      box({ x: x + 0.3, y: 2.0, w: 3.85, h: 2.7, fontSize: 14, color: 'E5E5E5', paraSpaceAfter: 8 }),
    )
  }
  col(0.5, 'Öğrenilenler', ['Tek yazıcı iş parçacığı yarış hatalarını baştan kaldırdı', 'Gerçek veritabanıyla test, sahte nesnelerin kaçırdığı hataları yakaladı', 'Tek yönlü akış için SSE, WebSocket\'ten sade', 'Belirlenebilir başlangıç durumu demoyu tekrarlanabilir yaptı'], AMBER)
  col(5.15, 'Sonraki adımlar', ['Gerçek cihaz köprüsü (MQTT)', 'Saatlik elektrik tarifesiyle enerji maliyeti', 'Kural düzenleyicide sürükle-bırak', 'Birden çok ev ve davetle üyelik'], 'FAFAFA')
  s.addNotes(
    'Dört şey öğrendim: durumu tek iş parçacığında değiştirmek eşzamanlılık hatalarını tasarım düzeyinde ortadan kaldırıyor; testi gerçek veritabanıyla yazmak sorgu ve göç hatalarını erkenden gösteriyor; tek yönlü canlı akış için SSE yeterli ve daha sade; tekrarlanabilir bir başlangıç durumu hem testleri hem bu demoyu güvenilir yapıyor. Sonraki adım olarak gerçek cihazları MQTT ile bağlamak ve enerji maliyetini tarifeyle hesaplamak var. Sorularınızı alabilirim.',
  )
}

const out = at('docs', 'sunum', 'HomePilot-sunum.pptx')
// Klasör girdileri bazı bulut servislerinde açılmayı bozar: paketten çıkarılır.
const zip = await JSZip.loadAsync(await pres.write({ outputType: 'nodebuffer' }))
for (const [name, entry] of Object.entries(zip.files)) if (entry.dir) delete zip.files[name]
fs.writeFileSync(out, await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', createFolders: false }))
console.log(`Slaytlar: ${out}`)
