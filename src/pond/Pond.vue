<script setup lang="ts">
/**
 * The pond: a team seen from above. Each fish is an agent and swims by its state; lily pads
 * are channels; dashed currents are wires; a stone is the built-in conductor. Rendered as SVG,
 * so the prerendered HTML holds a real still frame; when motion is allowed, one
 * requestAnimationFrame loop moves it (only while it is on screen and the tab is visible).
 *
 * It is an illustration: the text that carries the facts lives beside it, and `description`
 * is its text alternative.
 */
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import type { Team } from '@/content/teamfile'
import { closedCurve, ginkgoLeaf, koiShape, lilyPad, padVeins, ring, shore, STONE_SHAPES, type Point, type StonePlace } from './geometry'
import { formation, HEIGHT, WIDTH } from './formation'
import { leafSpot, spineOf, type AgentState, type Fish } from './sim'
import { padLabelBox, youBox } from './tags'
import { makeStage, scaleOf, School, stillPose, stillTags as placeStillTags, tagWidthOf, viewOf, type Stage } from './school'

export type Endpoint = string

const props = withDefaults(
  defineProps<{
    team: Team
    states: Record<string, AgentState>
    uid: string
    title: string
    description: string
    /** Words for the tags: state names, "you", "top agent". */
    words: { you: string; topAgent: string; states: Record<string, string> }
    /** Never animate (the small diagrams). */
    still?: boolean
    /** Names to draw highlighted (the team section's terms). */
    highlight?: { kind: 'agent' | 'channel' | 'wire' | 'root' | 'none'; names?: string[] }
    showYou?: boolean
    seed?: number
    /** Hold the current frame (the visitor paused the motion). */
    paused?: boolean
    /** Tags with the state (the replay), or with the name only (a team drawn from its file). */
    showStates?: boolean
    /**
     * Open water: no rim, the picture fills its box edge to edge (the box draws the water), a
     * shore of stones along the bottom. The school sits towards `anchor` (0..1 across the box)
     * when the box is wide.
     */
    full?: boolean
    anchor?: number
    /**
     * Boxes laid over the picture that tags keep clear of (the hero's headline, words and panel),
     * in CSS pixels from the picture's top-left corner.
     */
    keepOut?: ReadonlyArray<{ x: number; y: number; w: number; h: number }>
    /** What is drawn over the picture line by line (the hero's words and panel): pad labels keep clear of it. Same units. */
    ink?: ReadonlyArray<{ x: number; y: number; w: number; h: number }>
    /** The part of the picture a visitor sees (the hero: its first screen, less a margin): tags stay inside it. Same units. */
    firstScreen?: { x: number; y: number; w: number; h: number } | null
  }>(),
  { still: false, highlight: () => ({ kind: 'none' }), showYou: false, seed: 7, paused: false, showStates: true, full: false, anchor: 0.64, keepOut: () => [], ink: () => [], firstScreen: null },
)

const plan = computed(() => formation(props.team, props.seed))

/**
 * What the school keeps clear of, at this size: the picture, the tags' size, the pads and their
 * labels (in school.ts), and the boxes over the water. Shared by the still pose and the animation.
 */
const stage = computed<Stage>(() =>
  makeStage({
    plan: plan.value,
    box: box.value,
    full: props.full,
    anchor: props.anchor,
    showStates: props.showStates,
    showYou: props.showYou,
    states: props.states,
    words: props.words,
    keepOut: props.keepOut,
    ink: props.ink,
    visible: props.firstScreen ?? undefined,
  }),
)

/** The pose shown before (or without) the animation, clear of the pads and their labels. */
const stillFish = computed(() => stillPose(stage.value, props.states))

function draw(fish: Fish) {
  const spine = spineOf(fish)
  return koiShape(spine, fish.plan.width, fish.phase, fish.plan.patches)
}

const stillShapes = computed(() => stillFish.value.map((f) => ({ fish: f, shape: draw(f) })))
/** Every tag of the still picture (the fish's, then the stone's), placed by the rule in tags.ts. */
const stillTags = computed(() => placeStillTags(stage.value, stillFish.value, props.states))
const stoneTag = computed(() => stillTags.value[plan.value.fish.length] ?? null)

/** The box's size in CSS pixels; before the first measurement, a 1440 x 900 screen. */
const box = ref({ w: 1440, h: 900 })

/** What part of the plane the box shows (school.ts: the same rule the tests use). */
const view = computed(() => viewOf(box.value, props.full, props.anchor))

const shoreBand = computed(() => (props.full ? shore(props.seed, view.value.x - 40, view.value.x + view.value.w + 40, HEIGHT + 12) : null))

function placeStone(st: StonePlace) {
  return `translate(${st.x.toFixed(1)} ${st.y.toFixed(1)}) rotate(${st.rot}) scale(${st.size.toFixed(2)})`
}

const svg = ref<SVGSVGElement | null>(null)
const animating = ref(false)
/** Tags and labels grow when the pond is drawn small (school.ts). */
const k = computed(() => scaleOf(box.value, view.value))
/** The "you are here" plate, before scaling (the same box the tags keep clear of, at k = 1). */
const youPlate = computed(() => youBox(plan.value.you, 1, props.words.you))
let resize: ResizeObserver | null = null

function tagWidth(name: string, extra: string) {
  return tagWidthOf(name, extra, props.showStates)
}

function stateWord(name: string) {
  if (!props.showStates || k.value > 1.5) return ''
  const s = props.states[name] ?? 'idle'
  return props.words.states[s] ?? s
}

