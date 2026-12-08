<script setup lang="ts">
/**
 * The first screen is the pond: open water from edge to edge, the headline on it, the school
 * swimming around the type, and the replay's chapters and transcript docked in a panel on the
 * water. The replay plays by itself while it is on screen (never under reduced motion), and
 * stops looping once the visitor takes the controls.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import Pond from '@/pond/Pond.vue'
import RichText from './RichText.vue'
import TermText from './TermText.vue'
import reviewTeam from '@/content/captured/teams/review-team.toml?raw'
import { site } from '@/content/site'
import { chapters, endStates, type Chapter } from '@/content/replay'
import { readTeam } from '@/content/teamfile'
import { useI18n } from '@/i18n'
import type { AgentState } from '@/pond/sim'
import { FIRST_SCREEN_EDGE, measureHeroBoxes } from '@/pond/measure'

const { t } = useI18n()
const team = readTeam(reviewTeam)

/**
 * The prerendered page is the state the replay starts in: chapter 1, shown whole (it is one
 * moment). With motion the replay then plays on from there, so the first paint never swaps
 * chapters; without script or motion the visitor steps through the chapters from here.
 */
const chapterIndex = ref(0)
const stepIndex = ref((chapters[0] as Chapter).steps.length - 1)
const states = ref<Record<string, AgentState>>(endStates(chapters[0] as Chapter))
const playing = ref(false)
const motion = ref(false)
const frozen = ref(false)
/** The visitor has chosen a chapter or pressed pause: no more looping on our own. */
const tookOver = ref(false)
const inView = ref(false)
const hero = ref<HTMLElement | null>(null)
const pond = ref<InstanceType<typeof Pond> | null>(null)
const transcript = ref<HTMLElement | null>(null)
let timer: ReturnType<typeof setTimeout> | undefined
let observer: IntersectionObserver | null = null
let started = false

const chapter = computed(() => chapters[chapterIndex.value] as Chapter)
/** The transcript so far, one entry per printed line (so a wrapped line hangs at its own start). */
const lines = computed(() =>
  chapter.value.steps
    .slice(0, stepIndex.value + 1)
    .flatMap((s) => s.lines)
    .flatMap((l) => (l.kind === 'command' ? [l] : l.text.split('\n').map((text) => ({ kind: l.kind, text })))),
)
const describe = computed(() => t.pond.describe[chapter.value.id])
const atEnd = computed(() => chapterIndex.value === chapters.length - 1 && stepIndex.value === chapter.value.steps.length - 1)

function applyStep(index: number) {
  const s = chapter.value.steps[index]
  if (!s) return
  stepIndex.value = index
  if (s.states) states.value = { ...states.value, ...s.states }
  for (const beat of s.beats ?? []) {
    if ('send' in beat) void pond.value?.send(beat.send[0], beat.send[1], beat.send[2] ?? 'message')
    else pond.value?.ripple(beat.ripple, 'post')
  }
  void nextTick(() => {
    if (transcript.value) transcript.value.scrollTop = transcript.value.scrollHeight
  })
}

function schedule() {
  clearTimeout(timer)
  if (!playing.value || !inView.value) return
  const s = chapter.value.steps[stepIndex.value]
  timer = setTimeout(() => {
    if (stepIndex.value + 1 < chapter.value.steps.length) applyStep(stepIndex.value + 1)
    else if (chapterIndex.value + 1 < chapters.length) startChapter(chapterIndex.value + 1)
    else if (!tookOver.value) startChapter(0)
    else {
      playing.value = false
      return
    }
    schedule()
  }, (s?.hold ?? 1) * 1000)
}

function startChapter(index: number) {
  chapterIndex.value = index
  states.value = { ...(chapters[index] as Chapter).from }
  applyStep(0)
}

/**
 * On a phone the pond sits above the panel and both fit one screen: a chapter chosen with the pond
 * scrolled out of sight brings it back into view, so the visitor sees what the chapter plays.
 */
function showPond() {
  const box = hero.value?.querySelector('.pond-box')
  if (!box || !window.matchMedia('(max-width: 640px)').matches) return
  const header = document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0
  const top = box.getBoundingClientRect().top
  if (top < header - 1) window.scrollBy({ top: top - header, behavior: motion.value ? 'smooth' : 'instant' })
}

