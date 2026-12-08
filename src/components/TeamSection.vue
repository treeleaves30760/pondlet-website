<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import Pond from '@/pond/Pond.vue'
import RichText from './RichText.vue'
import TermText from './TermText.vue'
import TomlView from './TomlView.vue'
import { capture, checkOutput, teamFiles, type TeamName } from '@/content/captures'
import { site } from '@/content/site'
import { readTeam } from '@/content/teamfile'
import type { Mark } from '@/content/tomlmarks'
import { useI18n } from '@/i18n'

const { t } = useI18n()
const names = Object.keys(teamFiles) as TeamName[]
const current = ref<TeamName>('review-team')
const pinned = ref<Mark | null>(null)
const hovered = ref<Mark | null>(null)
/** The tour: while the section is on screen, each word is lit in turn until the visitor points at one. */
const touring = ref<Mark | null>(null)
const lit = computed(() => hovered.value ?? pinned.value ?? touring.value)
const litTerm = computed(() => t.team.terms.find((x) => x.id === lit.value)?.term ?? null)
const section = ref<HTMLElement | null>(null)
let tourTimer: ReturnType<typeof setInterval> | undefined
let tourObserver: IntersectionObserver | null = null
let tourOver = false

function stopTour() {
  tourOver = true
  touring.value = null
  clearInterval(tourTimer)
}

function runTour(on: boolean) {
  clearInterval(tourTimer)
  if (!on || tourOver) return
  const ids = t.team.terms.map((x) => x.id as Mark)
  // One pass through the five words, then the file rests unlit.
  const advance = () => {
    const i = touring.value ? ids.indexOf(touring.value) : -1
    if (i === ids.length - 1) return stopTour()
    touring.value = ids[i + 1] ?? null
  }
  if (!touring.value) advance()
  tourTimer = setInterval(advance, 3200)
}

onMounted(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  tourObserver = new IntersectionObserver((entries) => runTour(entries.some((e) => e.isIntersecting)), { threshold: 0.35 })
  if (section.value) tourObserver.observe(section.value)
})

onBeforeUnmount(() => {
  clearInterval(tourTimer)
  tourObserver?.disconnect()
})

const team = computed(() => readTeam(teamFiles[current.value]))
const programs = computed(() => [...new Set(team.value.agents.map((a) => a.program))])

const highlight = computed(() => {
  const tm = team.value
  switch (lit.value) {
    case 'root':
      return { kind: 'root' as const, names: tm.root ? [tm.root] : [] }
    case 'parent':
      return { kind: 'agent' as const, names: tm.agents.filter((a) => a.name !== tm.root).map((a) => a.name) }
    case 'channel':
      return { kind: 'channel' as const }
    case 'wire':
      return { kind: 'wire' as const }
    case 'workflow':
      return { kind: 'channel' as const, names: tm.workflows.flatMap((w) => [w.enter.replace('#', ''), w.finish.replace('#', '')]) }
    default:
      return { kind: 'none' as const }
  }
})

function pin(mark: Mark) {
  stopTour()
  pinned.value = pinned.value === mark ? null : mark
}

function choose(name: TeamName) {
  current.value = name
}

function onKey(event: KeyboardEvent, index: number) {
  let next = -1
  if (event.key === 'ArrowRight') next = (index + 1) % names.length
  if (event.key === 'ArrowLeft') next = (index - 1 + names.length) % names.length
  if (event.key === 'Home') next = 0
  if (event.key === 'End') next = names.length - 1
  if (next < 0) return
  event.preventDefault()
  current.value = names[next] as TeamName
  void nextTick(() => document.getElementById(`team-tab-${names[next]}`)?.focus())
}

const describe = computed(() => {
  const tm = team.value
  const agents = tm.agents.map((a) => `${a.name} (${a.program})`).join(', ')
  return `${t.team.formation}: ${agents}. ${tm.channels.length ? `#${tm.channels.map((c) => c.name).join(', #')}.` : ''}`
})
</script>

