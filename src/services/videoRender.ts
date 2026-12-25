/** Draws one moment of an address video on a canvas. */
import type { Story, StoryBody, StoryRow, StoryScene } from './videoStory'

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

function map(pen: Pen, body: Extract<StoryBody, { type: 'intro' }>, time: number): void {
  const points = body.rings.flat()
  if (!points.length) return
  const { ctx } = pen
  const lats = points.map(([lat]) => lat)
  const lons = points.map(([, lon]) => lon)
  const squeeze = Math.cos((((Math.min(...lats) + Math.max(...lats)) / 2) * Math.PI) / 180)
  const width = (Math.max(...lons) - Math.min(...lons)) * squeeze
  const height = Math.max(...lats) - Math.min(...lats)
  const scale = Math.min(WIDTH / (width || 1), 520 / (height || 1))
  const at = ([lat, lon]: [number, number]): [number, number] => [
    VIDEO_WIDTH / 2 + ((lon - Math.min(...lons)) * squeeze - width / 2) * scale,
    880 - (lat - Math.min(...lats) - height / 2) * scale,
  ]
  ctx.save()
  ctx.globalAlpha *= ease(time, 0.6, 1.4)
  ctx.lineJoin = 'round'
  for (const ring of body.rings) {
    ctx.beginPath()
    ring.forEach((point, index) => ctx[index ? 'lineTo' : 'moveTo'](...at(point)))
    ctx.closePath()
    ctx.fillStyle = 'rgba(255, 253, 248, 0.12)'
    ctx.strokeStyle = MUTED
    ctx.lineWidth = 3
    ctx.fill()
    ctx.stroke()
  }
  if (body.point) {
    const [x, y] = at(body.point)
    const pulse = (time * 0.8) % 1
    ctx.beginPath()
    ctx.arc(x, y, 14 + pulse * 40, 0, Math.PI * 2)
    ctx.strokeStyle = `rgba(222, 109, 69, ${1 - pulse})`
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(x, y, 14, 0, Math.PI * 2)
    ctx.fillStyle = ORANGE
    ctx.fill()
  }
  ctx.restore()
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
