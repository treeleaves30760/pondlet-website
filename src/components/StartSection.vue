<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import RichText from './RichText.vue'
import Shore from './Shore.vue'
import TermText from './TermText.vue'
import { capture, type CaptureKey } from '@/content/captures'
import { commands, site } from '@/content/site'
import { useI18n } from '@/i18n'

const { t } = useI18n()

/**
 * Per step: one or more blocks, each the commands to type and what pondlet printed for the last
 * of them. `table`: the output is columns (wrapping would break them), so where it is wider than
 * its block it scrolls sideways, can be focused, and fades at the edge while there is more;
 * every other block wraps. `fold`: the output teaches little, so it sits behind a disclosure.
 */
interface Block {
  cmds: string[]
  out?: CaptureKey
  table?: boolean
  fold?: boolean
}
const blocks: Record<string, Block[]> = {
  build: [{ cmds: [commands.clone, commands.cd, commands.build, commands.install, commands.version], out: 'version' }],
  project: [{ cmds: [commands.project] }],
  init: [{ cmds: [commands.init], out: 'initReviewTeamDemo', fold: true }],
  check: [{ cmds: [commands.check], out: 'checkStandIns' }],
  up: [{ cmds: [commands.up], out: 'up', table: true }],
  run: [{ cmds: [commands.run], out: 'runStart', table: true }],
  // Each runs until stopped: one terminal each.
  watch: [{ cmds: [commands.tui] }, { cmds: [commands.page] }],
  down: [{ cmds: [commands.down], out: 'down' }],
}

// Drawn from the start (the section hydrates on the first click or focus in it, and Vue replays
// that click, so the first press of Copy copies); hidden after mount where there is no clipboard.
// A press says "Copied" on the button for a moment, and in one polite live region beside the
// buttons: a button's own content is not read out as it changes (its name is its aria-label,
// and its children are presentational), so the region is what a screen reader announces.
const canCopy = ref(true)
const copied = ref<string | null>(null)
let copiedTimer: ReturnType<typeof setTimeout> | undefined
onMounted(() => {
  canCopy.value = typeof navigator !== 'undefined' && Boolean(navigator.clipboard)
})

async function copy(id: string, text: string) {
  try {
    await navigator.clipboard.writeText(text)
    // Emptied first, so a second press of the same button is announced again.
    copied.value = null
    await nextTick()
    copied.value = id
    clearTimeout(copiedTimer)
    copiedTimer = setTimeout(() => {
      if (copied.value === id) copied.value = null
    }, 1800)
  } catch {
    copied.value = null
  }
}

/*
 * The stepper. `active` is the step shown; before hydration it is the first, or the step the
 * address names (CSS :target), and after it the address is kept in step without a jump.
 */
const ids = t.start.steps.map((s) => s.id)
const active = ref(0)
const hydrated = ref(false)
const tabs = ref<HTMLElement[]>([])

function select(i: number, focus: boolean) {
  const n = Math.max(0, Math.min(ids.length - 1, i))
  active.value = n
  history.replaceState(history.state, '', `#step-${ids[n]}`)
  if (focus) tabs.value[n]?.focus()
}

function pick(i: number, e: Event, fromNext = false) {
  e.preventDefault()
  select(i, true)
  if (fromNext) {
    const win = (e.currentTarget as HTMLElement).closest('.window')
    if (win && win.getBoundingClientRect().top < 0) win.scrollIntoView({ block: 'start' })
  }
}

function onKey(e: KeyboardEvent) {
  const keys: Record<string, number> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }
  let next: number | null = null
  if (e.key in keys) next = active.value + (keys[e.key] ?? 0)
  else if (e.key === 'Home') next = 0
  else if (e.key === 'End') next = ids.length - 1
  if (next === null) return
  e.preventDefault()
  select(next, true)
}

/*
 * The address names the step: on mount (the section hydrates at once when the page opens on, or
 * is sent to, a #step- address: HomePage.vue) and on every later change of it (a link, the
 * history). When it changes after hydration, the step it names was hidden as the browser went to
 * it, so the browser did not scroll: the step is brought into view once it is shown.
 */
