/** A point typed or pasted into the address search: coordinates or a map link. */

export interface Point {
  lat: number
  lon: number
}

export type Position =
  | { kind: 'point'; point: Point }
  /** A map link that does not say where it leads. */
  | { kind: 'short-link' | 'link-without-position' | 'outside' }

const FINLAND = { south: 59.4, north: 70.2, west: 19, east: 31.7 }

const DMS =
  /(\d{1,2})\s*°\s*(\d{1,2})\s*['′]\s*(\d{1,2}(?:\.\d+)?)\s*["″]\s*([NS])[\s,]+(\d{1,3})\s*°\s*(\d{1,2})\s*['′]\s*(\d{1,2}(?:\.\d+)?)\s*["″]\s*([EW])/i
const PAIR = /^(-?\d{1,2}\.\d{3,})\s*[,;\s]\s*(-?\d{1,3}\.\d{3,})$/
const URL_IN_TEXT = /https?:\/\/\S+/i
const SHORT_HOSTS = /^(goo\.gl|maps\.app\.goo\.gl|g\.co)$/
/** In order of precision: the marked place, then a searched point, then the middle of the view. */
const IN_LINK = [
  /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/,
  /[?&](?:q|query|ll|destination)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/,
  /@(-?\d+\.\d+),(-?\d+\.\d+)/,
  /\/(?:search|place)\/(-?\d+\.\d+),\+?(-?\d+\.\d+)/,
]

/** A point as the search takes it; only Finland's can be searched. */
export function positionAt(lat: number, lon: number): Position {
  const inside =
    lat >= FINLAND.south && lat <= FINLAND.north && lon >= FINLAND.west && lon <= FINLAND.east
  return inside ? { kind: 'point', point: { lat, lon } } : { kind: 'outside' }
}

function degrees(d: string, m: string, s: string, side: string): number {
  const value = Number(d) + Number(m) / 60 + Number(s) / 3600
  return /[SW]/i.test(side) ? -value : value
}

/** Null when the text is an ordinary address. */
export function parsePosition(text: string): Position | null {
  const value = text.trim()

  const link = URL_IN_TEXT.exec(value)?.[0]
  if (link) {
    let url: URL
    try {
      url = new URL(link)
    } catch {
      return { kind: 'link-without-position' }
    }
    if (SHORT_HOSTS.test(url.hostname)) return { kind: 'short-link' }
    let decoded = link
    try {
      decoded = decodeURIComponent(link)
    } catch {
      // A stray percent sign; the link is read as it stands.
    }
    for (const pattern of IN_LINK) {
      const found = pattern.exec(decoded)
      if (found) return positionAt(Number(found[1]), Number(found[2]))
    }
    return { kind: 'link-without-position' }
  }

  const dms = DMS.exec(value)
  if (dms)
    return positionAt(
      degrees(dms[1]!, dms[2]!, dms[3]!, dms[4]!),
      degrees(dms[5]!, dms[6]!, dms[7]!, dms[8]!),
    )

  const pair = PAIR.exec(value)
  return pair ? positionAt(Number(pair[1]), Number(pair[2])) : null
}
