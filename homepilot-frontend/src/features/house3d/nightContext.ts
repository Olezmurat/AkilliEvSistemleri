import { createContext } from 'react'

/** Gece mi: pencere camı gündüz açık mavi ve hafif ışıklı, gece koyu lacivert (dışarısı karanlık). */
export const NightContext = createContext(false)

/** Giriş kapısının bulunduğu ön duvarın o anki boyu: kesit görünümünde kapı kanadı da alçalır. */
export const EntryWallContext = createContext(2.6)
