/**
 * The school as one moment after another, apart from its drawing (Pond.vue), so the tests run
 * the very code the page runs: the still pose, each frame's swimming, and every tag's place.
 *
 * The choreography (round 13): nothing lies on anything, in any frame, at any size.
 * - Each fish, its tag and the tag's leader are one unit, and every unit keeps its own water:
 *   no fish lies across another, no tag lands on another fish or tag, no leader crosses another
 *   tag. Fish keep below the chain of pad labels (the rim is land to them) and out of the panels.
 * - A working fish swims laps of a figure of eight as a path (it follows the curve, never
 *   overshoots), in a lane fitted to the open water of the picture; an idle or done fish drifts
 *   by its place and swims back to it when it has been elsewhere; a blocked one comes to the bank.
 * - Right of way: blocked, then working, then the rest. A fish steers round what is ahead of it
 *   (the nearest clear heading, keeping to the side it chose); it gives way to one with more right
 *   of way by drifting aside; with no way clear it waits.
 * - A tag keeps to its fish's safe side (ahead of the body's front, where the body cannot bend
 *   round to it), drifts to room when something closes on it, and glides at a bounded speed.
 * - The last word: whatever still breaks the rule after the frame is put right by the smallest
 *   change that keeps it (a tag moved against its fish, a fish slid a few units).
 */
import { HEIGHT, WIDTH, type Formation } from './formation'
import type { Point } from './geometry'
import { bodyLength, lapRadii, leafSpot, loopPoint, restingFish, spineOf, step, type AgentState, type Fish, type Lane } from './sim'
import { bandOf, depthBoxBox, depthDiscBox, depthDiscDisc, depthOutOf, fishDiscs, leaderFrom, leaderOf, MAX_BAND, lineDiscs, padZones, placeTags, pushBoxBox, pushBoxIn, pushDiscBox, pushDiscDisc, rememberPlace, segmentInBox, shiftRemembered, youBox, type Box, type Disc, type TagMemory, type TagInput, type TagPlace } from './tags'

export interface Stage {
  plan: Formation
  /** Picture units per tag unit (tags and labels grow when the picture is drawn small). */
  k: number
  /** The part of the plane the picture shows. */
  view: Box
  /** Each tag's size in picture units, by name (fish, and the stone if there is one). */
  tagSize: (name: string) => { w: number; h: number }
  /** Boxes over the water that tags keep clear of ("you", panels laid over the picture). */
  keepOut: ReadonlyArray<Box>
  /** What is drawn over the water, line by line (centred boxes): pad labels are placed clear of it. */
  ink: ReadonlyArray<Box>
  /**
   * Where tags may be (x, y the top-left corner): the picture, or on the hero the part of it that
   * is the visible first screen, less a margin.
   */
  frame: Box
}

/**
 * What part of the plane a picture of `box` CSS pixels shows. In open water (`full`) it follows
 * the box's shape: on a wide box the school sits towards `anchor` (0..1 across), clear of the
 * words on the left; on a narrow one it closes in on the school, the shore at the bottom.
 */
export function viewOf(box: { w: number; h: number }, full: boolean, anchor: number): Box {
  if (!full) return { x: 0, y: 0, w: WIDTH, h: HEIGHT }
  const { w, h } = box
  const aspect = w / Math.max(h, 1)
  if (w >= 1000) {
    let vh = HEIGHT * 1.26
    let vw = vh * aspect
    if (vw < WIDTH * 1.04) {
      vw = WIDTH * 1.04
      vh = vw / aspect
    }
    // On very wide screens the words sit in a centred column that reaches further right.
    const a = anchor + (w >= 1800 ? 0.04 : 0)
    return { x: WIDTH / 2 - a * vw, y: -(vh - HEIGHT) * 0.3, w: vw, h: vh }
  }
  let vh = HEIGHT
  let vw = vh * aspect
  if (vw < 820) {
    vw = 820
    vh = vw / aspect
  }
  return { x: WIDTH / 2 - vw / 2, y: Math.max(40, HEIGHT + 90 - vh), w: vw, h: vh }
}

/**
 * Tags and labels grow when the pond is drawn small, so no label is ever under 12.5 CSS pixels:
 * the smallest label is set at 15 units, and one unit is `box / view` pixels.
 */
export function scaleOf(box: { w: number; h: number }, view: Box): number {
  const perUnit = Math.min(box.w / view.w, box.h / view.h)
  return Math.round(Math.min(4, Math.max(1, 12.5 / (15 * Math.max(perUnit, 0.05)))) * 20) / 20
}

/** A tag's width in tag units: Recursive Mono at 15 units, 9 a cell, a CJK character 1.75 cells; the state mark takes 14. */
export function tagWidthOf(name: string, extra: string, withMark: boolean): number {
  const cells = [...name, ...(extra ? [' ', ...extra] : [])].reduce((n, c) => n + ((c.codePointAt(0) ?? 0) > 0x2e80 ? 1.75 : 1), 0)
  return cells * 9 + (withMark ? 44 : 26)
}

/** A box in CSS pixels over a picture of `box` showing `view`, in picture units (null when it misses). */
export function toPlane(r: Box, box: { w: number; h: number }, view: Box, full: boolean): Box | null {
  const scale = full ? Math.max(box.w / view.w, box.h / view.h) : Math.min(box.w / view.w, box.h / view.h)
  if (!(scale > 0)) return null
  if (r.x > box.w || r.y > box.h || r.x + r.w < 0 || r.y + r.h < 0) return null
  const ox = (box.w - view.w * scale) / 2
  const oy = (box.h - view.h * scale) / 2
  return { x: view.x + (r.x + r.w / 2 - ox) / scale, y: view.y + (r.y + r.h / 2 - oy) / scale, w: r.w / scale, h: r.h / scale }
}

export interface StageInput {
  plan: Formation
  /** The picture's size in CSS pixels. */
  box: { w: number; h: number }
  full: boolean
  anchor: number
  showStates: boolean
  showYou: boolean
  states: Record<string, AgentState>
  words: { you: string; states: Record<string, string> }
  /** Boxes over the picture, in CSS pixels from its top-left corner. */
  keepOut: ReadonlyArray<Box>
  /** What is drawn over the picture line by line (the hero's words and panel), in CSS pixels from its top-left corner. */
  ink?: ReadonlyArray<Box>
  /**
   * The part of the picture a visitor sees (the hero: the first screen, less a margin), in CSS
   * pixels from its top-left corner: tags stay inside it. Without it, the whole picture.
   */
  visible?: Box
}

/** The word after a tag's name: the state, while the tag is not drawn large (then it is the name alone). */
export function stateWordOf(input: StageInput, k: number, name: string): string {
  if (!input.showStates || k > 1.5) return ''
  const s = input.states[name] ?? 'idle'
  return input.words.states[s] ?? s
}

