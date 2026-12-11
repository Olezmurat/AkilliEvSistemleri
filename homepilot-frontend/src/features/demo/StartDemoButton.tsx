import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useToast } from '../../components/toast'
import { useDemo } from './useDemo'

/** Ayarlar'da, yalnızca sunum modu açıkken: evi sunumun başlangıcına getirir ve panoya geçer. */
export function StartDemoButton() {
  const { available, start } = useDemo()
  const toast = useToast()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)

  if (!available) return null

  const onClick = async () => {
    setBusy(true)
    try {
      await start()
      void navigate('/')
    } catch (e) {
      toast({ message: e instanceof Error ? e.message : 'Sunum başlatılamadı', level: 'WARNING' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-900/8 py-4">
      <div>
        <p className="font-medium text-neutral-900">Sunum modu</p>
        <p className="text-sm text-neutral-500">
          Ev 17:55'e, kışa ve sunum kurallarına döner; adımlar sağ alttaki panelden ilerler
        </p>
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={onClick}
        className="rounded-lg bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white transition-colors duration-150 ease-out hover:bg-neutral-800 disabled:opacity-50"
      >
        Sunumu başlat
      </button>
    </div>
  )
}
