import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { AutomationFired, DemoState, Device, Room, Sensor, SimulationStatus } from '../../api/types'
import { useToast } from '../../components/toast'
import { AUTOMATIONS_KEY } from '../automations/useAutomations'
import { ME_KEY } from '../auth/useMe'
import { DEMO_KEY } from '../demo/useDemo'
import { replaceDevice, ROOMS_KEY } from '../devices/useRooms'
import { refreshEvents } from '../events/useEvents'
import { replaceSensor, replaceSensorInRooms, SENSORS_KEY } from '../sensors/useSensors'
import { SIMULATION_KEY } from '../sensors/useSimulation'

const RECONNECT_MS = 5000

/**
 * SSE akışını dinler; cihaz, sensör ve simülasyon güncellemelerini önbelleğe yazar. Ağ kopmalarında tarayıcı kendisi
 * yeniden bağlanır; yeniden bağlanınca kaçırılan değişiklikler için liste tazelenir. Sunucu akışı
 * reddederse (ör. oturum düştü) oturum kontrol edilir ve 5 sn sonra yeniden denenir.
 */
export function useLiveStream() {
  const queryClient = useQueryClient()
  const toast = useToast()

  useEffect(() => {
    let source: EventSource | null = null
    let retryTimer: ReturnType<typeof setTimeout> | undefined
    let everOpened = false
    let disposed = false

    function connect() {
      source = new EventSource('/api/v1/stream')
      source.onopen = () => {
        if (everOpened) {
          void queryClient.invalidateQueries({ queryKey: ROOMS_KEY })
          void queryClient.invalidateQueries({ queryKey: SENSORS_KEY })
          void queryClient.invalidateQueries({ queryKey: SIMULATION_KEY })
        }
        everOpened = true
      }
      source.addEventListener('device.updated', (e) => {
        const device = JSON.parse((e as MessageEvent<string>).data) as Device
        queryClient.setQueryData<Room[]>(ROOMS_KEY, (rooms) => replaceDevice(rooms, device, 1))
        void refreshEvents(queryClient).catch(() => {})
      })
      source.addEventListener('sensor.updated', (e) => {
        const sensor = JSON.parse((e as MessageEvent<string>).data) as Sensor
        queryClient.setQueryData<Sensor[]>(SENSORS_KEY, (sensors) => replaceSensor(sensors, sensor))
        queryClient.setQueryData<Room[]>(ROOMS_KEY, (rooms) => replaceSensorInRooms(rooms, sensor))
      })
      source.addEventListener('automation.fired', (e) => {
        const fired = JSON.parse((e as MessageEvent<string>).data) as AutomationFired
        void queryClient.invalidateQueries({ queryKey: AUTOMATIONS_KEY })
        toast({
          message: fired.message ?? `‘${fired.ruleName}’ otomasyonu çalıştı`,
          level: fired.level ?? 'INFO',
        })
      })
      source.addEventListener('demo.updated', (e) => {
        const state = JSON.parse((e as MessageEvent<string>).data) as DemoState
        queryClient.setQueryData(DEMO_KEY, state)
        // Sunum adımı ölçümleri değiştirdi: grafik 60 sn beklemeden tazelensin.
        void queryClient.invalidateQueries({ queryKey: ['readings'] })
      })
      source.addEventListener('simulation.updated', (e) => {
        const status = JSON.parse((e as MessageEvent<string>).data) as SimulationStatus
        queryClient.setQueryData(SIMULATION_KEY, status)
      })
      source.onerror = () => {
        if (source?.readyState !== EventSource.CLOSED || disposed) return
        void queryClient.invalidateQueries({ queryKey: ME_KEY })
        retryTimer = setTimeout(() => {
          if (!disposed) {
            everOpened = true // yeniden bağlanınca listeyi tazele
            connect()
          }
        }, RECONNECT_MS)
      }
    }

    connect()
    return () => {
      disposed = true
      clearTimeout(retryTimer)
      source?.close()
    }
  }, [queryClient, toast])
}
