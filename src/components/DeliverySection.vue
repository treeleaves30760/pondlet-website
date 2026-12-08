<script setup lang="ts">
/**
 * Delivery, the page's second set piece. The scene is pinned while the page scrolls past it
 * (native scrolling, `position: sticky`): about three screens play its four beats, each beat's
 * words over the water beside it, and scrolling back plays it backwards. The scene is a function
 * of the scroll position alone (`pond/delivery.ts`), so a jump by link lands on the right frame.
 * Under reduced motion, or without script, the same four beats are four still pictures with their
 * words, nothing pinned (CSS decides, so the first paint is already right).
 *
 * Then the five states, each said once: a tile of its own water where a koi does what the pond
 * does for that state, with its glyph and name, what the state means and what the pond draws.
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import RichText from './RichText.vue'
import DeliveryFrame from './DeliveryFrame.vue'
import Shore from './Shore.vue'
import KoiArt from '@/pond/KoiArt.vue'
import { site } from '@/content/site'
import { ginkgoLeaf, ring, type Point } from '@/pond/geometry'
import { koiAt, speedAt, type HeadPath } from '@/pond/path'
import { BEATS, STILLS, STILL_BOX, TAU, beatOf, sceneBox } from '@/pond/delivery'
import type { Variety } from '@/pond/formation'
import { useI18n } from '@/i18n'

const { t } = useI18n()

/* ---------- The scene: its place in the scroll, 0..1. ---------- */
const progress = ref(0)
const tau = computed(() => progress.value * TAU)
const beat = computed(() => beatOf(tau.value))
const fill = computed(() => Array.from({ length: BEATS }, (_, i) => Math.max(0, Math.min(1, tau.value / (TAU / BEATS) - i))))
const box = ref(sceneBox(1440, 840))
const stillBox = ref({ ...STILL_BOX, ui: 1 })

const track = ref<HTMLElement | null>(null)
const sticky = ref<HTMLElement | null>(null)
const stage = ref<HTMLElement | null>(null)
const slot = ref<HTMLElement | null>(null)
const stillList = ref<HTMLElement | null>(null)
let frame = 0
function measure() {
  frame = 0
  const tr = track.value
  const st = sticky.value
  if (!tr || !st) return
  if (getComputedStyle(st).position === 'sticky') {
    const top = parseFloat(getComputedStyle(st).top) || 0
    const total = Math.max(1, tr.offsetHeight - st.offsetHeight)
    progress.value = Math.max(0, Math.min(1, (top - tr.getBoundingClientRect().top) / total))
    const sg = stage.value
    if (sg && sg.clientWidth > 0) {
      // Wide: the action goes in the stage's slot in the content grid, centred. Narrow: the scene
      // is the part above the words, and the action stands on its bottom edge (the bank).
      const narrow = window.matchMedia('(max-width: 899px)').matches
      const r = sg.getBoundingClientRect()
      const sl = slot.value?.getBoundingClientRect()
      const area = !narrow && sl && sl.width > 0 ? { x: sl.left - r.left, y: sl.top - r.top, w: sl.width, h: sl.height } : undefined
      const next = sceneBox(sg.clientWidth, sg.clientHeight, area, narrow)
      const b = box.value
      if (Math.abs(next.w - b.w) > 0.5 || Math.abs(next.h - b.h) > 0.5 || Math.abs(next.x - b.x) > 0.5 || Math.abs(next.y - b.y) > 0.5 || next.ui !== b.ui) box.value = next
    }
  } else {
    const still = stillList.value?.querySelector('svg')
    if (still && still.clientWidth > 0) {
      const ui = Math.max(1, 12 / ((22 * still.clientWidth) / STILL_BOX.w))
      if (ui !== stillBox.value.ui) stillBox.value = { ...STILL_BOX, ui }
    }
  }
}
function onScroll() {
  if (!frame) frame = requestAnimationFrame(measure)
}

