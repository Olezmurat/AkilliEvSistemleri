import { useState } from 'react'
import type { WasherProgram, WasherState } from '../../../api/types'
import { Segmented } from '../../../components/Segmented'
import { formatMinutes, PROGRAM_LABELS } from '../appliances'
import { quietButton, type Send } from './shared'

const PROGRAMS = (Object.keys(PROGRAM_LABELS) as WasherProgram[]).map((value) => ({
  value,
  label: PROGRAM_LABELS[value],
}))

export function WasherControl({ state, send }: { state: WasherState; send: Send }) {
  // Duran makinede program yerel seçilir, Başlat ile gider; çalışırken sunucudaki program görünür.
  const [chosen, setChosen] = useState<WasherProgram>(state.program)
  const program = state.running ? state.program : chosen
  return (
    <div className="space-y-3">
      <Segmented
        label="Program"
        options={PROGRAMS}
        value={program}
        onChange={setChosen}
        disabled={state.running}
        layout="grid grid-cols-4"
        size="text-xs"
        item="px-1 py-1.5 font-medium"
      />
      <div className="flex items-center justify-between">
        <span className="text-sm text-neutral-500" aria-live="polite">
          {state.running ? `Kalan ${formatMinutes(state.remainingMin)}` : 'Hazır'}
        </span>
        {state.running ? (
          <button type="button" onClick={() => send('STOP')} className={quietButton}>
            Durdur
          </button>
        ) : (
          <button type="button" onClick={() => send('START', program)} className={quietButton}>
            Başlat
          </button>
        )}
      </div>
    </div>
  )
}
