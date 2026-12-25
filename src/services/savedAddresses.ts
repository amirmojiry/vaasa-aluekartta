import { ref } from 'vue'

/** Addresses the visitor keeps in this browser. Nothing is sent anywhere. */

const STORAGE_KEY = 'vaasa-aluekartta:saved-addresses'
export const MAX_NAME_LENGTH = 60
export const MIN_COMPARED = 2
export const MAX_COMPARED = 5

export interface SavedAddress {
  id: string
  name: string
  label: string
  lat: number
  lon: number
}

/** About one metre, so the same search result is not saved twice. */
export function addressId(lat: number, lon: number): string {
  return `${lat.toFixed(5)}_${lon.toFixed(5)}`
}

function isSavedAddress(value: unknown): value is SavedAddress {
  if (!value || typeof value !== 'object') return false
  const entry = value as Partial<SavedAddress>
  return (
    typeof entry.id === 'string' &&
    typeof entry.name === 'string' &&
    typeof entry.label === 'string' &&
    Number.isFinite(entry.lat) &&
    Number.isFinite(entry.lon)
  )
}

export function loadSavedAddresses(): SavedAddress[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter(isSavedAddress) : []
  } catch {
    return []
  }
}

/** Shared so every link showing the count follows saves and removals. */
export const savedCount = ref(loadSavedAddresses().length)

/** Returns false when the browser refuses storage (private mode, full quota). */
function store(addresses: SavedAddress[]): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(addresses))
    savedCount.value = addresses.length
    return true
  } catch {
    return false
  }
}

const COMPARE_KEY = 'vaasa-aluekartta:compared-addresses'

function loadCompared(): string[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(COMPARE_KEY) ?? '[]')
    const saved = new Set(loadSavedAddresses().map((item) => item.id))
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string' && saved.has(id))
      : []
  } catch {
    return []
  }
}

/** The saved addresses put aside for comparing. */
export const comparedIds = ref(loadCompared())

/** Returns false when the browser refuses storage. */
export function setCompared(ids: string[]): boolean {
  comparedIds.value = ids.slice(0, MAX_COMPARED)
  try {
    window.localStorage.setItem(COMPARE_KEY, JSON.stringify(comparedIds.value))
    return true
  } catch {
    return false
  }
}

export function saveAddress(entry: Omit<SavedAddress, 'id'>): boolean {
  const id = addressId(entry.lat, entry.lon)
  const name = entry.name.trim().slice(0, MAX_NAME_LENGTH) || entry.label
  const next = { ...entry, id, name }
  const all = loadSavedAddresses()
  return store(
    all.some((item) => item.id === id)
      ? all.map((item) => (item.id === id ? next : item))
      : [...all, next],
  )
}

export function removeAddress(id: string): boolean {
  if (comparedIds.value.includes(id)) setCompared(comparedIds.value.filter((item) => item !== id))
  return store(loadSavedAddresses().filter((item) => item.id !== id))
}