/** Choosing a chapter: play it from its start, or (without motion) show it whole. */
function choose(index: number) {
  tookOver.value = true
  showPond()
  if (!motion.value) {
    chapterIndex.value = index
    stepIndex.value = (chapters[index] as Chapter).steps.length - 1
    states.value = endStates(chapters[index] as Chapter)
    return
  }
  // Paused stays paused: the chapter is shown from its start, and the visitor steps through it.
  if (!playing.value) {
    clearTimeout(timer)
    startChapter(index)
    return
  }
  frozen.value = false
  startChapter(index)
  playing.value = true
  schedule()
}

/** Pointing at the water: the pond answers (fine pointers on move, every pointer on touch). */
let lastPoint = 0
function onPoint(event: PointerEvent) {
  if (!motion.value || frozen.value) return
  if ((event.target as Element | null)?.closest('a, button, .dock, .text, .title')) return
  const now = performance.now()
  const move = event.type === 'pointermove'
  if (move && (event.pointerType !== 'mouse' || now - lastPoint < 650)) return
  lastPoint = now
  pond.value?.attend(event.clientX, event.clientY)
}

function toggle() {
  tookOver.value = true
  if (playing.value) {
    playing.value = false
    frozen.value = true
    clearTimeout(timer)
    return
  }
  frozen.value = false
  if (atEnd.value) startChapter(0)
  playing.value = true
  schedule()
}

/** The states a chapter has reached by the end of step `index`. */
function statesAt(index: number, step: number): Record<string, AgentState> {
  const c = chapters[index] as Chapter
  let out: Record<string, AgentState> = { ...c.from }
  for (const s of c.steps.slice(0, step + 1)) if (s.states) out = { ...out, ...s.states }
  return out
}

/** One moment back or forward, across chapters; the replay stops so the visitor can read. */
function stepBy(delta: 1 | -1) {
  tookOver.value = true
  playing.value = false
  frozen.value = false
  clearTimeout(timer)
  let ci = chapterIndex.value
  let si = stepIndex.value + delta
  if (si < 0) {
    if (ci === 0) return
    ci -= 1
    si = (chapters[ci] as Chapter).steps.length - 1
  } else if (si >= chapter.value.steps.length) {
    if (ci === chapters.length - 1) return
    ci += 1
    si = 0
  }
  chapterIndex.value = ci
  states.value = statesAt(ci, si - 1)
  applyStep(si)
}

const atStart = computed(() => chapterIndex.value === 0 && stepIndex.value === 0)

function onKey(event: KeyboardEvent, index: number) {
  const n = chapters.length
  let next = -1
  if (event.key === 'ArrowRight') next = (index + 1) % n
  if (event.key === 'ArrowLeft') next = (index - 1 + n) % n
  if (event.key === 'Home') next = 0
  if (event.key === 'End') next = n - 1
  if (next < 0) return
  event.preventDefault()
  choose(next)
  void nextTick(() => document.getElementById(`chapter-${chapters[next]?.id}`)?.focus())
}

function autoplay() {
  if (started || !motion.value || tookOver.value) return
  started = true
  startChapter(0)
  playing.value = true
  schedule()
}

/**
 * The headline, the words and the replay's panel lie over the water on a wide screen: the pond's
 * fish and tags keep clear of them, its pads' labels clear of their lines, and its tags inside the
 * first screen (src/pond/measure.ts: in CSS pixels from the pond's corner; boxes off the pond are
 * ignored). The same code measures them for the tests (scripts/hero-boxes.mjs).
 */
type CssBox = { x: number; y: number; w: number; h: number }
const keepOut = ref<CssBox[]>([])
const ink = ref<CssBox[]>([])
const visible = ref<CssBox | null>(null)
let boxes: ResizeObserver | null = null
function measureKeepOut() {
  if (!hero.value) return
  const m = measureHeroBoxes(hero.value, window.matchMedia('(min-width: 1100px)').matches, FIRST_SCREEN_EDGE)
  if (!m) return
  keepOut.value = m.keepOut
  ink.value = m.ink
  visible.value = m.visible
}

