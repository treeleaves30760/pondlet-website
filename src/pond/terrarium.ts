/**
 * The graduation picture's geometry, apart from its drawing (Terrarium.vue), so the tests can
 * hold it: an oblique view of a glass case (width across, depth up and to the right, height up),
 * the team's pond on its floor in the same projection, one timeline in seconds, and the labels.
 *
 *   0.0-1.0  the team in its open case;
 *   1.0-3.6  each agent CLI leaves: its coloured skin lifts off and fades, an outline stays;
 *   3.6-5.2  the lid comes down, tilted on its back edge, and settles shut;
 *   5.2-6.8  what carries over is named on the things: roles on the outlines, channels on the
 *            pads, the wire between two outlines, the limits on the plinth.
 *
 * `min` is the smallest label size, in picture units, that is still 11 CSS pixels where the
 * picture is drawn (0 before it is measured): a label set smaller than that is enlarged to it.
 * The view box is computed from everything the picture ever draws at that `min` (`extent`),
 * with the lid at its highest: nothing is drawn outside it, at any moment.
 */
import { formation, type Formation } from './formation'
import { koiShape, type KoiShape, type Point } from './geometry'
import { smooth } from './path'
import { restingFish, spineOf } from './sim'
import type { Team } from '@/content/teamfile'

/* The projection. Plan coordinates: x 0..1000 across, y 0..640 from back (0) to front (640). */
export const O = { x: 150, y: 640 }
export const SX = 0.74
export const KX = 0.3
export const KY = 0.3
/** The case's height. */
export const ROOM = 300
/** The floor, in plan coordinates. */
export const X0 = -30
export const X1 = 1030
export const Y0 = -20
export const Y1 = 660
/** The lid's height above the case and its tilt (degrees) while it is open. */
export const LID_OPEN = { lift: 130, tilt: 9 }
/** How far a skin rises as it leaves (screen units), and its sideways drift. */
const RISE = 250
export const END = 7

/** A plan point at height h, on the screen. */
export function at(x: number, y: number, h = 0): Point {
  const d = 640 - y
  return { x: O.x + x * SX + d * KX, y: O.y - d * KY - h }
}
/** The same mapping as an SVG matrix, for drawing on the floor in plan coordinates. */
export const FLOOR = `matrix(${SX} 0 ${-KX} ${KY} ${O.x + 640 * KX} ${O.y - 640 * KY})`

export const corners = { fl: at(X0, Y1), fr: at(X1, Y1), bl: at(X0, Y0), br: at(X1, Y0) }
export const up = (p: Point, h: number): Point => ({ x: p.x, y: p.y - h })

/* ---------- The timeline ---------- */

/** 0..1: how far fish `i`'s skin has left. */
export const liftAt = (i: number, time: number) => smooth((time - 1 - i * 0.55) / 1.5)
/** A skin's offset and opacity: it rises and is gone (opacity 0) before it reaches the lid's height. */
export function skinAt(i: number, time: number) {
  const l = liftAt(i, time)
  return { dx: l * (40 - i * 30), dy: -l * RISE, opacity: Math.max(0, 1 - l * 1.25) }
}
/** The lid's lift above the case and its tilt about the back edge, eased into one motion. */
export function lidPoseAt(time: number) {
  const u = (time - 3.6) / 1.6
  if (u <= 0) return { ...LID_OPEN }
  if (u >= 1) return { lift: 0, tilt: 0 }
  const e = smooth(u)
  const settle = u > 0.85 ? Math.sin(((u - 0.85) / 0.15) * Math.PI) * 3 : 0
  return { lift: LID_OPEN.lift * (1 - e) + settle, tilt: LID_OPEN.tilt * (1 - smooth(u * 1.15)) }
}
/** The lid's four corners on the screen. */
export function lidAt(time: number) {
  const pose = lidPoseAt(time)
  const a = (pose.tilt * Math.PI) / 180
  const depth = Y1 - Y0
  const h0 = ROOM + pose.lift
  const fy = Y0 + depth * Math.cos(a)
  const fh = h0 + depth * Math.sin(a)
  return { bl: at(X0, Y0, h0), br: at(X1, Y0, h0), fl: at(X0, fy, fh), fr: at(X1, fy, fh) }
}
/** 0..1: how far label group `i` (0 roles, 1 channels, 2 wire, 3 limits) has appeared. */
export const namedAt = (i: number, time: number) => smooth((time - 5.2 - i * 0.35) / 0.6)

