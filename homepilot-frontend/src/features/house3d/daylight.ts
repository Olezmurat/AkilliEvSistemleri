const hourFormat = new Intl.DateTimeFormat('tr-TR', {
  hour: 'numeric',
  minute: 'numeric',
  hourCycle: 'h23',
  timeZone: 'Europe/Istanbul',
})

/** Simülasyon saatinden gün ışığı: 06:00–08:00 doğar, 18:00–20:00 batar. */
export function daylightAt(simTime: string | undefined): number {
  if (!simTime) return 1
  const parts = hourFormat.formatToParts(new Date(simTime))
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? 12)
  const m = Number(parts.find((p) => p.type === 'minute')?.value ?? 0)
  const t = h + m / 60
  const ramp = (x: number) => Math.min(1, Math.max(0, x))
  return ramp((t - 6) / 2) * ramp((20 - t) / 2)
}
