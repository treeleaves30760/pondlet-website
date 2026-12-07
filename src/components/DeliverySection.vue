<script setup lang="ts">
/**
 * Delivery, as a scene on full-bleed water. One picture, four beats, driven by the visitor's
 * scroll through the section (scrolling back rewinds): (1) a message waits at the bank on your
 * side while the developer koi works out in the pond; (2) a second message arrives and the two
 * gather into one; (3) the fish comes idle near the bank and the message goes in; (4) the fish
 * starts working on it and the message is marked delivered. The four step texts light with the
 * beats. Without script, or under reduced motion, the last beat is shown with every caption.
 *
 * Then the five states as a feature: each a tile of its own water where a koi does what the
 * pond does for that state, with its glyph and name; the table stays under them as reference.
 * Every fish is the site's one koi (`pond/path.ts` + `KoiArt`), its body laid along the path its
 * head came by, so a turn is a curve and nothing folds.
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import RichText from './RichText.vue'
import KoiArt from '@/pond/KoiArt.vue'
import { site } from '@/content/site'
import { ginkgoLeaf, lilyPad, padVeins, ring, type Point } from '@/pond/geometry'
import { bezier, koiAt, mix, smooth, speedAt, type HeadPath } from '@/pond/path'
import type { Variety } from '@/pond/formation'
import { useI18n } from '@/i18n'

const { t } = useI18n()

/* ---------- The scene: scene time tau runs 0..10, four beats of 2.5 each. ---------- */
const C = { x: 1020, y: 250 }
const R = { x: 760, y: 455 }
const W = (2 * Math.PI) / 2.5
const loop = (tau: number): Point => ({ x: C.x + 240 * Math.sin(W * tau), y: C.y + 95 * Math.sin(2 * W * tau) })
const head: HeadPath = (tau) => {
  if (tau <= 5) return loop(tau)
  if (tau <= 6.5) return bezier(C, { x: C.x + 160, y: C.y + 130 }, { x: R.x + 130, y: R.y - 70 }, R, smooth((tau - 5) / 1.5))
  if (tau <= 8) return { x: R.x + Math.sin(tau * 2) * 2, y: R.y + Math.cos(tau * 1.7) * 1.5 }
  return bezier(R, { x: R.x - 110, y: R.y + 40 }, { x: R.x - 120, y: R.y - 200 }, { x: R.x + 120, y: R.y - 300 }, smooth((tau - 8) / 2))
}
const BANK = { x: 560, y: 520 }

/** Where the scroll has the scene: 0..1. Without script or motion, the end. */
const progress = ref(1)
const scrub = ref(false)
const tau = computed(() => progress.value * 10)
const beat = computed(() => (scrub.value ? Math.min(3, Math.floor(tau.value / 2.5)) : -1))

const fish = computed(() => {
  const s = speedAt(head, tau.value)
  const amp = 0.06 + Math.min(s / 1800, 0.2)
  return koiAt(head, tau.value, 16, 'kohaku', tau.value * (3 + Math.min(s / 60, 6)), amp, -10)
})
const fishState = computed(() => (tau.value > 6.4 && tau.value < 8 ? 'idle' : 'working'))
const chip = computed(() => {
  const p = fish.value.spine[5] as Point
  return { x: p.x, y: p.y - 62 }
})

/** The messages: m1 waits at the bank; m2 slides in along the bank and they gather; then in. */
const m1 = computed(() => {
  const k = tau.value
  if (k < 6.5) return { ...BANK, s: 1, o: 1 }
  if (k < 7.3) {
    const u = smooth((k - 6.5) / 0.8)
    const nose = head(k)
    return { ...mix(BANK, { x: nose.x - 30, y: nose.y + 10 }, u), s: 1 - u * 0.5, o: 1 - Math.max(0, (u - 0.8) * 5) }
  }
  return { ...BANK, s: 0.5, o: 0 }
})
const m2 = computed(() => {
  const k = tau.value
  if (k < 2.5) return { x: 1700, y: 540, o: 0 }
  if (k < 4.2) {
    const u = smooth((k - 2.5) / 1.7)
    return { x: 1640 + (BANK.x + 18 - 1640) * u, y: 540 + Math.sin(u * Math.PI * 3) * 6 * (1 - u) - 12 * u, o: 1 }
  }
  if (k < 4.8) return { x: BANK.x + 18 * (1 - smooth((k - 4.2) / 0.6)), y: BANK.y - 12 * (1 - smooth((k - 4.2) / 0.6)), o: 1 - smooth((k - 4.2) / 0.6) }
  return { x: BANK.x, y: BANK.y, o: 0 }
})
const gathered = computed(() => tau.value >= 4.6 && tau.value < 6.6)
const ripples = computed(() => {
  const out: Array<{ d: string; o: number }> = []
  for (const [at, x, y] of [[7.25, R.x - 20, R.y + 10]] as const) {
    const age = tau.value - at
    if (age < 0 || age > 1.6) continue
    for (let i = 0; i < 3; i += 1) {
      const a = age - i * 0.25
      if (a > 0) out.push({ d: ring(x, y, 14 + a * 70), o: Math.max(0, 0.7 - a * 0.45) })
    }
  }
  return out
})

