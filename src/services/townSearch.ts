/** Finds municipalities by any of their names, forgiving typing mistakes. */
import type { Municipality } from '@/config/municipalities'
import { editDistance } from './addressSuggestions'

export interface TownMatch {
  town: Municipality
  /** True when a name starts with what was typed; otherwise it is only similar. */
  exact: boolean
}

/** Case, accents, spacing and the Arabic forms of Persian letters do not matter. */
function fold(value: string): string {
  return value
    .toLocaleLowerCase('fi')
    .normalize('NFD')
    .replace(/[\u0300-\u036f\u064b-\u065f\s\u200c-]/g, '')
    .replace(/[\u064a\u0649]/g, '\u06cc')
    .replace(/\u0643/g, '\u06a9')
}

/** Lower is better; null when the name is nothing like the typed text. */
function score(wanted: string, name: string): number | null {
  if (name === wanted) return 0
  if (name.startsWith(wanted)) return 0.1
  if (wanted.length < 3) return null
  const allowed = Math.max(1, Math.floor(wanted.length / 3))
  const whole = editDistance(wanted, name)
  if (whole <= allowed) return whole
  // A mistyped beginning of a longer name, such as "jyvask" written "jyvsk".
  if (wanted.length < 4) return null
  const start = editDistance(wanted, name.slice(0, wanted.length))
  return start <= allowed ? start + 0.5 : null
}

export function searchTowns(towns: Municipality[], typed: string, limit = 6): TownMatch[] {
  const wanted = fold(typed)
  if (!wanted) return []
  return towns
    .flatMap((town) => {
      const scores = Object.values(town.names).flatMap((name) => score(wanted, fold(name)) ?? [])
      if (!scores.length) return []
      const best = Math.min(...scores)
      // Cities with a Persian name are the best-known ones; they come first among equals.
      const known = town.names.fa === town.names.fi ? 1 : 0
      return [{ town, best, known }]
    })
    .sort(
      (a, b) =>
        a.best - b.best ||
        a.known - b.known ||
        a.town.names.fi.localeCompare(b.town.names.fi, 'fi'),
    )
    .slice(0, limit)
    .map(({ town, best }) => ({ town, exact: best < 1 }))
}
