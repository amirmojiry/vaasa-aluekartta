/** Draws one moment of an address video on a canvas. */
import type { Ring, Story, StoryBody, StoryRow, StoryScene } from './videoStory'

export const VIDEO_WIDTH = 720
export const VIDEO_HEIGHT = 1280
const MARGIN = 56
const WIDTH = VIDEO_WIDTH - 2 * MARGIN
const FONT = "'Vazirmatn', system-ui, sans-serif"
const PAPER = '#fffdf8'
const MUTED = '#a9c4bd'
const ORANGE = '#de6d45'
const BACKGROUND = '#0b3d3a'

export const storySeconds = (story: Story) =>
  story.scenes.reduce((sum, scene) => sum + scene.duration, 0)

/** Loads the weights used, so that the first frames are not in a fallback font. */
export async function loadVideoFont(): Promise<void> {
  if (!document.fonts) return
  await Promise.all(
    ['500', '700', '800'].map((weight) => document.fonts.load(`${weight} 32px ${FONT}`, 'Aaآب')),
  ).catch(() => undefined)
}

/** 0 before `start`, 1 after `start + length`, easing out between. */
function ease(time: number, start: number, length = 0.6): number {
  const progress = Math.min(1, Math.max(0, (time - start) / length))
  return 1 - (1 - progress) ** 3
}

interface Pen {
  ctx: CanvasRenderingContext2D
  rtl: boolean
  /** Horizontal position `offset` pixels from the reading start of the line. */
  x: (offset: number) => number
}

function font(ctx: CanvasRenderingContext2D, size: number, weight: number): void {
  ctx.font = `${weight} ${size}px ${FONT}`
}

/** Shrinks, then cuts, a line that does not fit. */
function line(
  pen: Pen,
  value: string,
  offset: number,
  y: number,
  options: { size: number; weight?: number; color?: string; width?: number; end?: boolean },
): void {
  const { ctx } = pen
  const width = options.width ?? WIDTH
  let size = options.size
  font(ctx, size, options.weight ?? 500)
  while (size > options.size * 0.7 && ctx.measureText(value).width > width) {
    size -= 1
    font(ctx, size, options.weight ?? 500)
  }
  let shown = value
  while (shown.length > 1 && ctx.measureText(shown).width > width) shown = `${shown.slice(0, -2)}…`
  ctx.fillStyle = options.color ?? PAPER
  ctx.textAlign = options.end ? 'end' : 'start'
  ctx.fillText(shown, pen.x(offset), y)
}

/** Writes over several lines and returns the height used. */
function paragraph(
  pen: Pen,
  value: string,
  offset: number,
  y: number,
  options: { size: number; weight?: number; color?: string; width?: number; lines?: number },
): number {
  const { ctx } = pen
  const width = options.width ?? WIDTH
  font(ctx, options.size, options.weight ?? 500)
  const lines: string[] = []
  for (const word of value.split(/\s+/)) {
    const joined = lines.length ? `${lines.at(-1)} ${word}` : word
    if (lines.length && ctx.measureText(joined).width <= width) lines[lines.length - 1] = joined
    else lines.push(word)
  }
  const height = options.size * 1.45
  lines
    .slice(0, options.lines ?? 3)
    .forEach((part, index) => line(pen, part, offset, y + index * height, { ...options, width }))
  return Math.min(lines.length, options.lines ?? 3) * height
}

function box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const r = Math.min(18, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
  ctx.fill()
}

/** Fades and slides one item in, `index` after the other. */
function appear(pen: Pen, time: number, index: number, draw: () => void): void {
  const shown = ease(time, 0.35 + index * 0.35)
  pen.ctx.save()
  pen.ctx.globalAlpha *= shown
  pen.ctx.translate(0, (1 - shown) * 40)
  draw()
  pen.ctx.restore()
}

/** A part of the map: its middle, and how many degrees of latitude fill the box. */
interface View {
  lat: number
  lon: number
  span: number
}

const MAP = { x: MARGIN, y: 540, width: WIDTH, height: 610 }

function viewOf(rings: Ring[], margin = 1.12): View | null {
  const points = rings.flat()
  if (!points.length) return null
  let [south, north, west, east] = [90, -90, 180, -180]
  for (const [lat, lon] of points) {
    south = Math.min(south, lat)
    north = Math.max(north, lat)
    west = Math.min(west, lon)
    east = Math.max(east, lon)
  }
  const lat = (south + north) / 2
  const wide = ((east - west) * Math.cos((lat * Math.PI) / 180) * MAP.height) / MAP.width
  return { lat, lon: (west + east) / 2, span: Math.max(north - south, wide) * margin || 0.01 }
}

