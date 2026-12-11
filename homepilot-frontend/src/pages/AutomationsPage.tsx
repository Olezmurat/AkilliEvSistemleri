import { Plus } from 'lucide-react'
import { useState } from 'react'
import type { Rule } from '../api/types'
import { Header } from '../components/Header'
import { useMe } from '../features/auth/useMe'
import { RuleEditor } from '../features/automations/RuleEditor'
import { RuleList } from '../features/automations/RuleList'
import { useAutomations } from '../features/automations/useAutomations'
import { useRooms } from '../features/devices/useRooms'
import { useScenes } from '../features/scenes/useScenes'
import { useSensors } from '../features/sensors/useSensors'

export default function AutomationsPage() {
  const { data: me } = useMe()
  const automations = useAutomations()
  const { data: sensors } = useSensors()
  const { data: rooms } = useRooms()
  const { data: scenes } = useScenes()
  // null: kapalı, 'new': yeni kural, Rule: düzenlenen kural
  const [editing, setEditing] = useState<Rule | 'new' | null>(null)

  const canEdit = me?.role === 'OWNER'
  const ctx = {
    sensors: sensors ?? [],
    devices: rooms?.flatMap((r) => r.devices) ?? [],
    scenes: scenes ?? [],
  }
  const ready = sensors !== undefined && rooms !== undefined && scenes !== undefined

  return (
    <div className="min-h-svh bg-slate-50">
      <Header />
      <main className="mx-auto max-w-4xl space-y-6 px-4 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-semibold text-slate-900">Otomasyonlar</h1>
          {canEdit && editing === null && (
            <button
              type="button"
              disabled={!ready}
              onClick={() => setEditing('new')}
              className="flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Plus size={16} aria-hidden /> Yeni otomasyon
            </button>
          )}
        </div>
        {canEdit && editing !== null && ready && (
          <RuleEditor
            key={editing === 'new' ? 'new' : editing.id}
            rule={editing === 'new' ? null : editing}
            ctx={ctx}
            onClose={() => setEditing(null)}
          />
        )}
        {automations.isPending && <p className="text-slate-500">Yükleniyor…</p>}
        {automations.isError && (
          <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">
            Otomasyonlar yüklenemedi.
          </p>
        )}
        {automations.data && (
          <RuleList rules={automations.data} ctx={ctx} canEdit={canEdit} onEdit={(r) => setEditing(r)} />
        )}
      </main>
    </div>
  )
}