<template>
  <section id="team" ref="section" class="section team" aria-labelledby="team-title">
    <div class="wrap">
      <div class="section-head">
        <h2 id="team-title">{{ t.team.title }}</h2>
        <RichText :text="t.team.lede" />
      </div>

      <div class="tabs" role="tablist" :aria-label="t.team.pick">
        <button
          v-for="(name, i) in names"
          :id="`team-tab-${name}`"
          :key="name"
          class="tab"
          type="button"
          role="tab"
          :aria-selected="name === current"
          aria-controls="team-panel"
          :tabindex="name === current ? 0 : -1"
          @click="choose(name)"
          @keydown="onKey($event, i)"
        >
          {{ name }}
        </button>
      </div>

      <div id="team-panel" class="panel" role="tabpanel" :aria-labelledby="`team-tab-${current}`">
        <p class="summary">{{ t.team.summaries[current] }}</p>

        <!-- The track is the pond's column above the file; the drawing is pinned inside it only, so the pin ends where the file begins. -->
        <div class="drawn-track">
          <div class="drawn">
            <div class="mini-pond">
              <Pond
                :key="current"
                :uid="`team-${current}`"
                :team="team"
                :states="{}"
                still
                :show-states="false"
                :highlight="highlight"
                :title="`${t.team.formation}: ${current}`"
                :description="describe"
                :words="{ you: t.pond.you, topAgent: t.pond.topAgent, states: t.pond.states }"
                :seed="current.length * 3 + 1"
              />
            </div>
            <p class="note">{{ t.team.formationNote }}</p>
            <ul class="legend">
              <li v-for="program in programs" :key="program" :class="`legend-${program}`">
                <span class="swatch" aria-hidden="true" />
                {{ t.team.legend[program as keyof typeof t.team.legend] ?? program }}
              </li>
            </ul>
          </div>
        </div>

        <div class="terms">
          <div class="terms-head">
            <h3>{{ t.team.termsTitle }}</h3>
            <p class="tour">{{ t.team.tour }}</p>
          </div>
          <ul class="rise">
            <li v-for="term in t.team.terms" :key="term.id" :class="{ current: lit === term.id }">
              <!-- Pressed means pinned; the tour and pointing light the item (li.current), not the button. -->
              <button
                type="button"
                class="term-button"
                :aria-pressed="pinned === term.id"
                @click="pin(term.id as Mark)"
                @mouseenter="stopTour(), (hovered = term.id as Mark)"
                @mouseleave="hovered = null"
                @focus="stopTour(), (hovered = term.id as Mark)"
                @blur="hovered = null"
              >
                <span class="term-name">{{ term.term }}</span>
                <span class="kt">{{ term.kt }}</span>
              </button>
              <RichText class="term-desc" :text="term.text" />
            </li>
          </ul>
        </div>

        <!-- The file: the lines the words light; the rest opens in place (every line is in the HTML). -->
        <div class="file-area">
          <h3 class="excerpt-title">{{ t.team.excerpt }}</h3>
          <TomlView
            class="file"
            excerpt
            :gap-label="t.team.gap"
            :source="teamFiles[current]"
            :root="team.root"
            :lit="lit"
            :lit-label="litTerm ? t.team.lit(litTerm) : null"
            :label="`examples/teams/${current}/pondlet.toml`"
          />
          <details class="fold whole">
            <summary>{{ t.team.wholeFile }}</summary>
          </details>
        </div>

        <div class="aside">
          <div class="check">
            <RichText class="check-label" :text="t.team.check" />
            <pre class="term check-out"><span class="cmd">pondlet check</span>{{ '\n' }}<TermText :text="capture(checkOutput[current])" /></pre>
          </div>
          <ul class="more">
            <li><a :href="site.examples.teams">examples/teams</a></li>
            <li><a :href="site.docs.teamFile">docs/team-file.md</a></li>
          </ul>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: var(--space-3);
}

.tab {
  min-height: 2.75rem;
  padding: 0.45rem 1rem;
  border: 1px solid var(--line-2);
  border-radius: 999px;
  background: transparent;
  font-family: var(--font-code);
  font-variation-settings: 'MONO' 1;
  font-size: var(--step--1);
  color: var(--ink-2);
  cursor: pointer;
}

.tab:hover {
  color: var(--ink);
  border-color: var(--ink-3);
}

.tab[aria-selected='true'] {
  background: var(--ink);
  border-color: var(--ink);
  color: var(--bg);
}

