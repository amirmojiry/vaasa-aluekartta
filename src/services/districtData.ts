/** The voting district of a street address, from `scripts/update-district-data.py`. */

export interface DistrictResult {
  name: string
  year: number
  sourceUrl: string
  parties: Array<{ code: string; percent: number }>
}

export interface DistrictSnapshot {
  year: number
  sourceUrl: string
  districts: Record<string, { name: string; parties: DistrictResult['parties'] }>
  /** Median position of each district's buildings, as [latitude, longitude]. */
  points?: Record<string, [number, number]>
  /** street → postal code → district, or → house number → district on split streets. */
  streets: Record<string, Record<string, string | Record<string, string>>>
}

/**
 * Finds the street and house number in a geocoder's label, such as
 * "Cafe, 5, Hämeenkatu, …" (Nominatim) or "Hämeenkatu 5, 33100, Tampere" (Photon).
 */
export function districtOfLabel(
  snapshot: DistrictSnapshot,
  label: string,
  postalCode: string,
): DistrictResult | null {
  const parts = label.split(',').map((part) => part.trim())
  const street = (name: string) => snapshot.streets[name.toLocaleLowerCase('fi')]?.[postalCode]
  for (const [index, part] of parts.entries()) {
    const joined = /^(.+?)\s+(\d+)/u.exec(part)
    const before = /^\d+/u.exec(parts[index - 1] ?? '')?.[0]
    let entry = joined ? street(joined[1]!) : undefined
    let number = joined?.[2]
    if (!entry) {
      entry = street(part)
      number = before
    }
    // Without a number only the first part is surely the street, not a neighbourhood.
    if (!entry || (!number && index > 0)) continue
    const code = typeof entry === 'string' ? entry : number ? entry[number] : undefined
    const district = code ? snapshot.districts[code] : undefined
    return district ? { ...district, year: snapshot.year, sourceUrl: snapshot.sourceUrl } : null
  }
  return null
}

const cache = new Map<string, Promise<DistrictSnapshot | null>>()

/** Null for municipalities whose districts could not be verified. */
export function fetchDistrictSnapshot(code: string): Promise<DistrictSnapshot | null> {
  let snapshot = cache.get(code)
  if (!snapshot) {
    const url = `${import.meta.env.BASE_URL}data/districts/${code}.json`
    snapshot = fetch(url, { cache: 'no-cache' }).then(async (response) => {
      if (response.status === 404) return null
      if (!response.ok) throw new Error(`District snapshot returned HTTP ${response.status}`)
      return (await response.json()) as DistrictSnapshot
    })
    cache.set(code, snapshot)
    snapshot.catch(() => cache.delete(code))
  }
  return snapshot
}