/**
 * Each pad's label: inside the picture, with a margin, however close to the edge the pad is, and
 * clear of the words over the water (tags.ts); its text centred on x, its baseline at y.
 */
const padLabels = computed(() =>
  plan.value.pads.map((pad) => {
    const b = padLabelBox(pad, k.value, view.value, stage.value.ink)
    return { x: b.x.toFixed(1), y: (b.y + 15 * k.value * 0.35).toFixed(1) }
  }),
)

function padCenter(channel: string): Point | null {
  const pad = plan.value.pads.find((p) => p.channel === channel)
  return pad ? { x: pad.x, y: pad.y } : null
}

const wirePaths = computed(() => {
  const fish = new Map(stillFish.value.map((f) => [f.plan.name, f]))
  return plan.value.wires
    .map((w) => {
      const a = fish.get(w.from)
      const b = fish.get(w.to) ?? (plan.value.stone && plan.value.stone.name === w.to ? { x: plan.value.stone.x, y: plan.value.stone.y } : null)
      if (!a || !b) return null
      return { ...w, d: curveBetween({ x: a.x, y: a.y }, { x: b.x, y: b.y }, 0.22) }
    })
    .filter((w): w is { from: string; to: string; d: string } => w !== null)
})

function curveBetween(a: Point, b: Point, bend: number): string {
  const mx = (a.x + b.x) / 2
  const my = (a.y + b.y) / 2
  const dx = b.x - a.x
  const dy = b.y - a.y
  const c = { x: mx - dy * bend, y: my + dx * bend }
  return `M${a.x.toFixed(1)} ${a.y.toFixed(1)}Q${c.x.toFixed(1)} ${c.y.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`
}

function isLit(kind: 'agent' | 'channel' | 'wire' | 'root', name: string) {
  const h = props.highlight
  if (h.kind === 'none') return false
  if (h.kind !== kind) return false
  return !h.names || h.names.includes(name)
}

const dim = computed(() => props.highlight.kind !== 'none')

// ---- The animation ------------------------------------------------------------------------

interface Pellet {
  from: () => Point
  to: () => Point
  start: number
  duration: number
  kind: 'message' | 'task' | 'report'
  done?: () => void
}
interface Ripple {
  x: number
  y: number
  start: number
  kind: 'post' | 'blocked' | 'arrive' | 'wake'
}

interface FishEls {
  body: SVGPathElement | null
  clip: SVGPathElement | null
  shadow: SVGPathElement | null
  tail: SVGPathElement | null
  fins: SVGPathElement | null
  dorsal: SVGPathElement | null
  eyes: SVGPathElement | null
  patches: Array<SVGPathElement | null>
  group: SVGGElement | null
  tag: SVGGElement | null
  leader: SVGPathElement | null
}

/** The animated school (school.ts): the same code the tests run. */
let school: School | null = null
let lastSize = ''
let fishes: Fish[] = []
let els = new Map<string, FishEls>()
const nextWake = new Map<string, number>()
/** Wires carrying something right now, until the time given. */
const flowing = new Map<string, number>()
let pellets: Pellet[] = []
let ripples: Ripple[] = []
let clock = 0
let last = 0
let frame = 0
let visible = true
let observer: IntersectionObserver | null = null
const leafAngle = new Map<string, number>()
const nextBlockedRing = new Map<string, number>()
const pelletLayer = shallowRef<SVGGElement | null>(null)
const rippleLayer = shallowRef<SVGGElement | null>(null)

function positionOf(name: Endpoint): Point {
  if (name === 'you') return plan.value.you
  if (name.startsWith('#')) return padCenter(name.slice(1)) ?? plan.value.you
  const f = fishes.find((x) => x.plan.name === name)
  if (f) return { x: f.x, y: f.y }
  if (plan.value.stone && plan.value.stone.name === name) return plan.value.stone
  return plan.value.you
}

/** Something passes from one place to another: a message, a task leaf or a report. */
function send(from: Endpoint, to: Endpoint, kind: Pellet['kind'] = 'message', duration = 1.1): Promise<void> {
  return new Promise((resolve) => {
    if (!animating.value) {
      resolve()
      return
    }
    // The sender stirs the water as it lets go; a wire between the two carries a current.
    const at = positionOf(from)
    ripples.push({ x: at.x, y: at.y, start: clock, kind: 'post' })
    if (plan.value.wires.some((w) => w.from === from && w.to === to)) flowing.set(wireKey(from, to), clock + duration + 0.6)
    pellets.push({ from: () => positionOf(from), to: () => positionOf(to), start: clock, duration, kind, done: resolve })
  })
}

/** Rings on the water at a place. */
function ripple(at: Endpoint, kind: Ripple['kind'] = 'post') {
  if (!animating.value) return
  const p = positionOf(at)
  ripples.push({ x: p.x, y: p.y, start: clock, kind })
}

function wireKey(from: string, to: string) {
  return `${props.uid}-${from}-${to}`
}

/**
 * The visitor touched or pointed at the water: a ring where they did, and the nearest idle fish
 * turns towards it for a few seconds. It never changes a state the replay set: only idle fish
 * look, and only their heading and pace change.
 */
