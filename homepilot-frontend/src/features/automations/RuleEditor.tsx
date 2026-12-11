import { Plus, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import type {
  Condition,
  DayOfWeek,
  Device,
  Op,
  Rule,
  RuleAction,
  RuleInput,
  Scene,
  Sensor,
  Trigger,
} from '../../api/types'
import { useToast } from '../../components/toast'
import { useSaveRule } from './useAutomations'
import { commandKey, commandOptions, DAYS, stateOptions } from './vocabulary'

export interface EditorContext {
  sensors: Sensor[]
  devices: Device[]
  scenes: Scene[]
}

const MAX_ITEMS = 10

const input =
  'w-full rounded-lg border border-neutral-900/15 bg-white px-2 py-1.5 text-sm text-neutral-900 focus:border-neutral-500 focus:outline-none focus:ring-2 focus:ring-neutral-900/10'
const smallButton =
  'flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-medium text-neutral-700 hover:bg-neutral-100 disabled:opacity-40'

// ——— varsayılanlar ———

function firstStateOf(device: Device | undefined) {
  const s = stateOptions(device?.type)[0]
  return { deviceId: device?.id ?? 0, field: s?.field ?? 'on', value: s?.value ?? true }
}

function defaultTrigger(type: Trigger['type'], ctx: EditorContext): Trigger {
  switch (type) {
    case 'SENSOR_THRESHOLD':
      return { type, sensorId: ctx.sensors[0]?.id ?? 0, op: 'GT', value: 26 }
    case 'DEVICE_STATE':
      return { type, ...firstStateOf(ctx.devices[0]) }
    case 'TIME':
      return { type, at: '08:00', days: [] }
  }
}

function defaultCondition(type: Condition['type'], ctx: EditorContext): Condition {
  switch (type) {
    case 'TIME_RANGE':
      return { type, from: '08:00', to: '23:00' }
    case 'DEVICE_STATE':
      return { type, ...firstStateOf(ctx.devices[0]) }
    case 'SENSOR_COMPARE':
      return { type, sensorId: ctx.sensors[0]?.id ?? 0, op: 'GT', value: 20 }
  }
}

function commandFor(device: Device | undefined, key?: string): RuleAction {
  const options = commandOptions(device?.type)
  const o = options.find((x) => x.key === key) ?? options[0]
  const value = o?.numeric ? o.numeric.initial : o?.value
  return {
    type: 'DEVICE_COMMAND',
    deviceId: device?.id ?? 0,
    action: o?.action ?? 'SET_POWER',
    ...(value === undefined ? {} : { value }),
  }
}

function defaultAction(type: RuleAction['type'], ctx: EditorContext): RuleAction {
  switch (type) {
    case 'DEVICE_COMMAND':
      return commandFor(ctx.devices[0])
    case 'RUN_SCENE':
      return { type, sceneId: ctx.scenes[0]?.id ?? 0 }
    case 'NOTIFY':
      return { type, message: '', level: 'INFO' }
  }
}

function newRule(): RuleInput {
  return {
    name: '',
    enabled: true,
    trigger: { type: 'SENSOR_THRESHOLD', sensorId: 0, op: 'GT', value: 26 },
    conditions: [],
    actions: [{ type: 'NOTIFY', message: '', level: 'INFO' }],
    cooldownSeconds: 300,
  }
}

// ——— küçük alan bileşenleri ———

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs font-medium text-neutral-600">
      {label}
      {children}
    </label>
  )
}

function Select<T extends string | number>({
  label,
  value,
  options,
  onChange,
  hideLabel,
}: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (v: string) => void
  hideLabel?: boolean
}) {
  const select = (
    <select
      aria-label={hideLabel ? label : undefined}
      value={String(value)}
      onChange={(e) => onChange(e.target.value)}
      className={input}
    >
      {options.map((o) => (
        <option key={String(o.value)} value={String(o.value)}>
          {o.label}
        </option>
      ))}
    </select>
  )
  return hideLabel ? <div className="min-w-0 flex-1">{select}</div> : <Field label={label}>{select}</Field>
}

function NumberInput({
  label,
  value,
  onChange,
  step = 0.5,
  hideLabel,
}: {
  label: string
  value: number
  onChange: (v: number) => void
  step?: number
  hideLabel?: boolean
}) {
  const el = (
    <input
      type="number"
      aria-label={hideLabel ? label : undefined}
      step={step}
      value={Number.isFinite(value) ? value : ''}
      onChange={(e) => onChange(e.target.value === '' ? 0 : Number(e.target.value))}
      className={input}
    />
  )
  return hideLabel ? <div className="w-28">{el}</div> : <Field label={label}>{el}</Field>
}

function TimeInput({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (v: string) => void
}) {
  return (
    <input
      type="time"
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`${input} w-32`}
    />
  )
}

