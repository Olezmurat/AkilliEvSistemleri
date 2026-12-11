import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Switch } from './shared'

describe('Switch', () => {
  // Karanlık temada --color-white kart rengine (#18181a) döner; açık düğme koyu yolda kaybolmasın
  it('knobStaysVisibleInDarkTheme', () => {
    render(<Switch checked={false} label="Lamba" onChange={() => {}} />)
    const knob = screen.getByRole('switch', { name: 'Lamba' }).firstElementChild
    expect(knob?.className).toMatch(/(^|\s)dark:bg-neutral-700(\s|$)/)
  })
})
