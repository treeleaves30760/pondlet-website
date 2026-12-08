/**
 * Name tags, and what they must keep clear of, placed by rule rather than by luck.
 *
 * The rule (tested in test/tags.test.ts for every static picture and through the hero replay):
 * a tag never overlaps another tag, a fish (body, fins and tail), a lily pad, a pad's label, the
 * stone or any other keep-out box (the "you" label, the panels laid over the hero's water), and
 * never leaves the picture. In motion a tag moves rather than jumps: it stays where it is (riding
 * with its fish) while that place is clear with a margin; when it is not, it glides to the
 * nearest clear place along a path that is itself clear, at a bounded speed.
 *
 * Everything here is in picture units. Tags are rectangles centred on (x, y); fish are sets of
 * discs along the spine, wide where the pectoral fins reach and continued past the tail's root.
 */
import type { Point } from './geometry'

export interface Box {
  x: number
  y: number
  w: number
  h: number
}
export interface Disc {
  x: number
  y: number
  r: number
}

export interface TagInput {
  name: string
  /** The fish's spine, nose first (a single point for the stone). */
  spine: Point[]
  /** The fish's widest half-width (for the stone, its radius). */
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
  /** Discs to keep clear of: pads, the stone, leaves. */
  discs: ReadonlyArray<Disc>
  /** Boxes to keep clear of: pad labels, "you", panels over the water. Centred boxes. */
  boxes: ReadonlyArray<Box>
  /** The picture: tags stay inside it. */
  view: Box & { x: number; y: number }
}

/** The discs that cover a fish: head, the body with its pectoral fins, the tail's lobes. */
export function fishDiscs(spine: Point[], width: number): Disc[] {
  if (spine.length < 2) return spine.map((p) => ({ x: p.x, y: p.y, r: width }))
  const n = spine.length - 1
  const out: Disc[] = []
  spine.forEach((p, i) => {
    const s = i / n
    // Pectoral fins open out to about 2.4 half-widths a quarter of the way down.
    const r = s < 0.12 ? width * 0.95 : s < 0.45 ? width * 2.35 : s < 0.75 ? width * 1.25 : width * 0.95
    out.push({ x: p.x, y: p.y, r })
  })
  const root = spine[n] as Point
  const prev = spine[n - 1] as Point
  const len = Math.hypot(root.x - prev.x, root.y - prev.y) || 1
  const d = { x: (root.x - prev.x) / len, y: (root.y - prev.y) / len }
  for (const [along, r] of [
    [1.1, 1.35],
    [2.1, 1.3],
    [2.8, 0.9],
  ] as const) {
    out.push({ x: root.x + d.x * width * along, y: root.y + d.y * width * along, r: width * r })
  }
  return out
}

/** How far a disc reaches into a box (0 when clear by `margin`). */
function discIntoBox(c: Disc, b: Box, margin: number): number {
  const dx = Math.max(Math.abs(c.x - b.x) - b.w / 2, 0)
  const dy = Math.max(Math.abs(c.y - b.y) - b.h / 2, 0)
  return Math.max(0, c.r + margin - Math.hypot(dx, dy))
}

function boxIntoBox(a: Box, b: Box, margin: number): number {
  const ox = (a.w + b.w) / 2 + margin - Math.abs(a.x - b.x)
  const oy = (a.h + b.h) / 2 + margin - Math.abs(a.y - b.y)
  return ox > 0 && oy > 0 ? Math.min(ox, oy) : 0
}

function outOfView(b: Box, v: Obstacles['view'], margin: number): number {
  return Math.max(0, v.x + margin - (b.x - b.w / 2), b.x + b.w / 2 - (v.x + v.w - margin), v.y + margin - (b.y - b.h / 2), b.y + b.h / 2 - (v.y + v.h - margin))
}

/**
 * How badly a tag box at `b` breaks the rule, 0 when it keeps every clearance: the sum of every
 * penetration. `fish` are all the fish's discs (its own included), `tags` the tags already placed.
 */
export function trespass(b: Box, fish: ReadonlyArray<Disc>, tags: ReadonlyArray<Box>, ob: Obstacles, margin: number): number {
  let n = outOfView(b, ob.view, margin * 0.5) * 4
  for (const d of fish) n += discIntoBox(d, b, margin)
  for (const d of ob.discs) n += discIntoBox(d, b, margin)
  for (const o of ob.boxes) n += boxIntoBox(b, o, margin)
  for (const t of tags) n += boxIntoBox(b, t, margin)
  return n
}