/* ---------- The team on the floor ---------- */

export interface FloorFish {
  name: string
  index: number
  shape: KoiShape
  spine: Point[]
  width: number
  /** The middle of the body, in plan coordinates. */
  centre: Point
}

export function floorTeam(team: Team): { plan: Formation; fish: FloorFish[] } {
  const plan = formation(team, 11)
  const fish = plan.fish.map((f, index) => {
    const rest = restingFish(f, 'idle', plan.bank)
    const spine = spineOf(rest)
    return { name: f.name, index, shape: koiShape(spine, f.width, rest.phase, f.patches), spine, width: f.width, centre: rest.segs[4] ?? rest.segs[0] ?? { x: 0, y: 0 } }
  })
  return { plan, fish }
}

/** The wire between two outlines: a curve on the floor, and where its word goes on the screen. */
export function wireOf(plan: Formation, fish: FloorFish[]) {
  const w = plan.wires[0]
  if (!w) return null
  const a = fish.find((x) => x.name === w.from)
  const b = fish.find((x) => x.name === w.to)
  if (!a || !b) return null
  const m = { x: (a.centre.x + b.centre.x) / 2, y: (a.centre.y + b.centre.y) / 2 + 60 }
  const p = (q: Point) => `${q.x.toFixed(1)} ${q.y.toFixed(1)}`
  // Points along the curve (plan coordinates), between the two bodies, for keeping labels off it.
  const samples: Point[] = []
  for (let t = 0.12; t <= 0.88 + 1e-9; t += 0.04) {
    const u = 1 - t
    samples.push({ x: u * u * a.centre.x + 2 * u * t * m.x + t * t * b.centre.x, y: u * u * a.centre.y + 2 * u * t * m.y + t * t * b.centre.y })
  }
  return { d: `M${p(a.centre)}Q${p(m)} ${p(b.centre)}`, mid: at(m.x, (a.centre.y + b.centre.y) / 2 + 30), samples }
}

/* ---------- Labels ---------- */

/** Label sizes in picture units where there is room. Recursive with MONO 1: a character is 0.6 em. */
export const SIZE = { name: 24, pad: 21, wire: 21, limits: 18 }
/** The smallest label, in CSS pixels, at any width. */
export const MIN_PX = 11

/** The smallest label size, in picture units, when one unit is `pxPerUnit` CSS pixels (rounded up to half a unit). */
export function minLabelSize(pxPerUnit: number): number {
  return Math.ceil((MIN_PX / Math.max(pxPerUnit, 0.05)) * 2) / 2
}
/** A label's size: its own, or the smallest that is still 11 pixels, whichever is larger. */
export const sizeOf = (kind: keyof typeof SIZE, min: number) => Math.max(SIZE[kind], min)

export interface Label {
  kind: 'name' | 'pad' | 'wire' | 'limits'
  text: string
  /** Lines (the limits may be set on two). */
  lines: string[]
  /** Centre of the label on the screen. */
  x: number
  y: number
  /** Its box. */
  w: number
  h: number
  /** Font size in picture units. */
  size: number
  /** What it names (a role's outline, a pad), when the label had to stand off from it: a leader is drawn. */
  leader?: Point
}

// U+200B (a break opportunity in the Chinese copy) has no width; a Han character is an em.
const textWidth = (s: string, size: number) => [...s].reduce((w, c) => w + (c === '\u200b' ? 0 : (c.codePointAt(0) ?? 0) > 0x2e80 ? size : 0.6 * size), 0)

