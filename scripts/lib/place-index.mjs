/** Sorts places into municipalities, including those just across a border. */
import { boundingBox, ringsOf } from './geometry.mjs'
import { pointInGeometry } from './osm-pois.mjs'

/** About two kilometres. Longitude degrees are about half as long as latitude degrees here. */
const MARGIN = 0.02

const cellKey = (x, y) => `${Math.floor(x / (MARGIN * 2))}:${Math.floor(y / MARGIN)}`

export function placeAssigner(areas) {
  const boxed = areas.map(({ municipality, geometry }) => ({
    municipality,
    geometry,
    box: boundingBox([geometry]),
  }))
  // Points along every outline, close enough together that none is missed between them.
  const border = new Map()
  for (const { municipality, geometry } of areas) {
    for (const ring of ringsOf(geometry)) {
      for (let i = 1; i < ring.length; i += 1) {
        const [x1, y1] = ring[i - 1]
        const [x2, y2] = ring[i]
        const steps = Math.ceil(Math.hypot((x2 - x1) / 2, y2 - y1) / (MARGIN / 2)) || 1
        for (let step = 0; step <= steps; step += 1) {
          const x = x1 + ((x2 - x1) * step) / steps
          const y = y1 + ((y2 - y1) * step) / steps
          const key = cellKey(x, y)
          if (!border.has(key)) border.set(key, [])
          border.get(key).push([x, y, municipality])
        }
      }
    }
  }

  return function municipalitiesFor([x, y]) {
    const found = new Set()
    const own = boxed.find(
      ({ box, geometry }) =>
        x >= box[0] &&
        x <= box[2] &&
        y >= box[1] &&
        y <= box[3] &&
        pointInGeometry([x, y], geometry),
    )
    if (own) found.add(own.municipality)
    for (const dx of [-1, 0, 1]) {
      for (const dy of [-1, 0, 1]) {
        for (const [px, py, municipality] of border.get(
          cellKey(x + dx * MARGIN * 2, y + dy * MARGIN),
        ) ?? []) {
          if (((x - px) / 2) ** 2 + (y - py) ** 2 <= MARGIN ** 2) found.add(municipality)
        }
      }
    }
    return [...found]
  }
}
