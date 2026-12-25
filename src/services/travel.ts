/** Rough journey times from straight-line distance, and the reader's chosen way of moving. */
import { ref } from 'vue'

import { walkingMinutes } from './addressInsights'

export const TRAVEL_MODES = ['walk', 'bike', 'scooter', 'transit', 'car'] as const
export type TravelMode = (typeof TRAVEL_MODES)[number]

/** Streets make a trip longer than the straight line, as for walking times. */
const DETOUR = 1.3
/** Metres per minute, and minutes spent besides moving: unlocking, waiting, parking. */
const PACE: Record<Exclude<TravelMode, 'walk'>, { speed: number; extra: number }> = {
  bike: { speed: 250, extra: 1 },
  scooter: { speed: 283, extra: 1 },
  transit: { speed: 300, extra: 8 },
  car: { speed: 500, extra: 3 },
}
/** Beyond this the estimate says too little to be shown. */
const MAX_MINUTES = 90

export function travelMinutes(metres: number, mode: TravelMode): number | null {
  const walk = walkingMinutes(metres)
  if (mode === 'walk') return walk
  const { speed, extra } = PACE[mode]
  const minutes = Math.max(1, Math.round((metres * DETOUR) / speed + extra))
  // Nobody waits for a bus to somewhere quicker to walk to.
  if (mode === 'transit' && walk !== null && walk <= minutes) return walk
  return minutes > MAX_MINUTES ? null : minutes
}

const STORAGE_KEY = 'vaasa-aluekartta:travel-mode'

function stored(): TravelMode {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY)
    return TRAVEL_MODES.find((mode) => mode === value) ?? 'walk'
  } catch {
    return 'walk'
  }
}

export const travelMode = ref<TravelMode>(stored())

export function chooseTravelMode(mode: TravelMode): void {
  travelMode.value = mode
  try {
    window.localStorage.setItem(STORAGE_KEY, mode)
  } catch {
    // The choice then lasts only for this page.
  }
}
