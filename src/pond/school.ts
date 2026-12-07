/**
 * The school as one moment after another, apart from its drawing (Pond.vue), so the tests run
 * the very code the page runs: the still pose, each frame's swimming, and every tag's place.
 *
 * Fish keep out of the pads and the pads' labels (a wall, not a wish: whatever a fish's state
 * asks of it, its body, fins, tail and leaf are moved clear at the end of every frame), and the
 * tags follow the rule in tags.ts.
 */
import { HEIGHT, WIDTH, type Formation } from './formation'
import type { Point } from './geometry'
import { leafSpot, restingFish, separate, spineOf, step, type AgentState, type Fish } from './sim'
import { fishDiscs, padZones, placeTags, youBox, zonePush, type Box, type Disc, type TagMemory, type TagInput, type TagPlace } from './tags'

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
}

/** The word after a tag's name: the state, while the tag is not drawn large (then it is the name alone). */
export function stateWordOf(input: StageInput, k: number, name: string): string {
  if (!input.showStates || k > 1.5) return ''
  const s = input.states[name] ?? 'idle'
  return input.words.states[s] ?? s
}

/** Everything the school needs to know about the picture it is drawn in (Pond.vue and the tests). */
export function makeStage(input: StageInput): Stage {
  const view = viewOf(input.box, input.full, input.anchor)
  const k = scaleOf(input.box, view)
  const keepOut = input.keepOut.map((r) => toPlane(r, input.box, view, input.full)).filter((b): b is Box => b !== null)
  if (input.showYou) keepOut.push(youBox(input.plan.you, k, input.words.you))
  const stone = input.plan.stone?.name
  return {
    plan: input.plan,
    k,
    view,
    keepOut,
    tagSize: (name: string) => ({ w: tagWidthOf(name, name === stone ? '' : stateWordOf(input, k, name), input.showStates) * k, h: 26 * k }),
  }
}

/** Whether fish keep clear of other fish's tags too. */
const TAGS_PUSH_FISH = true

/** Water a fish keeps between itself and a pad or a pad's label. */
const CLEAR = 6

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

/**
 * Moves every fish out of the pads and their labels, the whole body at once: first along the
 * push out of the deepest overlap (a few passes), then, if the fish is caught between two zones
 * (the pushes cancel), to the nearest clear place found on rings around it. `reach` bounds how
 * far the search may move it in one go (a frame); a still picture may move it any distance.
 */
export function keepClear(fishes: Fish[], states: Record<string, AgentState>, stage: Stage, passes = 6, reach = Infinity, tags: ReadonlyMap<string, Box> = new Map()): void {
  const zones = padZones(stage.plan.pads, stage.k, stage.view)
  if (stage.plan.stone) zones.discs.push({ x: stage.plan.stone.x, y: stage.plan.stone.y, r: 46 })
  for (const f of fishes) {
    const state = states[f.plan.name] ?? 'idle'
    // Other fish's tags are kept clear of too (a fish never swims over another's name), and the
    // picture's edges are walls: nothing pushes a fish out of the picture.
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
    const own = { discs: zones.discs, boxes: [...zones.boxes, ...walls, ...(TAGS_PUSH_FISH ? [...tags].filter(([n]) => n !== f.plan.name).map(([, b]) => b) : [])] }
    const depth = (by: Point) => {
      const p = zonePush(
        bodyOf(f, state).map((d) => ({ ...d, x: d.x + by.x, y: d.y + by.y })),
        own,
        CLEAR,
      )
      return Math.hypot(p.x, p.y)
    }
    for (let pass = 0; pass < passes; pass += 1) {
      const push = zonePush(bodyOf(f, state), own, CLEAR)
      if (push.x === 0 && push.y === 0) break
      const len = Math.hypot(push.x, push.y)
      const k = Math.min(1, reach / len)
      moveFish(f, { x: push.x * k + Math.sign(push.x) * 0.01, y: push.y * k + Math.sign(push.y) * 0.01 })
    }
    if (depth({ x: 0, y: 0 }) === 0) continue
    let best = { x: 0, y: 0 }
    let bestDepth = depth(best)
    search: for (let r = 2; r <= Math.min(reach, 400); r *= 1.25) {
      for (let i = 0; i < 24; i += 1) {
        const a = (i / 24) * Math.PI * 2
        const by = { x: Math.cos(a) * r, y: Math.sin(a) * r }
        const d = depth(by)
        if (d < bestDepth) {
          bestDepth = d
          best = by
          if (d === 0) break search
        }
      }
    }
    moveFish(f, best)
  }
}

