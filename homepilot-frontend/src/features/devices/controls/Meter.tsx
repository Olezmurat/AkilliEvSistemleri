/** İnce ilerleme çubuğu (ısınma, pil). Değer metin olarak da yanında yazar; renk tek başına bilgi taşımaz. */
export function Meter({
  label,
  value,
  tone = 'lamp',
}: {
  label: string
  value: number
  tone?: 'lamp' | 'warn'
}) {
  const pct = Math.max(0, Math.min(100, Math.round(value)))
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-100"
    >
      <div
        className={`h-full rounded-full transition-[width] duration-500 ease-out ${tone === 'warn' ? 'bg-red-500' : 'bg-lamp'}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}
