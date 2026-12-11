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
    return <p className="text-sm text-slate-500">Henüz otomasyon yok.</p>
  }
  return (
    <ul className="space-y-3">
      {rules.map((rule) => (
        <li key={rule.id}>
          <article className="flex flex-wrap items-start gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="min-w-0 flex-1 space-y-1">
              <h3 className="font-medium text-slate-900">{rule.name}</h3>
              <p className="text-sm text-slate-600">{describeRule(rule, ctx)}</p>
              <p className="text-xs text-slate-500">
                {rule.lastFiredAt ? `Son çalışma: ${formatDayTime(rule.lastFiredAt)}` : 'Henüz çalışmadı'}
                {rule.cooldownSeconds > 0 && ` · Bekleme ${Math.round(rule.cooldownSeconds / 60)} dk`}
              </p>
            </div>
            <div className="flex items-center gap-2">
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
                    className="flex items-center gap-1 rounded-lg px-2 py-1 text-sm text-slate-700 hover:bg-slate-100"
                  >
                    <Pencil size={14} aria-hidden /> Düzenle
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`‘${rule.name}’ otomasyonu silinsin mi?`)) {
                        remove.mutate(rule.id, { onError: fail })
                      }
                    }}
                    className="flex items-center gap-1 rounded-lg px-2 py-1 text-sm text-red-700 hover:bg-red-50"
                  >
                    <Trash2 size={14} aria-hidden /> Sil
                  </button>
                </>
              ) : (
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                    rule.enabled ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-600'
                  }`}
                >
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