let attention: { x: number; y: number; until: number; name: string } | null = null
function attend(clientX: number, clientY: number, ring = true) {
  const el = svg.value
  const m = el?.getScreenCTM()
  if (!el || !m || !animating.value) return
  const pt = new DOMPoint(clientX, clientY).matrixTransform(m.inverse())
  if (ring) ripples.push({ x: pt.x, y: pt.y, start: clock, kind: 'arrive' })
  let best: Fish | null = null
  let bestD = Infinity
  for (const f of fishes) {
    if ((props.states[f.plan.name] ?? 'idle') !== 'idle') continue
    const d = Math.hypot(f.x - pt.x, f.y - pt.y)
    if (d < bestD) {
      bestD = d
      best = f
    }
  }
  attention = best ? { x: pt.x, y: pt.y, until: clock + 3.5, name: best.plan.name } : null
}

defineExpose({ send, ripple, attend })

function el<T extends Element>(selector: string): T | null {
  return svg.value?.querySelector<T>(selector) ?? null
}

function tick(now: number) {
  frame = requestAnimationFrame(tick)
  if (!visible) {
    last = now
    return
  }
  const dt = Math.min(0.05, (now - last) / 1000 || 0)
  last = now
  clock += dt
  if (!school) return
  // An idle fish the visitor caught the eye of turns towards them and drifts a little closer.
  const steer = (fs: Fish[], step: number) => {
    if (!attention || clock >= attention.until) return
    const f = fs.find((x) => x.plan.name === attention?.name)
    if (!f || (props.states[f.plan.name] ?? 'idle') !== 'idle') return
    let diff = Math.atan2(attention.y - f.y, attention.x - f.x) - f.heading
    while (diff > Math.PI) diff -= Math.PI * 2
    while (diff < -Math.PI) diff += Math.PI * 2
    f.heading += Math.max(-1.4 * step, Math.min(1.4 * step, diff))
    if (Math.hypot(attention.x - f.x, attention.y - f.y) > 90) f.speed = Math.min(f.speed + step * 20, 28)
  }
  // When the picture changes size (its first measurement, a resize) the tags are placed afresh
  // for the new size, as a still picture would be: that is a new picture, not motion.
  const size = `${k.value}|${view.value.x.toFixed(0)}|${view.value.w.toFixed(0)}|${view.value.h.toFixed(0)}|${props.keepOut.length}`
  if (size !== lastSize) school.memory.clear()
  lastSize = size
  const { spines, tags: places } = school.advance(dt, props.states, stage.value, steer)
  const stoneEl = plan.value.stone ? el<SVGGElement>(`[data-tag="${props.uid}-${plan.value.stone.name}"]`) : null
  const stonePlace = places[fishes.length]
  if (stoneEl && stonePlace) stoneEl.setAttribute('transform', `translate(${stonePlace.x.toFixed(1)} ${stonePlace.y.toFixed(1)}) scale(${k.value})`)
  fishes.forEach((fish, index) => {
    const state = props.states[fish.plan.name] ?? 'idle'
    const spine = spines[index] as Point[]
    const shape = koiShape(spine, fish.plan.width, fish.phase, fish.plan.patches)
    const e = els.get(fish.plan.name)
    if (!e) return
    e.body?.setAttribute('d', shape.body)
    e.clip?.setAttribute('d', shape.body)
    e.shadow?.setAttribute('d', shape.body + shape.tail + shape.fins)
    e.tail?.setAttribute('d', shape.tail)
    e.fins?.setAttribute('d', shape.fins)
    e.dorsal?.setAttribute('d', shape.dorsal)
    e.eyes?.setAttribute('d', shape.eyes)
    shape.patches.forEach((d, i) => e.patches[i]?.setAttribute('d', d))
    e.group?.setAttribute('opacity', (0.38 + fish.depth * 0.62).toFixed(2))
    const place = places[index]
    if (place) {
      e.tag?.setAttribute('transform', `translate(${place.x.toFixed(1)} ${place.y.toFixed(1)}) scale(${k.value})`)
      e.leader?.setAttribute('d', `M${place.from.x.toFixed(1)} ${place.from.y.toFixed(1)}L${place.to.x.toFixed(1)} ${place.to.y.toFixed(1)}`)
    }
    const leaf = el<SVGPathElement>(`[data-leaf="${props.uid}-${fish.plan.name}"]`)
    if (leaf) {
      const a = (leafAngle.get(fish.plan.name) ?? -0.6) + Math.sin(clock * 0.6 + fish.plan.seed) * 0.002
      leafAngle.set(fish.plan.name, a)
      const at = leafSpot(fish)
      leaf.setAttribute('d', ginkgoLeaf(at.x, at.y, fish.plan.width * 1.35, a))
    }
    // A fish at speed leaves a wake: small rings shed from the root of its tail.
    if (fish.speed > 34 && clock >= (nextWake.get(fish.plan.name) ?? 0)) {
      const tailRoot = spine[spine.length - 1] as Point
      ripples.push({ x: tailRoot.x, y: tailRoot.y, start: clock, kind: 'wake' })
      nextWake.set(fish.plan.name, clock + 0.16)
    }
    if (state === 'blocked') {
      const next = nextBlockedRing.get(fish.plan.name) ?? 0
      if (clock >= next && Math.hypot(fish.x - plan.value.bank.x, fish.y - plan.value.bank.y) < 70) {
        ripples.push({ x: fish.x, y: fish.y, start: clock, kind: 'blocked' })
        nextBlockedRing.set(fish.plan.name, clock + 1.5)
      }
    }
  })
  // Wires follow the fish; a wire carrying something glows.
  for (const w of plan.value.wires) {
    const key = wireKey(w.from, w.to)
    const path = el<SVGPathElement>(`[data-wire="${key}"]`)
    if (!path) continue
    path.setAttribute('d', curveBetween(positionOf(w.from), positionOf(w.to), 0.22))
    const on = (flowing.get(key) ?? 0) > clock
    path.classList.toggle('flowing', on)
  }
  drawPellets()
  drawRipples()
}

