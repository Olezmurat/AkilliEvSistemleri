import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import rawCss from '../../index.css?raw'
import initScript from '../../../public/theme-init.js?raw'
import { ThemeToggle } from './ThemeToggle'
import { THEME_COLORS } from './useTheme'
import { renderWithProviders } from '../../test/render'

// Windows'ta dosya CRLF ile gelebilir
const css = rawCss.replace(/\r\n/g, '\n')

let systemDark = false
const listeners = new Set<(e: { matches: boolean }) => void>()

function stubMatchMedia() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return query.includes('dark') && systemDark
    },
    media: query,
    addEventListener: (_: string, l: (e: { matches: boolean }) => void) => listeners.add(l),
    removeEventListener: (_: string, l: (e: { matches: boolean }) => void) => listeners.delete(l),
  }))
}

function setSystemDark(dark: boolean) {
  systemDark = dark
  act(() => listeners.forEach((l) => l({ matches: dark })))
}

const html = () => document.documentElement
const themeColor = () => document.querySelector('meta[name="theme-color"]')!.getAttribute('content')

/** Bir renk saf beyaz ya da saf siyah mı (#fff, #ffffff, #000, #000000) */
const pure = (hex: string) => /^#(f{3}|f{6}|0{3}|0{6})$/i.test(hex)

/** Bir seçicinin içindeki `--ad: değer;` tanımları; seçici birden çok blokta geçiyorsa hepsi birleşir */
function block(selector: string): Record<string, string> {
  const re = new RegExp(String.raw`(?:^|\n)${selector.replace('.', '\\.')} \{([\s\S]*?)\n\}`, 'g')
  const bodies = [...css.matchAll(re)].map((m) => m[1]).join('\n')
  return Object.fromEntries([...bodies.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]))
}

beforeEach(() => {
  systemDark = false
  listeners.clear()
  localStorage.clear()
  html().className = ''
  document.head.innerHTML = '<meta name="theme-color" content="#eef1f9">'
  stubMatchMedia()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('tema', () => {
  it('singleButtonTogglesBetweenLightAndDark', async () => {
    renderWithProviders(<ThemeToggle />)
    expect(html()).not.toHaveClass('dark')

    await userEvent.click(screen.getByRole('button', { name: 'Koyu temaya geç' }))
    expect(localStorage.getItem('homepilot-theme')).toBe('dark')
    expect(html()).toHaveClass('dark')
    expect(themeColor()).toBe(THEME_COLORS.dark)

    await userEvent.click(screen.getByRole('button', { name: 'Açık temaya geç' }))
    expect(localStorage.getItem('homepilot-theme')).toBe('light')
    expect(html()).not.toHaveClass('dark')
    expect(themeColor()).toBe(THEME_COLORS.light)

    // Sistem seçeneği yok: menü açılmaz, tek düğme var
    expect(screen.getAllByRole('button')).toHaveLength(1)
    expect(screen.queryByText('Sistem')).toBeNull()
  })

  it('firstVisitStartsFromDeviceSettingThenChoiceWins', async () => {
    systemDark = true
    renderWithProviders(<ThemeToggle />)
    expect(html()).toHaveClass('dark')

    await userEvent.click(screen.getByRole('button', { name: 'Açık temaya geç' }))
    expect(html()).not.toHaveClass('dark')

    // Seçim yapıldıktan sonra cihaz ayarı temayı değiştirmez
    setSystemDark(true)
    expect(html()).not.toHaveClass('dark')
  })

  it('themeInitScriptAppliesStoredChoiceBeforeRender', () => {
    const run = () => new Function(initScript)()
    localStorage.setItem('homepilot-theme', 'dark')
    run()
    expect(html()).toHaveClass('dark')
    expect(themeColor()).toBe(THEME_COLORS.dark)

    localStorage.setItem('homepilot-theme', 'light')
    systemDark = true
    run()
    expect(html()).not.toHaveClass('dark')
    expect(themeColor()).toBe(THEME_COLORS.light)

    localStorage.removeItem('homepilot-theme')
    run()
    expect(html()).toHaveClass('dark')
    expect('__homepilotTheme' in window).toBe(false)
  })

  it('paletteIsTintedNeverPureBlackOrWhite', () => {
    // Amber lamba iki temada aynı, Tailwind teması gri ölçeği tanımlamaz
    const theme = css.match(/@theme \{([\s\S]*?)\n\}/)![1]
    expect(theme).toContain('--color-lamp: #f59e0b;')
    expect(theme).not.toMatch(/--color-(neutral|white|red)/)

    for (const selector of [':root', '.dark']) {
      const vars = block(selector)
      // kart yüzeyi ve tüm gri ölçek tanımlı, hiçbiri saf beyaz/siyah değil
      for (const name of [
        '--color-white',
        ...[50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map((n) => `--color-neutral-${n}`),
      ]) {
        expect(vars[name], `${selector} ${name}`).toMatch(/^#[0-9a-f]{6}$/i)
        expect(pure(vars[name]), `${selector} ${name}`).toBe(false)
      }
      // zemin düz renk değil, renk geçişi
      expect(vars['--app-gradient'], selector).toMatch(/linear-gradient/)
      expect(vars['--app-gradient'], selector).toMatch(/radial-gradient/)
    }
    expect(css).toMatch(/\.app-bg \{[^}]*background-image: var\(--app-gradient\)/)
  })

  it('browserBarColorsMatchTheGradientStart', () => {
    expect(block(':root')['--app-gradient']).toContain(THEME_COLORS.light)
    expect(block('.dark')['--app-gradient']).toContain(THEME_COLORS.dark)
    expect(initScript).toContain(THEME_COLORS.light)
    expect(initScript).toContain(THEME_COLORS.dark)
  })
})