/**
 * A tag's place is a slot: a direction on the screen from the middle of its fish's body (24
 * directions) and a distance band (just clear of the body, or further out). A moving tag rides
 * in its slot with its fish. When it has to change slots it travels by a route that is clear:
 * straight round its fish if that way is open, or else out beyond the circle that holds the
 * whole fish, round, and back in, so it never crosses its own fish.
 */
interface Frame {
  /** The middle of the body: the slots are round it. */
  at: Point
  /** The distance from `at` of a slot's nearest edge, band 0. */
  base: number
  /** The band whose slots, in every direction, lie outside the circle that holds the whole fish. */
  outer: number
}
export interface Slot {
  angle: number
  band: number
}
/** What a moving tag remembers between frames. */
export interface TagMemory {
  slot: Slot
  /** Where it is going, and by which way, while it travels. */
  target?: Slot
  way?: 'round' | 'out'
  /** Frames it has been caught on something. */
  caught?: number
}

const ANGLES: number[] = []
for (let i = 0; i < 24; i += 1) ANGLES.push(-Math.PI + (i * Math.PI) / 12)
const BANDS = [0, 1.6, 3.4]

function frameOf(item: TagInput, gap: number): Frame {
  const at = item.spine[3] ?? item.spine[0] ?? { x: 0, y: 0 }
  const base = item.width * 2.6 + gap * 0.5
  const discs = fishDiscs(item.spine, item.width)
  const reach = Math.max(...discs.map((d) => Math.hypot(d.x - at.x, d.y - at.y) + d.r))
  return { at, base, outer: Math.max(0, (reach - base) / gap + 0.6) }
}

/** The signed turn from angle a to angle b, the short way round. */
function turn(a: number, b: number): number {
  return Math.atan2(Math.sin(b - a), Math.cos(b - a))
}

/** The centre of a tag in a slot: its nearest edge `base + band * gap` from the middle of the body. */
function slotPoint(f: Frame, item: TagInput, s: Slot, gap: number): Point {
  const u = { x: Math.cos(s.angle), y: Math.sin(s.angle) }
  // Along u the box's nearest edge is `half` from its centre, so the whole box lies beyond `reach`.
  const half = Math.abs(u.x) * (item.w / 2) + Math.abs(u.y) * (item.h / 2)
  const reach = f.base + s.band * gap + half
  return { x: f.at.x + u.x * reach, y: f.at.y + u.y * reach }
}

/** The corners of a route in slot space: straight round, or out, round and back in. */
function route(f: Frame, a: Slot, b: Slot, way: 'round' | 'out'): Slot[] {
  if (way === 'round' || Math.abs(turn(a.angle, b.angle)) < 1e-3) return [a, b]
  const out = Math.max(a.band, b.band, f.outer)
  return [a, { angle: a.angle, band: out }, { angle: b.angle, band: out }, b]
}

/** Points along a route, every `step` units or so, with the length of the route. */
function walk(f: Frame, item: TagInput, corners: Slot[], gap: number, step: number): { slots: Slot[]; length: number } {
  const slots: Slot[] = []
  let length = 0
  for (let i = 1; i < corners.length; i += 1) {
    const a = corners[i - 1] as Slot
    const b = corners[i] as Slot
    const da = turn(a.angle, b.angle)
    const pa = slotPoint(f, item, a, gap)
    const pb = slotPoint(f, item, b, gap)
    const arc = Math.abs(da) * (f.base + Math.max(a.band, b.band) * gap + Math.max(item.w, item.h) / 2)
    const seg = Math.max(Math.hypot(pb.x - pa.x, pb.y - pa.y), arc)
    const n = Math.max(1, Math.ceil(seg / step))
    for (let j = 1; j <= n; j += 1) slots.push({ angle: a.angle + (da * j) / n, band: a.band + ((b.band - a.band) * j) / n })
    length += seg
  }
  return { slots, length }
}

function leader(anchor: Point, item: TagInput, x: number, y: number): Pick<TagPlace, 'from' | 'to'> {
  const to = { x: Math.max(x - item.w / 2, Math.min(x + item.w / 2, anchor.x)), y: Math.max(y - item.h / 2, Math.min(y + item.h / 2, anchor.y)) }
  const len = Math.hypot(to.x - anchor.x, to.y - anchor.y) || 1
  const reach = Math.min(item.width * 1.2, len)
  return { from: { x: anchor.x + ((to.x - anchor.x) / len) * reach, y: anchor.y + ((to.y - anchor.y) / len) * reach }, to }
}