onMounted(() => {
  if (hero.value && typeof ResizeObserver !== 'undefined') {
    boxes = new ResizeObserver(() => measureKeepOut())
    boxes.observe(hero.value)
    for (const s of ['.title', '.text', '.dock']) {
      const el = hero.value.querySelector(s)
      if (el) boxes.observe(el)
    }
  }
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
  motion.value = !reduce.matches
  reduce.addEventListener('change', (e) => {
    motion.value = !e.matches
    if (e.matches) {
      playing.value = false
      frozen.value = false
      clearTimeout(timer)
    }
  })
  observer = new IntersectionObserver(
    (entries) => {
      inView.value = entries.some((e) => e.isIntersecting)
      if (!inView.value) {
        clearTimeout(timer)
        return
      }
      if (!started) autoplay()
      else if (playing.value) schedule()
    },
    { threshold: 0.3 },
  )
  if (hero.value) observer.observe(hero.value)
})

onBeforeUnmount(() => {
  clearTimeout(timer)
  observer?.disconnect()
  boxes?.disconnect()
})

const buttonLabel = computed(() => (playing.value ? t.pond.pause : atEnd.value ? t.pond.replay : t.pond.play))
</script>

<template>
  <section id="top" ref="hero" class="hero" :class="{ paused: frozen }" aria-labelledby="hero-title" @pointermove="onPoint" @pointerdown="onPoint">
    <div class="surface" aria-hidden="true" />
    <div class="wrap grid">
      <h1 id="hero-title" class="title">
        <template v-for="(line, i) in t.hero.title" :key="i"><span class="line" :class="{ latin: /^[ -~\u00a0]+$/.test(line) }"><template v-if="line.endsWith('。')">{{ line.slice(0, -1) }}<span class="stop">。</span></template><template v-else>{{ line }}</template></span>{{ i < t.hero.title.length - 1 ? ' ' : '' }}</template>
      </h1>

      <div class="pond-box">
        <Pond
          ref="pond"
          uid="hero"
          full
          :team="team"
          :states="states"
          :title="t.pond.label"
          :description="describe"
          :words="{ you: t.pond.youHere, topAgent: t.pond.topAgent, states: t.pond.states }"
          :paused="frozen"
          show-you
          :keep-out="keepOut"
          :ink="ink"
          :first-screen="visible"
          :anchor="0.69"
        />
      </div>

      <div class="text">
        <RichText class="lede" :text="t.hero.lede" />
        <div class="actions">
          <a class="button primary" href="#start">{{ t.hero.primary }}</a>
          <a class="button" :href="site.repo">{{ t.hero.secondary }}</a>
        </div>
        <p class="status"><span class="badge">{{ t.hero.badge }}</span> {{ t.hero.status }} <a class="hit" href="#status">{{ t.hero.statusLink }}</a></p>
      </div>

      <div class="dock">
        <div class="dock-head">
          <p id="hero-replay-label" class="visually-hidden">{{ t.pond.label }}</p>
          <div class="chapters" role="tablist" aria-labelledby="hero-replay-label">
            <button
              v-for="(c, i) in chapters"
              :id="`chapter-${c.id}`"
              :key="c.id"
              class="chapter"
              role="tab"
              type="button"
              :aria-selected="i === chapterIndex"
              aria-controls="hero-transcript"
              :tabindex="i === chapterIndex ? 0 : -1"
              @click="choose(i)"
              @keydown="onKey($event, i)"
            >
              <span class="num" aria-hidden="true">{{ i + 1 }}</span>
              <span class="chapter-title">{{ t.pond.chapters[i]?.title }}</span>
              <span class="beats" aria-hidden="true"><span v-for="(st, j) in c.steps" :key="j" class="beat" :class="{ on: i === chapterIndex && j <= stepIndex }" /></span>
            </button>
          </div>
        </div>
        <div id="hero-transcript" class="dock-body" role="tabpanel" :aria-labelledby="`chapter-${chapter.id}`">
          <p class="visually-hidden">{{ t.pond.transcript }}</p>
          <div class="scroller">
            <pre ref="transcript" class="transcript" tabindex="0"><span v-for="(line, i) in lines" :key="`${chapter.id}-${i}`" class="ln" :class="{ cmd: line.kind === 'command' }"><template v-if="line.kind === 'command'">{{ line.text }}</template><TermText v-else :text="line.text" /></span></pre>
          </div>
          <div class="dock-foot">
            <p class="caption">{{ t.pond.caption }}<a class="fn" href="#stand-ins" :aria-label="t.footer.standInsMark">*</a></p>
            <div class="controls">
              <button class="step" type="button" :disabled="atStart" :aria-label="t.pond.prev" @click="stepBy(-1)">
                <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3h2v10H3zM13 2.5v11L5.5 8z" /></svg>
              </button>
              <button v-if="motion" class="play" type="button" @click="toggle">
                <svg v-if="playing" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 3h3v10H4zM9 3h3v10H9z" /></svg>
                <svg v-else viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9.5-5.5z" /></svg>
                <span class="play-word">{{ buttonLabel }}</span>
              </button>
              <button class="step" type="button" :disabled="atEnd" :aria-label="t.pond.next" @click="stepBy(1)">
                <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M11 3h2v10h-2zM3 2.5v11L10.5 8z" /></svg>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* The hero is water in both themes: its own colours, chosen for contrast on that water. */