const opOptions = (gt: string, lt: string): { value: Op; label: string }[] => [
  { value: 'GT', label: gt },
  { value: 'LT', label: lt },
]

function DeviceStatePicker({
  prefix,
  value,
  ctx,
  phrase,
  onChange,
}: {
  prefix: string
  value: { deviceId: number; field: string; value: unknown }
  ctx: EditorContext
  phrase: 'when' | 'while'
  onChange: (v: { deviceId: number; field: string; value: boolean | number | string }) => void
}) {
  const device = ctx.devices.find((d) => d.id === value.deviceId)
  const states = stateOptions(device?.type)
  const current = states.find((s) => s.field === value.field && s.value === value.value)
  return (
    <>
      <Select
        label={`${prefix}cihazı`}
        hideLabel
        value={value.deviceId}
        options={ctx.devices.map((d) => ({ value: d.id, label: d.name }))}
        onChange={(v) => onChange(firstStateOf(ctx.devices.find((d) => d.id === Number(v))))}
      />
      <Select
        label={`${prefix}durumu`}
        hideLabel
        value={current?.key ?? ''}
        options={states.map((s) => ({ value: s.key, label: phrase === 'when' ? s.when : s.while }))}
        onChange={(key) => {
          const s = states.find((x) => x.key === key)!
          onChange({ deviceId: value.deviceId, field: s.field, value: s.value })
        }}
      />
    </>
  )
}

// ——— bölümler ———

function TriggerSection({
  trigger,
  ctx,
  onChange,
}: {
  trigger: Trigger
  ctx: EditorContext
  onChange: (t: Trigger) => void
}) {
  return (
    <fieldset className="space-y-3">
      <legend className="mb-2 text-sm font-medium text-neutral-900">Ne olunca?</legend>
      <Select
        label="Tetikleyici"
        value={trigger.type}
        options={[
          { value: 'SENSOR_THRESHOLD', label: 'Sensör eşiği' },
          { value: 'DEVICE_STATE', label: 'Cihaz durumu' },
          { value: 'TIME', label: 'Saat' },
        ]}
        onChange={(v) => onChange(defaultTrigger(v as Trigger['type'], ctx))}
      />
      {trigger.type === 'SENSOR_THRESHOLD' && (
        <div className="flex flex-wrap gap-3">
          <Select
            label="Sensör"
            value={trigger.sensorId}
            options={ctx.sensors.map((s) => ({ value: s.id, label: s.name }))}
            onChange={(v) => onChange({ ...trigger, sensorId: Number(v) })}
          />
          <Select
            label="Yön"
            value={trigger.op}
            options={opOptions('üstüne çıkınca', 'altına inince')}
            onChange={(v) => onChange({ ...trigger, op: v as Op })}
          />
          <NumberInput
            label="Eşik"
            value={trigger.value}
            onChange={(v) => onChange({ ...trigger, value: v })}
          />
        </div>
      )}
      {trigger.type === 'DEVICE_STATE' && (
        <div className="flex flex-wrap gap-3">
          <DeviceStatePicker
            prefix="Tetikleyici "
            value={trigger}
            ctx={ctx}
            phrase="when"
            onChange={(v) => onChange({ type: 'DEVICE_STATE', ...v })}
          />
        </div>
      )}
      {trigger.type === 'TIME' && (
        <div className="flex flex-wrap items-center gap-3">
          <TimeInput label="Saat" value={trigger.at} onChange={(at) => onChange({ ...trigger, at })} />
          <div role="group" aria-label="Günler" className="flex flex-wrap gap-2 text-sm">
            {DAYS.map(([day, label]) => {
              const days = trigger.days ?? []
              return (
                <label key={day} className="flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={days.includes(day)}
                    onChange={(e) =>
                      onChange({
                        ...trigger,
                        days: e.target.checked ? [...days, day] : days.filter((d: DayOfWeek) => d !== day),
                      })
                    }
                  />
                  {label}
                </label>
              )
            })}
            <span className="text-xs text-neutral-500">(hiçbiri seçilmezse her gün)</span>
          </div>
        </div>
      )}
    </fieldset>
  )
}