/** Each animated school's tag boxes in its last frame, keyed by its memory. */
const lastBoxes = new WeakMap<Map<string, TagMemory>, Map<string, Box>>()

/**
 * Places every tag for one moment. `memory` holds each tag's slot and journey between frames
 * (empty for a still picture); `maxStep` is how far a tag may travel in this frame (Infinity for
 * a still picture). Returns each tag's place and leader line.
 *
 * A still tag takes the first clear slot, preferring the one that hangs below its fish. A moving
 * tag stays in its slot while that is clear with room to spare. Otherwise it picks the clear
 * slot it can reach by the shortest clear route and travels there at most `maxStep` a frame,
 * through clear water only: if the next step is not clear it waits where it is (while that is
 * clear), and if it is caught it takes the clearest small step it can.
 */
export function placeTags(items: TagInput[], ob: Obstacles, gap: number, memory: Map<string, TagMemory>, maxStep = Infinity): TagPlace[] {
  const fish = items.flatMap((it) => fishDiscs(it.spine, it.width))
  const placed: Box[] = []
  const out: TagPlace[] = []
  const margin = gap * 0.5
  const moving = Number.isFinite(maxStep)
  // In motion each tag also keeps clear of where the tags after it were in the last frame.
  const before = moving ? (lastBoxes.get(memory) ?? new Map<string, Box>()) : new Map<string, Box>()
  const now = new Map<string, Box>()
  for (const [index, item] of items.entries()) {
    const f = frameOf(item, gap)
    const point = (s: Slot) => slotPoint(f, item, s, gap)
    const box = (p: Point): Box => ({ x: p.x, y: p.y, w: item.w, h: item.h })
    const later = items.slice(index + 1).map((o) => before.get(o.name)).filter((b): b is Box => b !== undefined)
    const others = [...placed, ...later]
    const bad = (s: Slot, m: number) => trespass(box(point(s)), fish, others, ob, m)
    const mem = moving ? memory.get(item.name) : undefined
    const cur = mem?.slot ?? null
    let slot: Slot
    let target = mem?.target
    let way = mem?.way
    if (!cur) {
      // A still tag, or a moving one's first frame: below its fish first, nearer bands first.
      let best: Slot = { angle: Math.PI / 2, band: 0 }
      let bestCost = Infinity
      for (const band of BANDS) {
        for (const angle of ANGLES) {
          const s = { angle, band }
          const cost = bad(s, margin * 2) * 1e4 + Math.abs(turn(angle, Math.PI / 2)) * 10 + band * 40
          if (cost < bestCost) {
            bestCost = cost
            best = s
          }
        }
      }
      slot = best
      target = undefined
    } else {
      // A journey whose end is no longer clear is given up; a resting tag leaves when crowded.
      if (target && bad(target, margin * 2) > 0) target = undefined
      if (!target && bad(cur, margin * 5) > 0) {
        let bestCost = Infinity
        for (const band of BANDS) {
          for (const angle of ANGLES) {
            const s = { angle, band }
            const end = bad(s, margin * 2)
            if (end * 1e4 >= bestCost) continue
            for (const w of ['round', 'out'] as const) {
              const trip = walk(f, item, route(f, cur, s, w), gap, Math.max(maxStep, gap * 0.5))
              const blocked = trip.slots.some((p) => bad(p, margin * 0.25) > 0)
              const cost = end * 1e4 + (blocked ? 1e3 : 0) + trip.length
              if (cost < bestCost) {
                bestCost = cost
                target = s
                way = w
              }
            }
          }
        }
      }
      slot = cur
      if (target) {
        const trip = walk(f, item, route(f, cur, target, way ?? 'round'), gap, maxStep)
        const next = trip.slots[0] ?? target
        if (bad(next, margin * 0.25) === 0) slot = next
        else if (bad(cur, margin * 0.25) > 0 && (mem?.caught ?? 0) > 12) slot = next
        else if (bad(cur, margin * 0.25) > 0) {
          // Caught: the clearest small step (and after a fifth of a second, onwards by its route).
          let leastBad = bad(next, margin * 0.25)
          slot = next
          const da = maxStep / Math.max(f.base + cur.band * gap + item.w / 2, 1)
          for (const a of [-1, -0.5, 0, 0.5, 1]) {
            for (const b of [-0.4, 0, 0.4]) {
              const s = { angle: cur.angle + a * da, band: Math.max(0, cur.band + b) }
              const v = bad(s, margin * 0.25)
              if (v < leastBad) {
                leastBad = v
                slot = s
              }
            }
          }
        }
        if (Math.abs(turn(slot.angle, target.angle)) < 1e-3 && Math.abs(slot.band - target.band) < 1e-3) target = undefined
      }
    }
    if (moving) memory.set(item.name, { slot, target, way, caught: bad(slot, margin * 0.25) > 0 ? (mem?.caught ?? 0) + 1 : 0 })
    const at = point(slot)
    placed.push(box(at))
    now.set(item.name, box(at))
    out.push({ x: at.x, y: at.y, ...leader(f.at, item, at.x, at.y) })
  }
  if (moving) lastBoxes.set(memory, now)
  return out
}

