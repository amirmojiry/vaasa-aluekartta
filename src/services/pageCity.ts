/** Which municipality a map, statistics, elections or party page is about. */
import { VAASA } from '@/config/municipalities'

/** Stands for the whole of Finland where a municipality code is expected. */
export const COUNTRY = 'fi'
const TOWN_KEY = 'vaasa-aluekartta:city'
const valid = (code: string | null) => (code && /^(\d{3}|fi)$/.test(code) ? code : null)

export function cityFromUrl(): string | null {
  return valid(new URLSearchParams(window.location.search).get('city'))
}

export function rememberedCity(): string {
  try {
    return valid(window.localStorage.getItem(TOWN_KEY)) ?? VAASA.code
  } catch {
    return VAASA.code
  }
}

export function rememberCity(code: string): void {
  try {
    window.localStorage.setItem(TOWN_KEY, code)
  } catch {
    // Not being able to remember the town is harmless.
  }
}