/* ---------- The five state tiles: each a loop in seconds. ---------- */
const TW = 400
const TH = 250
const tileHeads: Record<string, HeadPath> = {
  working: (s) => ({ x: 200 + 118 * Math.sin((2 * Math.PI * s) / 3.2), y: 128 + 52 * Math.sin((4 * Math.PI * s) / 3.2) }),
  blocked: (s) => (s < 0 ? { x: 200, y: 120 - 160 * s } : { x: 200, y: 120 + Math.sin(s * 2.4) * 1.2 }),
  done: (s) => ({ x: 215 + 34 * Math.cos((2 * Math.PI * s) / 9), y: 122 + 22 * Math.sin((2 * Math.PI * s) / 9) }),
  idle: (s) => ({ x: 200 + 78 * Math.sin((2 * Math.PI * s) / 14), y: 125 + 18 * Math.sin((4 * Math.PI * s) / 14) }),
  unknown: (s) => ({ x: 200 + 56 * Math.sin((2 * Math.PI * s) / 22), y: 130 + 14 * Math.sin((4 * Math.PI * s) / 22) }),
}
const tileVariety: Record<string, Variety> = { working: 'kohaku', blocked: 'shiro', done: 'ogon', idle: 'asagi', unknown: 'kohaku' }
/** Seconds since the tiles came into view; under reduced motion a fixed, telling moment. */
const clock = ref(2.2)
const tiles = computed(() =>
  t.delivery.states.map((st) => {
    const id = st.id as keyof typeof tileHeads
    const h = tileHeads[id] as HeadPath
    const now = id === 'blocked' ? clock.value : clock.value + 20
    const s = speedAt(h, now)
    const variety = tileVariety[id] ?? 'kohaku'
    const koi = koiAt(h, now, 14, variety, now * (2.2 + Math.min(s / 25, 7)), 0.08 + Math.min(s / 1500, 0.2), id === 'blocked' ? -2 : now - 30)
    const rings: Array<{ d: string; o: number }> = []
    if (id === 'blocked') {
      for (let i = 0; i < 3; i += 1) {
        const a = (clock.value / 1.4 + i / 3) % 1
        rings.push({ d: ring(200, 110, 20 + a * 80), o: 0.85 * (1 - a) })
      }
    }
    if (id === 'working') {
      for (let i = 1; i <= 5; i += 1) {
        const tk = Math.floor(now / 0.22) * 0.22 - i * 0.22
        const tail = koiAt(h, tk, 14, 'kohaku', 0, 0, now - 30).spine[10] as Point
        const age = now - tk
        rings.push({ d: ring(tail.x, tail.y, 4 + age * 26), o: Math.max(0, 0.6 - age * 0.5) })
      }
    }
    let leaf = ''
    if (id === 'done') {
      const a = koi.spine[4] as Point
      const b = koi.spine[6] as Point
      const m = koi.spine[5] as Point
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1
      leaf = ginkgoLeaf(m.x + ((b.y - a.y) / len) * 40, m.y - ((b.x - a.x) / len) * 40, 15, -0.7 + Math.sin(now * 0.8) * 0.15)
    }
    return { st, koi, rings, leaf, variety }
  }),
)

const tileList = ref<HTMLElement | null>(null)
let tileFrame = 0
let tileStart = 0
let tilesOn = false
let observer: IntersectionObserver | null = null
function tick(now: number) {
  if (!tilesOn) return
  if (!tileStart) tileStart = now - 2200
  clock.value = (now - tileStart) / 1000
  tileFrame = requestAnimationFrame(tick)
}

onMounted(() => {
  requestAnimationFrame(measure)
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onScroll, { passive: true })
  window.addEventListener('hashchange', onScroll)
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  observer = new IntersectionObserver((entries) => {
    const on = entries.some((e) => e.isIntersecting)
    if (on && !tilesOn) {
      tilesOn = true
      tileFrame = requestAnimationFrame(tick)
    } else if (!on) {
      tilesOn = false
      cancelAnimationFrame(tileFrame)
    }
  })
  if (tileList.value) observer.observe(tileList.value)
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll)
  window.removeEventListener('resize', onScroll)
  window.removeEventListener('hashchange', onScroll)
  cancelAnimationFrame(frame)
  cancelAnimationFrame(tileFrame)
  observer?.disconnect()
})

</script>