.hero {
  --ink: #eef5f1;
  --ink-2: #c9dcd5;
  --ink-3: #abc5bd;
  --line: rgb(214 236 228 / 0.18);
  --line-2: rgb(214 236 228 / 0.32);
  --teal-ink: #9fdccf;
  --koi: #ff9a80;
  --surface: rgb(6 26 24 / 0.72);
  /* Wet stone at night in both themes: the shore belongs to the dark water. */
  --stone-0: #31423f;
  --stone-1: #263533;
  --stone-2: #3b4e4b;
  --stone-edge: rgb(0 0 0 / 0.35);
  --moss-fill: #3e5b35;

  position: relative;
  isolation: isolate;
  /* clip, not hidden: the hero must not become a scroll box, or the phone's pinned pond would not pin. */
  overflow: clip;
  color: var(--ink);
  color-scheme: dark;
  background:
    radial-gradient(70% 60% at 66% 40%, #22625a 0%, rgb(26 84 77 / 0) 70%),
    radial-gradient(60% 80% at 15% 30%, #0b2b28 0%, rgb(11 43 40 / 0) 80%),
    linear-gradient(180deg, #123f3a 0%, #0d3330 60%, #0a2826 100%);
  --header-h: 3.82rem;
  --pad-top: clamp(1rem, 0.2rem + 2.2vh, 3.4rem);
  /* The panel ends this far above the fold on a wide screen, the shore showing under it. */
  --pad-bottom: clamp(3.3rem, 0.8rem + 4vh, 5rem);

  padding-top: var(--pad-top);
  padding-bottom: clamp(1rem, 0.5rem + 2vh, 2rem);
}

@media (min-width: 1100px) {
  .hero {
    padding-bottom: var(--pad-bottom);
  }
}

/* In the Chinese headline the Latin line is set a little smaller and lighter, to sit with the Han. */
html[lang='zh-Hant-TW'] .title .latin {
  font-size: 0.88em;
  font-weight: 650;
  letter-spacing: 0;
}

/*
 * Taiwan's full stop sits in the middle of its em box, so at headline size it floats half an em
 * clear of the last character; drawn at the headline's black weight it closes into a dot that
 * reads as a Latin "o". It is set at the text weight (a thin ring, unmistakably 。) and drawn in
 * a little, as a typesetter would kern it, still clear of the character.
 */
.title .stop {
  font-family: var(--font-zh);
  font-weight: 400;
  margin-inline-start: -0.16em;
}

/* Pause stops everything on the first screen, the light on the water and the pads included. */
.hero.paused,
.hero.paused :deep(*),
.hero.paused .surface::after {
  animation-play-state: paused !important;
}

/* The status link: its own box is 44 px tall (class `hit`, base.css), without moving the line. */

/* On very wide screens the words and the panel sit together, centred in the height. */
@media (min-width: 1800px) {
  .grid {
    grid-template-rows: 1fr auto auto auto 1fr;
    grid-template-areas:
      '. .'
      'title .'
      'text .'
      'dock .'
      '. .';
  }

  .dock {
    margin-top: var(--space-4);
  }
}

/*
 * The entrance, on every load: the water is there from the first paint (it is this section's
 * background), then the pads open on it, the fish rise into view and their tags come up, then the
 * panel fades in where it stands, all within about a second. Opacity and transform only, so
 * nothing moves the layout; the headline is never animated, so it paints first and stays the
 * largest paint. Nothing on the page moves once it has arrived.
 * Plain CSS: it plays before the page is hydrated, and without script. Off under reduced motion.
 */
@media (prefers-reduced-motion: no-preference) {
  .hero :deep(.pond .pad) {
    transform-box: fill-box;
    transform-origin: center;
    animation: hero-pad-in 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) both;
  }

  .hero :deep(.pond .pad:nth-child(2)) {
    animation-delay: 0.06s;
  }

  .hero :deep(.pond .pad:nth-child(3)) {
    animation-delay: 0.12s;
  }

  .hero :deep(.pond .pad:nth-child(4)) {
    animation-delay: 0.18s;
  }

  .hero :deep(.pond .fish) {
    animation: hero-fish-in 0.7s 0.22s cubic-bezier(0.2, 0.8, 0.2, 1) both;
  }

  /* The shadows' group has a transform of its own (an SVG attribute): it only fades. */
  .hero :deep(.pond .shadows) {
    animation: hero-fade-in 0.7s 0.22s ease-out both;
  }

  .hero :deep(.pond :is(.tags, .wires, .you)) {
    animation: hero-fade-in 0.45s 0.6s ease-out both;
  }

  /* The panel fades in where it stands: it never slides, so nothing moves once it has arrived. */
  .dock {
    animation: hero-fade-in 0.5s 0.45s ease-out both;
  }
}

@keyframes hero-pad-in {
  from {
    opacity: 0;
    transform: scale(0.55) rotate(-25deg);
  }
}

@keyframes hero-fish-in {
  from {
    opacity: 0;
    transform: translateY(14px);
  }
}

@keyframes hero-fade-in {
  from {
    opacity: 0;
  }
}

/* Light moving on the surface: two layers of soft bands that drift past each other. */
.surface,
.surface::after {
  position: absolute;
  inset: -20%;
  z-index: -1;
  pointer-events: none;
  background:
    radial-gradient(34% 9% at 30% 30%, rgb(190 240 225 / 0.07), transparent 70%),
    radial-gradient(26% 7% at 70% 18%, rgb(190 240 225 / 0.06), transparent 70%),
    radial-gradient(40% 10% at 60% 62%, rgb(190 240 225 / 0.05), transparent 70%),
    radial-gradient(22% 6% at 20% 78%, rgb(190 240 225 / 0.05), transparent 70%);
}

.surface::after {
  content: '';
  inset: 0;
  transform: rotate(8deg) scale(1.1);
  background:
    radial-gradient(30% 6% at 45% 40%, rgb(255 255 255 / 0.045), transparent 70%),
    radial-gradient(24% 5% at 80% 70%, rgb(255 255 255 / 0.04), transparent 70%),
    radial-gradient(28% 6% at 12% 55%, rgb(255 255 255 / 0.04), transparent 70%);
}

@media (prefers-reduced-motion: no-preference) {
  .surface {
    animation: hero-drift 38s ease-in-out infinite alternate;
  }

  .surface::after {
    animation: hero-drift-b 27s ease-in-out infinite alternate;
  }
}

@keyframes hero-drift {
  from {
    transform: translate3d(-3%, -1%, 0);
  }

  to {
    transform: translate3d(4%, 2%, 0);
  }
}

@keyframes hero-drift-b {
  from {
    transform: rotate(8deg) scale(1.1) translate3d(3%, 1%, 0);
  }

  to {
    transform: rotate(8deg) scale(1.1) translate3d(-4%, -2%, 0);
  }
}

.grid {
  position: static;
  display: grid;
  grid-template-columns: minmax(0, min(50rem, 49%)) minmax(0, 1fr);
  grid-template-rows: auto auto 1fr auto;
  grid-template-areas:
    'title .'
    'text .'
    '. .'
    'dock .';
  column-gap: var(--space-4);
  min-height: calc(max(100svh, 40rem) - var(--header-h) - var(--pad-top) - var(--pad-bottom));
}

.title {
  grid-area: title;
  position: relative;
  z-index: 2;
  /* By the width, and by the height on a short wide screen, so the whole first screen fits it. */
  font-size: clamp(2.5rem, min(0.9rem + 4.1vw, 7.3svh), 6.4rem);
  font-weight: 760;
  line-height: 0.96;
  letter-spacing: -0.03em;
  text-shadow: 0 2px 22px rgb(3 20 18 / 0.55);
  pointer-events: none;
}

.title .line {
  display: block;
  white-space: nowrap;
}

/*
 * The Chinese headline is one voice in two scripts: its Han in a rounded heavy face (GenSen
 * Rounded, fonts.css) that answers Recursive's casual strokes, "coding agent" in Recursive.
 */
html[lang='zh-Hant-TW'] .title {
  font-family: 'Recursive Pond', 'Recursive Fallback', 'GenSen Headline', var(--font-zh);
  font-size: clamp(2.3rem, min(0.8rem + 3.7vw, 6.4svh), 5.8rem);
  font-weight: 900;
  line-height: 1.16;
  letter-spacing: 0.01em;
}

.pond-box {
  position: absolute;
  inset: 0;
  z-index: 0;
}

.pond-box :deep(.pond) {
  width: 100%;
  height: 100%;
}

.text {
  grid-area: text;
  position: relative;
  z-index: 2;
  display: grid;
  gap: 1.1rem;
  padding-top: clamp(1rem, 0.4rem + 1.6vh, 1.8rem);
}

.lede {
  font-size: clamp(1.05rem, min(0.9rem + 0.45vw, 2.5svh), 1.6rem);
  line-height: 1.45;
  color: var(--ink-2);
  max-width: 24em;
  text-shadow: 0 1px 12px rgb(3 20 18 / 0.6);
}

html[lang='zh-Hant-TW'] .lede {
  line-height: 1.75;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.actions .button {
  border-color: rgb(238 245 241 / 0.55);
  color: var(--ink);
  background: rgb(6 26 24 / 0.35);
}

.actions .button.primary {
  background: #eef5f1;
  border-color: #eef5f1;
  color: #0c2b28;
}

.actions .button:hover {
  background: #9fdccf;
  border-color: #9fdccf;
  color: #0c2b28;
}

.status {
  font-size: var(--step--1);
  color: var(--ink-2);
  max-width: min(100%, 46em);
  line-height: 1.5;
  text-shadow: 0 1px 10px rgb(3 20 18 / 0.7);
}

.badge {
  display: inline-block;
  margin-right: 0.35em;
  padding: 0.02em 0.55em;
  border: 1.5px solid var(--koi);
  border-radius: 999px;
  color: var(--koi);
  font-weight: 650;
  font-size: 0.92em;
  font-family: 'Recursive Pond', 'Recursive Fallback', system-ui, sans-serif;
}

/* The replay's panel, docked on the water. */
.dock {
  grid-area: dock;
  position: relative;
  z-index: 2;
  display: grid;
  /* As wide as its column, whatever the chapters' words measure: the transcript's type is sized
     from this width, so a font arriving late must not change it (and with it the panel's height). */
  grid-template-columns: minmax(0, 1fr);
  gap: 0.5rem;
  min-width: 0;
  margin-top: var(--space-2);
}

.dock-head,
.dock-body {
  background: rgb(5 22 20 / 0.74);
  -webkit-backdrop-filter: blur(6px);
  backdrop-filter: blur(6px);
  border: 1px solid var(--line);
}

/* The chapters have the head to themselves: each on one line (from 641 px). */
.dock-head {
  display: flex;
  align-items: stretch;
  gap: 0.25rem;
  padding: 0.3rem;
  border-radius: 12px 12px 0 0;
  border-bottom: 0;
  margin-bottom: -0.5rem;
}

/* Room between the tabs (at least 6 px, scripts/first-screen.mjs), so each reads as its own. */
.chapters {
  display: flex;
  flex: 1 1 auto;
  gap: 0.4rem;
  min-width: 0;
}

.chapter {
  position: relative;
  display: flex;
  flex: 1 1 0;
  align-items: center;
  gap: 0.45rem;
  min-width: 0;
  min-height: 2.75rem;
  padding: 0.35rem 0.6rem;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  text-align: left;
  cursor: pointer;
  font-size: var(--step--1);
  line-height: 1.2;
  color: var(--ink-2);
}

.chapter:hover {
  color: var(--ink);
  background: rgb(255 255 255 / 0.06);
}

.chapter[aria-selected='true'] {
  border-color: var(--line-2);
  color: var(--ink);
  background: rgb(255 255 255 / 0.09);
}

.num {
  font-family: var(--font-code);
  font-variation-settings: 'MONO' 1;
  font-weight: 700;
  color: var(--teal-ink);
}

/*
 * From 641 px the four tabs share one row, each as wide as its words; where the panel is too
 * narrow for all four on one line (a 1280 × 720 laptop) a name breaks onto a second line inside
 * its tab, never past it, and the tab stays 2.75rem tall.
 */
@media (min-width: 641px) {
  .chapter {
    flex: 1 1 auto;
    min-width: min-content;
    padding: 0.25rem 0.55rem 0.45rem;
    line-height: 1.1;
  }

  .chapter-title {
    text-wrap: balance;
  }
}

/* Under the transcript: the caption, and the controls at the right. */
.dock-foot {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.35rem 0.3rem 0.35rem 0;
  border-top: 1px solid var(--line);
}

.controls {
  flex: 0 0 auto;
  display: flex;
  gap: 0.25rem;
}

.step {
  display: inline-grid;
  place-items: center;
  width: 2.75rem;
  min-height: 2.75rem;
  border: 1px solid var(--line-2);
  border-radius: 8px;
  background: transparent;
  color: var(--ink);
  cursor: pointer;
}

.step svg {
  width: 0.85rem;
  height: 0.85rem;
  fill: currentColor;
}

.step:disabled {
  opacity: 0.4;
}

/* Under each chapter's name, one dot per moment: lit up to the moment shown. */
.beats {
  position: absolute;
  left: 0.6rem;
  right: 0.6rem;
  bottom: 0.2rem;
  display: flex;
  gap: 3px;
}

.beat {
  flex: 1 1 0;
  height: 2px;
  border-radius: 2px;
  background: rgb(255 255 255 / 0.14);
}

.beat.on {
  background: var(--teal-ink);
}

.play {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  min-height: 2.75rem;
  padding: 0.3rem 0.95rem 0.3rem 0.8rem;
  border: 0;
  border-radius: 8px;
  background: #eef5f1;
  color: #0c2b28;
  font-weight: 650;
  font-size: var(--step--1);
  cursor: pointer;
}

/* On a wide panel the play button is its icon; its word is still its name for a screen reader. */
@media (min-width: 641px) {
  .play {
    width: 2.75rem;
    justify-content: center;
    padding: 0;
  }

  .play-word {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
}

.play svg {
  width: 0.9rem;
  height: 0.9rem;
  fill: currentColor;
}

.play:hover {
  background: #9fdccf;
}

.dock-body {
  border-radius: 0 0 12px 12px;
  border-top: 1px solid var(--line);
  container-type: inline-size;
}

/*
 * A whole number of lines (`--lines`, fewer on a short screen), the same in every chapter, so
 * the panel's height never changes; a longer chapter scrolls, the newest line kept in view. The
 * scroll box has no padding of its own (the padding is the scroller's), so its height is exactly
 * that many lines and it stops on line boundaries: no line is ever cut in half at the top. A line
 * longer than the panel wraps, its continuation indented; nothing runs out of the right edge.
 */
.scroller {
  --lines: 9;

  padding: 0.7rem 0 0.7rem 0.9rem;
}

.transcript {
  margin: 0;
  height: calc(var(--lines) * 1.5em);
  overflow: hidden auto;
  overscroll-behavior: contain;
  scroll-snap-type: y mandatory;
  padding: 0 0.9rem 0 0;
  font-family: var(--font-code);
  font-variation-settings: 'MONO' 1, 'CASL' 0;
  /* The widest line the replay prints is 78 columns: fit it to the panel where it can. */
  font-size: clamp(0.69rem, calc((100cqw - 1.9rem) / 47.6), 0.95rem);
  line-height: 1.5;
  color: #d7e6e0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.ln {
  display: block;
  min-height: 1.5em;
  padding-left: 2ch;
  text-indent: -2ch;
  scroll-snap-align: start;
}

@media (max-height: 860px) {
  .scroller {
    --lines: 8;
  }
}

@media (max-height: 820px) {
  .scroller {
    --lines: 6;
  }
}

/* A short wide screen (a 1280 × 720 laptop): the same first screen, set a little tighter. */
@media (min-width: 1100px) and (max-height: 780px) {
  .title {
    font-size: clamp(2.5rem, min(0.9rem + 4.1vw, 6.5svh), 6.4rem);
  }

  html[lang='zh-Hant-TW'] .title {
    font-size: clamp(2.3rem, min(0.8rem + 3.7vw, 5.9svh), 5.8rem);
  }

  .text {
    gap: 0.75rem;
    padding-top: 0.75rem;
  }

  .lede {
    line-height: 1.38;
  }

  html[lang='zh-Hant-TW'] .lede {
    line-height: 1.6;
  }

  .dock {
    margin-top: 0.5rem;
  }
}

@media (min-width: 1100px) and (max-height: 740px) {
  .title {
    font-size: clamp(2.5rem, min(0.9rem + 4.1vw, 5.9svh), 6.4rem);
  }

  html[lang='zh-Hant-TW'] .title {
    font-size: clamp(2.3rem, min(0.8rem + 3.7vw, 5.4svh), 5.8rem);
  }
}

@media (min-height: 1000px) {
  .scroller {
    --lines: 10;
  }
}

.ln.cmd {
  color: #9fdccf;
}

.ln.cmd::before {
  content: '> ';
  color: var(--ink-3);
}

.caption {
  flex: 1 1 auto;
  padding: 0.1rem 0 0.1rem 0.9rem;
  font-size: 0.72rem;
  color: var(--ink-3);
  line-height: 1.4;
}

/*
 * Narrower screens: the headline and the words on the water first (the lede and both buttons
 * above the fold), then the school below them, then the replay.
 */
@media (max-width: 1099px) {
  .grid {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: none;
    grid-template-areas:
      'title'
      'text'
      'pond'
      'dock';
    min-height: 0;
  }

  .pond-box {
    grid-area: pond;
    position: relative;
    inset: auto;
    margin-inline: calc(-1 * var(--gutter));
    margin-block: -0.5rem -0.5rem;
    aspect-ratio: 1000 / 680;
  }

  .title .line {
    white-space: normal;
    display: inline;
  }

  /* A Chinese line never breaks inside itself (it would split "coding agent"). */
  html[lang='zh-Hant-TW'] .title .line {
    white-space: nowrap;
  }

}

/*
 * A phone: the headline and the words, then a strip of pond about 40% of the height, then the
 * panel. Pond and panel fit one screen together and scroll together: nothing slides under
 * anything. Choosing a chapter with the pond out of sight brings it back (showPond).
 */
@media (max-width: 640px) {
  .grid {
    grid-template-areas:
      'title'
      'text'
      'pond'
      'dock';
  }

  .text {
    padding-top: 0.8rem;
    gap: 0.8rem;
  }

  .title,
  html[lang='zh-Hant-TW'] .title {
    font-size: clamp(1.7rem, 1rem + 3.6vw, 2.3rem);
    line-height: 1.08;
  }

  html[lang='zh-Hant-TW'] .title {
    line-height: 1.28;
  }

  .pond-box {
    aspect-ratio: auto;
    height: 40svh;
    margin-block: 0.5rem 0;
    background: linear-gradient(180deg, #14453f 0%, #0f3934 100%);
    box-shadow: 0 12px 16px -12px rgb(0 0 0 / 0.6);
  }

  .dock {
    margin-top: 0.6rem;
  }

  .dock-foot {
    flex-direction: column-reverse;
    align-items: stretch;
    padding: 0.3rem;
  }

  .caption {
    padding: 0.2rem 0.6rem 0.3rem;
  }

  .chapters {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.4rem;
  }

  .chapter {
    padding: 0.3rem 0.5rem 0.5rem;
    font-size: 0.78rem;
    line-height: 1.15;
  }

  .beats {
    left: 0.35rem;
    right: 0.35rem;
  }

  .controls {
    justify-content: stretch;
  }

  .play {
    flex: 1 1 auto;
    justify-content: center;
  }

  /*
   * The transcript keeps its columns (pondlet ls is a table: wrapping would break it) and
   * scrolls sideways; the right edge fades to say there is more.
   */
  .scroller {
    position: relative;
  }

  .scroller::after {
    content: '';
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    width: 2.2rem;
    background: linear-gradient(90deg, rgb(5 22 20 / 0), rgb(5 22 20 / 0.95));
    pointer-events: none;
  }

  .scroller {
    --lines: 8;
  }

  .transcript {
    font-size: 0.72rem;
    padding-right: 2.4rem;
    white-space: pre;
    overflow: auto;
  }

  .ln {
    padding-left: 0;
    text-indent: 0;
  }
}
</style>