/** Where the plinth's text goes and how tall the plinth is, for a given smallest label size. */
export function plinthFor(limits: string, min: number) {
  const size = sizeOf('limits', min)
  const front = corners.fr.x - corners.fl.x
  // One line while it fits the plinth's face with a margin; otherwise two, broken at the colon.
  const lines = textWidth(limits, size) <= front * 0.9 ? [limits] : splitLimits(limits)
  const lineGap = size * 1.25
  const height = Math.max(26, lines.length * lineGap + size * 0.2)
  return { lines, size, height, lineGap }
}
function splitLimits(limits: string): string[] {
  const colon = limits.indexOf(': ')
  return colon > 0 ? [limits.slice(0, colon + 1), limits.slice(colon + 2)] : [limits]
}

/** The case's outline on the screen (floor, back wall and left wall seen as one shape). */
export const SILHOUETTE: Point[] = [corners.fl, corners.fr, corners.br, up(corners.br, ROOM), up(corners.bl, ROOM), up(corners.fl, ROOM)]
/**
 * The case's front glass on the screen. A label lies inside it: never over the right-hand wall,
 * where it would cross the glass's front edge and read as stuck out of the case.
 */
export const FRONT: Point[] = [corners.fl, corners.fr, up(corners.fr, ROOM), up(corners.fl, ROOM)]

function insidePolygon(p: Point, poly: Point[]): boolean {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const a = poly[i] as Point
    const b = poly[j] as Point
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside
  }
  return inside
}

/** Whether a label's box lies inside the case's front glass, `margin` units clear of its edges. */
export function insideCase(l: Pick<Label, 'x' | 'y' | 'w' | 'h'>, margin = 6): boolean {
  const x0 = l.x - l.w / 2 - margin
  const x1 = l.x + l.w / 2 + margin
  const y0 = l.y - l.h / 2 - margin
  const y1 = l.y + l.h / 2 + margin
  return [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x0, y: y1 },
    { x: x1, y: y1 },
  ].every((p) => insidePolygon(p, FRONT))
}

/** How much two label boxes overlap, `gap` included (0 when they are apart). */
export function overlap(a: Pick<Label, 'x' | 'y' | 'w' | 'h'>, b: Pick<Label, 'x' | 'y' | 'w' | 'h'>, gap = 0): number {
  const ox = (a.w + b.w) / 2 + gap - Math.abs(a.x - b.x)
  const oy = (a.h + b.h) / 2 + gap - Math.abs(a.y - b.y)
  return ox > 0 && oy > 0 ? ox * oy : 0
}

type Shape = Pick<Label, 'x' | 'y' | 'w' | 'h'>

/** A disc on the floor (plan coordinates), boxed on the screen. */
function boxOf(cx: number, cy: number, r: number): Shape {
  const pts = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => at(cx + Math.cos((i * Math.PI) / 4) * r, cy + Math.sin((i * Math.PI) / 4) * r))
  const xs = pts.map((p) => p.x)
  const ys = pts.map((p) => p.y)
  const x0 = Math.min(...xs)
  const y0 = Math.min(...ys)
  return { x: (x0 + Math.max(...xs)) / 2, y: (y0 + Math.max(...ys)) / 2, w: Math.max(...xs) - x0, h: Math.max(...ys) - y0 }
}

/** The things drawn on the floor, each with what it is: a role's outline, a pad, the wire's line. */
export function ownedShapes(plan: Formation, fish: FloorFish[]): Array<Shape & { owner: string }> {
  const out: Array<Shape & { owner: string }> = []
  for (const f of fish) {
    const n = f.spine.length - 1
    f.spine.forEach((p, i) => {
      const s = i / Math.max(n, 1)
      // The outline: the body, wider where the pectoral fins reach; the tail past the last point.
      out.push({ ...boxOf(p.x, p.y, f.width * (s > 0.1 && s < 0.45 ? 2.2 : 1.1)), owner: f.name })
    })
    const a = f.spine[n] as Point
    const b = f.spine[n - 1] ?? a
    const len = Math.hypot(a.x - b.x, a.y - b.y) || 1
    out.push({ ...boxOf(a.x + ((a.x - b.x) / len) * f.width * 1.6, a.y + ((a.y - b.y) / len) * f.width * 1.6, f.width * 1.4), owner: f.name })
  }
  for (const pad of plan.pads) out.push({ ...boxOf(pad.x, pad.y, pad.r), owner: `#${pad.channel}` })
  const wire = wireOf(plan, fish)
  if (wire) for (const p of wire.samples) out.push({ ...boxOf(p.x, p.y, 6), owner: 'wire' })
  return out
}