/* ---------- The boxes the rule keeps clear of ---------- */

/** A pad's label box: below the pad, kept inside the picture. Its text baseline is `y + 0.35 size`. */
export function padLabelBox(pad: { x: number; y: number; r: number; channel: string }, k: number, view: Box): Box {
  const size = 15 * k
  const w = (pad.channel.length + 1) * 0.6 * size + 6 * k
  const half = w / 2 + 4 * k
  const lo = view.x + half
  const hi = view.x + view.w - half
  const x = Math.min(Math.max(pad.x, lo), Math.max(lo, hi))
  const baseline = pad.y + pad.r + 22 * k
  return { x, y: baseline - size * 0.35, w, h: size * 1.25 }
}

/** "you" and its mark, at the given scale. */
export function youBox(you: Point, k: number, word: string): Box {
  const textW = [...word].reduce((n, c) => n + (c === '\u200b' ? 0 : (c.codePointAt(0) ?? 0) > 0x2e80 ? 16.5 : 9.2), 0)
  // The word is set at 16 units (Recursive Casual 650: about 9.2 a letter; a Han character 16.5).
  // A plate on the bank: a "you are here" ring at `you`, the word after it (Pond.vue draws it from this box).
  const x0 = you.x - 17 * k
  const x1 = you.x + (13 + textW + 13) * k
  return { x: (x0 + x1) / 2, y: you.y - 1 * k, w: x1 - x0, h: 32 * k }
}

/** Where fish must not swim: each pad (with a rim) and each pad's label. */
export function padZones(pads: ReadonlyArray<{ x: number; y: number; r: number; channel: string }>, k: number, view: Box): { discs: Disc[]; boxes: Box[] } {
  return {
    discs: pads.map((p) => ({ x: p.x, y: p.y, r: p.r + 6 })),
    boxes: pads.map((p) => padLabelBox(p, k, view)),
  }
}

/**
 * The push that takes a fish out of the zones: the largest penetration of any of its discs
 * (spine points, `clear` units of water kept around them) into a zone, as a vector.
 */
export function zonePush(discs: ReadonlyArray<Disc>, zones: { discs: ReadonlyArray<Disc>; boxes: ReadonlyArray<Box> }, clear: number): Point {
  let best = { x: 0, y: 0 }
  let bestLen = 0
  const take = (x: number, y: number) => {
    const l = Math.hypot(x, y)
    if (l > bestLen) {
      bestLen = l
      best = { x, y }
    }
  }
  for (const d of discs) {
    for (const z of zones.discs) {
      const dx = d.x - z.x
      const dy = d.y - z.y
      const dist = Math.hypot(dx, dy) || 0.01
      const pen = z.r + d.r + clear - dist
      if (pen > 0) take((dx / dist) * pen, (dy / dist) * pen)
    }
    for (const b of zones.boxes) {
      const px = Math.max(Math.abs(d.x - b.x) - b.w / 2, 0)
      const py = Math.max(Math.abs(d.y - b.y) - b.h / 2, 0)
      const dist = Math.hypot(px, py)
      const pen = d.r + clear - dist
      if (pen <= 0) continue
      if (dist > 0.01) take((Math.sign(d.x - b.x) * px * pen) / dist, (Math.sign(d.y - b.y) * py * pen) / dist)
      else {
        // Inside the box: out by the nearer side.
        const ox = b.w / 2 - Math.abs(d.x - b.x) + d.r + clear
        const oy = b.h / 2 - Math.abs(d.y - b.y) + d.r + clear
        if (ox < oy) take(Math.sign(d.x - b.x || 1) * ox, 0)
        else take(0, Math.sign(d.y - b.y || 1) * oy)
      }
    }
  }
  return best
}
