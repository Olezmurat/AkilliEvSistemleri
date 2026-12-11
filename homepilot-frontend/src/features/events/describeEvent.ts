import type { EventDto } from '../../api/types'
import { describeCommand } from '../automations/describe'

/** Olay satırı: ne yapıldı ve kim yaptı (silinmiş aktörler için yedek metin). */
export function describeEvent(e: EventDto): { what: string; who: string } {
  return { what: describeCommand(e.action, e.payload), who: who(e) }
}

function who(e: EventDto): string {
  switch (e.actorType) {
    case 'USER':
      return e.actorName ?? 'Silinmiş kullanıcı'
    case 'AUTOMATION':
      return `Otomasyon: ${e.actorName ?? 'silinmiş'}`
    case 'SCENE':
      return `Sahne: ${e.actorName ?? 'silinmiş'}`
    case 'SIMULATION':
      return 'Simülasyon'
  }
}
