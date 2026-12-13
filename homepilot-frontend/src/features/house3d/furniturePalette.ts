/** Eşya renkleri: sakin, tek tip; vurgu yalnızca cihazların amber ışığında kalır. */
export interface FurniturePalette {
  fabric: string
  fabricDark: string
  wood: string
  woodDark: string
  white: string
  metal: string
  rug: string
  plant: string
  /** Çocuk odasının iki neşeli rengi: ranzanın yorganları, kilim, oyuncak sandığı */
  kidA: string
  kidB: string
}

export const FURNITURE = {
  light: {
    fabric: '#9aa3ad',
    fabricDark: '#7d8792',
    wood: '#b48a64',
    woodDark: '#7a5a3e',
    white: '#f4f4f5',
    metal: '#a1a1aa',
    rug: '#d9d2c5',
    plant: '#5f8a5a',
    kidA: '#6f93d8',
    kidB: '#e99a6e',
  },
  dark: {
    fabric: '#5d6670',
    fabricDark: '#4a525b',
    wood: '#7d6046',
    woodDark: '#54402e',
    white: '#c9c9cf',
    metal: '#71717a',
    rug: '#4a463f',
    plant: '#3f6340',
    kidA: '#4b6499',
    kidB: '#a8694a',
  },
} as const satisfies Record<'light' | 'dark', FurniturePalette>
