/** Outline simplification: the site only asks which area a point is in. */

function distanceToSegment([x, y], [x1, y1], [x2, y2]) {
  const dx = x2 - x1
  const dy = y2 - y1
  const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(x - x1 - t * dx, y - y1 - t * dy)
}

/** Douglas–Peucker; a ring that would collapse is kept as it was. */
function simplifyRing(ring, tolerance) {
  const keep = new Set([0, ring.length - 1])
  const stack = [[0, ring.length - 1]]
  while (stack.length) {
    const [first, last] = stack.pop()
    let worst = 0
    let index = -1
    for (let i = first + 1; i < last; i += 1) {
      const distance = distanceToSegment(ring[i], ring[first], ring[last])
      if (distance > worst) [worst, index] = [distance, i]
    }
    if (worst <= tolerance) continue
    keep.add(index)
    stack.push([first, index], [index, last])
  }
  const round = ([x, y]) => [Number(x.toFixed(5)), Number(y.toFixed(5))]
  return (keep.size < 4 ? ring : ring.filter((_, index) => keep.has(index))).map(round)
}

export function simplifyGeometry({ type, coordinates }, tolerance) {
  const polygon = (rings) => rings.map((ring) => simplifyRing(ring, tolerance))
  return { type, coordinates: type === 'Polygon' ? polygon(coordinates) : coordinates.map(polygon) }
}

export function ringsOf({ type, coordinates }) {
  return type === 'Polygon' ? coordinates : coordinates.flat()
}

export function boundingBox(geometries) {
  const box = [Infinity, Infinity, -Infinity, -Infinity]
  for (const ring of geometries.flatMap(ringsOf)) {
    for (const [x, y] of ring) {
      box[0] = Math.min(box[0], x)
      box[1] = Math.min(box[1], y)
      box[2] = Math.max(box[2], x)
      box[3] = Math.max(box[3], y)
    }
  }
  return box
}
