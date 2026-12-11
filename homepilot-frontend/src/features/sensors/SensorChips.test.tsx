import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { SensorChips } from './SensorChips'
import { entranceDoor, salonHumidity, salonMotion, salonTemp, salonWindow } from '../../test/fixtures'

describe('SensorChips', () => {
  it('showsTemperatureHumidityAndAlerts', () => {
    render(<SensorChips sensors={[salonTemp, salonHumidity, salonMotion, salonWindow, entranceDoor]} />)

    expect(screen.getByText('21,5 °C')).toBeInTheDocument()
    expect(screen.getByText('%45')).toBeInTheDocument()
    expect(screen.getByText('Hareket var')).toBeInTheDocument()
    expect(screen.getByText('Pencere açık')).toHaveAttribute('data-alert', 'true')
    expect(screen.getByText('Kapı açık')).toHaveAttribute('data-alert', 'true')
  })

  it('hidesIdleMotionAndClosedContacts', () => {
    render(
      <SensorChips
        sensors={[
          { ...salonMotion, value: 0 },
          { ...salonWindow, value: 0 },
        ]}
      />,
    )
    expect(screen.queryByText('Hareket var')).not.toBeInTheDocument()
    expect(screen.queryByText('Pencere açık')).not.toBeInTheDocument()
  })
})