function drawPellets() {
  const layer = pelletLayer.value
  if (!layer) return
  let html = ''
  pellets = pellets.filter((p) => {
    const t = (clock - p.start) / p.duration
    if (t >= 1) {
      const end = p.to()
      ripples.push({ x: end.x, y: end.y, start: clock, kind: 'arrive' })
      p.done?.()
      return false
    }
    const a = p.from()
    const b = p.to()
    const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2
    const c = { x: (a.x + b.x) / 2 - (b.y - a.y) * 0.18, y: (a.y + b.y) / 2 + (b.x - a.x) * 0.18 }
    const x = (1 - e) * (1 - e) * a.x + 2 * (1 - e) * e * c.x + e * e * b.x
    const y = (1 - e) * (1 - e) * a.y + 2 * (1 - e) * e * c.y + e * e * b.y
    if (p.kind === 'task') {
      html += `<path class="pellet task" d="${ginkgoLeaf(x, y, 11, clock * 2)}"/>`
    } else {
      html += `<circle class="pellet ${p.kind}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5.5"/><circle class="pellet-halo ${p.kind}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="13"/>`
    }
    return true
  })
  layer.innerHTML = html
}

function drawRipples() {
  const layer = rippleLayer.value
  if (!layer) return
  let html = ''
  ripples = ripples.filter((r) => {
    const life = r.kind === 'blocked' ? 2.4 : r.kind === 'wake' ? 1.1 : 1.6
    const t = (clock - r.start) / life
    if (t >= 1) return false
    const from = r.kind === 'blocked' ? 18 : r.kind === 'wake' ? 3 : 10
    const grow = r.kind === 'blocked' ? 70 : r.kind === 'wake' ? 20 : 46
    const radius = from + (1 - (1 - t) * (1 - t)) * grow
    const fade = r.kind === 'wake' ? 0.55 * (1 - t) : 1 - t
    html += `<path class="ripple ${r.kind}" d="${ring(r.x, r.y, radius)}" opacity="${fade.toFixed(2)}"/>`
    return true
  })
  layer.innerHTML = html
}

function cacheEls() {
  els = new Map()
  for (const f of fishes) {
    const id = `${props.uid}-${f.plan.name}`
    els.set(f.plan.name, {
      body: el(`[data-body="${id}"]`),
      clip: el(`[data-clip="${id}"]`),
      shadow: el(`[data-shadow="${id}"]`),
      tail: el(`[data-tail="${id}"]`),
      fins: el(`[data-fins="${id}"]`),
      dorsal: el(`[data-dorsal="${id}"]`),
      eyes: el(`[data-eyes="${id}"]`),
      patches: f.plan.patches.map((_, i) => el(`[data-patch="${id}-${i}"]`)),
      group: el(`[data-fish="${id}"]`),
      tag: el(`[data-tag="${id}"]`),
      leader: el(`[data-leader="${id}"]`),
    })
  }
}

function start() {
  school = new School(stillFish.value)
  // The school's own fish, moved in place each frame. Its first frame places the tags by the
  // same rule as the still picture, so they start where the still picture had them.
  fishes = school.fishes
  cacheEls()
  animating.value = true
  last = performance.now()
  frame = requestAnimationFrame(tick)
}

function stop() {
  cancelAnimationFrame(frame)
  animating.value = false
}

const onVisibility = () => {
  visible = document.visibilityState === 'visible' && inView
}
let inView = true

onMounted(() => {
  if (svg.value && typeof ResizeObserver !== 'undefined') {
    resize = new ResizeObserver(([entry]) => {
      if (entry && entry.contentRect.width > 0) box.value = { w: entry.contentRect.width, h: entry.contentRect.height }
      // Through the CSSOM, not a style attribute: the CSP allows no inline styles.
      svg.value?.style.setProperty('--k', String(k.value))
    })
    resize.observe(svg.value)
  }
  if (props.still) return
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
  if (!reduce.matches && !props.paused) start()
  reduce.addEventListener('change', (e) => (e.matches ? stop() : start()))
  observer = new IntersectionObserver((entries) => {
    inView = entries.some((e) => e.isIntersecting)
    onVisibility()
  })
  if (svg.value) observer.observe(svg.value)
  document.addEventListener('visibilitychange', onVisibility)
})

onBeforeUnmount(() => {
  resize?.disconnect()
  stop()
  observer?.disconnect()
  document.removeEventListener('visibilitychange', onVisibility)
})

watch(
  () => props.paused,
  (paused) => {
    if (!animating.value) return
    cancelAnimationFrame(frame)
    if (!paused) {
      last = performance.now()
      frame = requestAnimationFrame(tick)
    }
  },
)

// When the states change while still (reduced motion), the still frame is redrawn by Vue.
watch(
  () => props.states,
  () => {
    for (const [name, state] of Object.entries(props.states)) {
      if (state !== 'blocked') nextBlockedRing.delete(name)
    }
  },
)

const stoneShape = computed(() => {
  const s = plan.value.stone
  if (!s) return null
  const pts: Point[] = []
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI * 2
    const r = 34 * (0.82 + ((i * 37) % 10) / 40)
    pts.push({ x: s.x + Math.cos(a) * r * 1.3, y: s.y + Math.sin(a) * r })
  }
  return pts
})

const stonePath = computed(() => (stoneShape.value ? closedCurve(stoneShape.value, 0.9) : ''))
</script>

