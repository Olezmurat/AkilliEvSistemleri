import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import rawCss from '../../index.css?raw'
import initScript from '../../../public/theme-init.js?raw'
import { ThemeMenu } from './ThemeMenu'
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

beforeEach(() => {
  systemDark = false
  listeners.clear()
  localStorage.clear()
  html().className = ''
  document.head.innerHTML = '<meta name="theme-color" content="#fafafa">'
  stubMatchMedia()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('tema', () => {
  it('defaultsToSystemAndFollowsIt', async () => {
    systemDark = true
    renderWithProviders(<ThemeMenu />)
    expect(html()).toHaveClass('dark')
    expect(themeColor()).toBe(THEME_COLORS.dark)

    setSystemDark(false)
    expect(html()).not.toHaveClass('dark')
    expect(themeColor()).toBe(THEME_COLORS.light)

    await userEvent.click(screen.getByRole('button', { name: 'Tema' }))
    expect(screen.getByRole('button', { name: 'Sistem' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('choiceIsStoredAndApplied', async () => {
    renderWithProviders(<ThemeMenu />)
    await userEvent.click(screen.getByRole('button', { name: 'Tema' }))

    await userEvent.click(screen.getByRole('button', { name: 'Koyu' }))
    expect(localStorage.getItem('homepilot-theme')).toBe('dark')
    expect(html()).toHaveClass('dark')
    expect(themeColor()).toBe(THEME_COLORS.dark)

    // Seçim sistem ayarını ezer
    setSystemDark(false)
    expect(html()).toHaveClass('dark')

    await userEvent.click(screen.getByRole('button', { name: 'Açık' }))
    expect(localStorage.getItem('homepilot-theme')).toBe('light')
    expect(html()).not.toHaveClass('dark')
    expect(themeColor()).toBe('#fafafa')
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

  it('darkModeOverridesOnlyUnderDarkClass', () => {
    // Açık temanın değerleri Faz 3 sonundakiyle aynı kalır
    const theme = css.match(/@theme \{([\s\S]*?)\n\}/)![1]
    expect(theme).toContain('--color-lamp: #f59e0b;')
    expect(theme).toContain('--color-lamp-soft: #fef3c7;')
    expect(theme).toContain('--color-lamp-ink: #b45309;')
    expect(theme).not.toMatch(/--color-(neutral|white|red)/)
    expect(css).toMatch(
      /:root \{\s*font-family: var\(--font-sans\);\s*color: var\(--color-neutral-900\);\s*background: var\(--color-neutral-50\);/,
    )

    // Gri, beyaz ve kırmızı yeniden tanımları yalnızca .dark seçicisinin içinde
    const overrides = [...css.matchAll(/--color-(neutral-\d+|white|red-\d+|lamp-ink):/g)]
    expect(overrides.length).toBeGreaterThan(10)
    for (const m of overrides) {
      const before = css.slice(0, m.index)
      const head = before.slice(0, before.lastIndexOf('{'))
      const start = Math.max(head.lastIndexOf('}'), head.lastIndexOf(';'), head.lastIndexOf('*/') + 1)
      const selector = head.slice(start + 1).trim()
      if (m[1] === 'lamp-ink' && selector === '@theme') continue
      expect(selector, m[0]).toBe('.dark')
    }
  })
})