/** The part of the view a visitor sees (`visible`, CSS pixels), as a top-left box in picture units: the view where it is not given. */
function frameOf(visible: Box | undefined, box: { w: number; h: number }, view: Box, full: boolean): Box {
  // The whole picture seen (a narrow screen's pond): the view itself, not a copy that rounding moves.
  const whole = !visible || (visible.x <= 0.5 && visible.y <= 0.5 && visible.x + visible.w >= box.w - 0.5 && visible.y + visible.h >= box.h - 0.5)
  const c = visible && !whole && visible.w > 0 && visible.h > 0 ? toPlane(visible, box, view, full) : null
  if (!c) return view
  const x0 = Math.max(view.x, c.x - c.w / 2)
  const y0 = Math.max(view.y, c.y - c.h / 2)
  const x1 = Math.min(view.x + view.w, c.x + c.w / 2)
  const y1 = Math.min(view.y + view.h, c.y + c.h / 2)
  return x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : view
}

/** Everything the school needs to know about the picture it is drawn in (Pond.vue and the tests). */
export function makeStage(input: StageInput): Stage {
  const view = viewOf(input.box, input.full, input.anchor)
  const k = scaleOf(input.box, view)
  const plane = (rs: ReadonlyArray<Box>) => rs.map((r) => toPlane(r, input.box, view, input.full)).filter((b): b is Box => b !== null)
  const keepOut = plane(input.keepOut)
  if (input.showYou) keepOut.push(youBox(input.plan.you, k, input.words.you))
  const stone = input.plan.stone?.name
  return {
    plan: input.plan,
    k,
    view,
    keepOut,
    ink: plane(input.ink ?? []),
    frame: frameOf(input.visible, input.box, view, input.full),
    tagSize: (name: string) => ({ w: tagWidthOf(name, name === stone ? '' : stateWordOf(input, k, name), input.showStates) * k, h: 26 * k }),
  }
}

/* ---------- The choreography's one rule: every unit keeps its own water ---------- */

/** Water a fish keeps between itself and a pad, a pad's label or a panel. */
const CLEAR = 6
/** Water two fish keep between their envelopes (body, fins, tail lobes): they never lie across each other. */
const FISH_GAP = 3
/** Room a tag keeps (in tag units: times the scale) from what it must not touch, when pushed. */
const TAG_GAP = 2
/** Water narrower than this between two boxes is land to a fish (a lead is about 125 across, fins out, with its room). */
const NARROW = 130
/** How far inside the picture's edge a fish's head keeps. */
const HEAD_IN = 4

/** The discs a fish occupies, its leaf included when it is done. */
export function bodyOf(fish: Fish, state: AgentState): Disc[] {
  const discs = fishDiscs(spineOf(fish), fish.plan.width)
  if (state === 'done') {
    const at = leafSpot(fish)
    discs.push({ x: at.x, y: at.y, r: fish.plan.width * 1.25 })
  }
  return discs
}

function moveFish(fish: Fish, by: Point) {
  fish.x += by.x
  fish.y += by.y
  for (const s of fish.segs) {
    s.x += by.x
    s.y += by.y
  }
}

/** What stays where it is: pads, the stone, pad labels and the boxes over the water, the walls. */
interface Fixed {
  discs: Disc[]
  boxes: Box[]
  walls: Box[]
  view: Box
  /** Where tags may be (Stage.frame). */
  frame: Box
  k: number
}

/** Each stage's fixed things, worked out once (a stage stands for a picture and its states). */
const fixedCache = new WeakMap<Stage, Fixed>()
function fixedOf(stage: Stage): Fixed {
  let fx = fixedCache.get(stage)
  if (!fx) {
    fx = buildFixed(stage)
    fixedCache.set(stage, fx)
  }
  return fx
}

function buildFixed(stage: Stage): Fixed {
  const zones = padZones(stage.plan.pads, stage.k, stage.view, stage.ink)
  if (stage.plan.stone) zones.discs.push({ x: stage.plan.stone.x, y: stage.plan.stone.y, r: 46 })
  const v = stage.view
  const big = 1e5
  // A fish may reach past the edge by about half a lead's length, never swim off.
  const o = 120
  const walls = [
    { x: v.x - o - big / 2, y: v.y + v.h / 2, w: big, h: big },
    { x: v.x + v.w + o + big / 2, y: v.y + v.h / 2, w: big, h: big },
    // The top wall is the line through the pads (they lie along the upper rim): a fish that slipped above them could not get back down between them.
    { x: v.x + v.w / 2, y: Math.max(v.y - o, stage.plan.pads.length ? Math.min(...stage.plan.pads.map((p) => p.y)) : -Infinity) - big / 2, w: big, h: big },
    { x: v.x + v.w / 2, y: v.y + v.h + o + big / 2, w: big, h: big },
  ]
  // The rim of pads is land to a fish: above each pad's label, and between two neighbouring
  // labels above the higher of them. A fish swims below the chain of labels, never up into the
  // narrow water between pads, where it could be caught between a pad and a label.
  const labels = [...zones.boxes].sort((a, b) => a.x - b.x)
  const top = v.y - o - big
  labels.forEach((l, i) => {
    const bottom = l.y + l.h / 2
    walls.push({ x: l.x, y: (top + bottom) / 2, w: l.w, h: bottom - top })
    const next = labels[i + 1]
    if (!next) return
    const x0 = l.x + l.w / 2
    const x1 = next.x - next.w / 2
    const low = Math.min(bottom, next.y + next.h / 2)
    if (x1 > x0) walls.push({ x: (x0 + x1) / 2, y: (top + low) / 2, w: x1 - x0, h: low - top })
  })
  // Water narrower than a lead's breadth between two boxes (labels, panels, "you") is land too:
  // a fish wedged into such a gap, its tail through it, could not turn to come out.
  const boxes = [...zones.boxes, ...stage.keepOut]
  for (let i = 0; i < boxes.length; i += 1) {
    for (let j = i + 1; j < boxes.length; j += 1) {
      const a = boxes[i] as Box
      const b = boxes[j] as Box
      const y0 = Math.max(a.y - a.h / 2, b.y - b.h / 2)
      const y1 = Math.min(a.y + a.h / 2, b.y + b.h / 2)
      const [l, r] = a.x < b.x ? [a, b] : [b, a]
      const x0 = l.x + l.w / 2
      const x1 = r.x - r.w / 2
      if (y1 > y0 && x1 > x0 && x1 - x0 < NARROW) walls.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 })
      const x2 = Math.max(a.x - a.w / 2, b.x - b.w / 2)
      const x3 = Math.min(a.x + a.w / 2, b.x + b.w / 2)
      const [t, u] = a.y < b.y ? [a, b] : [b, a]
      const y2 = t.y + t.h / 2
      const y3 = u.y - u.h / 2
      if (x3 > x2 && y3 > y2 && y3 - y2 < NARROW) walls.push({ x: (x2 + x3) / 2, y: (y2 + y3) / 2, w: x3 - x2, h: y3 - y2 })
    }
  }
  return { discs: zones.discs, boxes, walls, view: v, frame: stage.frame, k: stage.k }
}

/**
 * A unit: a fish with its tag and the tag's leader (or the stone's tag alone). Units are kept
 * apart whole, so a fish never lies across another, a tag never lands on another fish or tag, and
 * a leader never crosses another tag: each unit keeps its own water.
 */