<template>
  <section id="delivery" class="section delivery" aria-labelledby="delivery-title">
    <!-- The water's two banks, drawn: the ground and its stones over the water's top and bottom. -->
    <Shore class="edge edge-top" />
    <Shore flip class="edge edge-bottom" />
    <!-- The opening: the heading on the left; on the right the figure the whole rule turns on. -->
    <div class="wrap intro">
      <div class="section-head">
        <h2 id="delivery-title">{{ t.delivery.title }}</h2>
        <RichText :text="t.delivery.lede" />
      </div>
      <p class="quiet">
        <span class="figure">{{ t.delivery.quiet.value }}</span>
        <span class="figure-text">{{ t.delivery.quiet.text }}</span>
      </p>
    </div>

    <div ref="track" class="scene-track">
      <div ref="sticky" class="scene-sticky">
        <div ref="stage" class="scene-live">
          <DeliveryFrame id="dl" :tau="tau" :box="box" :label="t.delivery.scene.label" />
        </div>
        <div class="wrap scene-ui">
          <ol ref="stillList" class="beats" :aria-label="t.delivery.scene.stills">
            <li v-for="(s, i) in t.delivery.steps" :key="s.title" :class="{ now: beat === i, past: beat > i }">
              <div class="still"><DeliveryFrame :id="`dl-s${i}`" :tau="STILLS[i] ?? 0" :box="stillBox" /></div>
              <div class="cap">
                <span class="n" aria-hidden="true">{{ String(i + 1).padStart(2, '0') }}</span>
                <h3>{{ s.title }}</h3>
                <RichText :text="s.text" />
              </div>
            </li>
          </ol>
          <div ref="slot" class="slot" aria-hidden="true" />
          <div class="rail" aria-hidden="true">
            <span v-for="(s, i) in t.delivery.steps" :key="s.title" class="seg" :class="{ now: beat === i }">
              <svg viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true" focusable="false"><rect width="100" height="4" class="track" /><rect :width="((fill[i] ?? 0) * 100).toFixed(1)" height="4" class="done" /></svg>
              <b>{{ s.title }}</b>
            </span>
            <span class="hint">{{ t.delivery.scene.scroll }}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="wrap lower">
      <h3 class="states-title">{{ t.delivery.statesTitle }}</h3>
      <p class="states-lede">{{ t.delivery.statesLede }}</p>
      <ul ref="tileList" class="tiles">
        <li v-for="tile in tiles" :key="tile.st.id" :class="`tile-${tile.st.id}`">
          <div class="tile">
            <svg :viewBox="`0 0 ${TW} ${TH}`" aria-hidden="true" focusable="false">
              <rect :width="TW" :height="TH" class="tile-water" />
              <path v-if="tile.st.id === 'blocked'" d="M0 214Q100 200 200 208T400 204V250H0Z" fill="#263533" />
              <path v-for="(r, i) in tile.rings" :key="i" :d="r.d" fill="none" :stroke="tile.st.id === 'blocked' ? '#ff9a80' : '#d6ece4'" stroke-width="2" :opacity="r.o" />
              <g :class="{ deep: tile.st.id === 'unknown' }">
                <KoiArt :id="`tile-${tile.st.id}`" :shape="tile.koi" :variety="tile.variety" />
              </g>
              <path v-if="tile.leaf" :d="tile.leaf" fill="#e2ad2a" stroke="#8a6410" stroke-width="1.2" />
            </svg>
            <p class="tile-name"><span class="glyph" aria-hidden="true">{{ tile.st.glyph }}</span> <code>{{ tile.st.id }}</code><span v-if="tile.st.name !== tile.st.id" class="zh-name">{{ tile.st.name }}</span></p>
          </div>
          <p class="tile-means">{{ tile.st.means }}</p>
          <p class="tile-pond"><span class="visually-hidden">{{ t.delivery.cols.pond }}: </span>{{ tile.st.pond }}</p>
        </li>
      </ul>

      <div class="reference">
        <!--
          The message headers: open, as a plain block beside the table from 1100 px up; below
          that, a disclosure with the site's "+" marker. Two copies, one shown at a time (this
          section is never hydrated, so the switch is CSS); the hidden one is display: none and
          so is out of the accessibility tree too.
        -->
        <div class="headers headers-open">
          <h4 class="headers-title">{{ t.delivery.headersTitle }}</h4>
          <dl>
            <div v-for="h in t.delivery.headers" :key="h.header" class="row">
              <dt><code>{{ h.header }}</code></dt>
              <RichText tag="dd" :text="h.where" />
            </div>
          </dl>
          <p class="more"><a :href="site.docs.concepts">docs/concepts.md</a></p>
        </div>
        <details class="fold headers headers-fold">
          <summary>{{ t.delivery.headersTitle }}</summary>
          <dl>
            <div v-for="h in t.delivery.headers" :key="h.header" class="row">
              <dt><code>{{ h.header }}</code></dt>
              <RichText tag="dd" :text="h.where" />
            </div>
          </dl>
          <p class="more"><a :href="site.docs.concepts">docs/concepts.md</a></p>
        </details>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* The section is water from edge to edge, in both themes, like the first screen. */
