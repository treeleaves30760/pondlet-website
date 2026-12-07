<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import RichText from './RichText.vue'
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
const canCopy = ref(true)
const copied = ref<string | null>(null)
onMounted(() => {
  canCopy.value = typeof navigator !== 'undefined' && Boolean(navigator.clipboard)
})

async function copy(id: string, text: string) {
  try {
    await navigator.clipboard.writeText(text)
    copied.value = id
    setTimeout(() => {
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

function fromHash() {
  const m = /^#step-(.+)$/.exec(location.hash)
  const i = m ? ids.indexOf(m[1] ?? '') : -1
  if (i >= 0) active.value = i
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
        One terminal window, its eight steps a stepper. The tabs are links to each step's anchor,
        so a deep link (#step-run) works before the section hydrates: CSS shows the :target step.
        Once hydrated, the tabs follow the tabs pattern (arrow keys, Home, End; roving focus).
        Without script every step is shown, in order, and the tabs are a list of links.
      -->
      <div class="window" :class="{ hydrated }">
        <div class="bar" aria-hidden="true">
          <span class="where">pondlet · {{ String(active + 1).padStart(2, '0') }} / {{ String(t.start.steps.length).padStart(2, '0') }}</span>
        </div>
        <div class="body">
          <div class="rail" role="tablist" :aria-label="t.start.stepsLabel" aria-orientation="vertical" @keydown="onKey">
            <a
              v-for="(s, i) in t.start.steps"
              :id="`tab-${s.id}`"
              :key="s.id"
              ref="tabs"
              :href="`#step-${s.id}`"
              role="tab"
              class="tab"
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
                <div v-for="(b, k) in blocks[s.id] ?? []" :key="k" class="block" :class="{ table: b.table }">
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
                      <span aria-live="polite">{{ copied === `${s.id}-${k}` ? t.start.copied : t.start.copy }}</span>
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

      <div class="after">
        <RichText class="skill" :text="t.start.skill" />
        <p class="note">{{ t.start.note }}<a class="fn" href="#stand-ins" :aria-label="t.footer.standInsMark">*</a></p>
        <p class="more"><a :href="site.docs.gettingStarted">{{ t.start.docs }}</a></p>
      </div>
    </div>
  </section>
</template>

<style scoped>
/*
 * Without script (and in a browser that cannot tell), every step stands in order, as a list:
 * the words, then the commands and what pondlet printed. With script, the same markup is one
 * terminal window whose steps are tabs (see the end of this sheet).
 */
.window {
  border-top: 1px solid var(--line);
}

.bar,
.rail,
.next {
  display: none;
}

.panel {
  display: grid;
  grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.45fr);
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
  font-size: var(--step-1);
}

.words h3 {
  font-size: var(--step-2);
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

.block {
  position: relative;
  min-width: 0;
}

/*
 * A block keeps its lines whole: a command or a path is never broken inside a word. A line
 * wider than the block scrolls sideways inside it, and shows that it does: the right edge fades
 * while there is more (following the block's own scroll), and the scrollbar is drawn.
 * The Copy button sits in the block's top-right corner at every width; the first line keeps
 * clear of it (room on the right on a wide screen, a strip above the text on a narrow one).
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
  padding-right: 5.5rem;
}

.pane::after {
  content: '';
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: 3rem;
  border-radius: 0 12px 12px 0;
  background: linear-gradient(90deg, rgb(13 29 28 / 0), var(--term-bg) 85%);
  pointer-events: none;
  opacity: 0;
  animation: start-more linear both;
  animation-timeline: --out;
}

.out summary {
  width: fit-content;
  min-height: 2.75rem;
  padding: 0.6rem 0;
  color: var(--ink-2);
  font-size: var(--step--1);
  cursor: pointer;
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
  top: 0.55rem;
  right: 0.55rem;
  min-height: 2.2rem;
  padding: 0.25rem 0.8rem;
  border: 1px solid rgb(211 224 218 / 0.35);
  border-radius: 8px;
  background: var(--term-bg-2);
  color: var(--term-fg);
  font-size: 0.78rem;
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
  color: var(--ink-3);
}

@media (max-width: 899px) {
  .panel {
    grid-template-columns: minmax(0, 1fr);
  }

  /* Narrow: the button keeps the corner, and the text starts under it, in a strip of its own. */
  .block > .pane .term {
    padding-top: 3.3rem;
    padding-right: 1.15rem;
  }

  .copy {
    top: 0.4rem;
    right: 0.4rem;
    min-height: 2.75rem;
    min-width: 2.75rem;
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
 * With script: one terminal window. A rail of eight tabs, and the step shown beside it: its
 * sentence, its commands with Copy, what pondlet printed, and the way on to the next step.
 */
@media (scripting: enabled) {
  .window {
    border: 1px solid var(--screen-edge);
    border-radius: var(--screen-radius);
    background: var(--term-bg);
    color: var(--term-fg);
    box-shadow: var(--screen-shadow);
    overflow: hidden;
    scroll-margin-top: 5rem;
  }

  .bar {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    min-height: 2.5rem;
    padding: 0 1rem;
    border-bottom: 1px solid rgb(211 224 218 / 0.12);
    background: var(--term-bg-2);
    font-family: var(--font-code);
    font-variation-settings: 'MONO' 1;
    font-size: 0.78rem;
    color: color-mix(in oklab, var(--term-fg) 70%, transparent);
  }

  .body {
    display: grid;
    grid-template-columns: minmax(13rem, 16rem) minmax(0, 1fr);
  }

  .rail {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
    padding: 0.7rem;
    border-right: 1px solid rgb(211 224 218 / 0.12);
  }

  .tab {
    display: flex;
    align-items: baseline;
    gap: 0.7rem;
    min-height: 2.75rem;
    padding: 0.65rem 0.8rem;
    border-radius: 8px;
    color: color-mix(in oklab, var(--term-fg) 72%, transparent);
    text-decoration: none;
    transition:
      background-color 0.2s ease,
      color 0.2s ease,
      scale 0.12s var(--ease);
  }

  .tab .n {
    font-size: 0.8rem;
    color: inherit;
  }

  .tab:hover {
    background: rgb(255 255 255 / 0.05);
    color: var(--term-fg);
  }

  .tab.on {
    background: rgb(124 198 185 / 0.14);
    color: var(--term-fg);
    box-shadow: inset 3px 0 0 var(--teal);
  }

  .tab.on .n {
    color: var(--teal-ink-on-dark, #9fdccf);
  }

  .tab:focus-visible {
    outline: 2px solid #9fdccf;
    outline-offset: -2px;
  }

  .panel {
    display: none;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-2);
    padding: var(--space-3) var(--space-3) var(--space-2);
    border-bottom: 0;
    align-content: start;
  }

  .panel.on {
    display: grid;
  }

  /* Before hydration, the address picks the step. */
  .window:not(.hydrated) .panels:has(.panel:target) .panel.on:not(:target) {
    display: none;
  }

  .window:not(.hydrated) .panel:target {
    display: grid;
  }

  .window:not(.hydrated):has(.panel:target) .tab.on {
    background: none;
    box-shadow: none;
    color: color-mix(in oklab, var(--term-fg) 72%, transparent);
  }

  .window:not(.hydrated):has(#step-build:target) #tab-build,
  .window:not(.hydrated):has(#step-project:target) #tab-project,
  .window:not(.hydrated):has(#step-init:target) #tab-init,
  .window:not(.hydrated):has(#step-check:target) #tab-check,
  .window:not(.hydrated):has(#step-up:target) #tab-up,
  .window:not(.hydrated):has(#step-run:target) #tab-run,
  .window:not(.hydrated):has(#step-watch:target) #tab-watch,
  .window:not(.hydrated):has(#step-down:target) #tab-down {
    background: rgb(124 198 185 / 0.14);
    color: var(--term-fg);
    box-shadow: inset 3px 0 0 var(--teal);
  }

  .panel .n {
    color: #9fdccf;
  }

  .panel .words h3 {
    color: var(--term-fg);
  }

  .panel .words :deep(p) {
    max-width: 44em;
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

  /*
   * In the window, Copy has a strip of its own above the text at every width: a line wider than
   * the block (a long path) scrolls sideways under nothing, and the fade at the edge is drawn in
   * the block's own ground, so it reads as "more this way".
   */
  .panel .block > .pane .term {
    padding-top: 3.1rem;
    padding-right: 1.15rem;
  }

  .panel .pane::after {
    top: 1px;
    bottom: 1px;
    right: 1px;
    background: linear-gradient(90deg, rgb(0 0 0 / 0), color-mix(in srgb, var(--term-bg) 78%, black) 85%);
  }

  .panel .out summary {
    color: color-mix(in oklab, var(--term-fg) 80%, transparent);
  }

  .next {
    display: block;
    justify-self: end;
    margin: 0;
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

  .next a:hover {
    border-color: #9fdccf;
  }

  .next a:focus-visible {
    outline: 2px solid #9fdccf;
    outline-offset: 2px;
  }

  /* Narrow: the tabs are a strip above the step that scrolls sideways. */
  @media (max-width: 899px) {
    .body {
      grid-template-columns: minmax(0, 1fr);
    }

    .rail {
      flex-direction: row;
      overflow-x: auto;
      padding: 0.5rem;
      border-right: 0;
      border-bottom: 1px solid rgb(211 224 218 / 0.12);
      scrollbar-width: thin;
      scrollbar-color: rgb(211 224 218 / 0.35) transparent;
    }

    .tab {
      flex: none;
      white-space: nowrap;
    }

    .tab.on {
      box-shadow: inset 0 -3px 0 var(--teal);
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
}
</style>