/*
 * The section's picture first: the pond at full size beside the five words, each word lighting
 * its place in the pond and its lines in the file; under the pond, what `pondlet check` said.
 * Then the file's lit lines across the width, in two columns (the rest opens in place).
 */
.panel {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
  grid-template-areas:
    'summary summary'
    'pond terms'
    'aside terms'
    'file file';
  gap: var(--space-3) var(--space-4);
  align-items: start;
}

.file-area {
  grid-area: file;
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
  min-width: 0;
}

.excerpt-title {
  font-size: var(--step-0);
  font-weight: 600;
  color: var(--ink-3);
}

.aside {
  grid-area: aside;
  display: grid;
  gap: 0.8rem;
  align-content: start;
}

/* The file across the width, its lines in two balanced columns (one under 1100 px). */
.file :deep(code) {
  display: block;
  column-count: 2;
  column-gap: 2.5rem;
  column-rule: 1px solid rgb(211 224 218 / 0.1);
}

.file :deep(.line),
.file :deep(.gap) {
  break-inside: avoid;
}

/* The excerpt: the lines no word lights are left out until the whole file is asked for. */
.file-area:not(:has(.whole[open])) .file :deep(.rest),
.file-area:has(.whole[open]) .file :deep(.gap) {
  display: none;
}

/* Where :has is unknown the whole file shows, so its gap notes go. */
@supports not selector(:has(*)) {
  .file :deep(.gap) {
    display: none;
  }

  .whole {
    display: none;
  }
}

.whole > summary {
  font-size: var(--step--1);
}

.summary {
  grid-area: summary;
  font-size: var(--step-0);
  max-width: 44em;
}

.terms {
  grid-area: terms;
}

/* The heading and the hint about the tour share a line where there is room. */
.terms-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.2rem 1.2rem;
  margin-bottom: 1rem;
}

.terms h3 {
  font-size: var(--step-0);
  font-weight: 600;
  font-variation-settings: 'CASL' 0;
  color: var(--ink-3);
}

.terms ul {
  list-style: none;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.9rem;
}

.terms li {
  padding-top: 0.7rem;
  border-top: 3px solid var(--line);
  transition: border-color 0.3s var(--ease);
}

.terms li.current {
  border-top-color: var(--teal);
  border-top-width: 5px;
  padding-top: calc(0.7rem - 2px);
}

.tour {
  font-size: var(--step--1);
  color: var(--ink-3);
}

.term-button {
  display: flex;
  align-items: baseline;
  gap: 0.6rem;
  flex-wrap: wrap;
  padding: 0.15rem 0;
  border: 0;
  border-bottom: 1.5px dashed var(--line-2);
  background: transparent;
  cursor: pointer;
  text-align: left;
}

.term-button:hover,
.term-button[aria-pressed='true'] {
  border-bottom-color: var(--teal);
  border-bottom-style: solid;
}

.term-name {
  font-size: var(--step-0);
  font-weight: 650;
  font-variation-settings: 'CASL' 1;
}

.kt {
  font-family: var(--font-code);
  font-variation-settings: 'MONO' 1;
  font-size: 0.8rem;
  color: var(--ink-3);
}

.kt::before {
  content: '[';
}

.kt::after {
  content: ']';
}

.term-desc {
  margin-top: 0.35rem;
  color: var(--ink-2);
  font-size: var(--step--1);
  line-height: 1.55;
}

.file {
  grid-area: file;
}

/* Between 821 and 1099 px the track is not a box: the drawing takes its place in the panel's grid. */
.drawn-track {
  display: contents;
}

.drawn {
  grid-area: pond;
  display: grid;
  gap: 0.8rem;
}

.mini-pond {
  border-radius: var(--radius);
}

.note {
  font-size: var(--step--1);
  color: var(--ink-3);
}

.legend {
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem 1.2rem;
  font-size: var(--step--1);
  color: var(--ink-2);
}

.legend li {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
}

.swatch {
  width: 1.6rem;
  height: 0.7rem;
  border-radius: 999px;
  background: var(--fish-white);
  border: 1px solid var(--line-2);
}

.legend-claude .swatch {
  background: linear-gradient(90deg, var(--fish-red) 0 35%, var(--fish-white) 35% 55%, var(--fish-red) 55% 80%, var(--fish-white) 80%);
}

