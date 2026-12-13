import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ThermostatDial } from './ThermostatDial'

const dial = (value: number, onChange = vi.fn()) => {
  render(<ThermostatDial value={value} min={16} max={30} step={0.5} mode="HEAT" roomTemp={20} onChange={onChange} />)
  return { slider: screen.getByRole('slider', { name: 'Hedef sıcaklık' }), onChange }
}

describe('ThermostatDial', () => {
  it('stepsWithArrowKeys', () => {
    const { slider, onChange } = dial(22)
    fireEvent.keyDown(slider, { key: 'ArrowUp' })
    expect(onChange).toHaveBeenLastCalledWith(22.5)
    fireEvent.keyDown(slider, { key: 'ArrowLeft' })
    expect(onChange).toHaveBeenLastCalledWith(21.5)
  })

  it('doesNotGoPastTheLimits', () => {
    const { slider, onChange } = dial(30)
    fireEvent.keyDown(slider, { key: 'ArrowUp' })
    expect(onChange).not.toHaveBeenCalled()
  })

  it('announcesTheTargetForScreenReaders', () => {
    const { slider } = dial(21.5)
    expect(slider).toHaveAttribute('aria-valuenow', '21.5')
    expect(slider).toHaveAttribute('aria-valuetext', '21,5 °C')
  })
})