/** The bank: stones along the bottom, deterministic. */
const stones = (() => {
  const out: Array<{ cx: number; cy: number; rx: number; ry: number; r: number }> = []
  let seed = 7
  const rand = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280)
  for (let x = -20; x < 1640; x += 26 + rand() * 30) {
    out.push({ cx: x, cy: 560 + rand() * 70, rx: 18 + rand() * 22, ry: 11 + rand() * 12, r: rand() * 60 - 30 })
  }
  return out
})()

const track = ref<HTMLElement | null>(null)
const sticky = ref<HTMLElement | null>(null)
let frame = 0
function measure() {
  frame = 0
  if (!track.value || !sticky.value) return
  const rect = track.value.getBoundingClientRect()
  const total = Math.max(1, track.value.offsetHeight - sticky.value.offsetHeight)
  progress.value = Math.max(0, Math.min(1, -rect.top / total))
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
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduce) return
  scrub.value = true
  requestAnimationFrame(measure)
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onScroll, { passive: true })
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
  cancelAnimationFrame(frame)
  cancelAnimationFrame(tileFrame)
  observer?.disconnect()
})

const f1 = (n: number) => n.toFixed(1)
/** The plate under "you": the word at 30 units, about 0.62 em a Latin letter, 1 em a Han character. */
const youW = computed(() => [...t.pond.you].reduce((w, c) => w + ((c.codePointAt(0) ?? 0) > 0x2e80 ? 30 : 18.6), 0) + 40)
</script>