interface Unit {
  fish: Fish | null
  discs: Disc[]
  tag: Box | null
  line: Disc[]
  /** A fish that has settled at the bank is not moved by others; they give way. */
  pinned: boolean
  /** Its right of way (rank): of two that meet, the one with less gives way more. */
  rank: number
  /** How far the unit was moved this frame. */
  moved: Point
}

function unitsOf(fishes: Fish[], states: Record<string, AgentState>, items: TagInput[] | null, tags: TagPlace[] | null): Unit[] {
  const units: Unit[] = fishes.map((f, i) => {
    const state = states[f.plan.name] ?? 'idle'
    const t = tags?.[i]
    const it = items?.[i]
    return {
      fish: f,
      discs: bodyOf(f, state),
      tag: t && it ? { x: t.x, y: t.y, w: it.w, h: it.h } : null,
      line: t ? lineDiscs(t.from, t.to, 0.5, 6) : [],
      pinned: state === 'blocked' && f.speed < 1,
      rank: rank(state),
      moved: { x: 0, y: 0 },
    }
  })
  // The stone's tag (a team with a conductor): a unit with no fish, that does not move.
  if (items && tags) {
    for (let i = fishes.length; i < items.length; i += 1) {
      const t = tags[i]
      const it = items[i]
      if (t && it) units.push({ fish: null, discs: [], tag: { x: t.x, y: t.y, w: it.w, h: it.h }, line: lineDiscs(t.from, t.to, 0.5, 6), pinned: true, rank: 9, moved: { x: 0, y: 0 } })
    }
  }
  return units
}

function shiftUnit(u: Unit, by: Point) {
  if (!u.fish || (by.x === 0 && by.y === 0)) return
  moveFish(u.fish, by)
  for (const d of u.discs) {
    d.x += by.x
    d.y += by.y
  }
  for (const d of u.line) {
    d.x += by.x
    d.y += by.y
  }
  if (u.tag) {
    u.tag.x += by.x
    u.tag.y += by.y
  }
  u.moved.x += by.x
  u.moved.y += by.y
}

const neg = (p: Point | null): Point | null => (p ? { x: -p.x, y: -p.y } : null)

/** The box that holds a unit (its fish, leaf, tag and leader), centred. */
function boundsOf(u: Unit): Box {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const d of u.discs) {
    x0 = Math.min(x0, d.x - d.r)
    y0 = Math.min(y0, d.y - d.r)
    x1 = Math.max(x1, d.x + d.r)
    y1 = Math.max(y1, d.y + d.r)
  }
  for (const d of u.line) {
    x0 = Math.min(x0, d.x)
    y0 = Math.min(y0, d.y)
    x1 = Math.max(x1, d.x)
    y1 = Math.max(y1, d.y)
  }
  if (u.tag) {
    x0 = Math.min(x0, u.tag.x - u.tag.w / 2)
    y0 = Math.min(y0, u.tag.y - u.tag.h / 2)
    x1 = Math.max(x1, u.tag.x + u.tag.w / 2)
    y1 = Math.max(y1, u.tag.y + u.tag.h / 2)
  }
  if (!(x1 >= x0)) return { x: 0, y: 0, w: 0, h: 0 }
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 }
}

/** Whether two boxes come within `pad` of each other. */
const within = (a: Box, b: Box, pad: number) => Math.abs(a.x - b.x) <= (a.w + b.w) / 2 + pad && Math.abs(a.y - b.y) <= (a.h + b.h) / 2 + pad
const discBox = (d: Disc): Box => ({ x: d.x, y: d.y, w: d.r * 2, h: d.r * 2 })

/** The fixed things within `pad` of box `b` (the rest cannot touch what is in it). */
function localOf(fx: Fixed, b: Box, pad: number): Fixed {
  return {
    discs: fx.discs.filter((d) => within(b, discBox(d), pad)),
    boxes: fx.boxes.filter((o) => within(b, o, pad)),
    walls: fx.walls.filter((o) => within(b, o, pad)),
    view: fx.view,
    frame: fx.frame,
    k: fx.k,
  }
}

/** The deepest push of a set: the single move that clears the worst overlap. */
class Deepest {
  best: Point | null = null
  len = 0
  sum = 0
  take(p: Point | null) {
    if (!p) return
    const l = Math.hypot(p.x, p.y)
    this.sum += l
    if (l > this.len) {
      this.len = l
      this.best = p
    }
  }
}

/** The push that takes a unit out of what stays where it is. */
function fixedPush(u: Unit, fx: Fixed, by: Point = { x: 0, y: 0 }, parts: 'all' | 'fish' | 'tag' = 'all'): Deepest {
  const out = new Deepest()
  const fishToo = parts !== 'tag'
  const tagToo = parts !== 'fish'
  const at = (d: Disc) => (by.x || by.y ? { x: d.x + by.x, y: d.y + by.y, r: d.r } : d)
  for (const d0 of fishToo ? u.discs : []) {
    const d = at(d0)
    for (const z of fx.discs) out.take(pushDiscDisc(d, z, CLEAR))
    for (const b of fx.boxes) out.take(pushDiscBox(d, b, CLEAR))
    for (const w of fx.walls) out.take(pushDiscBox(d, w, 0))
  }
  // The head stays in the picture (the body may reach past its edge).
  if (u.fish && fishToo) {
    const head = u.fish.segs[0] as Point
    out.take(pushBoxIn({ x: head.x + by.x, y: head.y + by.y, w: 0, h: 0 }, fx.view, HEAD_IN))
  }
  if (u.tag && tagToo) {
    const g = TAG_GAP * fx.k
    const t = { ...u.tag, x: u.tag.x + by.x, y: u.tag.y + by.y }
    for (const z of fx.discs) out.take(neg(pushDiscBox(z, t, g)))
    for (const b of fx.boxes) out.take(pushBoxBox(t, b, g))
    out.take(pushBoxIn(t, fx.frame, g))
  }
  for (const d0 of tagToo ? u.line : []) {
    const d = at(d0)
    for (const b of fx.boxes) out.take(pushDiscBox(d, b, 0.5))
  }
  return out
}

/** The push that takes unit `a` out of unit `b` (`b` takes the opposite). */
function pairPush(a: Unit, b: Unit, k: number, by: Point = { x: 0, y: 0 }): Deepest {
  const out = new Deepest()
  const g = TAG_GAP * k
  const at = (d: Disc) => (by.x || by.y ? { x: d.x + by.x, y: d.y + by.y, r: d.r } : d)
  const aTag = a.tag ? { ...a.tag, x: a.tag.x + by.x, y: a.tag.y + by.y } : null
  for (const d0 of a.discs) {
    const d = at(d0)
    for (const e of b.discs) out.take(pushDiscDisc(d, e, FISH_GAP))
    if (b.tag) out.take(pushDiscBox(d, b.tag, g))
  }
  if (aTag) {
    for (const e of b.discs) out.take(neg(pushDiscBox(e, aTag, g)))
    if (b.tag) out.take(pushBoxBox(aTag, b.tag, g))
    for (const e of b.line) out.take(neg(pushDiscBox(e, aTag, 0.5)))
  }
  if (b.tag) for (const d0 of a.line) out.take(pushDiscBox(at(d0), b.tag, 0.5))
  return out
}

