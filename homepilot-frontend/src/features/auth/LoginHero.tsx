import type { ReactNode } from 'react'
import { BatteryCharging, Lock, Sun, Thermometer } from 'lucide-react'
import { HouseIllustration } from './HouseIllustration'

/** Panelden bir kutucuk: evin çevresinde süzülür (yalnızca görsel, gerçek veri değil). */
function Widget({
  icon,
  label,
  value,
  note,
  className,
  delay,
}: {
  icon: ReactNode
  label: string
  value: string
  note?: string
  className: string
  delay: string
}) {
  return (
    <div
      className={`float-y absolute flex items-center gap-2.5 rounded-xl border border-neutral-900/8 bg-white/80 px-3 py-2 shadow-[var(--shadow-lift)] backdrop-blur-md ${className}`}
      style={{ animationDelay: delay }}
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-neutral-900/5 text-lamp-ink">
        {icon}
      </span>
      <span className="text-left leading-tight">
        <span className="block text-[11px] text-neutral-500">{label}</span>
        <span className="block text-sm font-medium tabular-nums text-neutral-900">{value}</span>
        {note && <span className="block text-[11px] text-neutral-500">{note}</span>}
      </span>
    </div>
  )
}

/**
 * Giriş ekranının görseli: saydam ev çizimi ve çevresinde yönetim panelinden kutucuklar.
 * Ekran okuyucuya tek bir resim olarak okunur; kutucuklar süs.
 */
export function LoginHero({ className = '' }: { className?: string }) {
  return (
    <div className={`relative mx-auto w-full max-w-xl ${className}`}>
      <HouseIllustration className="h-auto w-full" />
      <div aria-hidden>
        <Widget
          icon={<Thermometer size={16} strokeWidth={1.75} />}
          label="Salon"
          value="22,5 °C"
          note="Isıtıyor"
          className="top-[4%] left-[2%]"
          delay="0s"
        />
        <Widget
          icon={<Sun size={16} strokeWidth={1.75} />}
          label="Güneş üretimi"
          value="3,2 kW"
          className="top-[0%] right-[4%]"
          delay="-1.5s"
        />
        <Widget
          icon={<BatteryCharging size={16} strokeWidth={1.75} />}
          label="Ev bataryası"
          value="%78"
          note="Güneşle doluyor"
          className="top-[30%] right-[0%] hidden sm:flex"
          delay="-3s"
        />
        <Widget
          icon={<Lock size={16} strokeWidth={1.75} />}
          label="Giriş kapısı"
          value="Kilitli"
          className="bottom-[10%] left-[4%]"
          delay="-4.5s"
        />
      </div>
    </div>
  )
}