/** Zooms so that the scale changes at an even pace and the target stays in sight. */
function between(from: View, to: View, progress: number): View {
  const span = from.span * (to.span / from.span) ** progress
  const moved = from.span === to.span ? progress : (from.span - span) / (from.span - to.span)
  return {
    lat: from.lat + (to.lat - from.lat) * moved,
    lon: from.lon + (to.lon - from.lon) * moved,
    span,
  }
}

/** Finland, then the municipality, the postal code area and, if shown, the address. */
function journey(body: Extract<StoryBody, { type: 'intro' }>, time: number) {
  const steps: Array<{ view: View; name: string }> = []
  const add = (view: View | null, name: string) => view && steps.push({ view, name })
  add(viewOf(body.country), body.names.country)
  add(viewOf(body.city), body.names.city)
  const area = viewOf(body.rings)
  add(area, body.names.area)
  if (body.point && area)
    add({ lat: body.point[0], lon: body.point[1], span: area.span / 1.5 }, body.place)
  if (!steps.length) return null
  // One second of looking, then each zoom takes two seconds.
  const travelled = Math.max(0, time - 1) / 2
  const index = Math.min(steps.length - 1, Math.floor(travelled))
  const next = steps[Math.min(steps.length - 1, index + 1)]!
  const part = Math.min(1, (travelled - index) / 0.75)
  const eased = part * part * (3 - 2 * part)
  return {
    view: between(steps[index]!.view, next.view, eased),
    name: eased > 0.5 ? next.name : steps[index]!.name,
  }
}

function map(pen: Pen, body: Extract<StoryBody, { type: 'intro' }>, time: number): void {
  const at = journey(body, time)
  if (!at) return
  const { ctx } = pen
  const { view } = at
  const squeeze = Math.cos((view.lat * Math.PI) / 180)
  const scale = MAP.height / view.span
  const place = ([lat, lon]: [number, number]): [number, number] => [
    MAP.x + MAP.width / 2 + (lon - view.lon) * squeeze * scale,
    MAP.y + MAP.height / 2 - (lat - view.lat) * scale,
  ]
  ctx.save()
  ctx.beginPath()
  ctx.rect(MAP.x - 16, MAP.y, MAP.width + 32, MAP.height)
  ctx.clip()
  ctx.lineJoin = 'round'
  const draw = (rings: Ring[], fill: string, stroke: string, width: number) => {
    ctx.fillStyle = fill
    ctx.strokeStyle = stroke
    ctx.lineWidth = width
    for (const ring of rings) {
      ctx.beginPath()
      ring.forEach((point, index) => ctx[index ? 'lineTo' : 'moveTo'](...place(point)))
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
    }
  }
  draw(body.country, 'rgba(255, 253, 248, 0.08)', 'rgba(169, 196, 189, 0.45)', 1)
  draw(body.city, 'rgba(222, 109, 69, 0.3)', ORANGE, 2)
  // The postal code area appears once the map has come close enough to tell it apart.
  const area = viewOf(body.rings)
  if (area && view.span < area.span * 12) draw(body.rings, 'rgba(255, 253, 248, 0.25)', PAPER, 3)
  if (body.point && area && view.span < area.span * 2) {
    const [x, y] = place(body.point)
    const pulse = (time * 0.8) % 1
    ctx.beginPath()
    ctx.arc(x, y, 14 + pulse * 40, 0, Math.PI * 2)
    ctx.strokeStyle = `rgba(222, 109, 69, ${1 - pulse})`
    ctx.lineWidth = 3
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(x, y, 14, 0, Math.PI * 2)
    ctx.fillStyle = ORANGE
    ctx.fill()
  }
  ctx.restore()
  line(pen, at.name, 0, MAP.y - 14, { size: 28, weight: 700, color: ORANGE })
}

function rows(pen: Pen, items: StoryRow[], time: number, top: number): void {
  const step = Math.min(148, (1150 - top) / items.length)
  items.forEach((row, index) =>
    appear(pen, time, index, () => {
      const y = top + index * step
      pen.ctx.fillStyle = 'rgba(255, 253, 248, 0.09)'
      box(pen.ctx, MARGIN - 16, y, WIDTH + 32, step - 16)
      const middle = y + (step - 16) / 2
      line(pen, row.emoji ?? '', 4, middle + 16, { size: 46, width: 70 })
      line(pen, row.label, 84, middle - 6, { size: 30, weight: 700, width: 280 })
      line(pen, row.detail ?? '', 84, middle + 34, { size: 24, color: MUTED, width: 280 })
      line(pen, row.value, WIDTH, middle + 10, { size: 28, weight: 800, width: 230, end: true })
    }),
  )
}