.delivery {
  --ink: #eef5f1;
  --ink-2: #c9dcd5;
  --ink-3: #abc5bd;
  --line: rgb(214 236 228 / 0.18);
  --line-2: rgb(214 236 228 / 0.32);
  --teal: #7cc6b9;
  --teal-ink: #9fdccf;
  --surface: rgb(6 26 24 / 0.6);

  /*
   * The water begins one space below the team section, and its edges are shores: the ground's
   * bank with its stones lies over the water's top and bottom (Shore.vue), as at the footer.
   */
  position: relative;
  margin-top: var(--space-4);
  padding-block: calc(max(64px, 6.25vw) + var(--space-3)) calc(var(--space-5) + max(64px, 6.25vw));
  color: var(--ink);
  color-scheme: dark;
  background:
    radial-gradient(60% 40% at 70% 20%, #1d5a53 0%, rgb(29 90 83 / 0) 70%),
    linear-gradient(180deg, #0f3a36 0%, #0b2c29 100%);
}

.edge {
  position: absolute;
  left: 0;
  top: 0;
}

.edge-bottom {
  top: auto;
  bottom: 0;
}

/*
 * The opening's right half: 800 ms, set large on the water, inside the ring of quiet that closes
 * in the scene below. It draws itself in as the section arrives (scroll-driven; static without).
 */
.quiet {
  display: grid;
  justify-items: start;
  gap: 0.8rem;
  margin-bottom: var(--space-3);
}

/*
 * The ring is the figure's own box, an ellipse: the padding keeps every corner of the digits
 * inside it, and the sentence starts below it.
 */
.figure {
  position: relative;
  padding: 0.3em 0.55em;
  font-size: clamp(3rem, 1.2rem + 5.4vw, 8.5rem);
  font-weight: 800;
  font-variation-settings: 'CASL' 1, 'MONO' 0;
  line-height: 0.9;
  letter-spacing: -0.03em;
  white-space: nowrap;
}

.figure::after {
  content: '';
  position: absolute;
  inset: 0;
  border: 2px solid rgb(159 220 207 / 0.5);
  border-radius: 50%;
  pointer-events: none;
}

.figure-text {
  max-width: 24rem;
  color: var(--ink-2);
}

@media (min-width: 900px) {
  .intro {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: end;
    column-gap: var(--space-5);
  }

  .quiet {
    margin: 0 0 var(--space-4);
  }
}

@media (prefers-reduced-motion: no-preference) {
  @supports (animation-timeline: view()) {
    .figure::after {
      animation: quiet-ring linear both;
      animation-timeline: view();
      animation-range: entry 20% cover 50%;
    }
  }
}

@keyframes quiet-ring {
  from {
    scale: 1.5;
    opacity: 0;
  }
}

/*
 * The four beats. First as stills (reduced motion, no script): pictures with their words, four
 * in a row from 1100 px. Then, where motion is welcome and script runs, the pinned scene.
 */
.scene-track {
  position: relative;
  margin-top: var(--space-3);
}

.scene-live,
.rail,
.slot {
  display: none;
}

/*
 * The stills are drawn large enough that their labels need no more than the live scene's scale
 * (12 px at most 1.25 times their size): two by two from 1100 px, one column (at most 36rem) below,
 * and on a phone from edge to edge.
 */
.beats {
  list-style: none;
  display: grid;
  grid-template-columns: minmax(0, 36rem);
  gap: var(--space-4) var(--space-4);
  margin: 0;
  padding: 0;
}

@media (min-width: 1100px) {
  .beats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .beats {
    grid-template-columns: minmax(0, 1fr);
  }

  .still {
    margin-inline: calc(-1 * var(--gutter));
  }

  .still :deep(svg) {
    border-radius: 0;
  }
}

.beats li {
  display: grid;
  gap: 0.9rem;
  align-content: start;
}

.still :deep(svg) {
  width: 100%;
  height: auto;
  aspect-ratio: 800 / 855;
  border-radius: var(--radius);
  box-shadow: 0 30px 60px -30px rgb(0 0 0 / 0.7);
}

.cap {
  display: grid;
  gap: 0.35rem;
  align-content: start;
}

.cap h3 {
  font-size: var(--step-1);
  color: var(--ink);
}

.cap :deep(p) {
  color: var(--ink-2);
  font-size: var(--step--1);
  line-height: 1.55;
}

.n {
  font-family: var(--font-code);
  font-weight: 700;
  color: var(--teal-ink);
  font-size: var(--step--1);
  letter-spacing: 0.08em;
}

@media (prefers-reduced-motion: no-preference) and (scripting: enabled) {
  /* The sticky screen plus 2.4 screens of travel: a beat every 0.6 of a screen of scrolling. */
  .scene-track {
    height: calc(100svh + 240svh);
  }

  .scene-sticky {
    position: sticky;
    top: 3.75rem;
    height: calc(100svh - 3.75rem);
    overflow: hidden;
    /*
     * The scene's own water fades in from the section's over its first 4rem, so the opening's
     * water runs on into it with no band (a background matter: nothing in the scene moves).
     */
    mask-image: linear-gradient(180deg, transparent 0, #000 4rem);
  }

  .scene-live {
    display: block;
    position: absolute;
    inset: 0;
  }

  .scene-live :deep(svg) {
    width: 100%;
    height: 100%;
  }

  /* Deeper water under the words, so they read; the scene stays open to the right. */
  .scene-live::after {
    content: '';
    position: absolute;
    inset: 0;
    pointer-events: none;
    background:
      linear-gradient(90deg, rgb(7 30 28 / 0.92) 0, rgb(7 30 28 / 0.7) 26%, rgb(7 30 28 / 0) 50%);
  }

  /*
   * Wide: the words in the grid's first column, the stage in the second. The stage is a slot of
   * at most 56rem, centred in its column and in the height; the scene puts its action there
   * (measure, sceneBox), so at every width it sits inside the content grid, never in a corner.
   */
  .scene-ui {
    position: relative;
    height: 100%;
    display: grid;
    grid-template-columns: min(30rem, 36%) minmax(0, 1fr);
    grid-template-rows: 1fr auto auto 1fr;
    column-gap: var(--space-4);
    row-gap: var(--space-3);
  }

  .beats {
    grid-template-columns: minmax(0, 1fr);
    grid-column: 1;
    grid-row: 2;
  }

  .slot {
    display: block;
    grid-column: 2;
    grid-row: 1 / -1;
    justify-self: center;
    align-self: center;
    width: min(100%, 56rem);
    height: calc(100% - 2 * var(--space-3));
    pointer-events: none;
  }

  .beats li {
    grid-area: 1 / 1;
    opacity: 0;
    transform: translateY(0.9rem);
    transition:
      opacity 0.4s ease,
      transform 0.4s ease;
  }

  .beats li.now {
    opacity: 1;
    transform: none;
  }

  .still {
    display: none;
  }

  .cap {
    gap: 0.6rem;
  }

  .cap h3 {
    font-size: var(--step-3);
    line-height: 1.05;
  }

  .cap :deep(p) {
    font-size: var(--step-0);
    line-height: 1.6;
  }

  .n {
    font-size: var(--step-0);
  }

  .rail {
    display: grid;
    grid-column: 1;
    grid-row: 3;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.5rem 0.6rem;
  }

  .seg {
    display: grid;
    gap: 0.35rem;
    font-size: var(--step--1);
    color: var(--ink-3);
  }

  .seg svg {
    display: block;
    width: 100%;
    height: 3px;
    border-radius: 2px;
  }

  .seg .track {
    fill: rgb(214 236 228 / 0.2);
  }

  .seg .done {
    fill: var(--teal);
  }

  .seg b {
    font-weight: 600;
  }

  .seg.now b {
    color: var(--ink);
  }

  .hint {
    grid-column: 1 / -1;
    font-size: var(--step--1);
    color: var(--ink-3);
  }

  /*
   * Narrow screens: the scene fills everything above the words, its action standing on the
   * scene's bottom edge, and the words stand on the bank under it. No empty band, at any height.
   */
  @media (max-width: 899px) {
    .scene-sticky {
      display: flex;
      flex-direction: column;
      background: #263533;
    }

    .scene-live {
      position: relative;
      inset: auto;
      flex: 1 1 auto;
      min-height: 0;
    }

    .scene-live::after {
      background: none;
    }

    .scene-ui {
      flex: 0 0 auto;
      height: auto;
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: none;
      padding-block: var(--space-2) var(--space-3);
    }

    .beats,
    .rail {
      grid-column: 1;
      grid-row: auto;
    }

    .slot {
      display: none;
    }

    .cap h3 {
      font-size: var(--step-2);
    }

    .cap :deep(p) {
      font-size: var(--step--1);
    }

    .hint {
      display: none;
    }
  }
}


.lower {
  margin-top: var(--space-4);
}

.states-title {
  font-size: var(--step-2);
}

.states-lede {
  color: var(--ink-2);
  max-width: 46em;
  margin: 0.5rem 0 1.4rem;
}

.tiles {
  list-style: none;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 19rem), 1fr));
}