/** The pose shown before (or without) the animation: each fish at rest, clear of the pads. */
export function stillPose(stage: Stage, states: Record<string, AgentState>): Fish[] {
  const fishes = stage.plan.fish.map((f) => restingFish(f, states[f.name] ?? 'idle', stage.plan.bank))
  keepClear(fishes, states, stage, 40)
  return fishes
}

/** Everything a tag keeps clear of, apart from the fish and the other tags. */
export function obstaclesOf(stage: Stage, fishes: Fish[], states: Record<string, AgentState>) {
  const zones = padZones(stage.plan.pads, stage.k, stage.view)
  const discs: Disc[] = [...zones.discs]
  for (const f of fishes) {
    if ((states[f.plan.name] ?? 'idle') !== 'done') continue
    const at = leafSpot(f)
    discs.push({ x: at.x, y: at.y, r: f.plan.width * 1.25 })
  }
  if (stage.plan.stone) discs.push({ x: stage.plan.stone.x, y: stage.plan.stone.y, r: 46 })
  return { discs, boxes: [...zones.boxes, ...stage.keepOut], view: stage.view }
}

/** The tag inputs: one per fish, then the stone's. */
export function tagItems(stage: Stage, fishes: Fish[]): TagInput[] {
  const items: TagInput[] = fishes.map((f) => ({ name: f.plan.name, spine: spineOf(f), width: f.plan.width, ...stage.tagSize(f.plan.name) }))
  const stone = stage.plan.stone
  if (stone) items.push({ name: stone.name, spine: [{ x: stone.x, y: stone.y }], width: 40, ...stage.tagSize(stone.name) })
  return items
}

/** Every tag of a still picture. */
export function stillTags(stage: Stage, fishes: Fish[], states: Record<string, AgentState>): TagPlace[] {
  return placeTags(tagItems(stage, fishes), obstaclesOf(stage, fishes, states), 14 * stage.k, new Map())
}

/** How fast a tag may glide to a new place, in picture units a second. */
export const TAG_SPEED = 1100

/** The animated school: `advance` is one frame. */
export class School {
  fishes: Fish[]
  /** Each tag's slot between frames (tags.ts). */
  readonly memory = new Map<string, TagMemory>()
  clock = 0
  /** The tags' boxes in the last frame: other fish keep out of them. */
  tagBoxes = new Map<string, Box>()

  constructor(start: Fish[]) {
    // Each fish's home is where it rests clear of the pads and labels at this size (the still
    // pose), so its drifting never aims at a label and it is not pushed out the far side.
    this.fishes = start.map((f) => ({ ...f, plan: { ...f.plan, home: { x: f.x, y: f.y } }, segs: f.segs.map((p) => ({ ...p })) }))
  }

  /** Swims every fish `dt` seconds, keeps them clear, and places the tags. `steer` may turn an idle fish (the pointer). */
  advance(dt: number, states: Record<string, AgentState>, stage: Stage, steer?: (fishes: Fish[], dt: number) => void): { spines: Point[][]; tags: TagPlace[] } {
    this.clock += dt
    const root = this.fishes.find((f) => f.plan.isRoot)
    for (const fish of this.fishes) {
      step(fish, states[fish.plan.name] ?? 'idle', this.clock, dt, stage.plan.bank, root && root !== fish ? { x: root.x, y: root.y } : null)
    }
    steer?.(this.fishes, dt)
    separate(this.fishes, dt)
    // In motion a fish is moved at most 3 units a frame by the search: it slides, it never jumps.
    keepClear(this.fishes, states, stage, 6, 3, this.tagBoxes)
    const items = tagItems(stage, this.fishes)
    const tags = placeTags(items, obstaclesOf(stage, this.fishes, states), 14 * stage.k, this.memory, TAG_SPEED * dt)
    this.tagBoxes = new Map(items.map((it, i) => [it.name, { x: tags[i]?.x ?? 0, y: tags[i]?.y ?? 0, w: it.w, h: it.h }]))
    return { spines: items.slice(0, this.fishes.length).map((i) => i.spine), tags }
  }
}