const NO_MOVE: Point = { x: 0, y: 0 }

/** fixedPush(u, fx, by).sum, without building the pushes. */
function fixedDepth(u: Unit, fx: Fixed, by: Point, limit = Infinity): number {
  let n = 0
  for (const d of u.discs) {
    const x = d.x + by.x
    const y = d.y + by.y
    for (const z of fx.discs) n += depthDiscDisc(x, y, d.r, z, CLEAR)
    for (const b of fx.boxes) n += depthDiscBox(x, y, d.r, b, CLEAR)
    for (const w of fx.walls) n += depthDiscBox(x, y, d.r, w, 0)
    if (n > limit) return n
  }
  if (u.fish) {
    const head = u.fish.segs[0] as Point
    n += depthOutOf(head.x + by.x, head.y + by.y, 0, 0, fx.view, HEAD_IN)
  }
  if (u.tag) {
    const g = TAG_GAP * fx.k
    const x = u.tag.x + by.x
    const y = u.tag.y + by.y
    const t = { x, y, w: u.tag.w, h: u.tag.h }
    for (const z of fx.discs) n += depthDiscBox(z.x, z.y, z.r, t, g)
    for (const b of fx.boxes) n += depthBoxBox(x, y, t.w, t.h, b, g)
    n += depthOutOf(x, y, t.w, t.h, fx.frame, g)
  }
  for (const d of u.line) for (const b of fx.boxes) n += depthDiscBox(d.x + by.x, d.y + by.y, d.r, b, 0.5)
  return n
}

/** pairPush(a, b, k, by).sum, without building the pushes. */
function pairDepth(a: Unit, b: Unit, k: number, by: Point, limit = Infinity): number {
  let n = 0
  const g = TAG_GAP * k
  for (const d of a.discs) {
    const x = d.x + by.x
    const y = d.y + by.y
    for (const e of b.discs) n += depthDiscDisc(x, y, d.r, e, FISH_GAP)
    if (b.tag) n += depthDiscBox(x, y, d.r, b.tag, g)
    if (n > limit) return n
  }
  if (a.tag) {
    const t = { x: a.tag.x + by.x, y: a.tag.y + by.y, w: a.tag.w, h: a.tag.h }
    for (const e of b.discs) n += depthDiscBox(e.x, e.y, e.r, t, g)
    if (b.tag) n += depthBoxBox(t.x, t.y, t.w, t.h, b.tag, g)
    for (const e of b.line) n += depthDiscBox(e.x, e.y, e.r, t, 0.5)
  }
  if (b.tag) for (const d of a.line) n += depthDiscBox(d.x + by.x, d.y + by.y, d.r, b.tag, 0.5)
  return n
}

function clip(p: Point, cap: number): Point {
  const l = Math.hypot(p.x, p.y)
  return l > cap ? { x: (p.x / l) * cap, y: (p.y / l) * cap } : p
}

/**
 * Moves units (whole: fish, tag and leader together) until none overlaps another or anything
 * fixed: the deepest overlap first, a pass at a time, at most `cap` a pass. A unit caught between
 * pushes that cancel takes the clearest place on rings around it within `reach`. Returns whether
 * anything still overlaps.
 */
function settle(units: Unit[], fx: Fixed, passes: number, cap: number, reach: number): boolean {
  const share = (a: Unit, b: Unit) => (!a.fish || a.pinned ? (b.fish && !b.pinned ? 0 : 0.5) : !b.fish || b.pinned ? 1 : a.rank > b.rank ? 0.25 : a.rank < b.rank ? 0.75 : 0.5)
  // Each unit is held to the fixed things near it only: as far as it can move in this call.
  const room = Math.min(passes * cap, 1000) + Math.min(reach, 400) + CLEAR + TAG_GAP * fx.k + 2
  const fixedNear = units.map((u) => localOf(fx, boundsOf(u), room))
  const gaps = FISH_GAP + TAG_GAP * fx.k + 2
  for (let pass = 0; pass < passes; pass += 1) {
    let any = false
    const bounds = units.map(boundsOf)
    for (let i = 0; i < units.length; i += 1) {
      for (let j = i + 1; j < units.length; j += 1) {
        const a = units[i] as Unit
        const b = units[j] as Unit
        if (!within(bounds[i] as Box, bounds[j] as Box, gaps) || pairDepth(a, b, fx.k, NO_MOVE, 0) === 0) continue
        const p = pairPush(a, b, fx.k).best
        if (!p) continue
        any = true
        const s = share(a, b)
        // Each moves a little past even, so the pair parts rather than touching for ever.
        shiftUnit(a, clip({ x: p.x * s * 1.02, y: p.y * s * 1.02 }, cap))
        shiftUnit(b, clip({ x: -p.x * (1 - s) * 1.02, y: -p.y * (1 - s) * 1.02 }, cap))
      }
    }
    for (const [i, u] of units.entries()) {
      if (!u.fish) continue
      const near = fixedNear[i] as Fixed
      if (fixedDepth(u, near, NO_MOVE, 0) === 0) continue
      // The fish's own water first; its tag's only once the fish is clear (the tag has slots to go to).
      const p = fixedPush(u, near, undefined, 'fish').best ?? fixedPush(u, near, undefined, 'tag').best
      if (!p) continue
      any = true
      shiftUnit(u, clip({ x: p.x * 1.02 + Math.sign(p.x) * 0.01, y: p.y * 1.02 + Math.sign(p.y) * 0.01 }, cap))
    }
    if (!any) return false
  }
  // Caught: the clearest place nearby, everything counted.
  let still = false
  for (const [i, u] of units.entries()) {
    if (!u.fish) continue
    const near = fixedNear[i] as Fixed
    const b = boundsOf(u)
    const close = units.filter((o) => o !== u && within(b, boundsOf(o), Math.min(reach, 400) + gaps))
    // Only compared with the best so far: a place is given up as soon as it is no better.
    const depth = (by: Point, limit = Infinity) => {
      let n = fixedDepth(u, near, by, limit)
      for (const o of close) {
        if (n >= limit) return n
        n += pairDepth(u, o, fx.k, by, limit - n)
      }
      return n
    }
    let bestDepth = depth({ x: 0, y: 0 })
    if (bestDepth === 0) continue
    let best = { x: 0, y: 0 }
    search: for (let r = 1; r <= Math.min(reach, 400); r *= 1.3) {
      for (let i = 0; i < 24; i += 1) {
        const a = (i / 24) * Math.PI * 2
        const by = { x: Math.cos(a) * r, y: Math.sin(a) * r }
        const d = depth(by, bestDepth)
        if (d < bestDepth) {
          bestDepth = d
          best = by
          if (d === 0) break search
        }
      }
    }
    shiftUnit(u, best)
    if (bestDepth > 0) still = true
  }
  return still
}

/* ---------- The last word: the rule itself, checked and kept ---------- */

