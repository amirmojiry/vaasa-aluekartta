/** Boxes the reader has folded away; they stay folded for every address. */
import { ref } from 'vue'

const STORAGE_KEY = 'vaasa-aluekartta:folded-sections'

function stored(): string[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '[]')
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : []
  } catch {
    return []
  }
}

export const folded = ref(stored())

export function setFolded(id: string, value: boolean): void {
  const rest = folded.value.filter((item) => item !== id)
  folded.value = value ? [...rest, id] : rest
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(folded.value))
  } catch {
    // The choice then lasts only for this page.
  }
}
