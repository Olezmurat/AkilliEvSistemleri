import { Pencil, Trash2 } from 'lucide-react'
import type { Rule } from '../../api/types'
import { useToast } from '../../components/toast'
import { Switch } from '../devices/controls/shared'
import { formatDayTime } from '../history/format'
import { describeRule, type DescribeContext } from './describe'
import { useDeleteRule, useToggleRule } from './useAutomations'

export function RuleList({
  rules,
  ctx,
  canEdit,
  onEdit,
}: {
  rules: Rule[]
  ctx: DescribeContext
  canEdit: boolean
  onEdit: (rule: Rule) => void
}) {
  const toggle = useToggleRule()
  const remove = useDeleteRule()
  const toast = useToast()
  const fail = (e: Error) => toast({ message: e.message, level: 'WARNING' })

  if (rules.length === 0) {
    return <p className="text-sm text-neutral-500">Henüz otomasyon yok</p>
  }
  return (
    <ul className="divide-y divide-neutral-900/8 rounded-xl border border-neutral-900/8 bg-white">
      {rules.map((rule) => (
        <li key={rule.id}>
          <article className="flex flex-wrap items-center gap-4 px-5 py-4">
            <div className="min-w-0 flex-1 space-y-1">
              <h3 className="font-medium text-neutral-900">{rule.name}</h3>
              <p className="text-sm text-neutral-600">{describeRule(rule, ctx)}</p>
              <p className="text-xs text-neutral-500 tabular-nums">
                {rule.lastFiredAt ? `Son çalışma: ${formatDayTime(rule.lastFiredAt)}` : 'Henüz çalışmadı'}
                {rule.cooldownSeconds > 0 && ` · Bekleme ${Math.round(rule.cooldownSeconds / 60)} dk`}
              </p>
            </div>
            <div className="flex items-center gap-1">
              {canEdit ? (
                <>
                  <Switch
                    checked={rule.enabled}
                    label={`${rule.name} etkin`}
                    onChange={(enabled) => toggle.mutate({ id: rule.id, enabled }, { onError: fail })}
                  />
                  <button
                    type="button"
                    onClick={() => onEdit(rule)}
                    className="ml-3 flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-neutral-600 transition-colors duration-150 ease-out hover:bg-neutral-100 hover:text-neutral-900"
                  >
                    <Pencil size={14} strokeWidth={1.5} aria-hidden /> Düzenle
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`‘${rule.name}’ otomasyonu silinsin mi?`)) {
                        remove.mutate(rule.id, { onError: fail })
                      }
                    }}
                    className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-neutral-500 transition-colors duration-150 ease-out hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 size={14} strokeWidth={1.5} aria-hidden /> Sil
                  </button>
                </>
              ) : (
                <span
                  className={`flex items-center gap-2 text-sm ${rule.enabled ? 'text-neutral-900' : 'text-neutral-500'}`}
                >
                  {rule.enabled && <span className="lamp-dot" aria-hidden />}
                  {rule.enabled ? 'Açık' : 'Kapalı'}
                </span>
              )}
            </div>
          </article>
        </li>
      ))}
    </ul>
  )
}