/** The room the final check keeps, in picture units: a hair more than the rule's own tolerance. */
const RULE = 1
/** How far round its place in this frame the final check looks for a tag's way out (and round its last place, as far as it may move). */
const REPAIR_TAG = 30
/** The most a tag moves against its fish (its neck) in a frame, everything included, in glides (TAG_SPEED x dt). */
const STEP_GLIDES = 1.9
/** How far it may slide a fish in a frame; and, when nothing nearer keeps the rule, how far at most. */
const REPAIR_FISH = 3
const REPAIR_FISH_WIDE = 8

interface Scene {
  units: Unit[]
  items: TagInput[]
  tags: TagPlace[]
  fx: Fixed
  ob: ReturnType<typeof obstaclesOf>
}


/** What one unit is checked against: the fixed things and the tag obstacles near it. */
interface Near {
  fxDiscs: Disc[]
  fxBoxes: Box[]
  obDiscs: Disc[]
  obBoxes: Box[]
}

function nearOf(sc: Scene, i: number, pad: number): Near {
  const b = boundsOf(sc.units[i] as Unit)
  return {
    fxDiscs: sc.fx.discs.filter((d) => within(b, discBox(d), pad)),
    fxBoxes: sc.fx.boxes.filter((o) => within(b, o, pad)),
    obDiscs: sc.ob.discs.filter((d) => within(b, discBox(d), pad)),
    obBoxes: sc.ob.boxes.filter((o) => within(b, o, pad)),
  }
}

/**
 * How badly unit `i`'s fish breaks the rule if moved by `by` (0 when it keeps it): against the
 * pads, their labels, the panels, the picture's edge (its head), the other fish and their tags.
 */
function fishBreach(i: number, by: Point, sc: Scene, near: Near, limit = Infinity): number {
  const u = sc.units[i] as Unit
  let n = 0
  for (const d of u.discs) {
    const x = d.x + by.x
    const y = d.y + by.y
    for (const z of near.fxDiscs) n += depthDiscDisc(x, y, d.r, z, RULE - CLEAR)
    for (const b of near.fxBoxes) n += depthDiscBox(x, y, d.r, b, RULE)
    for (let j = 0; j < sc.units.length; j += 1) {
      if (j === i) continue
      const o = sc.units[j] as Unit
      for (const e of o.discs) n += depthDiscDisc(x, y, d.r, e, 0)
      const t = sc.tags[j]
      const ot = sc.items[j]
      if (t && ot) n += depthDiscBox(x, y, d.r, { x: t.x, y: t.y, w: ot.w, h: ot.h }, RULE)
    }
    if (n > limit) return n
  }
  if (u.fish) {
    const head = u.fish.segs[0] as Point
    n += depthOutOf(head.x + by.x, head.y + by.y, 0, 0, sc.fx.view, RULE)
  }
  return n
}

/**
 * How badly unit `i`'s tag breaks the rule if it sits at `at` with its fish moved by `by` (0 when
 * it keeps it): the tag against everything, its leader against the other tags, the labels and
 * the panels, and the other leaders against it.
 */
function tagBreach(i: number, by: Point, at: Point, sc: Scene, near: Near, limit = Infinity): number {
  const u = sc.units[i] as Unit
  const item = sc.items[i] as TagInput
  const box = { x: at.x, y: at.y, w: item.w, h: item.h }
  let n = depthOutOf(at.x, at.y, item.w, item.h, sc.ob.view, RULE)
  for (const d of u.discs) n += depthDiscBox(d.x + by.x, d.y + by.y, d.r, box, RULE)
  for (const d of near.obDiscs) n += depthDiscBox(d.x, d.y, d.r, box, RULE)
  for (const b of near.obBoxes) n += depthBoxBox(at.x, at.y, item.w, item.h, b, RULE)
  if (n > limit) return n
  const anchor = item.spine[3] ?? item.spine[0] ?? at
  const line = leaderFrom({ x: anchor.x + by.x, y: anchor.y + by.y }, item, at.x, at.y)
  for (const b of near.obBoxes) n += segmentInBox(line.from, line.to, b, RULE)
  for (let j = 0; j < sc.units.length; j += 1) {
    if (j === i) continue
    const o = sc.units[j] as Unit
    for (const e of o.discs) n += depthDiscBox(e.x, e.y, e.r, box, RULE)
    const t = sc.tags[j]
    const ot = sc.items[j]
    if (!t || !ot) continue
    const other = { x: t.x, y: t.y, w: ot.w, h: ot.h }
    n += depthBoxBox(at.x, at.y, item.w, item.h, other, RULE)
    n += segmentInBox(line.from, line.to, other, RULE)
    n += segmentInBox(t.from, t.to, box, RULE)
    if (n > limit) return n
  }
  return n
}
/** How badly unit `i` breaks the rule as it is (0 when it keeps it). */
function breachNow(i: number, sc: Scene, near: Near): number {
  const t = sc.tags[i]
  const zero = { x: 0, y: 0 }
  return fishBreach(i, zero, sc, near) + (t ? tagBreach(i, zero, t, sc, near) : 0)
}

const ring = (radii: number[], n: number): Point[] => [
  { x: 0, y: 0 },
  ...radii.flatMap((r) => Array.from({ length: n }, (_, i) => ({ x: Math.cos((i / n) * Math.PI * 2) * r, y: Math.sin((i / n) * Math.PI * 2) * r }))),
]
const TAG_MOVES = ring([2, 4, 7, 10, 14, 18, 22, 26, REPAIR_TAG], 24)
const FISH_MOVES = ring([1, 2, REPAIR_FISH], 12)
const FISH_MOVES_WIDE = ring([4.5, 6, REPAIR_FISH_WIDE], 16).slice(1)
/**
 * The most places the final check weighs in a frame, all units together: it keeps a frame's
 * work bounded (a unit caught deep in a corner is put right over a few frames, not in one).
 */
const REPAIR_BUDGET = Infinity

/**
 * Every unit that still breaks the rule after the frame's swimming and settling is put right by
 * the smallest change that keeps it: its tag moved against its fish (at most REPAIR_TAG round
 * where it is, or as far as it may move in the frame round where it was), its fish slid (at most
 * REPAIR_FISH, REPAIR_FISH_WIDE when nothing nearer will do), or both; failing that, the other
 * fish slid. Returns how many units it could not put right.
 */
