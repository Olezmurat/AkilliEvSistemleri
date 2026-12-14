import type { EventDto } from '../../api/types'
import { describeCommand } from '../automations/describe'

/** Olay satırı: ne yapıldı ve kim yaptı (silinmiş aktörler için yedek metin). */
export function describeEvent(e: EventDto): { what: string; who: string; denied: boolean } {
  if (e.action === 'ACCESS_DENIED') {
    // çocuk hesabı izni olmayan bir cihazı kullanmaya çalıştı; payload denenen komut
    const tried = (e.payload ?? {}) as { action?: string; value?: unknown }
    const attempt = tried.action ? describeCommand(tried.action, tried.value) : 'Kontrol'
    return { what: `${attempt} denemesi engellendi`, who: who(e), denied: true }
  }
  return { what: describeCommand(e.action, e.payload), who: who(e), denied: false }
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