<template>
  <svg
    ref="svg"
    class="pond"
    :class="{ dim, animating, compact: k > 1.5, full }"
    :viewBox="`${view.x.toFixed(1)} ${view.y.toFixed(1)} ${view.w.toFixed(1)} ${view.h.toFixed(1)}`"
    :preserveAspectRatio="full ? 'xMidYMid slice' : undefined"
    role="img"
    :aria-labelledby="`${uid}-title ${uid}-desc`"
    focusable="false"
  >
    <title :id="`${uid}-title`">{{ title }}</title>
    <desc :id="`${uid}-desc`">{{ description }}</desc>
    <defs>
      <radialGradient :id="`${uid}-pad`" cx="45%" cy="40%" r="70%">
        <stop offset="0%" class="pad-hi" />
        <stop offset="100%" class="pad-lo" />
      </radialGradient>
      <radialGradient :id="`${uid}-water`" cx="50%" cy="42%" r="62%">
        <stop offset="0%" class="water-hi" />
        <stop offset="62%" class="water-mid" />
        <stop offset="100%" class="water-deep" />
      </radialGradient>
      <filter :id="`${uid}-soft`" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="5" />
      </filter>
      <filter :id="`${uid}-floor`" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="7" />
      </filter>
      <filter :id="`${uid}-deep`" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="2.2" />
      </filter>
      <linearGradient v-for="n in 3" :id="`${uid}-stone-${n - 1}`" :key="`sg${n}`" x1="0" y1="0" x2="0.7" y2="1">
        <stop offset="0%" :class="`stone-top-${n - 1}`" />
        <stop offset="100%" :class="`stone-base-${n - 1}`" />
      </linearGradient>
      <linearGradient :id="`${uid}-sky`" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" class="sky-a" />
        <stop offset="38%" class="sky-b" />
        <stop offset="52%" class="sky-c" />
        <stop offset="100%" class="sky-b" />
      </linearGradient>
      <path v-for="(d, i) in STONE_SHAPES" :id="`${uid}-st${i}`" :key="`st${i}`" :d="d" />
      <clipPath :id="`${uid}-pond`">
        <path :d="plan.pond.path" />
      </clipPath>
      <clipPath v-for="item in stillShapes" :id="`${uid}-${item.fish.plan.name}-clip`" :key="item.fish.plan.name">
        <path :data-clip="`${uid}-${item.fish.plan.name}`" :d="item.shape.body" />
      </clipPath>
    </defs>

    <g v-if="shoreBand" class="bank shore" aria-hidden="true">
      <use
        v-for="(stone, i) in shoreBand.stones"
        :key="`s${i}`"
        class="stone"
        :href="`#${uid}-st${stone.proto}`"
        :fill="`url(#${uid}-stone-${Math.floor(stone.shade * 3)})`"
        :transform="placeStone(stone)"
      />
      <circle v-for="(m, i) in shoreBand.moss" :key="`m${i}`" class="moss" :cx="m.x.toFixed(1)" :cy="m.y.toFixed(1)" :r="m.r.toFixed(1)" />
    </g>

    <g v-else class="bank" aria-hidden="true">
      <path class="bank-shadow" :d="plan.pond.path" />
      <use
        v-for="(stone, i) in plan.pond.stones"
        :key="`s${i}`"
        class="stone"
        :href="`#${uid}-st${stone.proto}`"
        :fill="`url(#${uid}-stone-${Math.floor(stone.shade * 3)})`"
        :transform="placeStone(stone)"
      />
      <circle v-for="(m, i) in plan.pond.moss" :key="`m${i}`" class="moss" :cx="m.x.toFixed(1)" :cy="m.y.toFixed(1)" :r="m.r.toFixed(1)" />
    </g>

    <path v-if="!full" class="water" :d="plan.pond.path" :fill="`url(#${uid}-water)`" />

    <g :clip-path="full ? undefined : `url(#${uid}-pond)`">
      <template v-if="!full">
        <path class="edge" :d="plan.pond.path" aria-hidden="true" :filter="`url(#${uid}-soft)`" />
        <rect class="sky" aria-hidden="true" x="0" y="0" :width="WIDTH" :height="HEIGHT" :fill="`url(#${uid}-sky)`" />
      </template>

      <g class="wires">
        <path
          v-for="w in wirePaths"
          :key="`${w.from}-${w.to}`"
          class="wire"
          :class="{ lit: isLit('wire', `${w.from}>${w.to}`) }"
          :data-wire="`${uid}-${w.from}-${w.to}`"
          :d="w.d"
        />
      </g>

      <g class="pads">
        <g v-for="(pad, i) in plan.pads" :key="pad.channel" class="pad" :class="{ lit: isLit('channel', pad.channel) }">
          <g class="bob">
            <path class="pad-shadow" :d="lilyPad(pad.x + 5, pad.y + 7, pad.r, pad.angle)" :filter="`url(#${uid}-floor)`" />
            <path class="pad-leaf" :fill="`url(#${uid}-pad)`" :d="lilyPad(pad.x, pad.y, pad.r, pad.angle)" />
            <path class="pad-vein" :d="padVeins(pad.x, pad.y, pad.r, pad.angle)" />
          </g>
          <text class="pad-label" :x="padLabels[i]?.x" :y="padLabels[i]?.y" text-anchor="middle">#{{ pad.channel }}</text>
        </g>
      </g>

      <g v-if="plan.stone" class="conductor" :class="{ lit: isLit('root', plan.stone.name) }">
        <path class="conductor-shadow" :d="stonePath" transform="translate(7 10)" :filter="`url(#${uid}-soft)`" />
        <path class="conductor-stone" :d="stonePath" />
      </g>

      <!-- Shadows on the floor of the pond, well below and behind each fish. -->
      <g class="shadows" aria-hidden="true" :filter="`url(#${uid}-floor)`" transform="translate(16 22)">
        <path
          v-for="item in stillShapes"
          :key="item.fish.plan.name"
          class="fish-shadow"
          :data-shadow="`${uid}-${item.fish.plan.name}`"
          :d="item.shape.body + item.shape.tail + item.shape.fins"
        />
      </g>

      <g
        v-for="item in stillShapes"
        :key="item.fish.plan.name"
        class="fish"
        :class="[
          `variety-${item.fish.plan.variety}`,
          `state-${states[item.fish.plan.name] ?? 'idle'}`,
          { lit: isLit('agent', item.fish.plan.name) || (item.fish.plan.isRoot && isLit('root', item.fish.plan.name)) },
        ]"
        :data-fish="`${uid}-${item.fish.plan.name}`"
        :filter="(states[item.fish.plan.name] ?? 'idle') === 'unknown' ? `url(#${uid}-deep)` : undefined"
      >
        <path class="fins" :data-fins="`${uid}-${item.fish.plan.name}`" :d="item.shape.fins" />
        <path class="tail" :data-tail="`${uid}-${item.fish.plan.name}`" :d="item.shape.tail" />
        <path class="body" :data-body="`${uid}-${item.fish.plan.name}`" :d="item.shape.body" />
        <g :clip-path="`url(#${uid}-${item.fish.plan.name}-clip)`">
          <path
            v-for="(d, i) in item.shape.patches"
            :key="i"
            class="patch"
            :data-patch="`${uid}-${item.fish.plan.name}-${i}`"
            :d="d"
          />
        </g>
        <path class="dorsal" :data-dorsal="`${uid}-${item.fish.plan.name}`" :d="item.shape.dorsal" />
        <path class="eyes" :data-eyes="`${uid}-${item.fish.plan.name}`" :d="item.shape.eyes" />
      </g>

      <g class="leaves">
        <template v-for="item in stillShapes" :key="item.fish.plan.name">
          <path
            v-if="(states[item.fish.plan.name] ?? 'idle') === 'done'"
            class="leaf"
            :data-leaf="`${uid}-${item.fish.plan.name}`"
            :d="ginkgoLeaf(leafSpot(item.fish).x, leafSpot(item.fish).y, item.fish.plan.width * 1.35, -0.6)"
          />
        </template>
      </g>

      <g ref="rippleLayer" class="ripples" aria-hidden="true">
        <template v-if="!animating">
          <template v-for="item in stillShapes" :key="item.fish.plan.name">
            <template v-if="(states[item.fish.plan.name] ?? 'idle') === 'blocked'">
              <path class="ripple blocked" :d="ring(item.fish.x, item.fish.y, 30)" opacity="0.8" />
              <path class="ripple blocked" :d="ring(item.fish.x, item.fish.y, 54)" opacity="0.45" />
              <path class="ripple blocked" :d="ring(item.fish.x, item.fish.y, 78)" opacity="0.2" />
            </template>
          </template>
        </template>
      </g>
      <g ref="pelletLayer" class="pellets" aria-hidden="true" />
    </g>

    <g class="tags" aria-hidden="true">
      <path
        v-for="(item, i) in stillShapes"
        :key="`l-${item.fish.plan.name}`"
        class="leader"
        :data-leader="`${uid}-${item.fish.plan.name}`"
        :d="`M${stillTags[i]?.from.x.toFixed(1)} ${stillTags[i]?.from.y.toFixed(1)}L${stillTags[i]?.to.x.toFixed(1)} ${stillTags[i]?.to.y.toFixed(1)}`"
      />
      <g
        v-for="(item, i) in stillShapes"
        :key="item.fish.plan.name"
        class="tag"
        :class="[`state-${states[item.fish.plan.name] ?? 'idle'}`, { root: item.fish.plan.isRoot }]"
        :data-tag="`${uid}-${item.fish.plan.name}`"
        :transform="`translate(${(stillTags[i]?.x ?? item.fish.x).toFixed(1)} ${(stillTags[i]?.y ?? item.fish.y).toFixed(1)}) scale(${k})`"
      >
        <rect
          class="tag-bg"
          :x="-tagWidth(item.fish.plan.name, stateWord(item.fish.plan.name)) / 2"
          y="-13"
          :width="tagWidth(item.fish.plan.name, stateWord(item.fish.plan.name))"
          height="26"
          rx="13"
        />
        <g v-if="showStates" :transform="`translate(${-tagWidth(item.fish.plan.name, stateWord(item.fish.plan.name)) / 2 + 15} 0)`">
          <path v-if="(states[item.fish.plan.name] ?? 'idle') === 'blocked'" class="mark" d="M0 -5L5 0L0 5L-5 0Z" />
          <circle v-else-if="(states[item.fish.plan.name] ?? 'idle') === 'working'" class="mark" r="4.5" />
          <path v-else-if="(states[item.fish.plan.name] ?? 'idle') === 'done'" class="mark mark-line" d="M-4.5 0L-1.5 3.5L4.5 -4" />
          <circle v-else-if="(states[item.fish.plan.name] ?? 'idle') === 'idle'" class="mark mark-line" r="4" />
          <text v-else class="mark-text" y="5" text-anchor="middle">?</text>
        </g>
        <text v-if="showStates" class="tag-text" :x="-tagWidth(item.fish.plan.name, stateWord(item.fish.plan.name)) / 2 + 28" y="5">
          <tspan class="tag-name">{{ item.fish.plan.name }}</tspan>
          <tspan class="tag-state" dx="9">{{ stateWord(item.fish.plan.name) }}</tspan>
        </text>
        <text v-else class="tag-text" text-anchor="middle" y="5"><tspan class="tag-name">{{ item.fish.plan.name }}</tspan></text>
      </g>
      <g
        v-if="plan.stone"
        class="tag root conductor-tag"
        :data-tag="`${uid}-${plan.stone.name}`"
        :transform="`translate(${(stoneTag?.x ?? plan.stone.x).toFixed(1)} ${(stoneTag?.y ?? plan.stone.y + 58).toFixed(1)}) scale(${k})`"
      >
        <rect class="tag-bg" :x="-tagWidth(plan.stone.name, '') / 2" y="-13" :width="tagWidth(plan.stone.name, '')" height="26" rx="13" />
        <text class="tag-text" text-anchor="middle" y="5"><tspan class="tag-name">{{ plan.stone.name }}</tspan></text>
      </g>
    </g>

    <g v-if="showYou" class="you" aria-hidden="true" :transform="`translate(${plan.you.x} ${plan.you.y}) scale(${k}) translate(${-plan.you.x} ${-plan.you.y})`">
      <rect class="you-plate" :x="youPlate.x - youPlate.w / 2" :y="youPlate.y - youPlate.h / 2" :width="youPlate.w" :height="youPlate.h" :rx="youPlate.h / 2" />
      <circle class="you-ring" :cx="plan.you.x" :cy="plan.you.y - 1" r="7" />
      <circle class="you-dot" :cx="plan.you.x" :cy="plan.you.y - 1" r="3" />
      <text class="you-text" :x="plan.you.x + 13" :y="plan.you.y + 5">{{ words.you }}</text>
    </g>
  </svg>