/**
 * The boxes on the screen that the outlines, the pads and the wire's line cover. Labels keep
 * clear of all of them, the outline or pad a label names included, so the label never hides
 * what it names.
 */
export function floorShapes(plan: Formation, fish: FloorFish[]): Shape[] {
  return ownedShapes(plan, fish).map(({ x, y, w, h }) => ({ x, y, w, h }))
}

/** A leader drawn from a label to what it names: from the point of the label's box nearest `to`. */
export function leaderOf(l: Pick<Label, 'x' | 'y' | 'w' | 'h'>, to: Point): { from: Point; to: Point } {
  return { from: { x: Math.max(l.x - l.w / 2, Math.min(l.x + l.w / 2, to.x)), y: Math.max(l.y - l.h / 2, Math.min(l.y + l.h / 2, to.y)) }, to }
}
/** Points along a leader, its last `keep` part (where it reaches its thing) left out. */
export function leaderSamples(l: Pick<Label, 'x' | 'y' | 'w' | 'h'>, to: Point, keep = 0.12): Point[] {
  const { from } = leaderOf(l, to)
  const pts: Point[] = []
  for (let t = 0; t <= 1 - keep; t += 0.04) pts.push({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t })
  return pts
}

const inBox = (p: Point, b: Shape, pad = 0) => Math.abs(p.x - b.x) <= b.w / 2 + pad && Math.abs(p.y - b.y) <= b.h / 2 + pad

/** The clear space, in picture units at the labels' own size, kept between two labels and between a label and a thing. */
export const LABEL_GAP = 12
export const THING_GAP = 4

/**
 * Every label of the finished picture, placed by rule: the limits on the plinth; then the wire's
 * word, each role's name and each channel's name, each at the nearest place to its thing (its
 * preferred places first, then a grid around it) that lies inside the case, on the floor, clear
 * of every label placed before it by LABEL_GAP and of every outline, pad and the wire's line by
 * THING_GAP. A label that has to stand off from its thing gets a leader, and a leader may not
 * cross another label or thing either. If no place is clear, the one that touches least.
 */
