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
  /** How far the fish turned in this frame, in radians (a tag its own body presses on turns with it). */
  turned?: number
  /** Where the fish heads (undefined for the stone): its tag keeps to the safe side of its own body. */
  heading?: number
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
  /** Frames before it looks for a new place again (it looked, and stays where it is meanwhile). */
  rest?: number
}

const ANGLES: number[] = []
for (let i = 0; i < 24; i += 1) ANGLES.push(-Math.PI + (i * Math.PI) / 12)
const BANDS = [0, 1.6, 3.4]
/** A tag further out than this (in bands) heads back in. */
const FAR = 3.5
/** How many of the best-ranked new places a tag walks the routes to. */
const ROUTES = 5
/** Frames a tag waits before it looks for a new place again. */
const LOOK_AGAIN = 10
/** No tag is ever further out than this: its leader stays short, and it stays with its fish. */
export const MAX_BAND = 5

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

/** The slot whose tag centre is at `p` (slotPoint's inverse). */
function slotAt(f: Frame, item: TagInput, p: Point, gap: number): Slot {
  const angle = Math.atan2(p.y - f.at.y, p.x - f.at.x)
  const half = Math.abs(Math.cos(angle)) * (item.w / 2) + Math.abs(Math.sin(angle)) * (item.h / 2)
  return { angle, band: (Math.hypot(p.x - f.at.x, p.y - f.at.y) - f.base - half) / gap }
}

/**
 * The nearest clear slot to `from` within `reach` of it, on rings round it (null when none):
 * the way out for a tag that something has come up against.
 */
function escape(f: Frame, item: TagInput, from: Slot, gap: number, reach: number, clear: (s: Slot) => boolean): Slot | null {
  const at = slotPoint(f, item, from, gap)
  for (let r = 1.5; r <= reach; r *= 1.5) {
    const n = r < 6 ? 12 : 20
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2
      const s = slotAt(f, item, { x: at.x + Math.cos(a) * r, y: at.y + Math.sin(a) * r }, gap)
      if (s.band >= -0.4 && s.band <= MAX_BAND && clear(s)) return s
    }
  }
  return null
}

/**
 * How far (radians) a slot lies outside its fish's safe cone: the directions, from the front of
 * the body, within about 83 degrees of where it heads. The body behind that point bends at most
 * MAX_BEND a joint (about 64 degrees in all), so however the fish turns it never reaches a tag
 * inside the cone.
 */
function outside(item: TagInput, s: Slot): number {
  if (item.heading === undefined) return 0
  return Math.max(0, Math.abs(turn(item.heading, s.angle)) - SAFE_CONE)
}
const SAFE_CONE = 1.45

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

/** Each animated school's tag boxes and leaders in its last frame, keyed by its memory. */
const lastBoxes = new WeakMap<Map<string, TagMemory>, Map<string, Box & { line: [Point, Point] }>>()

/** The band (distance out, in gaps) of a tag round its fish, as a function of where the tag is (the fish's frame worked out once). */
export function bandOf(item: TagInput, gap: number): (at: Point) => number {
  const f = frameOf(item, gap)
  return (at) => slotAt(f, item, at, gap).band
}

/** A tag's leader from a given anchor (the front of its fish's body, spine[3]). */
export function leaderFrom(anchor: Point, item: TagInput, x: number, y: number): Pick<TagPlace, 'from' | 'to'> {
  return leader(anchor, item, x, y)
}

/** A tag's leader: from its fish (the front of the body) to the nearest point of the tag at (x, y). */
export function leaderOf(item: TagInput, x: number, y: number): Pick<TagPlace, 'from' | 'to'> {
  return leader(item.spine[3] ?? item.spine[0] ?? { x: 0, y: 0 }, item, x, y)
}

/**
 * Records that a moving tag now sits at (x, y) (school.ts moved it to keep the rule): its slot
 * is the one there, its journey (if any) ends, and the other tags see it there in the next frame.
 */
export function rememberPlace(memory: Map<string, TagMemory>, item: TagInput, gap: number, x: number, y: number): void {
  const f = frameOf(item, gap)
  const mem = memory.get(item.name)
  memory.set(item.name, { slot: slotAt(f, item, { x, y }, gap), caught: mem?.caught ?? 0 })
  const b = lastBoxes.get(memory)?.get(item.name)
  if (!b) return
  const l = leader(f.at, item, x, y)
  b.x = x
  b.y = y
  b.line = [l.from, l.to]
}