</template>

<style>
/* Not scoped: the ripples and messages are drawn by the animation loop as plain markup. */
.pond {
  width: 100%;
  height: auto;
  overflow: visible;
  -webkit-user-select: none;
  user-select: none;
}

.pond .water-hi {
  stop-color: var(--water-hi);
}

.pond .water-mid {
  stop-color: var(--water-mid);
}

.pond .water-deep {
  stop-color: var(--water-deep);
}

.pond .bank-shadow {
  fill: none;
  stroke: var(--bank-shadow);
  stroke-width: 26;
  filter: blur(6px);
}

.pond .stone {
  stroke: var(--stone-edge);
  stroke-width: 1;
  vector-effect: non-scaling-stroke;
}

.pond .stone-top-0 {
  stop-color: var(--stone-2);
}

.pond .stone-base-0 {
  stop-color: var(--stone-1);
}

.pond .stone-top-1 {
  stop-color: var(--stone-0);
}

.pond .stone-base-1 {
  stop-color: var(--stone-1);
}

.pond .stone-top-2 {
  stop-color: var(--stone-2);
}

.pond .stone-base-2 {
  stop-color: var(--stone-0);
}

.pond .edge {
  fill: none;
  stroke: var(--water-deep);
  stroke-width: 34;
  opacity: 0.75;
}