function repair(sc: Scene, memory: Map<string, TagMemory> | null, gap: number, before: ReadonlyArray<Point | undefined> = [], glide = Infinity): number {
  const stepMax = STEP_GLIDES * glide
  const reach = ring([0.25, 0.5, 0.75, 0.9, 1].map((k) => Math.min(k * stepMax, 200)), 32)
  // Everything a unit's fish or tag could reach in this check: its tag's moves, round where it is and where it was.
  const pad = 2 * Math.min(stepMax, 200) + REPAIR_TAG + REPAIR_FISH_WIDE + RULE + 4
  let budget = REPAIR_BUDGET
  let left = 0
  const near = sc.units.map((_, i) => nearOf(sc, i, pad))
  sc.units.forEach((u, i) => {
    const t = sc.tags[i]
    const item = sc.items[i]
    const here = near[i] as Near
    if (!u.fish || !t || !item) return
    const now = breachNow(i, sc, here)
    if (now === 0) return
    let best: { by: Point; at: Point; cost: number; bad: number } = { by: { x: 0, y: 0 }, at: t, cost: 0, bad: now }
    const was = before[i]
    const neck = item.spine[1] ?? item.spine[0] ?? t
    const band = bandOf(item, gap)
    const around: Array<[Point, Point[]]> = was ? [[t, TAG_MOVES], [{ x: neck.x + was.x, y: neck.y + was.y }, reach]] : [[t, TAG_MOVES]]
    search: for (const moves of [FISH_MOVES, FISH_MOVES_WIDE]) {
      for (const by of moves) {
        const slide = 6 * Math.hypot(by.x, by.y)
        if (best.bad === 0 && slide >= best.cost) continue
        // The fish's part does not depend on where the tag goes: weighed once for this move.
        const fishBad = fishBreach(i, by, sc, here, best.bad)
        if (fishBad >= best.bad || (best.bad === 0 && fishBad > 0)) continue
        for (const [c, offs] of around) {
          for (const off of offs) {
            const cost = Math.hypot(c.x + off.x - t.x, c.y + off.y - t.y) + slide
            if (best.bad === 0 && cost >= best.cost) continue
            const at = { x: c.x + by.x + off.x, y: c.y + by.y + off.y }
            // Against its fish, a tag never moves further in a frame than STEP_GLIDES glides: it moves, it never jumps.
            if (was && Math.hypot(at.x - neck.x - by.x - was.x, at.y - neck.y - by.y - was.y) > stepMax) continue
            // And it never strays far from its fish.
            if (band({ x: at.x - by.x, y: at.y - by.y }) > MAX_BAND) continue
            if (budget <= 0) break search
            budget -= 1
            const bad = fishBad + tagBreach(i, by, at, sc, here, best.bad - fishBad)
            if (bad < best.bad || (bad === best.bad && cost < best.cost)) best = { by, at, cost, bad }
          }
        }
      }
      if (best.bad === 0) break
    }
    if (best.bad > 0) left += 1
    if (best.at === t) return
    shiftUnit(u, best.by)
    const spine = item.spine.map((p) => ({ x: p.x + best.by.x, y: p.y + best.by.y }))
    const moved = { ...item, spine }
    sc.items[i] = moved
    sc.tags[i] = { x: best.at.x, y: best.at.y, ...leaderOf(moved, best.at.x, best.at.y) }
    if (u.tag) {
      u.tag.x = best.at.x
      u.tag.y = best.at.y
    }
    if (memory) rememberPlace(memory, moved, gap, best.at.x, best.at.y)
  })
  if (left === 0) return 0
  // Caught between two: the other fish, its tag with it, slides aside instead (or as well).
  left = 0
  const zero = { x: 0, y: 0 }
  sc.units.forEach((u, i) => {
    const t = sc.tags[i]
    const here = near[i] as Near
    if (!u.fish || !t || breachNow(i, sc, here) === 0) return
    let best = { j: -1, by: zero, bad: Infinity, cost: 0 }
    sc.units.forEach((o, j) => {
      const there = near[j] as Near
      if (j === i || !o.fish || o.pinned || !sc.tags[j]) return
      const base = breachNow(i, sc, here) + breachNow(j, sc, there)
      if (base < best.bad) best = { j: -1, by: zero, bad: base, cost: 0 }
      for (const by of [...FISH_MOVES.slice(1), ...FISH_MOVES_WIDE]) {
        if (budget <= 0) return
        budget -= 2
        slide(sc, j, by)
        const bad = breachNow(i, sc, here) + breachNow(j, sc, there)
        slide(sc, j, { x: -by.x, y: -by.y })
        const cost = Math.hypot(by.x, by.y)
        if (bad < best.bad || (bad === best.bad && best.j >= 0 && cost < best.cost)) best = { j, by, bad, cost }
      }
    })
    if (best.j >= 0) {
      slide(sc, best.j, best.by)
      const it = sc.items[best.j] as TagInput
      const ot = sc.tags[best.j] as TagPlace
      if (memory) rememberPlace(memory, it, gap, ot.x, ot.y)
    }
    if (breachNow(i, sc, here) > 0) left += 1
  })
  return left
}

/** Slides unit `j` whole (fish, tag, leader) by `by`, in the scene too. */
function slide(sc: Scene, j: number, by: Point) {
  shiftUnit(sc.units[j] as Unit, by)
  const t = sc.tags[j]
  if (t) sc.tags[j] = { x: t.x + by.x, y: t.y + by.y, from: { x: t.from.x + by.x, y: t.from.y + by.y }, to: { x: t.to.x + by.x, y: t.to.y + by.y } }
  const it = sc.items[j]
  if (it) sc.items[j] = { ...it, spine: it.spine.map((p) => ({ x: p.x + by.x, y: p.y + by.y })) }
}

/** Everything a tag keeps clear of, apart from the fish and the other tags. */
export function obstaclesOf(stage: Stage, fishes: Fish[], states: Record<string, AgentState>) {
  const zones = padZones(stage.plan.pads, stage.k, stage.view, stage.ink)
  const discs: Disc[] = [...zones.discs]
  for (const f of fishes) {
    if ((states[f.plan.name] ?? 'idle') !== 'done') continue
    const at = leafSpot(f)
    discs.push({ x: at.x, y: at.y, r: f.plan.width * 1.25 })
  }
  if (stage.plan.stone) discs.push({ x: stage.plan.stone.x, y: stage.plan.stone.y, r: 46 })
  // Tags stay inside the part of the picture a visitor sees (on the hero, the first screen).
  return { discs, boxes: [...zones.boxes, ...stage.keepOut], view: stage.frame }
}

/** The tag inputs: one per fish, then the stone's. */
export function tagItems(stage: Stage, fishes: Fish[]): TagInput[] {
  const items: TagInput[] = fishes.map((f) => ({ name: f.plan.name, spine: spineOf(f), width: f.plan.width, heading: f.heading, ...stage.tagSize(f.plan.name) }))
  const stone = stage.plan.stone
  if (stone) items.push({ name: stone.name, spine: [{ x: stone.x, y: stone.y }], width: 40, ...stage.tagSize(stone.name) })
  return items
}

const stillTagsOf = (stage: Stage, fishes: Fish[], states: Record<string, AgentState>) => placeTags(tagItems(stage, fishes), obstaclesOf(stage, fishes, states), 14 * stage.k, new Map())

/**
 * The pose shown before (or without) the animation: each fish at rest, and the whole picture
 * (fish, tags, leaders) settled so that nothing overlaps: the fish first, then with their tags,
 * until the tags placed afresh on the settled fish need no more room.
 */
