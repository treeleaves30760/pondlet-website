/**
 * Name tags, placed by rule rather than by luck: each tag tries eight places around its fish and
 * takes the one with the most clear water around it (away from every fish's body, every pad,
 * every tag already placed and the picture's edge), keeping its last place unless another is
 * clearly better, so it does not jump. A leader line joins the tag to its fish.
 */
import type { Point } from './geometry'

export interface TagInput {
  name: string
  /** The fish's spine, nose first. */
  spine: Point[]
  /** The fish's widest half-width. */
  width: number
  /** The tag's size, in picture units (already scaled). */
  w: number
  h: number
}

export interface TagPlace {
  x: number
  y: number
  /** Where the leader leaves the fish, and where it meets the tag. */
  from: Point
  to: Point
}

export interface Obstacles {
  pads: ReadonlyArray<{ x: number; y: number; r: number }>
  view: { x: number; y: number; w: number; h: number }
}

const ANGLES = [Math.PI / 2, -Math.PI / 2, 0, Math.PI, Math.PI / 4, (3 * Math.PI) / 4, -Math.PI / 4, (-3 * Math.PI) / 4]

/** Distance from a point to a rectangle centred at cx, cy (0 inside). */
function toRect(p: Point, cx: number, cy: number, w: number, h: number): number {
  const dx = Math.max(Math.abs(p.x - cx) - w / 2, 0)
  const dy = Math.max(Math.abs(p.y - cy) - h / 2, 0)
  return Math.hypot(dx, dy)
}

function nearestOnRect(p: Point, cx: number, cy: number, w: number, h: number): Point {
  return { x: Math.max(cx - w / 2, Math.min(cx + w / 2, p.x)), y: Math.max(cy - h / 2, Math.min(cy + h / 2, p.y)) }
}

export function placeTags(items: TagInput[], obstacles: Obstacles, gap: number, previous: Map<string, number>): TagPlace[] {
  const placed: Array<{ x: number; y: number; w: number; h: number }> = []
  const out: TagPlace[] = []
  for (const item of items) {
    const anchor = item.spine[3] ?? item.spine[0] ?? { x: 0, y: 0 }
    let best = -Infinity
    let bestIndex = 0
    ANGLES.forEach((a, index) => {
      const reach = item.width * 2.4 + gap
      const cx = anchor.x + Math.cos(a) * (item.w / 2 + reach)
      const cy = anchor.y + Math.sin(a) * (item.h / 2 + reach)
      let clear = Infinity
      for (const other of items) {
        for (let i = 0; i < other.spine.length; i += 2) {
          const p = other.spine[i] as Point
          clear = Math.min(clear, toRect(p, cx, cy, item.w, item.h) - other.width * 1.1)
        }
      }
      for (const pad of obstacles.pads) clear = Math.min(clear, toRect(pad, cx, cy, item.w, item.h) - pad.r)
      for (const t of placed) {
        const dx = Math.max(Math.abs(t.x - cx) - (t.w + item.w) / 2, 0)
        const dy = Math.max(Math.abs(t.y - cy) - (t.h + item.h) / 2, 0)
        clear = Math.min(clear, Math.hypot(dx, dy))
      }
      const v = obstacles.view
      clear = Math.min(clear, cx - item.w / 2 - v.x, v.x + v.w - cx - item.w / 2, cy - item.h / 2 - v.y, v.y + v.h - cy - item.h / 2)
      // Below is the natural place; the last place is kept unless another is clearly better.
      const score = Math.min(clear, gap * 2) + (index === 0 ? 2 : 0) + (previous.get(item.name) === index ? gap * 0.8 : 0)
      if (score > best) {
        best = score
        bestIndex = index
      }
    })
    previous.set(item.name, bestIndex)
    const a = ANGLES[bestIndex] as number
    const reach = item.width * 2.4 + gap
    const x = anchor.x + Math.cos(a) * (item.w / 2 + reach)
    const y = anchor.y + Math.sin(a) * (item.h / 2 + reach)
    placed.push({ x, y, w: item.w, h: item.h })
    const to = nearestOnRect(anchor, x, y, item.w, item.h)
    const len = Math.hypot(to.x - anchor.x, to.y - anchor.y) || 1
    const from = { x: anchor.x + ((to.x - anchor.x) / len) * item.width * 1.2, y: anchor.y + ((to.y - anchor.y) / len) * item.width * 1.2 }
    out.push({ x, y, from, to })
  }
  return out
}