.legend-codex .swatch {
  background: radial-gradient(circle at 30% 50%, var(--fish-black) 0 18%, transparent 19%), radial-gradient(circle at 68% 45%, var(--fish-black) 0 16%, transparent 17%), var(--fish-white);
}

.legend-gemini .swatch {
  background: var(--fish-gold);
}

.legend-conductor .swatch {
  background: var(--conductor);
  border-radius: 40%;
  width: 1.1rem;
}

.check {
  display: grid;
  gap: 0.45rem;
}

.check-label {
  font-size: var(--step--1);
  color: var(--ink-3);
}

.check-out {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.more {
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem 1.2rem;
  font-size: var(--step--1);
}

/*
 * From 1100 px the section opens as one picture: the heading, the teams, the summary and the five
 * words in a column on the left, and the pond beside them from the top of the section, held in
 * view while the words scroll (each word lights its place in it). The panel shares the section's
 * grid (subgrid), so its parts sit beside the heading; the file runs across the width below.
 */
@media (min-width: 1100px) {
  @supports (grid-template-rows: subgrid) {
    .wrap {
      display: grid;
      grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
      grid-template-rows: repeat(5, auto) 1fr auto;
      gap: var(--space-3) var(--space-4);
    }

    .section-head {
      grid-area: 1 / 1;
      margin-bottom: 0;
    }

    .tabs {
      grid-area: 2 / 1;
      margin: 0;
    }

    .panel {
      grid-area: 1 / 1 / 8 / 3;
      grid-template: subgrid / subgrid;
      pointer-events: none;
    }

    .panel > * {
      pointer-events: auto;
    }

    .summary {
      grid-area: 3 / 1;
    }

    .terms {
      grid-area: 4 / 1;
    }

    .aside {
      grid-area: 5 / 1;
    }

    /*
     * A sticky element is held inside its parent, and the panel's box runs down past the file, so
     * the drawing used to ride down over the listing. It is pinned inside its own track instead: the
     * column beside the words, ending where the file begins.
     */
    .drawn-track {
      display: block;
      grid-area: 1 / 2 / 7 / 3;
      align-self: stretch;
    }

    .drawn {
      position: sticky;
      top: 4.5rem;
    }

    .mini-pond :deep(svg) {
      max-height: calc(100svh - 10rem);
      margin-inline: auto;
    }

    .file-area {
      grid-area: 7 / 1 / 8 / 3;
    }
  }
}

@media (max-width: 1099px) {
  .panel {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas:
      'summary'
      'pond'
      'terms'
      'aside'
      'file';
  }

  .terms ul {
    grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr));
  }

  .file :deep(code) {
    column-count: 1;
  }
}

@media (max-width: 820px) {
  /*
   * On a phone the drawing is pinned under the header while the words and the file scroll
   * under it, so the pond is in view whenever a word lights it.
   */
  .drawn {
    display: contents;
  }

  .mini-pond {
    grid-area: pond;
    position: sticky;
    top: var(--header-h, 3.75rem);
    z-index: 2;
    align-self: start;
    margin-inline: calc(-1 * var(--gutter, 1rem));
    padding: 0.4rem var(--gutter, 1rem);
    background: var(--bg);
    box-shadow: 0 10px 14px -12px rgb(0 0 0 / 0.45);
  }

  .mini-pond :deep(svg) {
    display: block;
    max-height: 36vh;
    margin-inline: auto;
  }

  /*
   * The pinned drawing is held inside its track, which runs from the pond's row to the end of the
   * words (a subgrid of the panel's rows), so it lets go where the file begins instead of riding
   * over the listing. Its caption and legend sit under it; they used to fall below the file.
   */
  @supports (grid-template-rows: subgrid) {
    .panel {
      grid-template-areas:
        'summary'
        'pond'
        'note'
        'legend'
        'terms'
        'aside'
        'file';
    }

    .drawn-track {
      display: grid;
      grid-row: 2 / 7;
      grid-column: 1;
      grid-template-rows: subgrid;
      grid-template-columns: minmax(0, 1fr);
      row-gap: 0.8rem;
    }

    .mini-pond {
      grid-area: 1 / 1;
    }

    .drawn > .note {
      grid-area: 2 / 1;
    }

    .drawn > .legend {
      grid-area: 3 / 1;
    }
  }

  .terms ul {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