function fromHash(e?: Event) {
  const m = /^#step-(.+)$/.exec(location.hash)
  const i = m ? ids.indexOf(m[1] ?? '') : -1
  if (i < 0) return
  active.value = i
  if (e) {
    void nextTick(() => {
      const panel = document.getElementById(`step-${ids[i]}`)
      const r = panel?.getBoundingClientRect()
      if (panel && r && (r.top < 0 || r.top > innerHeight * 0.6)) panel.scrollIntoView({ block: 'start' })
    })
  }
}

onMounted(() => {
  fromHash()
  hydrated.value = true
  window.addEventListener('hashchange', fromHash)
})
onBeforeUnmount(() => window.removeEventListener('hashchange', fromHash))
</script>

<template>
  <section id="start" class="section start" aria-labelledby="start-title">
    <div class="wrap">
      <div class="section-head">
        <h2 id="start-title">{{ t.start.title }}</h2>
        <RichText :text="t.start.lede" />
      </div>

      <!--
        The eight steps are stepping stones across a stream, and the step you stand on is open in
        the terminal on the near bank. The stones are tabs and links to each step's anchor. A deep
        link (#step-run) hydrates the section at once, so the counter and the selected tab follow
        it; until the code has arrived, CSS shows the :target step and lights its stone. Once
        hydrated, they follow the tabs pattern (arrow keys, Home, End; roving focus). Without
        script the stream is not drawn and every step stands in order (the browser goes to the
        step the address names).
      -->
      <div class="window" :class="{ hydrated }">
        <div class="stream">
          <Shore />
          <div class="rail rise" role="tablist" :aria-label="t.start.stepsLabel" aria-orientation="horizontal" @keydown="onKey">
            <a
              v-for="(s, i) in t.start.steps"
              :id="`tab-${s.id}`"
              :key="s.id"
              ref="tabs"
              :href="`#step-${s.id}`"
              role="tab"
              class="tab stone"
              :class="{ on: active === i }"
              :aria-selected="active === i ? 'true' : 'false'"
              :aria-controls="`step-${s.id}`"
              :tabindex="active === i ? 0 : -1"
              @click="pick(i, $event)"
            >
              <span class="n">{{ String(i + 1).padStart(2, '0') }}</span>
              <span class="label">{{ s.title }}</span>
            </a>
          </div>
          <Shore flip />
        </div>

        <div class="screen">
          <div class="bar" aria-hidden="true">
            <span class="where">pondlet · {{ String(active + 1).padStart(2, '0') }} / {{ String(t.start.steps.length).padStart(2, '0') }}</span>
          </div>
          <div class="panels">
            <section
              v-for="(s, i) in t.start.steps"
              :id="`step-${s.id}`"
              :key="s.id"
              role="tabpanel"
              class="panel"
              :class="{ on: active === i }"
              :aria-labelledby="`tab-${s.id}`"
            >
              <div class="words">
                <span class="n" aria-hidden="true">{{ String(i + 1).padStart(2, '0') }}</span>
                <h3>{{ s.title }}</h3>
                <RichText :text="s.text" />
              </div>
              <div class="blocks">
                <div v-for="(b, k) in blocks[s.id] ?? []" :key="k" class="block">
                  <!-- The pane: the block and, in its top-right corner, its Copy button. Long lines scroll sideways inside it. -->
                  <div class="pane">
                    <pre
                      class="term"
                      tabindex="0"
                      role="region"
                      :aria-label="b.out && !b.fold ? t.start.outputOf(b.cmds.join(' && ')) : b.cmds.join(' && ')"
                    ><template v-for="(c, j) in b.cmds" :key="j"><span class="cmd">{{ c }}</span>{{ j < b.cmds.length - 1 || (b.out && !b.fold) ? '\n' : '' }}</template><template v-if="b.out && !b.fold"><TermText :text="capture(b.out)" /></template></pre>
                    <button
                      v-if="canCopy"
                      type="button"
                      class="copy"
                      :aria-label="`${t.start.copy}: ${b.cmds.join(' && ')}`"
                      @click="copy(`${s.id}-${k}`, b.cmds.join('\n'))"
                    >
                      {{ copied === `${s.id}-${k}` ? t.start.copied : t.start.copy }}
                    </button>
                  </div>
                  <details v-if="b.out && b.fold" class="fold out">
                    <summary>{{ t.start.output(capture(b.out).split('\n').length) }}</summary>
                    <div class="pane">
                      <pre class="term" tabindex="0" role="region" :aria-label="t.start.outputOf(b.cmds.join(' && '))"><TermText :text="capture(b.out)" /></pre>
                    </div>
                  </details>
                </div>
              </div>
              <p v-if="i < t.start.steps.length - 1" class="next">
                <a :href="`#step-${t.start.steps[i + 1]?.id}`" @click="pick(i + 1, $event, true)">{{ t.start.next(`${String(i + 2).padStart(2, '0')} ${t.start.steps[i + 1]?.title}`) }} <span aria-hidden="true">→</span></a>
              </p>
            </section>
          </div>
        </div>
      </div>
      <p class="visually-hidden" role="status" aria-live="polite">{{ copied ? t.start.copied : '' }}</p>

      <div class="after">
        <RichText class="skill" :text="t.start.skill" />
        <p class="note">{{ t.start.note }}</p>
        <p class="more"><a :href="site.docs.gettingStarted">{{ t.start.docs }}</a></p>
      </div>
    </div>
  </section>
</template>

<style scoped>
/*
 * Without script (and in a browser that cannot tell), every step stands in order, as a list:
 * the words, then the commands and what pondlet printed. With script, the same markup is a
 * stream crossed by eight stones and one terminal on its near bank (the end of this sheet).
 */
.window {
  border-top: 1px solid var(--line);
}

.stream,
.bar,
.next {
  display: none;
}

.panel {
  display: grid;
  grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.5fr);
  gap: var(--space-2) var(--space-4);
  padding-block: var(--space-3);
  border-bottom: 1px solid var(--line);
  scroll-margin-top: 5rem;
}