export function stillPose(stage: Stage, states: Record<string, AgentState>): Fish[] {
  const fishes = stage.plan.fish.map((f) => restingFish(f, states[f.name] ?? 'idle', stage.plan.bank))
  const fx = fixedOf(stage)
  chooseLeafSides(fishes, states, fx)
  settle(unitsOf(fishes, states, null, null), fx, 80, 400, 400)
  for (let round = 0; round < 8; round += 1) {
    const items = tagItems(stage, fishes)
    const units = unitsOf(fishes, states, items, stillTagsOf(stage, fishes, states))
    settle(units, fx, 80, 400, 400)
    if (units.every((u) => u.moved.x === 0 && u.moved.y === 0)) break
  }
  return fishes
}

/** Every tag of a still picture. */
export function stillTags(stage: Stage, fishes: Fish[], states: Record<string, AgentState>): TagPlace[] {
  return stillTagsOf(stage, fishes, states)
}

/** How fast a tag may glide to a new place, in picture units a second. */
export const TAG_SPEED = 1600

/**
 * Right of way: a fish coming to you (blocked) first, then a working one, then the rest. A fish
 * steers round those with as much right of way as itself and gives way to those with more.
 */
function rank(state: AgentState | undefined): number {
  return state === 'blocked' ? 3 : state === 'working' ? 2 : 1
}

/** How near (envelope to envelope) one with right of way may come before a fish drifts aside. */
const YIELD = 35

/** The headings a fish tries, nearest the one it wants first. */
const TRIES = [0, 0.3, 0.6, 0.9, 1.2, 1.55, 1.9, 2.3, 2.7, Math.PI]

/** Where the fixed things push a disc of a fish's breadth at `p` (null when it is clear); `w` the fish's half-width. */
function fixedAtDisc(p: Disc, fx: Fixed, w: number): Point | null {
  const d = new Deepest()
  for (const z of fx.discs) d.take(pushDiscDisc(p, z, CLEAR))
  for (const b of fx.boxes) d.take(pushDiscBox(p, b, CLEAR))
  for (const b of fx.walls) d.take(pushDiscBox(p, b, 0))
  d.take(pushBoxIn({ x: p.x, y: p.y, w: 0, h: 0 }, fx.view, HEAD_IN + w))
  return d.best
}

/** The deepest a disc of a fish's breadth at (x, y) reaches into the fixed things (0 when clear): fixedAtDisc's length. */
function fixedDepthAt(x: number, y: number, r: number, fx: Fixed, w: number): number {
  let n = 0
  for (const z of fx.discs) n = Math.max(n, depthDiscDisc(x, y, r, z, CLEAR))
  for (const b of fx.boxes) n = Math.max(n, depthDiscBox(x, y, r, b, CLEAR))
  for (const b of fx.walls) n = Math.max(n, depthDiscBox(x, y, r, b, 0))
  return Math.max(n, depthOutOf(x, y, 0, 0, fx.view, HEAD_IN + w))
}

/**
 * A working fish's lane: the largest figure of eight, nearest its home, whose every point keeps
 * the fish's breadth (fins out) clear of the pads, their labels, the panels and the picture's
 * edge, and clear of where the other fish rest. Its laps then never press it against anything.
 */
export function laneOf(fish: Fish, others: ReadonlyArray<Fish>, fx: Fixed): Lane {
  const w = fish.plan.width
  const r = w * 2.35 + 4
  const home = fish.plan.home
  const rests = others.map((o) => ({ x: o.plan.home.x, y: o.plan.home.y, r: bodyLength(o.plan) * 0.55 }))
  const radii = lapRadii(fish.plan)
  let best = { x: home.x, y: home.y, r: radii.max }
  let bestCost = Infinity
  // Only what lies within the farthest lane tried matters.
  const local = localOf(fx, { x: home.x, y: home.y, w: 240 + radii.max * 2.8, h: 200 + radii.max * 1.4 }, r + CLEAR + 4)
  for (let i = 0; i <= 3; i += 1) {
    const size = radii.max + ((radii.min - radii.max) * i) / 3
    for (const dy of [0, -25, 25, -50, 50, -75, 75, -100, 100]) {
      for (const dx of [0, -30, 30, -60, 60, -90, 90, -120, 120]) {
        const lane = { x: home.x + dx, y: home.y + dy, r: size }
        const rest = (radii.max - size) * 2 + Math.hypot(dx, dy)
        if (rest >= bestCost) continue
        let pen = 0
        for (let i = 0; i < 40 && pen * 1e3 + rest < bestCost; i += 1) {
          const at = loopPoint(lane, (i / 40) * Math.PI * 2)
          pen += fixedDepthAt(at.x, at.y, r, local, w)
          for (const o of rests) pen += Math.max(0, o.r + r - Math.hypot(o.x - at.x, o.y - at.y)) * 0.25
        }
        const cost = pen * 1e3 + rest
        if (cost < bestCost) {
          bestCost = cost
          best = lane
        }
      }
    }
    if (bestCost < 1e3) break
  }
  return best
}

/**
 * A fish that has just become done opens its leaf on the side with open water (the leaf is part
 * of it: it must not land on a label); one that is no longer done drops its choice.
 */
function chooseLeafSides(fishes: Fish[], states: Record<string, AgentState>, fx: Fixed) {
  for (const f of fishes) {
    if ((states[f.plan.name] ?? 'idle') !== 'done') {
      f.leafSide = undefined
      continue
    }
    if (f.leafSide !== undefined) continue
    const room = (side: number) => {
      f.leafSide = side
      const at = leafSpot(f)
      return fixedDepthAt(at.x, at.y, f.plan.width * 1.25, fx, 0)
    }
    const left = room(1)
    f.leafSide = room(-1) < left ? -1 : 1
  }
}

/** The animated school: `advance` is one frame. */
export class School {
  fishes: Fish[]
  /** Each tag's slot between frames (tags.ts). */
  readonly memory = new Map<string, TagMemory>()
  clock = 0
  /** The units in the last frame: what each fish steers round. */
  private units: Unit[] = []
  /** The side each fish last turned to, to go round something (it keeps to it). */
  private side = new Map<string, number>()
  /** The picture the lanes were fitted to. */
  private laneKey = ''
  /** The states of this frame. */
  private states: Record<string, AgentState> = {}
  /** Each tag against its fish's neck (spine[1]) at the end of the last frame. */
  private necks: Array<Point | undefined> = []

  constructor(start: Fish[]) {
    // Each fish's home is where it rests clear of the pads and labels at this size (the still
    // pose), so its drifting never aims at a label and it is not pushed out the far side.
    this.fishes = start.map((f) => ({ ...f, plan: { ...f.plan, home: { x: f.x, y: f.y } }, segs: f.segs.map((p) => ({ ...p })) }))
  }