/* From 1100 px the five states stand in one row. */
@media (min-width: 1100px) {
  .tiles {
    grid-template-columns: repeat(5, minmax(0, 1fr));
  }
}

.tiles {
  gap: 1.2rem;
  margin: 0;
  padding: 0;
}

.tiles li {
  display: grid;
  gap: 0.5rem;
  align-content: start;
}

.tile {
  position: relative;
  border-radius: 14px;
  overflow: hidden;
  border: 1px solid rgb(214 236 228 / 0.22);
  box-shadow:
    0 18px 36px -20px rgb(0 0 0 / 0.8),
    inset 0 1px 0 rgb(255 255 255 / 0.06);
}

.tile svg {
  display: block;
  width: 100%;
  height: auto;
}

.tile-water {
  fill: #154843;
}

.deep {
  opacity: 0.38;
  filter: blur(1.6px);
}

/*
 * The name sits on a strip of the tile's water above the picture, not over it, so the koi's
 * loop never passes under it (at five tiles in a row the pill would cover a third of the water).
 */
.tile {
  display: flex;
  flex-direction: column-reverse;
  background: #154843;
}

.tile-name {
  align-self: flex-start;
  margin: 0.55rem 0.7rem 0;
  padding: 0.15rem 0.65rem;
  border-radius: 999px;
  background: rgb(6 26 24 / 0.8);
  font-family: var(--font-code);
  font-size: var(--step--1);
  font-weight: 650;
}