export function labelsFor(plan: Formation, fish: FloorFish[], words: { wire: string }, limits: string, min: number): Label[] {
  const pl = plinthFor(limits, min)
  const limitsLabel: Label = {
      kind: 'limits',
      text: limits,
      lines: pl.lines,
      x: (corners.fl.x + corners.fr.x) / 2,
      y: corners.fl.y + pl.height / 2,
      w: Math.max(...pl.lines.map((l) => textWidth(l, pl.size))),
      h: pl.lines.length * pl.lineGap,
      size: pl.size,
  }
  const scale = sizeOf('name', min) / SIZE.name
  // `min` is 11 CSS px in picture units: the gaps are never under 5 and 2.5 px on the screen.
  const px = min / MIN_PX
  const gap = Math.max(LABEL_GAP * scale, 5 * px)
  const thingGap = Math.max(THING_GAP * scale, 2.5 * px)
  const shapes = ownedShapes(plan, fish)
  // The glass's front edges are lines a label must not sit on either.
  const t = sizeOf('name', min) * 0.3
  const edges = [
    { x: (corners.fl.x + corners.fr.x) / 2, y: corners.fl.y - ROOM, w: corners.fr.x - corners.fl.x, h: t },
    { x: corners.fl.x, y: corners.fl.y - ROOM / 2, w: t, h: ROOM },
    { x: corners.fr.x, y: corners.fr.y - ROOM / 2, w: t, h: ROOM },
  ]
  // A grid of places around a thing, for when its preferred ones are taken.
  const grid: Array<[number, number]> = []
  for (let dy = -150; dy <= 150; dy += 6) for (let dx = -330; dx <= 330; dx += 10) grid.push([dx, dy])

  interface Item {
    base: Omit<Label, 'x' | 'y'>
    anchor: Point
    owner: string
    offsets: Array<[number, number]>
  }
  const items: Item[] = []

  /** The best place for one item, given the labels already placed; and how much it touches there. */
  const place = (it: Item, placed: Label[]): { label: Label | null; touch: number } => {
    const { base, anchor, owner, offsets } = it
    let best: Label | null = null
    let bestCost = Infinity
    let bestTouch = Infinity
    for (const [i, [dx, dy]] of [...offsets, ...grid].entries()) {
      const l: Label = { ...base, x: anchor.x + dx, y: anchor.y + dy }
      if (!insideCase(l)) continue
      // A label belongs on the floor with its thing: one that would float up in the case's air
      // (wholly above the floor's back edge) costs as much as a large overlap.
      const air = Math.max(0, corners.bl.y - (l.y + l.h / 2))
      let touch = placed.reduce((n, o) => n + overlap(l, o, gap), 0) + shapes.reduce((n, o) => n + overlap(l, o, thingGap), 0) + edges.reduce((n, o) => n + overlap(l, o, 2), 0)
      const far = base.kind !== 'wire' && Math.hypot(dx, dy) > base.h * 2.2
      if (far) {
        // The leader: it may pass over its own thing, nothing else.
        for (const p of leaderSamples(l, anchor)) {
          if (placed.some((o) => inBox(p, o, 2)) || shapes.some((s) => s.owner !== owner && inBox(p, s))) touch += 400
        }
      }
      // Near its thing: among clear places, the closest, and a preferred place before the grid.
      const cost = touch * 1e5 + air * 60 + Math.hypot(dx, dy) * 30 + (far ? 2000 : 0) + (i < offsets.length ? 0 : 200)
      if (cost < bestCost) {
        best = l
        bestCost = cost
        bestTouch = touch
      }
    }
    if (best && best.kind !== 'wire' && Math.hypot(best.x - anchor.x, best.y - anchor.y) > best.h * 2.2) best.leader = anchor
    return { label: best, touch: bestTouch }
  }

  /** All the items in one order: each takes its best place in turn. */
  const placeAll = (order: Item[]) => {
    const placed: Label[] = [limitsLabel]
    const touching = new Set<Item>()
    let cost = 0
    for (const it of order) {
      const { label, touch } = place(it, placed)
      if (!label) continue
      if (touch > 0) touching.add(it)
      cost += touch * 1e5 + Math.hypot(label.x - it.anchor.x, label.y - it.anchor.y)
      placed.push(label)
    }
    return { placed, touching, cost }
  }

  const wire = wireOf(plan, fish)
  if (wire) {
    const size = sizeOf('wire', min)
    const k = size / SIZE.wire
    const h = size * 1.1
    const base = { kind: 'wire' as const, text: words.wire, lines: [words.wire], w: textWidth(words.wire, size) + 6 * k, h, size }
    items.push({ base, anchor: wire.mid, owner: 'wire', offsets: [[0, 14 * k + h / 2], [0, -14 * k - h / 2]] })
  }
  for (const f of fish) {
    const size = sizeOf('name', min)
    const k = size / SIZE.name
    // The pill's padding shrinks when the labels are set large (a narrow screen).
    const w = textWidth(f.name, size) + (min > SIZE.name ? 14 : 36) * k
    const h = 30 * k
    const side = w / 2 + 30 * k
    const base = { kind: 'name' as const, text: f.name, lines: [f.name], w, h, size }
    items.push({ base, anchor: at(f.centre.x, f.centre.y), owner: f.name, offsets: [[0, 30 * k], [0, -30 * k], [side, 0], [-side, 0], [0, 30 * k + h], [0, -30 * k - h]] })
  }
  for (const pad of plan.pads) {
    const size = sizeOf('pad', min)
    const k = size / SIZE.pad
    const text = `#${pad.channel}`
    // Room for a pill round it, should it have to stand off from its pad.
    const w = textWidth(text, size) + size * 0.8
    const h = size * 1.1
    const above = -16 * k - size * 0.35
    const base = { kind: 'pad' as const, text, lines: [text], w, h, size }
    items.push({ base, anchor: at(pad.x, pad.y), owner: text, offsets: [[0, above], [0, above - h * 0.6], [0, 24 * k + h / 2], [w / 2 + 28, 0], [-w / 2 - 28, 0]] })
  }

  // The wire, the names, the pads, in that order; while a label still touches something, it is
  // placed earlier and all are placed again, and the best of the tries is kept.
  let order = items
  let best = placeAll(order)
  for (let round = 0; round < 8 && best.touching.size > 0; round += 1) {
    const last = placeAll(order)
    if (last.cost < best.cost) best = last
    if (last.touching.size === 0) break
    order = [...order.filter((it) => last.touching.has(it)), ...order.filter((it) => !last.touching.has(it))]
  }
  // The wire, the names, the pads; the limits stay last, as the drawing lays them.
  const placed = best.placed
  return [...placed.slice(1), placed[0] as Label]
}