/* The number sits on the title's line, so the words below it use the full width. */
.words {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  column-gap: 0.8rem;
  row-gap: 0.35rem;
  align-content: start;
  align-items: baseline;
}

.n {
  font-family: var(--font-code);
  font-variation-settings: 'MONO' 1;
  font-weight: 700;
  color: var(--teal-ink);
  font-size: var(--step-0);
}

.words h3 {
  font-size: var(--step-0);
}

.words :deep(p) {
  grid-column: 1 / -1;
  color: var(--ink-2);
}

.blocks {
  display: grid;
  gap: 0.75rem;
  align-content: start;
  min-width: 0;
}

/* A block is never wider than its column: a long line scrolls inside it (below). */
.block {
  min-width: 0;
}

/*
 * A block keeps its lines whole: a command or a path is never broken inside a word. A line
 * wider than the block scrolls sideways inside it, and shows that it does: the right edge fades
 * while there is more (following the block's own scroll), and the scrollbar is drawn. Copy has
 * a strip of its own above the text, in the block's top-right corner, at every width.
 */
.pane {
  position: relative;
  min-width: 0;
  timeline-scope: --out;
}

.pane .term {
  white-space: pre;
  overflow-x: auto;
  scroll-timeline: --out inline;
  scrollbar-width: thin;
  scrollbar-color: color-mix(in oklab, var(--term-fg) 45%, transparent) transparent;
}

.block > .pane .term {
  padding-top: 3.1rem;
}

.pane::after {
  content: '';
  position: absolute;
  top: 1px;
  right: 1px;
  bottom: 1px;
  width: 3rem;
  border-radius: 0 12px 12px 0;
  background: linear-gradient(90deg, rgb(0 0 0 / 0), var(--term-bg) 85%);
  pointer-events: none;
  opacity: 0;
  animation: start-more linear both;
  animation-timeline: --out;
}