function bars(pen: Pen, items: StoryRow[], time: number, top: number): void {
  const step = Math.min(160, (1150 - top) / items.length)
  items.forEach((row, index) =>
    appear(pen, time, index, () => {
      const y = top + index * step
      line(pen, row.label, 0, y + 30, { size: 29, weight: 700, width: 390 })
      line(pen, row.value, WIDTH, y + 32, { size: 36, weight: 800, width: 200, end: true })
      pen.ctx.fillStyle = 'rgba(255, 253, 248, 0.15)'
      box(pen.ctx, MARGIN, y + 52, WIDTH, 18)
      const length = WIDTH * Math.max(0.02, row.share ?? 0) * ease(time, 0.6 + index * 0.35, 1.1)
      pen.ctx.fillStyle = row.color ?? ORANGE
      box(pen.ctx, pen.rtl ? VIDEO_WIDTH - MARGIN - length : MARGIN, y + 52, length, 18)
      if (row.detail) line(pen, row.detail, 0, y + 106, { size: 22, color: MUTED })
    }),
  )
}

function scene(pen: Pen, current: StoryScene, time: number): void {
  const { ctx } = pen
  const body = current.body
  const titleHeight = paragraph(pen, current.title, 0, 210, {
    size: body.type === 'intro' ? 40 : 46,
    weight: 800,
    color: body.type === 'intro' ? ORANGE : PAPER,
    lines: 2,
  })
  const top = 210 + titleHeight + 10
  if (body.type === 'intro') {
    appear(pen, time, 1, () => {
      const used = paragraph(pen, body.place, 0, top + 40, { size: 56, weight: 800, lines: 2 })
      body.areas.forEach((area, index) =>
        line(pen, area, 0, top + 40 + used + index * 46, { size: 32, color: MUTED }),
      )
    })
    map(pen, body, time)
  } else if (body.type === 'rows') rows(pen, body.rows, time, top)
  else if (body.type === 'bars') bars(pen, body.rows, time, top)
  else if (body.type === 'claims') {
    body.rows.forEach((row, index) =>
      appear(pen, time, index * 2, () => {
        const y = top + index * 260
        ctx.fillStyle = 'rgba(255, 253, 248, 0.09)'
        box(ctx, MARGIN - 16, y, WIDTH + 32, 240)
        const used = paragraph(pen, row.label, 8, y + 62, {
          size: 34,
          weight: 800,
          width: WIDTH - 16,
          lines: 2,
        })
        paragraph(pen, row.value, 8, y + 66 + used, {
          size: 23,
          color: MUTED,
          width: WIDTH - 16,
          lines: 2,
        })
      }),
    )
  } else {
    appear(pen, time, 1, () => {
      paragraph(pen, pen.rtl ? `\u2066${body.link}\u2069` : body.link, 0, top + 80, {
        size: 32,
        weight: 700,
        color: ORANGE,
      })
    })
    paragraph(pen, body.sources, 0, 1040, { size: 22, color: MUTED, lines: 3 })
  }
  if (current.note) paragraph(pen, current.note, 0, 1196, { size: 20, color: MUTED, lines: 2 })
}

export function drawStory(ctx: CanvasRenderingContext2D, story: Story, seconds: number): void {
  let time = Math.min(seconds, storySeconds(story) - 0.001)
  let index = 0
  while (time >= story.scenes[index]!.duration) time -= story.scenes[index++]!.duration
  const current = story.scenes[index]!
  const pen: Pen = {
    ctx,
    rtl: story.rtl,
    x: (offset) => (story.rtl ? VIDEO_WIDTH - MARGIN - offset : MARGIN + offset),
  }
  ctx.save()
  ctx.direction = story.rtl ? 'rtl' : 'ltr'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = BACKGROUND
  ctx.fillRect(0, 0, VIDEO_WIDTH, VIDEO_HEIGHT)
  // Story bars at the top show how far the video has come.
  const gap = 8
  const segment = (WIDTH - gap * (story.scenes.length - 1)) / story.scenes.length
  story.scenes.forEach((item, position) => {
    const x = story.rtl
      ? VIDEO_WIDTH - MARGIN - segment - position * (segment + gap)
      : MARGIN + position * (segment + gap)
    ctx.fillStyle = 'rgba(255, 253, 248, 0.25)'
    ctx.fillRect(x, 56, segment, 6)
    const filled = position < index ? 1 : position === index ? time / item.duration : 0
    ctx.fillStyle = PAPER
    ctx.fillRect(story.rtl ? x + segment * (1 - filled) : x, 56, segment * filled, 6)
  })
  line(pen, story.brand, 0, 120, { size: 26, weight: 700, color: MUTED })
  // The last scene stays on screen; the others fade out.
  if (index < story.scenes.length - 1)
    ctx.globalAlpha = Math.min(1, (current.duration - time) / 0.35)
  scene(pen, current, time)
  ctx.restore()
}