  /**
   * The way round what lies ahead: of the headings near the one wanted, the first whose path
   * (a fin's breadth wide, most of a body length ahead) is clear of the pads, labels, panels and
   * the other units; nearest first, and on the side it turned to last. With no clear way it takes
   * the least crowded and slows.
   */
  private avoider(fx: Fixed) {
    return (fish: Fish, wanted: number, target: Point) => {
      const mine = rank(this.states[fish.plan.name])
      // It steers round those with as much right of way as itself; the others give way to it.
      const others = this.units.filter((u) => u.fish && u.fish !== fish && rank(this.states[u.fish.plan.name]) >= mine)
      const w = fish.plan.width
      const r = w * 2.35
      // Only the fixed things within its look-ahead (and the goal it may be sent to) matter.
      const local = localOf(fx, { x: fish.x, y: fish.y, w: 0, h: 0 }, Math.max(w + Math.max(fish.speed, 10) * 1.1, 0) + r + CLEAR + 4)
      const fixedAt = (p: Disc) => fixedAtDisc(p, fx, w)
      // Giving way: with one that has right of way close by, it drifts aside, away from it.
      let aim = { ...target }
      for (const o of others) {
        if (!o.fish || rank(this.states[o.fish.plan.name]) <= mine) continue
        let gap = Infinity
        let from = { x: 0, y: 0 }
        for (const e of o.discs) {
          const g = Math.hypot(e.x - fish.x, e.y - fish.y) - e.r - r
          if (g < gap) {
            gap = g
            from = e
          }
        }
        // Never further than about a body length from its own place: the others pass it, it does not flee.
        if (gap < YIELD && Math.hypot(fish.x - fish.plan.home.x, fish.y - fish.plan.home.y) < 140) {
          const l = Math.hypot(fish.x - from.x, fish.y - from.y) || 1
          const k = (YIELD - gap) / YIELD
          aim = { x: aim.x * (1 - k) + (fish.x + ((fish.x - from.x) / l) * 70) * k, y: aim.y * (1 - k) + (fish.y + ((fish.y - from.y) / l) * 70) * k }
        }
      }
      // A target in a pad, a label or a panel is taken to the nearest open water beside it.
      let goal = { x: aim.x, y: aim.y, r }
      for (let i = 0; i < 12; i += 1) {
        const p = fixedAt(goal)
        if (!p) break
        goal = { x: goal.x + p.x * 1.05, y: goal.y + p.y * 1.05, r }
      }
      const want = goal.x !== target.x || goal.y !== target.y ? Math.atan2(goal.y - fish.y, goal.x - fish.x) : wanted
      // It looks as far ahead as it swims in about a second, and never past where it is going.
      const far = Math.min(w + Math.max(fish.speed, 10) * 1.1, Math.hypot(goal.x - fish.x, goal.y - fish.y) + w)
      const ahead = [w * 0.8, (w * 0.8 + far) / 2, far]
      // How crowded a heading is: by fixed things, and by the bodies and tags of those it steers round.
      const crowd = (a: number) => {
        let n = 0
        for (const s of ahead) {
          const x = fish.x + Math.cos(a) * s
          const y = fish.y + Math.sin(a) * s
          n += fixedDepthAt(x, y, r, local, w)
          for (const o of others) {
            for (const e of o.discs) n += depthDiscDisc(x, y, r, e, FISH_GAP + w)
            if (o.tag) n += depthDiscBox(x, y, r, o.tag, TAG_GAP * fx.k + w)
          }
        }
        return n
      }
      const name = fish.plan.name
      const side = this.side.get(name) ?? 1
      let best = { heading: want, crowd: Infinity }
      for (const d of TRIES) {
        for (const sign of d === 0 ? [1] : [side, -side]) {
          const a = want + d * sign
          const c = crowd(a)
          if (c < best.crowd) best = { heading: a, crowd: c }
          if (c === 0) {
            if (d > 0) this.side.set(name, sign)
            return { heading: a, pace: 1 }
          }
        }
      }
      // No way clear: it waits, turning towards the least crowded way, until one opens.
      return { heading: best.heading, pace: 0.2 }
    }
  }

  /** Swims every fish `dt` seconds, places the tags, and keeps every unit in its own water. `steer` may turn an idle fish (the pointer). */
  advance(dt: number, states: Record<string, AgentState>, stage: Stage, steer?: (fishes: Fish[], dt: number) => void): { spines: Point[][]; tags: TagPlace[] } {
    this.clock += dt
    this.states = states
    // A picture placed afresh (Pond.vue clears the memory when the picture changes size) has no last frame to keep to.
    if (this.memory.size === 0) this.necks = []
    const fx = fixedOf(stage)
    const root = this.fishes.find((f) => f.plan.isRoot)
    // Each picture size has its own open water: the working lanes are fitted to it once.
    const key = `${stage.k}|${stage.view.x.toFixed(1)}|${stage.view.w.toFixed(1)}|${stage.view.h.toFixed(1)}|${stage.keepOut.map((b) => `${b.x.toFixed(0)},${b.y.toFixed(0)},${b.w.toFixed(0)},${b.h.toFixed(0)}`).join(';')}`
    if (key !== this.laneKey) {
      this.laneKey = key
      for (const f of this.fishes) f.lane = undefined
    }
    // A fish's lane is fitted when it starts to work (one fish a frame: a frame's work stays small).
    const unfitted = this.fishes.find((f) => !f.lane && states[f.plan.name] === 'working')
    if (unfitted) unfitted.lane = laneOf(unfitted, this.fishes.filter((o) => o !== unfitted), fx)
    chooseLeafSides(this.fishes, states, fx)
    const avoid = this.avoider(fx)
    const headings = this.fishes.map((f) => f.heading)
    for (const fish of this.fishes) {
      step(fish, states[fish.plan.name] ?? 'idle', this.clock, dt, stage.plan.bank, root && root !== fish ? { x: root.x, y: root.y } : null, avoid)
    }
    steer?.(this.fishes, dt)
    const items = tagItems(stage, this.fishes)
    this.fishes.forEach((f, i) => {
      const d = f.heading - (headings[i] ?? f.heading)
      ;(items[i] as TagInput).turned = Math.atan2(Math.sin(d), Math.cos(d))
    })
    const tags = placeTags(items, obstaclesOf(stage, this.fishes, states), 14 * stage.k, this.memory, TAG_SPEED * dt)
    const units = unitsOf(this.fishes, states, items, tags)
    // In motion a unit is moved at most a few units a frame: it slides, it never jumps.
    settle(units, fx, 8, 1.5, 4)
    units.forEach((u, i) => {
      const t = tags[i]
      if (!u.fish || !t || (u.moved.x === 0 && u.moved.y === 0)) return
      const by = u.moved
      tags[i] = { x: t.x + by.x, y: t.y + by.y, from: { x: t.from.x + by.x, y: t.from.y + by.y }, to: { x: t.to.x + by.x, y: t.to.y + by.y } }
      shiftRemembered(this.memory, u.fish.plan.name, by)
    })
    // The last word: whatever still breaks the rule is put right by the smallest change that keeps it.
    const fresh = tagItems(stage, this.fishes)
    repair({ units, items: fresh, tags, fx, ob: obstaclesOf(stage, this.fishes, states) }, this.memory, 14 * stage.k, this.necks, TAG_SPEED * dt)
    // Each tag against its fish's neck, for the next frame's bound on how far it may move.
    this.necks = this.fishes.map((f, i) => {
      const neck = spineOf(f)[1] as Point
      const t = tags[i] as TagPlace
      return { x: t.x - neck.x, y: t.y - neck.y }
    })
    this.units = units
    return { spines: this.fishes.map((f) => spineOf(f)), tags }
  }
}