.out summary {
  width: fit-content;
  color: var(--ink-2);
  font-size: var(--step--1);
}

@keyframes start-more {
  from {
    opacity: 1;
  }
  to {
    opacity: 0;
  }
}

.copy {
  position: absolute;
  z-index: 1;
  top: 0.4rem;
  right: 0.4rem;
  min-height: 2.75rem;
  min-width: 2.75rem;
  padding: 0.25rem 0.8rem;
  border: 1px solid rgb(211 224 218 / 0.35);
  border-radius: 8px;
  background: var(--term-bg-2);
  color: var(--term-fg);
  font-size: var(--step--1);
  cursor: pointer;
}

.copy:hover {
  border-color: var(--term-fg);
}

.after {
  display: grid;
  gap: 0.8rem;
  margin-top: var(--space-3);
  max-width: 50em;
  color: var(--ink-2);
}

.note {
  font-size: var(--step--1);
}

@media (max-width: 899px) {
  .panel {
    grid-template-columns: minmax(0, 1fr);
  }
}

/* Without scroll-linked animation, a block fades where it is known to scroll: on a phone. */
@supports not (animation-timeline: scroll()) {
  @media (max-width: 640px) {
    .pane::after {
      opacity: 1;
    }
  }
}

/*
 * With script: the stream and the terminal. The stream runs from edge to edge of the screen, its
 * banks the page's own shore; eight stones cross it in a zigzag. The stone you stand on is lit, a
 * ring spreads round it on the water, and the koi waits beside it.
 */
