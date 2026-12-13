import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { SensorChips } from './SensorChips'
import {
  entranceDoor,
  gasDetector,
  salonHumidity,
  salonMotion,
  salonTemp,
  salonWindow,
  waterLeak,
} from '../../test/fixtures'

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

  it('roomHeaderShowsAlarmBadge', () => {
    render(<SensorChips sensors={[gasDetector, waterLeak]} />)
    const badge = screen.getByText('Gaz algılandı')
    expect(badge).toHaveAttribute('data-alert', 'true')
    expect(badge.closest('[aria-live]')).toHaveAttribute('aria-live', 'assertive')
    // değeri 0 olan dedektör rozet göstermez
    expect(screen.queryByText('Su kaçağı')).not.toBeInTheDocument()
  })

  it('fridgeSensorsReadAsFridge', () => {
    const fridgeTemp = { ...salonTemp, id: 30, name: 'Buzdolabı Sıcaklığı', value: 4 }
    const fridgeDoor = { ...entranceDoor, id: 31, name: 'Buzdolabı Kapısı', value: 1 }
    render(<SensorChips sensors={[fridgeTemp, fridgeDoor]} />)
    expect(screen.getByText('Buzdolabı 4,0 °C')).toBeInTheDocument()
    expect(screen.getByText('Buzdolabı açık')).toHaveAttribute('data-alert', 'true')
  })
})
