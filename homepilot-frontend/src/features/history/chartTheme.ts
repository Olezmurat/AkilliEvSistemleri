/**
 * Grafiklerin ortak sessiz iskeleti: nötr ızgara, mono eksen yazıları, tek vurgu rengi. Renkler CSS
 * değişkenidir; karanlık temada kendiliğinden değişir.
 */
export const AXIS_TICK = { fontSize: 11, fill: 'var(--color-neutral-500)', fontFamily: 'var(--font-mono)' }
export const GRID_STROKE = 'color-mix(in oklab, var(--color-neutral-900) 6%, transparent)'
export const CURSOR_FILL = 'color-mix(in oklab, var(--color-neutral-900) 4%, transparent)'
export const CURSOR_STROKE = 'color-mix(in oklab, var(--color-neutral-900) 15%, transparent)'
export const MUTED_BAR = 'var(--color-neutral-300)'
export const SURFACE = 'var(--color-white)'
export const LAMP = 'var(--color-lamp)'
export const LAMP_INK = 'var(--color-lamp-ink)'