.pond .sky {
  mix-blend-mode: screen;
  pointer-events: none;
}

.pond .sky-a {
  stop-color: #fff;
  stop-opacity: 0.1;
}

.pond .sky-b {
  stop-color: #fff;
  stop-opacity: 0;
}

.pond .sky-c {
  stop-color: #fff;
  stop-opacity: 0.07;
}

.pond .fish.state-unknown {
  opacity: 0.38;
}

.pond .fish .eyes {
  fill: rgb(20 30 30 / 0.7);
}

.pond .moss {
  fill: var(--moss-fill);
  opacity: 0.85;
}

.pond .water {
  stroke: rgb(15 46 44 / 0.35);
  stroke-width: 2;
}

.pond .fish .dorsal {
  fill: var(--fish-fin);
  opacity: 0.8;
}

.pond .fish .tail {
  opacity: 0.9;
}

.pond .wire.flowing {
  stroke: var(--pellet);
  stroke-width: 3.4;
  opacity: 1;
}

/* Pads ride the water. Each bobs on its own clock (the n-th pad starts later). */
.pond.animating .pad .bob {
  transform-box: fill-box;
  transform-origin: center;
  animation: pond-bob 7s ease-in-out infinite alternate;
}

.pond.animating .pad:nth-child(2n) .bob {
  animation-duration: 8.5s;
  animation-delay: -3s;
}

.pond.animating .pad:nth-child(3n) .bob {
  animation-duration: 9.5s;
  animation-delay: -5s;
}

@keyframes pond-bob {
  from {
    transform: translate(-2px, -1.5px) rotate(-3deg);
  }

  to {
    transform: translate(2px, 1.5px) rotate(3deg);
  }
}

.pond .ripple.wake {
  stroke: rgb(220 240 232 / 0.7);
  stroke-width: 1.3;
}

.pond.full .stone {
  stroke-width: 1.2;
}

.pond .wire {
  fill: none;
  stroke: var(--wire);
  stroke-width: 2.2;
  stroke-dasharray: 2 9;
  stroke-linecap: round;
}

.pond.animating .wire {
  animation: pond-flow 1.6s linear infinite;
}

