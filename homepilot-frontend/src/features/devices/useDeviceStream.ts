import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { Device, Room } from '../../api/types'
import { ME_KEY } from '../auth/useMe'
import { replaceDevice, ROOMS_KEY } from './useRooms'

const RECONNECT_MS = 5000

/**
 * SSE akışını dinler ve cihaz güncellemelerini önbelleğe yazar. Ağ kopmalarında tarayıcı kendisi
 * yeniden bağlanır; yeniden bağlanınca kaçırılan değişiklikler için liste tazelenir. Sunucu akışı
 * reddederse (ör. oturum düştü) oturum kontrol edilir ve 5 sn sonra yeniden denenir.
 */
export function useDeviceStream() {
  const queryClient = useQueryClient()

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
        }
        everOpened = true
      }
      source.addEventListener('device.updated', (e) => {
        const device = JSON.parse((e as MessageEvent<string>).data) as Device
        queryClient.setQueryData<Room[]>(ROOMS_KEY, (rooms) => replaceDevice(rooms, device, 1))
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
  }, [queryClient])
}
