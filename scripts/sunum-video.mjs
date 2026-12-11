// Yedek sunum videosunu kaydeder: rehberdeki akışı tarayıcıda baştan sona oynatır.
// Doğrudan çalıştırmayın; scripts/sunum-video.sh Playwright'ı kurar ve bu dosyayı çalıştırır.
// Kullanım: node sunum-video.mjs <çıktı klasörü>
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

const BASE = process.env.SUNUM_URL ?? 'http://127.0.0.1:8080'
const OUT = path.resolve(process.argv[2] ?? 'sunum-video')
const OWNER = { username: 'admin', password: process.env.SUNUM_ADMIN_PASSWORD ?? 'evsahibi123' }
const MEMBER = { username: 'uye', password: process.env.SUNUM_MEMBER_PASSWORD ?? 'uye123' }
const TALK_MS = 6000 // her adımda anlatım payı

fs.mkdirSync(OUT, { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

async function login(page, { username, password }) {
  await page.goto(`${BASE}/login`)
  await page.getByLabel('Kullanıcı adı').fill(username)
  await page.getByLabel('Şifre').fill(password)
  await page.getByRole('button', { name: 'Giriş yap' }).click()
  await page.waitForURL(`${BASE}/`)
}

/** Kayıt dışı bir bağlamda girip oturumu döndürür: videolar giriş ekranıyla başlamasın. */
async function session(browser, user, viewport) {
  const ctx = await browser.newContext({ viewport })
  const page = await ctx.newPage()
  await login(page, user)
  const state = await ctx.storageState()
  await ctx.close()
  return state
}

const panel = (page) => page.getByRole('region', { name: 'Sunum' })

async function next(page, step) {
  await panel(page).getByRole('button', { name: 'Sonraki adım' }).click()
  await panel(page).getByText(`${step}/7`, { exact: true }).waitFor()
}

async function frame(page, name) {
  await page.screenshot({ path: path.join(OUT, `kare-${name}.png`) })
}

// Windows'ta kurulu Edge kullanılır (Chromium indirmek gerekmez); yoksa Playwright'ın Chromium'u.
const browser = await chromium.launch({ channel: 'msedge' }).catch(() => chromium.launch())
try {
  const desktop = { width: 1280, height: 720 }
  const phone = { width: 390, height: 844 }
  const ownerState = await session(browser, OWNER, desktop)
  const memberState = await session(browser, MEMBER, phone)

  const main = await browser.newContext({
    viewport: desktop,
    storageState: ownerState,
    recordVideo: { dir: path.join(OUT, 'ham-masaustu'), size: desktop },
  })
  const page = await main.newPage()

  // Hazırlık: Ayarlar → Sunumu başlat → pano
  await page.goto(`${BASE}/ayarlar`)
  await page.getByRole('button', { name: 'Sunumu başlat' }).click()
  await page.waitForURL(`${BASE}/`)
  await panel(page).getByText('Hazır', { exact: true }).waitFor()
  await wait(3000)

  // 1. Akşam
  await next(page, 1)
  await wait(2000) // bildirim 6 sn görünür
  await frame(page, '1-aksam')
  await wait(TALK_MS - 2000)

  // 2. Elle kontrol (telefon görünümü ayrı klipte)
  await next(page, 2)
  const phoneCtx = await browser.newContext({
    viewport: phone,
    storageState: memberState,
    recordVideo: { dir: path.join(OUT, 'ham-telefon'), size: phone },
  })
  const phonePage = await phoneCtx.newPage()
  await phonePage.goto(`${BASE}/`)
  await phonePage.getByRole('heading', { name: 'Salon Lambası' }).scrollIntoViewIfNeeded()
  await wait(3000)
  const lamp = page.locator('article', { has: page.getByRole('heading', { name: 'Salon Lambası' }) })
  await lamp.scrollIntoViewIfNeeded()
  await lamp.getByRole('slider', { name: 'Parlaklık' }).fill('40')
  await lamp.getByRole('slider', { name: 'Parlaklık' }).blur()
  await wait(TALK_MS)
  await phonePage.screenshot({ path: path.join(OUT, 'kare-2-telefon.png') })
  await phoneCtx.close() // klip ~10 sn
  await page.evaluate(() => window.scrollTo(0, 0))

  // 3. Hareket
  await next(page, 3)
  await wait(2000)
  await frame(page, '3-hareket')
  await wait(TALK_MS - 2000)

  // 4. Soğuma: ısınma ~20 sn; panel "Sürüyor" der
  await next(page, 4)
  await panel(page).getByRole('button', { name: 'Sonraki adım' }).waitFor({ timeout: 60_000 })
  await page.getByRole('link', { name: 'Geçmiş' }).click()
  await page.getByRole('button', { name: '1 saat' }).click()
  await page.getByLabel('Sensör').selectOption({ label: 'Salon Sıcaklığı' })
  await wait(TALK_MS)
  await frame(page, '4-grafik')
  await page.goto(`${BASE}/`)

  // 5. İyi geceler
  await next(page, 5)
  await page.getByRole('region', { name: 'Sahneler' }).getByRole('button', { name: 'İyi geceler' }).click()
  await wait(TALK_MS)

  // 6. Geçmiş: olay kaydı
  await next(page, 6)
  await page.getByRole('link', { name: 'Geçmiş' }).click()
  await page.getByRole('heading', { name: 'Olay geçmişi' }).scrollIntoViewIfNeeded()
  await wait(TALK_MS)

  // 7. Kapanış: koyu tema
  await next(page, 7)
  await page.goto(`${BASE}/`)
  await page.getByRole('button', { name: 'Tema' }).click()
  await page.getByRole('group', { name: 'Tema seçimi' }).getByRole('button', { name: 'Koyu' }).click()
  await page.keyboard.press('Escape')
  await wait(TALK_MS)
  await frame(page, '7-kapanis')

  await panel(page).getByRole('button', { name: 'Bitir' }).click()
  await panel(page).waitFor({ state: 'detached' })
  await wait(1500)
  await main.close()

  const pick = (dir) => path.join(OUT, dir, fs.readdirSync(path.join(OUT, dir)).find((f) => f.endsWith('.webm')))
  fs.copyFileSync(pick('ham-masaustu'), path.join(OUT, 'demo.webm'))
  fs.copyFileSync(pick('ham-telefon'), path.join(OUT, 'demo-telefon.webm'))
  console.log(`Kayıt tamam: ${OUT}`)
} finally {
  await browser.close()
}
