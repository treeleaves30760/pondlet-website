/**
 * A koi on a known path, for the pictures that are a function of time or of scroll (the delivery
 * scene, the state tiles, the graduation): the head is at `head(t)`, and the body lies along the
 * way the head came, measured back by length, so every bend is the path's own curve and the body
 * cannot fold. Scrubbing `t` backwards gives the same frames in reverse. Same drawing as the pond
 * (`koiShape`), so there is one fish on the whole site.
 */
import { koiShape, type KoiShape, type Point } from './geometry'
import { PATCHES, type Variety } from './formation'
import { SEGMENTS } from './sim'

export type HeadPath = (t: number) => Point

/** The spine, nose first, laid back along the path from `t`; straight back where the path runs out. */
export function spineAlong(head: HeadPath, t: number, length: number, from = -Infinity, dt = 0.004): Point[] {
  const seg = length / (SEGMENTS - 1)
  const out: Point[] = [head(t)]
  let prev = out[0] as Point
  let want = seg
  let walked = 0
  let tt = t
  let steps = 0
  while (out.length < SEGMENTS && tt - dt >= from && steps < 4000) {
    tt -= dt
    steps += 1
    const p = head(tt)
    let d = Math.hypot(p.x - prev.x, p.y - prev.y)
    while (d > 0 && walked + d >= want && out.length < SEGMENTS) {
      const k = (want - walked) / d
      const q = { x: prev.x + (p.x - prev.x) * k, y: prev.y + (p.y - prev.y) * k }
      out.push(q)
      d = Math.hypot(p.x - q.x, p.y - q.y)
      walked = want
      want += seg
      prev = q
    }
    walked += d
    prev = p
  }
  // Not enough path behind (the very start, or a fish that has not moved): lay the rest straight.
  while (out.length < SEGMENTS) {
    const a = out[out.length - 1] as Point
    const b = out[out.length - 2] ?? { x: a.x + 1, y: a.y }
    const dx = a.x - b.x
    const dy = a.y - b.y
    const l = Math.hypot(dx, dy) || 1
    out.push({ x: a.x + (dx / l) * seg, y: a.y + (dy / l) * seg })
  }
  return out
}

/** The swimming wave on a spine: grows towards the tail; `amp` is a fraction of the width. */
export function wave(spine: Point[], width: number, phase: number, amp: number): Point[] {
  return spine.map((p, i) => {
    if (i === 0) return p
    const a = spine[i - 1] as Point
    const dx = p.x - a.x
    const dy = p.y - a.y
    const len = Math.hypot(dx, dy) || 1
    const s = i / (SEGMENTS - 1)
    const off = Math.sin(phase - s * 3.4) * width * amp * Math.pow(s, 1.6)
    return { x: p.x + (-dy / len) * off, y: p.y + (dx / len) * off }
  })
}

/** Speed of the head at `t`, in units per unit of t. */
export function speedAt(head: HeadPath, t: number, h = 0.01): number {
  const a = head(t - h)
  const b = head(t + h)
  return Math.hypot(b.x - a.x, b.y - a.y) / (2 * h)
}

export interface PathKoi extends KoiShape {
  spine: Point[]
}

/** A whole koi at `t` on `head`. `phase` drives the wave, the tail and the fins. */
export function koiAt(head: HeadPath, t: number, width: number, variety: Variety, phase: number, amp = 0.18, from = -Infinity): PathKoi {
  const spine = wave(spineAlong(head, t, width * 7.4, from), width, phase, amp)
  return { ...koiShape(spine, width, phase, PATCHES[variety]), spine }
}

export const smooth = (x: number) => {
  const c = Math.max(0, Math.min(1, x))
  return c * c * (3 - 2 * c)
}

export const mix = (a: Point, b: Point, k: number): Point => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k })

/** A cubic Bézier point. */
export function bezier(p0: Point, p1: Point, p2: Point, p3: Point, u: number): Point {
  const v = 1 - u
  return {
    x: v * v * v * p0.x + 3 * v * v * u * p1.x + 3 * v * u * u * p2.x + u * u * u * p3.x,
    y: v * v * v * p0.y + 3 * v * v * u * p1.y + 3 * v * u * u * p2.y + u * u * u * p3.y,
  }
}