<template>
  <section id="delivery" class="section delivery" aria-labelledby="delivery-title">
    <div class="wrap">
      <div class="section-head">
        <h2 id="delivery-title">{{ t.delivery.title }}</h2>
        <RichText :text="t.delivery.lede" />
      </div>
    </div>

    <div ref="track" class="scene-track" :class="{ scrub }">
      <div ref="sticky" class="scene-sticky">
        <div class="wrap scene-wrap">
          <figure class="scene">
            <svg viewBox="0 0 1600 660" role="img" aria-labelledby="dl-title" preserveAspectRatio="xMidYMid slice">
              <title id="dl-title">{{ t.delivery.scene.label }}</title>
              <defs>
                <radialGradient id="dl-water" cx="62%" cy="38%" r="75%">
                  <stop offset="0%" stop-color="#22625a" />
                  <stop offset="100%" stop-color="#0d3330" />
                </radialGradient>
                <radialGradient id="dl-pad" cx="45%" cy="40%" r="70%">
                  <stop offset="0%" stop-color="#6f9c4e" />
                  <stop offset="100%" stop-color="#3f6a2e" />
                </radialGradient>
              </defs>
              <rect width="1600" height="660" fill="url(#dl-water)" />
              <!-- A pad far out: #review, where the second message comes from. -->
              <path :d="lilyPad(1385, 120, 48, 2.4)" transform="translate(6 9)" fill="rgb(0 0 0 / 0.25)" />
              <path :d="lilyPad(1385, 120, 48, 2.4)" fill="url(#dl-pad)" fill-opacity="0.92" stroke="rgb(20 40 16 / 0.35)" />
              <path :d="padVeins(1385, 120, 48, 2.4)" fill="none" stroke="#9cc47a" stroke-width="1" opacity="0.7" />
              <text x="1385" y="200" class="scene-label" text-anchor="middle">#review</text>
              <!-- Ripples where the message goes in. -->
              <path v-for="(r, i) in ripples" :key="`r${i}`" :d="r.d" fill="none" stroke="#d6ece4" stroke-width="2" :opacity="r.o" />
              <!-- The developer koi. -->
              <KoiArt id="dl-fish" :shape="fish" variety="kohaku" />
              <g :transform="`translate(${f1(chip.x)} ${f1(chip.y)})`" class="scene-chip">
                <rect x="-74" y="-17" width="148" height="34" rx="17" />
                <circle v-if="fishState === 'working'" cx="-52" cy="0" r="6" class="chip-working" />
                <circle v-else cx="-52" cy="0" r="5.5" class="chip-idle" />
                <text x="-38" y="6">{{ fishState === 'working' ? t.delivery.scene.working : t.delivery.scene.idle }}</text>
              </g>
              <!-- Your bank. -->
              <path d="M0 540Q200 512 420 532T860 528T1300 536T1600 524V660H0Z" fill="#263533" />
              <ellipse v-for="(s, i) in stones" :key="`s${i}`" :cx="f1(s.cx)" :cy="f1(s.cy)" :rx="f1(s.rx)" :ry="f1(s.ry)" :transform="`rotate(${f1(s.r)} ${f1(s.cx)} ${f1(s.cy)})`" fill="#3b4e4b" stroke="rgb(0 0 0 / 0.3)" stroke-width="2" />
              <!-- The messages. -->
              <g v-if="m2.o > 0" :transform="`translate(${f1(m2.x)} ${f1(m2.y)})`" :opacity="m2.o" class="letter">
                <rect x="-26" y="-18" width="52" height="36" rx="6" />
                <path d="M-26 -13L0 4L26 -13" />
              </g>
              <g v-if="m1.o > 0" :transform="`translate(${f1(m1.x)} ${f1(m1.y)}) scale(${f1(m1.s)})`" :opacity="m1.o" class="letter">
                <rect v-if="gathered" x="-20" y="-25" width="52" height="36" rx="6" class="behind" />
                <rect x="-26" y="-18" width="52" height="36" rx="6" />
                <path d="M-26 -13L0 4L26 -13" />
              </g>
              <g v-if="tau < 6.6" :transform="`translate(${BANK.x} ${BANK.y - 52})`" class="scene-chip">
                <rect :x="gathered ? -118 : -56" y="-17" :width="gathered ? 236 : 112" height="34" rx="17" />
                <text text-anchor="middle" y="6">{{ gathered ? t.delivery.scene.gathered : t.delivery.scene.waiting }}</text>
              </g>
              <g v-if="tau >= 7.3 && tau < 8.2" :transform="`translate(${f1(chip.x)} ${f1(chip.y - 44)})`" class="scene-chip">
                <rect x="-62" y="-17" width="124" height="34" rx="17" />
                <text text-anchor="middle" y="6">{{ t.delivery.scene.typed }}</text>
              </g>
              <g v-if="tau >= 8.2" :transform="`translate(${f1(chip.x)} ${f1(chip.y - 44)})`" class="scene-chip done">
                <rect x="-80" y="-17" width="160" height="34" rx="17" />
                <path d="M-58 0L-52 6L-42 -6" />
                <text x="-32" y="6">{{ t.delivery.scene.delivered }}</text>
              </g>
              <!-- "you", on your bank: set on a plate of its own so the pebbles never run through it. -->
              <g :transform="`translate(${BANK.x - 150} 600)`" class="scene-chip you-chip">
                <rect :x="-youW / 2" y="-24" :width="youW" height="48" rx="24" />
                <text text-anchor="middle" y="10" class="scene-you">{{ t.pond.you }}</text>
              </g>
            </svg>
          </figure>
          <ol class="beats" :class="{ all: !scrub }">
            <li v-for="(s, i) in t.delivery.steps" :key="s.title" :class="{ now: beat === i, past: beat > i }">
              <span class="n" aria-hidden="true">{{ i + 1 }}</span>
              <h3>{{ s.title }}</h3>
              <RichText :text="s.text" />
            </li>
          </ol>
          <p v-if="scrub" class="hint">{{ t.delivery.scene.scroll }}</p>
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
            <p class="tile-name"><span class="glyph" aria-hidden="true">{{ tile.st.glyph }}</span> {{ tile.st.name }}</p>
          </div>
          <p class="tile-pond">{{ tile.st.pond }}</p>
        </li>
      </ul>

      <div class="reference">
        <table>
          <thead>
            <tr>
              <th scope="col"><span class="visually-hidden">{{ t.delivery.cols.glyph }}</span></th>
              <th scope="col">{{ t.delivery.cols.state }}</th>
              <th scope="col">{{ t.delivery.cols.means }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="s in t.delivery.states" :key="s.id" :class="`st-${s.id}`">
              <td class="glyph" aria-hidden="true">{{ s.glyph }}</td>
              <th scope="row"><code>{{ s.id }}</code><span v-if="s.name !== s.id" class="zh-name">{{ s.name }}</span></th>
              <td>{{ s.means }}</td>
            </tr>
          </tbody>
        </table>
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
   * The water begins one space below the team section, and its edge is a shore, not a line:
   * the page's ground runs into the water over the first 7rem (a gradient from --bg), so there
   * is no hard seam and no band of empty colour above the opener.
   */
  margin-top: var(--space-4);
  padding-block: calc(var(--space-4) + 2rem) var(--space-5);
  color: var(--ink);
  color-scheme: dark;
  background:
    linear-gradient(180deg, var(--bg) 0, rgb(15 58 54 / 0) 7rem),
    radial-gradient(60% 40% at 70% 20%, #1d5a53 0%, rgb(29 90 83 / 0) 70%),
    linear-gradient(180deg, #0f3a36 0%, #0b2c29 100%);
}

.scene-track.scrub {
  height: 140vh;
}

.scene-track.scrub .scene-sticky {
  position: sticky;
  top: 3.75rem;
  min-height: calc(100svh - 3.75rem);
  display: grid;
  align-content: center;
}

.scene-wrap {
  display: grid;
  gap: 1rem;
}

.scene {
  margin: 0;
}

.scene svg {
  display: block;
  width: 100%;
  height: auto;
  max-height: 56svh;
  aspect-ratio: 1600 / 660;
  border-radius: var(--radius);
  box-shadow: 0 30px 60px -30px rgb(0 0 0 / 0.7);
}

.scene-label {
  fill: #eaf2ec;
  font-family: var(--font-code);
  font-size: 22px;
  font-weight: 600;
}

.scene-you {
  fill: #eef5f1;
  font-family: var(--font-sans);
  font-size: 30px;
  font-weight: 650;
}

.scene-chip rect {
  fill: rgb(6 26 24 / 0.86);
  stroke: rgb(214 236 228 / 0.3);
}

.scene-chip text {
  fill: #eef5f1;
  font-family: var(--font-code);
  font-size: 22px;
}

.scene-chip.done rect {
  stroke: #9fdccf;
}

.scene-chip.done path {
  fill: none;
  stroke: #9fdccf;
  stroke-width: 3;
}

.chip-working {
  fill: #7cc6b9;
}

.chip-idle {
  fill: none;
  stroke: #c9dcd5;
  stroke-width: 2.5;
}

.letter rect {
  fill: #eef5f1;
  stroke: #7cc6b9;
  stroke-width: 3;
}

.letter .behind {
  fill: #d8e6e0;
}

.letter path {
  fill: none;
  stroke: #2b6b64;
  stroke-width: 3;
  stroke-linejoin: round;
}

.beats {
  list-style: none;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--space-3);
  margin: 0;
  padding: 0;
}

.beats li {
  display: grid;
  gap: 0.3rem;
  align-content: start;
  padding-top: 0.7rem;
  border-top: 3px solid var(--line-2);
  color: var(--ink-3);
  transition:
    color 0.3s ease,
    border-color 0.3s ease;
}

.beats li.past {
  border-top-color: color-mix(in oklab, var(--teal) 50%, var(--line-2));
}

.beats li.now,
.beats.all li {
  border-top-color: var(--teal);
  color: var(--ink-2);
}

.beats h3 {
  font-size: var(--step-1);
  color: var(--ink);
}

.beats :deep(p) {
  font-size: var(--step--1);
  line-height: 1.5;
}

.n {
  font-family: var(--font-code);
  font-weight: 700;
  color: var(--teal-ink);
  font-size: var(--step--1);
}

.hint {
  font-size: var(--step--1);
  color: var(--ink-3);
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

.tile-pond {
  color: var(--ink-2);
  font-size: var(--step--1);
  line-height: 1.45;
}

.reference {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
  gap: var(--space-4);
  margin-top: var(--space-4);
  align-items: start;
}

table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--step--1);
}

th,
td {
  text-align: left;
  vertical-align: baseline;
  padding: 0.6rem 0.8rem 0.6rem 0;
  border-bottom: 1px solid var(--line);
}

thead th {
  font-weight: 500;
  color: var(--ink-3);
}

tbody th {
  white-space: nowrap;
}

.zh-name {
  display: block;
  font-weight: 400;
  color: var(--ink-3);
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
  gap: 0.8rem;
  margin: 0.6rem 0 0;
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

@media (max-width: 1099px) {
  .beats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .reference {
    grid-template-columns: 1fr;
  }
}

/* On a phone the scene is cropped to its middle; only the current beat's words show. */
@media (max-width: 640px) {
  .scene svg {
    aspect-ratio: 1 / 1;
    max-height: 48svh;
  }

  .scrub .beats {
    grid-template-columns: 1fr;
  }

  .scrub .beats li:not(.now) {
    display: none;
  }

  .beats:not(.all) li.now {
    border-top-color: var(--teal);
  }
}
</style>