@media (scripting: enabled) {
  .start {
    overflow-x: clip;
  }

  .window {
    border: 0;
    scroll-margin-top: 4rem;
  }

  .stream {
    --focus: #f2fbf8;

    display: block;
    margin: calc(-1 * var(--space-2)) calc(50% - 50vw) 0;
    background:
      radial-gradient(45% 80% at 22% 55%, rgb(74 148 136 / 0.4), rgb(74 148 136 / 0) 70%),
      linear-gradient(180deg, #0f3a36, #0b2c29);
  }

  .rail {
    position: relative;
    isolation: isolate;
    display: grid;
    grid-template-columns: repeat(8, minmax(0, 1fr));
    gap: 0.4rem clamp(0.5rem, 1.6vw, 2.2rem);
    max-width: var(--max);
    margin: -0.6rem auto 0;
    padding: 0 var(--gutter) 2.2rem;
  }

  .stone {
    --cur: none;

    position: relative;
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 0.1rem;
    min-height: 5.6rem;
    padding: 0.6rem 0.4rem;
    border-radius: 47% 53% 44% 56% / 56% 48% 52% 44%;
    background: radial-gradient(110% 90% at 35% 25%, var(--top, #ccd4cd), #a3aea7 62%, #85928a);
    box-shadow:
      0 9px 0 -3px rgb(3 18 16 / 0.5),
      0 16px 24px -12px rgb(0 0 0 / 0.7);
    color: #0f2e2c;
    text-align: center;
    text-decoration: none;
    line-height: 1.2;
  }

  .stone:nth-child(even) {
    margin-top: 1.8rem;
  }

  .stone:nth-child(4n + 3) {
    border-radius: 55% 45% 52% 48% / 46% 56% 44% 54%;
  }

  .stone .n {
    color: inherit;
  }

  .stone .label {
    font-size: var(--step--1);
    font-weight: 600;
  }

  .stone:hover {
    --top: #e4e9e2;
  }

  .stone.on,
  .window:not(.hydrated):has(#step-build:target) #tab-build,
  .window:not(.hydrated):has(#step-project:target) #tab-project,
  .window:not(.hydrated):has(#step-init:target) #tab-init,
  .window:not(.hydrated):has(#step-check:target) #tab-check,
  .window:not(.hydrated):has(#step-up:target) #tab-up,
  .window:not(.hydrated):has(#step-run:target) #tab-run,
  .window:not(.hydrated):has(#step-watch:target) #tab-watch,
  .window:not(.hydrated):has(#step-down:target) #tab-down {
    --cur: block;
    --top: #f6f8f3;
  }

  /* Before hydration, the address picks the step. */
  .window:not(.hydrated):has(.panel:target) .stone.on {
    --cur: none;
    --top: initial;
  }

  .stone::before,
  .stone::after {
    content: '';
    display: var(--cur);
    position: absolute;
    z-index: -1;
    pointer-events: none;
  }

  .stone::after {
    inset: -18% -14%;
    border: 1.5px solid rgb(214 236 228 / 0.6);
    border-radius: 50%;
  }

  .stone::before {
    left: -62%;
    bottom: -1.6rem;
    width: 90%;
    height: 2rem;
    background: url('/koi-opener.svg') no-repeat 100% 50% / contain;
    rotate: -14deg;
  }

  @media (prefers-reduced-motion: no-preference) {
    .stone::after {
      animation: stone-ring 2.6s var(--ease) infinite;
    }

    .stone::before {
      animation: stone-koi 3.4s ease-in-out infinite alternate;
    }
  }

  .screen {
    margin-top: var(--space-3);
    border: 1px solid var(--screen-edge);
    border-radius: var(--screen-radius);
    background: var(--term-bg);
    color: var(--term-fg);
    box-shadow: var(--screen-shadow);
    overflow: hidden;
  }

  .bar {
    display: flex;
    align-items: center;
    min-height: 2.5rem;
    padding: 0 1rem;
    border-bottom: 1px solid rgb(211 224 218 / 0.12);
    background: var(--term-bg-2);
    font-family: var(--font-code);
    font-variation-settings: 'MONO' 1;
    font-size: 0.78rem;
    color: color-mix(in oklab, var(--term-fg) 70%, transparent);
  }

  .panel {
    display: none;
    padding: var(--space-3);
    border-bottom: 0;
  }

  .panel.on,
  .window:not(.hydrated) .panel:target {
    display: grid;
  }

  .window:not(.hydrated) .panels:has(.panel:target) .panel.on:not(:target) {
    display: none;
  }

  .panel .n {
    color: #9fdccf;
  }

  .panel .words h3 {
    color: var(--term-fg);
  }

  .panel .words :deep(p),
  .panel .out summary {
    color: color-mix(in oklab, var(--term-fg) 80%, transparent);
  }

  .panel .words :deep(code) {
    background: rgb(255 255 255 / 0.08);
    color: var(--term-fg);
  }

  .panel .term {
    border: 1px solid rgb(211 224 218 / 0.12);
    background: rgb(0 0 0 / 0.22);
    box-shadow: none;
  }

  .panel .pane::after {
    background: linear-gradient(90deg, rgb(0 0 0 / 0), color-mix(in srgb, var(--term-bg) 78%, black) 85%);
  }

  .next {
    display: block;
    grid-column: 1 / -1;
    justify-self: end;
  }

  .next a {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    min-height: 2.75rem;
    padding: 0.4rem 0.9rem;
    border: 1px solid rgb(211 224 218 / 0.3);
    border-radius: 999px;
    color: var(--term-fg);
    font-size: var(--step--1);
    text-decoration: none;
  }

  .panel :focus-visible {
    outline-color: #9fdccf;
  }

  /* Narrower: the stones carry their numbers (the step's name is the terminal's title). */
  @media (max-width: 899px) {
    .stone {
      min-height: 3.8rem;
    }

    .stone:nth-child(even) {
      margin-top: 1.1rem;
    }

    .stone .label {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }

    .panel {
      padding: var(--space-2) 0.9rem;
    }

    .next {
      justify-self: stretch;
    }

    .next a {
      width: 100%;
      justify-content: center;
    }
  }

  @media (max-width: 599px) {
    .rail {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
  }
}

@keyframes stone-ring {
  from {
    scale: 0.86;
    opacity: 1;
  }

  to {
    scale: 1.3;
    opacity: 0;
  }
}

@keyframes stone-koi {
  to {
    translate: 0.7rem -0.25rem;
    rotate: -20deg;
  }
}
</style>