function ConditionRow({
  index,
  condition,
  ctx,
  onChange,
  onRemove,
}: {
  index: number
  condition: Condition
  ctx: EditorContext
  onChange: (c: Condition) => void
  onRemove: () => void
}) {
  const p = `Koşul ${index + 1} `
  return (
    <li className="flex flex-wrap items-center gap-2 rounded-lg bg-neutral-100/70 p-2">
      <Select
        label={`${p}türü`}
        hideLabel
        value={condition.type}
        options={[
          { value: 'TIME_RANGE', label: 'Saat aralığı' },
          { value: 'DEVICE_STATE', label: 'Cihaz durumu' },
          { value: 'SENSOR_COMPARE', label: 'Sensör değeri' },
        ]}
        onChange={(v) => onChange(defaultCondition(v as Condition['type'], ctx))}
      />
      {condition.type === 'TIME_RANGE' && (
        <>
          <TimeInput
            label={`${p}başlangıcı`}
            value={condition.from}
            onChange={(from) => onChange({ ...condition, from })}
          />
          <span className="text-neutral-500">–</span>
          <TimeInput
            label={`${p}bitişi`}
            value={condition.to}
            onChange={(to) => onChange({ ...condition, to })}
          />
        </>
      )}
      {condition.type === 'DEVICE_STATE' && (
        <DeviceStatePicker
          prefix={p}
          value={condition}
          ctx={ctx}
          phrase="while"
          onChange={(v) => onChange({ type: 'DEVICE_STATE', ...v })}
        />
      )}
      {condition.type === 'SENSOR_COMPARE' && (
        <>
          <Select
            label={`${p}sensörü`}
            hideLabel
            value={condition.sensorId}
            options={ctx.sensors.map((s) => ({ value: s.id, label: s.name }))}
            onChange={(v) => onChange({ ...condition, sensorId: Number(v) })}
          />
          <Select
            label={`${p}yönü`}
            hideLabel
            value={condition.op}
            options={opOptions('üstündeyken', 'altındayken')}
            onChange={(v) => onChange({ ...condition, op: v as Op })}
          />
          <NumberInput
            label={`${p}değeri`}
            hideLabel
            value={condition.value}
            onChange={(value) => onChange({ ...condition, value })}
          />
        </>
      )}
      <button
        type="button"
        aria-label={`${p}kaldır`}
        onClick={onRemove}
        className="rounded-md p-1 text-neutral-500 hover:bg-neutral-200"
      >
        <X size={16} aria-hidden />
      </button>
    </li>
  )
}

function ActionRow({
  index,
  action,
  ctx,
  canRemove,
  onChange,
  onRemove,
}: {
  index: number
  action: RuleAction
  ctx: EditorContext
  canRemove: boolean
  onChange: (a: RuleAction) => void
  onRemove: () => void
}) {
  const p = `Aksiyon ${index + 1} `
  const device =
    action.type === 'DEVICE_COMMAND' ? ctx.devices.find((d) => d.id === action.deviceId) : undefined
  const options = commandOptions(device?.type)
  const selected =
    action.type === 'DEVICE_COMMAND'
      ? options.find((o) => o.key === commandKey(action.action, action.value))
      : undefined
  return (
    <li className="flex flex-wrap items-center gap-2 rounded-lg bg-neutral-100/70 p-2">
      <Select
        label={`${p}türü`}
        hideLabel
        value={action.type}
        options={[
          { value: 'DEVICE_COMMAND', label: 'Cihaz komutu' },
          { value: 'RUN_SCENE', label: 'Sahne' },
          { value: 'NOTIFY', label: 'Bildirim' },
        ]}
        onChange={(v) => onChange(defaultAction(v as RuleAction['type'], ctx))}
      />
      {action.type === 'DEVICE_COMMAND' && (
        <>
          <Select
            label={`${p}cihazı`}
            hideLabel
            value={action.deviceId}
            options={ctx.devices.map((d) => ({ value: d.id, label: d.name }))}
            onChange={(v) => onChange(commandFor(ctx.devices.find((d) => d.id === Number(v))))}
          />
          <Select
            label={`${p}komutu`}
            hideLabel
            value={selected?.key ?? ''}
            options={options.map((o) => ({ value: o.key, label: o.label }))}
            onChange={(key) => onChange(commandFor(device, key))}
          />
          {selected?.numeric && (
            <NumberInput
              label={`${p}değeri`}
              hideLabel
              step={selected.numeric.step}
              value={Number(action.value)}
              onChange={(value) => onChange({ ...action, value })}
            />
          )}
        </>
      )}
      {action.type === 'RUN_SCENE' && (
        <Select
          label={`${p}sahnesi`}
          hideLabel
          value={action.sceneId}
          options={ctx.scenes.map((s) => ({ value: s.id, label: s.name }))}
          onChange={(v) => onChange({ ...action, sceneId: Number(v) })}
        />
      )}
      {action.type === 'NOTIFY' && (
        <>
          <input
            aria-label={`${p}mesajı`}
            placeholder="Bildirim mesajı"
            maxLength={200}
            value={action.message}
            onChange={(e) => onChange({ ...action, message: e.target.value })}
            className={`${input} min-w-40 flex-1`}
          />
          <Select
            label={`${p}seviyesi`}
            hideLabel
            value={action.level}
            options={[
              { value: 'INFO', label: 'Bilgi' },
              { value: 'WARNING', label: 'Uyarı' },
            ]}
            onChange={(v) => onChange({ ...action, level: v as 'INFO' | 'WARNING' })}
          />
        </>
      )}
      <button
        type="button"
        aria-label={`${p}kaldır`}
        disabled={!canRemove}
        onClick={onRemove}
        className="rounded-md p-1 text-neutral-500 hover:bg-neutral-200 disabled:opacity-30"
      >
        <X size={16} aria-hidden />
      </button>
    </li>
  )
}