/* ---------- Extent and view box ---------- */

export interface Box {
  x: number
  y: number
  w: number
  h: number
}

/** The shadow under the plinth. */
export function shadowFor(min: number, limits: string) {
  const pl = plinthFor(limits, min)
  return { cx: (corners.fl.x + corners.br.x) / 2, cy: corners.fl.y + pl.height + 4, rx: 470, ry: 26 }
}

/** Points that bound a skin drawn on the floor: the spine, widened by the fins and the tail. */
function skinBounds(f: FloorFish): Point[] {
  const r = f.width * 2.4
  const pts: Point[] = []
  for (const p of f.spine) for (const [dx, dy] of [[r, 0], [-r, 0], [0, r], [0, -r]] as const) pts.push(at(p.x + dx, p.y + dy))
  return pts
}

/**
 * The smallest box holding everything the picture draws at any moment of its timeline (the
 * lid while open is the highest thing; a skin counts while it can still be seen), with the
 * strokes' half-widths, at the smallest label size `min`.
 */
export function extent(fish: FloorFish[], labels: Label[], min: number, limits: string, step = 0.02): Box {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  const add = (p: Point, pad = 0) => {
    x0 = Math.min(x0, p.x - pad)
    y0 = Math.min(y0, p.y - pad)
    x1 = Math.max(x1, p.x + pad)
    y1 = Math.max(y1, p.y + pad)
  }
  const pl = plinthFor(limits, min)
  const c = corners
  // The case, its walls (edges 3 wide) and the plinth.
  for (const p of [c.fl, c.fr, c.bl, c.br]) {
    add(p, 2)
    add(up(p, ROOM), 2)
  }
  add({ x: c.fl.x, y: c.fl.y + pl.height })
  add({ x: c.br.x, y: c.br.y + pl.height })
  add({ x: c.fr.x, y: c.fr.y + pl.height })
  const sh = shadowFor(min, limits)
  add({ x: sh.cx - sh.rx, y: sh.cy - sh.ry })
  add({ x: sh.cx + sh.rx, y: sh.cy + sh.ry })
  for (let t = 0; t <= END + 1e-9; t += step) {
    const lid = lidAt(t)
    // The lid's outline is 4 wide; its front edge hangs 12 below.
    for (const p of [lid.bl, lid.br, lid.fl, lid.fr]) add(p, 2)
    add({ x: lid.fl.x, y: lid.fl.y + 12 })
    add({ x: lid.fr.x, y: lid.fr.y + 12 })
    for (const f of fish) {
      const s = skinAt(f.index, t)
      if (s.opacity <= 0) continue
      // The skin's shadow is drawn 9, 13 further while it rests.
      for (const p of skinBounds(f)) add({ x: p.x + s.dx, y: p.y + s.dy }, s.dy === 0 ? 14 : 0)
    }
  }
  for (const l of labels) {
    add({ x: l.x - l.w / 2, y: l.y - l.h / 2 })
    add({ x: l.x + l.w / 2, y: l.y + l.h / 2 })
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
}

/** The view box: the extent with a margin of 6 units. */
export function viewBoxFor(box: Box): Box {
  const m = 6
  return { x: Math.floor(box.x - m), y: Math.floor(box.y - m), w: Math.ceil(box.w + 2 * m), h: Math.ceil(box.h + 2 * m) }
}