/** Moves a school's remembered tags with their fish (school.ts moves fish and tags together after placing them). */
export function shiftRemembered(memory: Map<string, TagMemory>, name: string, by: Point): void {
  const b = lastBoxes.get(memory)?.get(name)
  if (!b) return
  b.x += by.x
  b.y += by.y
  b.line = [
    { x: b.line[0].x + by.x, y: b.line[0].y + by.y },
    { x: b.line[1].x + by.x, y: b.line[1].y + by.y },
  ]
}

/**
 * How badly a leader from `a` to `b` breaks the rule: its length inside any box it must not cross
 * (pad labels, "you", panels, other tags).
 */
function lineTrespass(a: Point, b: Point, boxes: ReadonlyArray<Box>, margin: number): number {
  let n = 0
  for (const o of boxes) n += segmentInBox(a, b, o, margin)
  return n
}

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
  const placed: Array<Box & { line: [Point, Point] }> = []
  const out: TagPlace[] = []
  const margin = gap * 0.5
  const moving = Number.isFinite(maxStep)
  // In motion each tag also keeps clear of where the tags after it were in the last frame.
  const before = moving ? (lastBoxes.get(memory) ?? new Map<string, Box & { line: [Point, Point] }>()) : new Map<string, Box & { line: [Point, Point] }>()
  const now = new Map<string, Box & { line: [Point, Point] }>()
  const allFish = items.map((it) => fishDiscs(it.spine, it.width))
  for (const [index, item] of items.entries()) {
    const f = frameOf(item, gap)
    const point = (s: Slot) => slotPoint(f, item, s, gap)
    const box = (p: Point): Box => ({ x: p.x, y: p.y, w: item.w, h: item.h })
    const later = items
      .slice(index + 1)
      .map((o) => before.get(o.name))
      .filter((b): b is Box & { line: [Point, Point] } => b !== undefined)
    const mem = moving ? memory.get(item.name) : undefined
    // Only what lies within the farthest place this tag could be considered at (any slot, any
    // route, any escape) is looked at: the rest cannot touch it.
    const far = f.base + (Math.max(f.outer, MAX_BAND, mem?.slot.band ?? 0, mem?.target?.band ?? 0) + 7) * gap + Math.hypot(item.w, item.h) / 2 + margin * 5
    const nearDisc = (d: Disc) => Math.hypot(d.x - f.at.x, d.y - f.at.y) - d.r <= far
    const nearBox = (b: Box) => Math.hypot(Math.max(Math.abs(b.x - f.at.x) - b.w / 2, 0), Math.max(Math.abs(b.y - f.at.y) - b.h / 2, 0)) <= far
    const lineNear = (l: [Point, Point]) =>
      nearBox({ x: (l[0].x + l[1].x) / 2, y: (l[0].y + l[1].y) / 2, w: Math.abs(l[0].x - l[1].x), h: Math.abs(l[0].y - l[1].y) })
    const fishHere = fish.filter(nearDisc)
    const obHere = { discs: ob.discs.filter(nearDisc), boxes: ob.boxes.filter(nearBox), view: ob.view }
    const others = [...placed, ...later].filter((o) => nearBox(o) || lineNear(o.line))
    const lineBoxes = [...obHere.boxes, ...others]
    // Other fish's bodies, for the leader to pass beside rather than over (a preference only).
    const otherFish = items.flatMap((o, j) => (o === item ? [] : (allFish[j] ?? []).slice(0, o.spine.length))).filter(nearDisc)
    const bad = (s: Slot, m: number) => {
      const p = point(s)
      const b = box(p)
      const l = leader(f.at, item, p.x, p.y)
      let n = trespass(b, fishHere, others, obHere, m) + lineTrespass(l.from, l.to, lineBoxes, Math.min(m, 2))
      for (const o of others) n += segmentInBox(o.line[0], o.line[1], b, Math.min(m, 2))
      return n
    }
    const soft = (s: Slot) => {
      const p = point(s)
      const l = leader(f.at, item, p.x, p.y)
      let n = 0
      for (const d of otherFish) n += segmentInDisc(l.from, l.to, d)
      return n
    }
    let cur = mem?.slot ?? null
    // Outside the safe cone, its own body may come round at it as the fish turns: carried round
    // with the turn, it stays at the cone's edge and the body never reaches it.
    if (cur && item.turned && outside(item, cur) > 0) cur = { angle: cur.angle + item.turned, band: cur.band }
    let slot: Slot
    let target = mem?.target
    let way = mem?.way
    let rest = (mem?.rest ?? 0) - 1
    if (!cur) {
      // A still tag, or a moving one's first frame: below its fish first, nearer bands first.
      let best: Slot = { angle: Math.PI / 2, band: 0 }
      let bestCost = Infinity
      for (const band of BANDS) {
        for (const angle of ANGLES) {
          const s = { angle, band }
          const cost = bad(s, margin * 2) * 1e4 + soft(s) * 20 + outside(item, s) * 60 + Math.abs(turn(angle, Math.PI / 2)) * 10 + band * 40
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
      // Something closing on it: first it drifts, within one glide, to the nearest place with room.
      let drift: Slot | null = null
      if ((rest ?? 0) <= 0 && bad(cur, margin * 2) > 0) {
        // The nearest place with good room, or else the nearest with some.
        let some: Slot | null = null
        drift = escape(f, item, cur, gap, maxStep, (s) => {
          if (bad(s, margin * 2) > 0) return false
          some = some ?? s
          return bad(s, margin * 3) === 0
        })
        drift = drift ?? some
        if (drift) target = undefined
        // Nowhere better: it stays (it is still clear) and looks again a few frames later.
        else if (LOOK_AGAIN > 0) rest = LOOK_AGAIN
      }
      // A tag pushed far out (it made way for something) comes back in once it can.
      if (!drift && !target && (rest ?? 0) <= 0 && (bad(cur, margin * 5) > 0 || cur.band > FAR)) {
        // The slots ranked by how good an end each is and how far away, then the routes of the
        // best few only (a route is costly to walk); it looks again a few frames later.
        const from = cur
        const ranked = BANDS.flatMap((band) => ANGLES.map((angle) => ({ angle, band })))
          .map((s) => {
            const end = bad(s, margin * 2)
            const reach = Math.abs(turn(from.angle, s.angle)) * (f.base + Math.max(from.band, s.band) * gap + Math.max(item.w, item.h) / 2) + Math.abs(s.band - from.band) * gap
            return { s, end, est: end * 1e4 + reach + soft(s) * 5 + outside(item, s) * 300 }
          })
          .sort((a, b) => a.est - b.est)
          .slice(0, ROUTES)
        let bestCost = Infinity
        for (const { s, end } of ranked) {
          for (const w of ['round', 'out'] as const) {
            const trip = walk(f, item, route(f, cur, s, w), gap, Math.max(maxStep, gap * 0.5))
            const blocked = trip.slots.some((p) => bad(p, margin * 0.25) > 0)
            const cost = end * 1e4 + (blocked ? 1e3 : 0) + trip.length + soft(s) * 5 + outside(item, s) * 300
            if (cost < bestCost) {
              bestCost = cost
              target = s
              way = w
            }
          }
        }
        rest = LOOK_AGAIN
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
    if (bad(slot, margin * 0.25) > 0) {
      // Something has come up against it: out to the nearest clear place, within one glide.
      const out = escape(f, item, cur ?? slot, gap, moving ? maxStep : gap * 6, (s) => bad(s, margin * 0.25) === 0)
      if (out) slot = out
    }
    if (moving) memory.set(item.name, { slot, target, way, rest, caught: bad(slot, margin * 0.25) > 0 ? (mem?.caught ?? 0) + 1 : 0 })
    const at = point(slot)
    const line = leader(f.at, item, at.x, at.y)
    const placedBox = { ...box(at), line: [line.from, line.to] as [Point, Point] }
    placed.push(placedBox)
    now.set(item.name, placedBox)
    out.push({ x: at.x, y: at.y, ...line })
  }
  if (moving) lastBoxes.set(memory, now)
  return out
}

/* ---------- The boxes the rule keeps clear of ---------- */

/**
 * A pad's label box, kept inside the picture. Its text baseline is `y + 0.35 size`, its text centred
 * on `x`. A pad stays where the team file puts it, so its label goes where it can be read: below
 * the pad; or, where that lies on what is drawn over the water (`ink`: the hero's words and panel,
 * centred boxes), beside it away from the words, above it, or beside it on the other side.
 */
export function padLabelBox(pad: { x: number; y: number; r: number; channel: string }, k: number, view: Box, ink: ReadonlyArray<Box> = []): Box {
  const size = 15 * k
  const w = (pad.channel.length + 1) * 0.6 * size + 6 * k
  const h = size * 1.25
  const half = w / 2 + 4 * k
  const lo = view.x + half
  const hi = view.x + view.w - half
  const x = Math.min(Math.max(pad.x, lo), Math.max(lo, hi))
  const below = { x, y: pad.y + pad.r + 22 * k - size * 0.35, w, h }
  if (!ink.length) return below
  const side = pad.r + 8 * k + w / 2
  const places = [below, { x: pad.x + side, y: pad.y, w, h }, { x, y: pad.y - pad.r - 10 * k - h / 2, w, h }, { x: pad.x - side, y: pad.y, w, h }]
  const inView = (b: Box) => b.x - b.w / 2 >= view.x && b.x + b.w / 2 <= view.x + view.w && b.y - b.h / 2 >= view.y && b.y + b.h / 2 <= view.y + view.h
  return places.find((b) => inView(b) && ink.every((o) => boxIntoBox(b, o, 4 * k) === 0)) ?? below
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

/** Where fish must not swim: each pad (with a rim) and each pad's label (placed clear of `ink`, padLabelBox). */
export function padZones(pads: ReadonlyArray<{ x: number; y: number; r: number; channel: string }>, k: number, view: Box, ink: ReadonlyArray<Box> = []): { discs: Disc[]; boxes: Box[] } {
  return {
    discs: pads.map((p) => ({ x: p.x, y: p.y, r: p.r + 6 })),
    boxes: pads.map((p) => padLabelBox(p, k, view, ink)),
  }
}

/* ---------- Pushes: the shortest move that takes one shape out of another ---------- */

/** Out of a disc: the move for disc `a` to clear disc `b` by `gap` (null when clear). */
export function pushDiscDisc(a: Disc, b: Disc, gap: number): Point | null {
  const dx = a.x - b.x
  const dy = a.y - b.y
  const d = Math.hypot(dx, dy)
  const pen = a.r + b.r + gap - d
  if (pen <= 0) return null
  if (d < 0.01) return { x: 0, y: -pen }
  return { x: (dx / d) * pen, y: (dy / d) * pen }
}

/** Out of a box: the move for disc `d` to clear box `b` by `gap` (null when clear). */
export function pushDiscBox(d: Disc, b: Box, gap: number): Point | null {
  const px = Math.max(Math.abs(d.x - b.x) - b.w / 2, 0)
  const py = Math.max(Math.abs(d.y - b.y) - b.h / 2, 0)
  const dist = Math.hypot(px, py)
  const pen = d.r + gap - dist
  if (pen <= 0) return null
  if (dist > 0.01) return { x: (Math.sign(d.x - b.x) * px * pen) / dist, y: (Math.sign(d.y - b.y) * py * pen) / dist }
  // Inside the box: out by the nearer side.
  const ox = b.w / 2 - Math.abs(d.x - b.x) + d.r + gap
  const oy = b.h / 2 - Math.abs(d.y - b.y) + d.r + gap
  return ox < oy ? { x: Math.sign(d.x - b.x || 1) * ox, y: 0 } : { x: 0, y: Math.sign(d.y - b.y || 1) * oy }
}

/** Box out of box: the move for `a` to clear `b` by `gap`, along the shorter axis (null when clear). */
export function pushBoxBox(a: Box, b: Box, gap: number): Point | null {
  const ox = (a.w + b.w) / 2 + gap - Math.abs(a.x - b.x)
  const oy = (a.h + b.h) / 2 + gap - Math.abs(a.y - b.y)
  if (ox <= 0 || oy <= 0) return null
  return ox < oy ? { x: Math.sign(a.x - b.x || 1) * ox, y: 0 } : { x: 0, y: Math.sign(a.y - b.y || 1) * oy }
}

/** Into a box: the move that brings box `b` inside `v`, `margin` from its edges (null when inside). */
export function pushBoxIn(b: Box, v: Box, margin: number): Point | null {
  const left = v.x + margin - (b.x - b.w / 2)
  const right = b.x + b.w / 2 - (v.x + v.w - margin)
  const top = v.y + margin - (b.y - b.h / 2)
  const bottom = b.y + b.h / 2 - (v.y + v.h - margin)
  const x = left > 0 ? left : right > 0 ? -right : 0
  const y = top > 0 ? top : bottom > 0 ? -bottom : 0
  return x || y ? { x, y } : null
}

/*
 * The same overlaps as depths only (the length of the push), without building the push: the
 * searches weigh thousands of places a frame and only need how deep each overlap is.
 */

/** How deep disc (ax, ay, ar) reaches into disc `b`, clearance `gap` included (0 when clear). */
export function depthDiscDisc(ax: number, ay: number, ar: number, b: Disc, gap: number): number {
  return Math.max(0, ar + b.r + gap - Math.hypot(ax - b.x, ay - b.y))
}

/** How deep disc (x, y, r) reaches into box `b`, clearance `gap` included (0 when clear). */
export function depthDiscBox(x: number, y: number, r: number, b: Box, gap: number): number {
  const ax = Math.abs(x - b.x)
  const ay = Math.abs(y - b.y)
  const px = Math.max(ax - b.w / 2, 0)
  const py = Math.max(ay - b.h / 2, 0)
  const dist = Math.hypot(px, py)
  if (dist > 0.01) return Math.max(0, r + gap - dist)
  if (r + gap - dist <= 0) return 0
  return Math.min(b.w / 2 - ax + r + gap, b.h / 2 - ay + r + gap)
}

/** How deep box (x, y, w, h) reaches into box `b`, clearance `gap` included (0 when clear). */
export function depthBoxBox(x: number, y: number, w: number, h: number, b: Box, gap: number): number {
  const ox = (w + b.w) / 2 + gap - Math.abs(x - b.x)
  const oy = (h + b.h) / 2 + gap - Math.abs(y - b.y)
  return ox > 0 && oy > 0 ? Math.min(ox, oy) : 0
}

/** How far box (x, y, w, h) reaches out of `v`, `margin` inside its edges (0 when inside). */
export function depthOutOf(x: number, y: number, w: number, h: number, v: Box, margin: number): number {
  const left = v.x + margin - (x - w / 2)
  const right = x + w / 2 - (v.x + v.w - margin)
  const top = v.y + margin - (y - h / 2)
  const bottom = y + h / 2 - (v.y + v.h - margin)
  return Math.hypot(left > 0 ? left : right > 0 ? right : 0, top > 0 ? top : bottom > 0 ? bottom : 0)
}

/** A line as a row of small discs (a leader, for the pushes). */
export function lineDiscs(a: Point, b: Point, r: number, step: number): Disc[] {
  const len = Math.hypot(b.x - a.x, b.y - a.y)
  const n = Math.max(1, Math.ceil(len / step))
  const out: Disc[] = []
  for (let i = 0; i <= n; i += 1) out.push({ x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n, r })
  return out
}

/** How much of the segment a-b lies inside box `b` grown by `margin` (0 when it misses). */
export function segmentInBox(a: Point, c: Point, b: Box, margin: number): number {
  const x0 = b.x - b.w / 2 - margin
  const x1 = b.x + b.w / 2 + margin
  const y0 = b.y - b.h / 2 - margin
  const y1 = b.y + b.h / 2 + margin
  let t0 = 0
  let t1 = 1
  const dx = c.x - a.x
  const dy = c.y - a.y
  const sides: Array<[number, number]> = [
    [-dx, a.x - x0],
    [dx, x1 - a.x],
    [-dy, a.y - y0],
    [dy, y1 - a.y],
  ]
  for (const [p, q] of sides) {
    if (p === 0) {
      if (q < 0) return 0
      continue
    }
    const r = q / p
    if (p < 0) t0 = Math.max(t0, r)
    else t1 = Math.min(t1, r)
    if (t0 >= t1) return 0
  }
  return (t1 - t0) * Math.hypot(dx, dy)
}

/** How far the segment a-b reaches into disc `d` (0 when it misses). */
export function segmentInDisc(a: Point, c: Point, d: Disc): number {
  const dx = c.x - a.x
  const dy = c.y - a.y
  const l2 = dx * dx + dy * dy || 1
  const t = Math.max(0, Math.min(1, ((d.x - a.x) * dx + (d.y - a.y) * dy) / l2))
  return Math.max(0, d.r - Math.hypot(a.x + dx * t - d.x, a.y + dy * t - d.y))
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