@keyframes pond-flow {
  to {
    stroke-dashoffset: -22;
  }
}

.pond .pad-leaf {
  fill-opacity: 0.9;
  stroke: rgb(20 40 16 / 0.35);
  stroke-width: 1.2;
}

.pond .pad-hi {
  stop-color: #6f9c4e;
}

.pond .pad-lo {
  stop-color: #3f6a2e;
}

.pond .pad-shadow {
  fill: rgb(0 0 0 / 0.28);
}

.pond .pad-vein {
  fill: none;
  stroke: var(--pad-vein);
  stroke-width: 1;
  opacity: 0.7;
}

.pond .pad-label {
  fill: var(--pad-label);
  font-family: var(--font-code);
  font-variation-settings: 'MONO' 1;
  font-size: calc(15px * var(--k, 1));
  font-weight: 600;
  paint-order: stroke;
  stroke: rgb(6 26 24 / 0.55);
  stroke-width: 3px;
}

.pond .conductor-stone {
  fill: var(--conductor);
  stroke: rgb(0 0 0 / 0.2);
}

.pond .conductor-shadow {
  fill: var(--fish-shadow);
}

.pond .fish-shadow {
  fill: var(--fish-shadow);
}

.pond .fish .body {
  fill: var(--fish-white);
  stroke: rgb(10 30 28 / 0.12);
  stroke-width: 1;
}

/* Fins and tail are thin membranes: translucent, with light rays and a soft edge. */
.pond .fish .tail,
.pond .fish .fins {
  fill: var(--fish-fin);
  fill-opacity: 0.78;
  stroke: rgb(255 255 255 / 0.42);
  stroke-width: 0.7;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.pond .variety-kohaku .patch {
  fill: var(--fish-red);
}

.pond .variety-shiro .patch {
  fill: var(--fish-black);
}

.pond .variety-ogon .body {
  fill: var(--fish-gold);
}

.pond .variety-ogon .patch {
  fill: rgb(255 248 220 / 0.55);
}

.pond .variety-ogon .tail,
.pond .variety-ogon .fins {
  fill: rgb(229 180 64 / 0.6);
}

.pond .variety-asagi .body {
  fill: var(--fish-blue);
}

.pond .variety-asagi .patch {
  fill: rgb(30 50 70 / 0.35);
}

.pond .leaf {
  fill: var(--leaf);
  stroke: var(--leaf-edge);
  stroke-width: 1.2;
}

.pond .ripple {
  fill: none;
  stroke-width: 2;
}

.pond .ripple.post,
.pond .ripple.arrive {
  stroke: var(--ring-post);
}

.pond .ripple.blocked {
  stroke: var(--ring-blocked);
  stroke-width: 2.6;
}

.pond .pellet {
  fill: var(--pellet);
}

.pond .pellet.report {
  fill: var(--pellet-report);
}

.pond .pellet.task {
  fill: var(--leaf);
  stroke: var(--leaf-edge);
}

.pond .pellet-halo {
  fill: none;
  stroke: var(--pellet);
  stroke-width: 1.5;
  opacity: 0.5;
}

.pond .pellet-halo.report {
  stroke: var(--pellet-report);
}

.pond .leader {
  fill: none;
  stroke: var(--tag-bg);
  stroke-width: 1.6;
  stroke-linecap: round;
  opacity: 0.85;
}

.pond .tag-bg {
  fill: var(--tag-bg);
}

.pond .tag-text {
  font-family: var(--font-code);
  font-variation-settings: 'MONO' 1, 'CASL' 0;
  font-size: 15px;
  fill: var(--tag-ink);
}

.pond .tag.root .tag-name {
  font-weight: 700;
}

.pond.compact .tag-state {
  display: none;
}

.pond .tag-state {
  fill: var(--tag-dim);
}

.pond .tag.state-blocked .tag-bg {
  fill: var(--koi-fill);
}

.pond .tag.state-blocked .tag-state,
.pond .tag.state-blocked .tag-text {
  fill: #fff;
}

.pond .mark {
  fill: var(--tag-ink);
}

.pond .mark-line {
  fill: none;
  stroke: var(--tag-ink);
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.pond .tag.state-working .mark {
  fill: #7fe0c7;
}

.pond .tag.state-done .mark-line {
  stroke: var(--leaf);
}

.pond .mark-text {
  fill: var(--tag-dim);
  font-family: var(--font-code);
  font-size: 13px;
}

/* "You are here": a plate on the bank, a ring with a koi-red dot, as on a map. */
.pond .you-plate {
  fill: rgb(6 26 24 / 0.78);
  stroke: rgb(214 236 228 / 0.32);
  stroke-width: 1;
}

.pond .you-ring {
  fill: none;
  stroke: var(--ink);
  stroke-width: 1.8;
}

.pond .you-dot {
  fill: #ff9a80;
}

.pond .you-text {
  fill: var(--ink);
  font-family: var(--font-sans);
  font-variation-settings: 'CASL' 1;
  font-size: 16px;
  font-weight: 650;
}

/* Pointing at a word in the team section: everything else steps back. */
.pond.dim .fish,
.pond.dim .pad .bob,
.pond.dim .wire,
.pond.dim .conductor {
  transition: opacity 0.25s ease;
  opacity: 0.32;
}

.pond.dim .fish.lit,
.pond.dim .pad.lit .bob,
.pond.dim .wire.lit,
.pond.dim .conductor.lit {
  opacity: 1;
}

.pond.dim .wire.lit {
  stroke: #fff;
  stroke-width: 3.2;
}
</style>