// ——— düzenleyici ———

/** Kural oluşturma/düzenleme formu. Doğrulamayı sunucu yapar; hata formda gösterilir. */
export function RuleEditor({
  rule,
  ctx,
  onClose,
}: {
  rule: Rule | null
  ctx: EditorContext
  onClose: () => void
}) {
  const [draft, setDraft] = useState<RuleInput>(() => {
    if (rule) {
      const { id: _id, lastFiredAt: _last, ...input } = rule
      return input
    }
    const blank = newRule()
    return { ...blank, trigger: defaultTrigger('SENSOR_THRESHOLD', ctx) }
  })
  const save = useSaveRule()
  const toast = useToast()
  const set = (patch: Partial<RuleInput>) => setDraft((d) => ({ ...d, ...patch }))

  return (
    <form
      aria-label="Otomasyon düzenleyici"
      onSubmit={(e) => {
        e.preventDefault()
        save.mutate(
          { id: rule?.id, input: draft },
          {
            onSuccess: () => {
              toast({ message: 'Otomasyon kaydedildi' })
              onClose()
            },
          },
        )
      }}
      className="space-y-6 rounded-xl border border-neutral-900/8 bg-white p-6"
    >
      <h2 className="text-lg font-medium text-neutral-900">
        {rule ? 'Otomasyonu düzenle' : 'Yeni otomasyon'}
      </h2>
      <Field label="Ad">
        <input
          value={draft.name}
          maxLength={100}
          onChange={(e) => set({ name: e.target.value })}
          className={input}
        />
      </Field>

      <TriggerSection trigger={draft.trigger} ctx={ctx} onChange={(trigger) => set({ trigger })} />

      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-medium text-neutral-900">
          Hangi koşullarda? (isteğe bağlı)
        </legend>
        <ul className="space-y-2">
          {draft.conditions.map((c, i) => (
            <ConditionRow
              key={i}
              index={i}
              condition={c}
              ctx={ctx}
              onChange={(next) => set({ conditions: draft.conditions.map((x, j) => (j === i ? next : x)) })}
              onRemove={() => set({ conditions: draft.conditions.filter((_, j) => j !== i) })}
            />
          ))}
        </ul>
        <button
          type="button"
          disabled={draft.conditions.length >= MAX_ITEMS}
          onClick={() => set({ conditions: [...draft.conditions, defaultCondition('TIME_RANGE', ctx)] })}
          className={smallButton}
        >
          <Plus size={14} aria-hidden /> Koşul ekle
        </button>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-medium text-neutral-900">Ne yapılsın?</legend>
        <ul className="space-y-2">
          {draft.actions.map((a, i) => (
            <ActionRow
              key={i}
              index={i}
              action={a}
              ctx={ctx}
              canRemove={draft.actions.length > 1}
              onChange={(next) => set({ actions: draft.actions.map((x, j) => (j === i ? next : x)) })}
              onRemove={() => set({ actions: draft.actions.filter((_, j) => j !== i) })}
            />
          ))}
        </ul>
        <button
          type="button"
          disabled={draft.actions.length >= MAX_ITEMS}
          onClick={() => set({ actions: [...draft.actions, defaultAction('NOTIFY', ctx)] })}
          className={smallButton}
        >
          <Plus size={14} aria-hidden /> Aksiyon ekle
        </button>
      </fieldset>

      <div className="max-w-56">
        <NumberInput
          label="Bekleme süresi (dakika)"
          step={1}
          value={draft.cooldownSeconds / 60}
          onChange={(minutes) => set({ cooldownSeconds: Math.round(minutes * 60) })}
        />
      </div>

      {save.isError && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {save.error.message}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={save.isPending}
          className="h-9 rounded-lg bg-neutral-900 px-4 text-sm font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] transition-colors duration-150 ease-out hover:bg-neutral-800 active:scale-[0.98] disabled:opacity-50"
        >
          Kaydet
        </button>
        <button
          type="button"
          onClick={onClose}
          className="h-9 rounded-lg px-4 text-sm font-medium text-neutral-600 transition-colors duration-150 ease-out hover:bg-neutral-100 hover:text-neutral-900"
        >
          Vazgeç
        </button>
      </div>
    </form>
  )
}