.tile-blocked .glyph {
  color: #ff9a80;
}

.tile-working .glyph {
  color: #7cc6b9;
}

.tile-done .glyph {
  color: #e9bd4c;
}

/* Each state once: its name and glyph on its water, what it means, then what the pond draws. */
.tile-means {
  color: var(--ink);
  font-size: var(--step--1);
  line-height: 1.45;
}

.tile-pond {
  color: var(--ink-3);
  font-size: var(--step--1);
  line-height: 1.45;
}

.tile-name code {
  background: none;
  padding: 0;
  color: inherit;
  font-size: inherit;
}

.zh-name {
  margin-left: 0.45em;
  font-family: var(--font-zh);
  font-weight: 400;
  color: var(--ink-2);
}

.reference {
  margin-top: var(--space-4);
  max-width: 62rem;
}

.glyph {
  font-family: var(--font-term);
}

/* From 1100 px the headers stand open beside the table; below, they fold behind a "+". */
.headers-fold {
  display: none;
}

.headers-title {
  font-size: var(--step-0);
  font-weight: 600;
  padding-block: 0.6rem 0.2rem;
}

@media (max-width: 1099px) {
  .headers-open {
    display: none;
  }

  .headers-fold {
    display: block;
  }
}

dl {
  display: grid;
  gap: 0.8rem 2.5rem;
  margin: 0.6rem 0 0;
}

@media (min-width: 1100px) {
  .headers-open dl {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

dt code {
  font-size: var(--step--1);
  background: rgb(0 0 0 / 0.35);
  padding: 0.2em 0.55em;
}

dd {
  margin: 0.2rem 0 0;
  color: var(--ink-2);
  font-size: var(--step--1);
}



</style>
