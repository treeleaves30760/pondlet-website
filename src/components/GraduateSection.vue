<script setup lang="ts">
/**
 * Graduation, as a sequence a visitor can follow: the pond seen from above (1) tips back into a
 * glass case (2); the agent CLIs leave it, their koi fading to empty outlines (3); the lid comes
 * down (4) on what really carries over, named on the glass: roles, channels, the wire, limits.
 * Beside it, sticky on a wide screen, the real lines of review-team's pondlet.toml are set
 * against the real lines of the terrarium.yaml pondlet wrote. Then what does not carry over.
 * Under reduced motion (or without script) the case is shown finished, with a caption that says
 * what the picture shows.
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import Terrarium from './Terrarium.vue'
import RichText from './RichText.vue'
import TermText from './TermText.vue'
import { capture, teamFiles } from '@/content/captures'
import { commands, site } from '@/content/site'
import { lossGroups, MAP, mapLines } from '@/content/graduation'
import { hangClass } from '@/content/hang'
import { readTeam } from '@/content/teamfile'
import { useI18n } from '@/i18n'

const { t, locale } = useI18n()
const team = readTeam(teamFiles['review-team'])
const output = capture('gradReviewTeam')
const groups = lossGroups(output)
const lost = groups.find((g) => g.kind === 'lost')
const printedCount = groups.reduce((n, g) => n + g.lines.length, 0)
/**
 * The lost lines, drawn: each is read for who it is about (an agent and the CLI it runs, or the
 * workflow and its two channels), never written by hand; a line of another form is shown as it is.
 */
const cards = (lost?.lines ?? []).map((line) => {
  const agent = /^agent '([^']+)': runs '([^']+)'/.exec(line)
  if (agent) return { kind: 'agent' as const, name: agent[1] ?? '', program: agent[2] ?? '', a: '', b: '', line }
  const wf = /^workflow '([^']+)': '([^']+)' and '([^']+)' stay as channels/.exec(line)
  if (wf) return { kind: 'workflow' as const, name: wf[1] ?? '', program: '', a: wf[2] ?? '', b: wf[3] ?? '', line }
  return { kind: 'other' as const, name: '', program: '', a: '', b: '', line }
})
const lines = (ls: string[]) => ls.map((text) => ({ text, hang: hangClass(text) }))
const pairs = MAP.map((m, i) => {
  const l = mapLines(m.id)
  return { ...m, i, title: t.graduate.map.find((x) => x.id === m.id)?.title ?? m.id, toml: lines(l.toml), yaml: lines(l.yaml) }
})
/** The pair on the page: an agent becoming a creature, the heart of the change; the others fold. */
const shown = pairs.filter((p) => p.id === 'creature')
const others = pairs.filter((p) => p.id !== 'creature')
const gloss = (kind: 'lost' | 'changed' | 'renamed', i: number) => (t.graduate.glosses[kind] as ReadonlyArray<string>)[i] ?? ''

/** The terrarium's clock, in seconds; its end (and the state without script) is END. */
const END = 7
const time = ref(END)
const motion = ref(false)
const done = computed(() => time.value >= END)
/** Which step the clock is in: the four labelled steps of the sequence. */
const phase = computed(() => (time.value < 1 ? 0 : time.value < 3.6 ? 1 : time.value < 5.2 ? 2 : 3))
const stage = ref<HTMLElement | null>(null)
let observer: IntersectionObserver | null = null
let frame = 0
let started = 0

function tick(now: number) {
  if (!started) started = now
  time.value = Math.min(END, (now - started) / 1000)
  if (time.value < END) frame = requestAnimationFrame(tick)
}

function play() {
  if (!motion.value) return
  cancelAnimationFrame(frame)
  started = 0
  time.value = 0
  frame = requestAnimationFrame(tick)
}

onMounted(() => {
  motion.value = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!motion.value || !stage.value) return
  time.value = 0
  observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        play()
        observer?.disconnect()
      }
    },
    // It plays once the case is in view below the header (never while its lid is under it).
    { threshold: 0.75, rootMargin: '-64px 0px 0px 0px' },
  )
  observer.observe(stage.value)
})

onBeforeUnmount(() => {
  observer?.disconnect()
  cancelAnimationFrame(frame)
})
</script>

<template>
  <section id="graduate" class="section graduate" aria-labelledby="graduate-title">
    <div class="wrap" :class="{ motion, done }">
      <!--
        The opening is the case: the heading and the four steps in a column beside it, and under
        the case its command and "Again". Drawn to fit the screen below the header, so the whole
        case is in view whenever the section is.
      -->
      <div class="opening">
        <div class="intro">
          <div class="section-head">
            <h2 id="graduate-title">{{ t.graduate.title }}</h2>
            <RichText :text="t.graduate.lede" />
          </div>
          <ol class="steps" :aria-hidden="!motion">
            <li v-for="(label, i) in t.graduate.steps" :key="i" :class="{ now: motion && !done && phase === i, past: phase > i || done }">
              <span class="step-n">{{ i + 1 }}</span>{{ label }}
            </li>
          </ol>
        </div>
        <figure ref="stage" class="stage-figure">
          <Terrarium
            :team="team"
            :time="time"
            :words="{ roles: t.graduate.stays.roles, channels: t.graduate.stays.channels, wire: t.graduate.stays.wire, limits: t.graduate.stays.limits }"
            :limits="t.graduate.limits"
          />
          <div class="stage-foot">
            <p class="cmd-line"><code>{{ commands.graduate }}</code></p>
            <button v-if="motion" type="button" class="again" @click="play"><span aria-hidden="true">↻</span> {{ t.graduate.replay }}</button>
          </div>
          <!--
            The caption's words appear when the sequence ends; an invisible copy in the same cell
            holds their room from the first paint at every width, so nothing below moves then.
          -->
          <figcaption class="still" :class="{ shown: done }" aria-live="polite">
            <span class="still-room" aria-hidden="true">{{ t.graduate.still }}</span>
            <span class="still-words">{{ done ? t.graduate.still : '' }}</span>
          </figcaption>
        </figure>
      </div>

      <!-- One pair of real lines on the page; the other five one disclosure away. -->
      <div class="map">
        <h3>{{ t.graduate.mapTitle }}</h3>
        <p class="files">
          <code>{{ t.graduate.fromLabel }}</code>
          <span aria-hidden="true">→</span>
          <code>{{ t.graduate.toLabel }}</code>
        </p>
        <ol>
          <li v-for="p in shown" :key="p.id">
            <h4>{{ p.title }}</h4>
            <div class="pair">
              <pre class="from"><span v-for="(l, j) in p.toml" :key="j" :class="l.hang">{{ l.text }}</span></pre>
              <span class="arrow" aria-hidden="true">→</span>
              <pre class="to"><span v-for="(l, j) in p.yaml" :key="j" :class="l.hang">{{ l.text }}</span></pre>
            </div>
          </li>
        </ol>
        <details class="fold more-pairs">
          <summary>{{ t.graduate.morePairs(others.length) }}</summary>
          <ol>
            <li v-for="p in others" :key="p.id">
              <h4>{{ p.title }}</h4>
              <div class="pair">
                <pre class="from"><span v-for="(l, j) in p.toml" :key="j" :class="l.hang">{{ l.text }}</span></pre>
                <span class="arrow" aria-hidden="true">→</span>
                <pre class="to"><span v-for="(l, j) in p.yaml" :key="j" :class="l.hang">{{ l.text }}</span></pre>
              </div>
            </li>
          </ol>
        </details>
      </div>

      <div class="after">
        <div class="keeps">
          <h3>{{ t.graduate.keepsTitle }}</h3>
          <ul class="rise">
            <li v-for="k in t.graduate.keeps" :key="k">{{ k }}</li>
          </ul>
          <h3 class="why-title">{{ t.graduate.whyTitle }}</h3>
          <p class="why">{{ t.graduate.why }}</p>
          <div class="details">
            <details class="fold">
              <summary>{{ t.graduate.output }}</summary>
              <pre class="term"><span class="cmd">{{ commands.graduate }}</span>{{ '\n' }}<TermText :text="output" /></pre>
            </details>
            <details class="fold">
              <summary>{{ t.graduate.file }}</summary>
              <pre class="term"><TermText :text="capture('ktTerrarium')" /></pre>
            </details>
          </div>
        </div>

        <div class="losses">
          <h3>{{ t.graduate.lostTitle }}</h3>
          <ul class="cards rise">
            <li v-for="card in cards" :key="card.line" class="card" :class="`card-${card.kind}`">
              <template v-if="card.kind === 'other'">
                <p class="said" :lang="locale === 'en' ? undefined : 'en'">{{ card.line }}</p>
              </template>
              <template v-else>
                <p class="card-head">{{ card.kind === 'agent' ? t.graduate.agentHead(card.name, card.program) : t.graduate.workflowHead(card.name) }}</p>
                <dl>
                  <div class="kept">
                    <dt>{{ t.graduate.keptWord }}</dt>
                    <dd>{{ card.kind === 'agent' ? t.graduate.agentKeeps : t.graduate.workflowKeeps(card.a, card.b) }}</dd>
                  </div>
                  <div class="left">
                    <dt>{{ t.graduate.leftWord }}</dt>
                    <dd>{{ card.kind === 'agent' ? t.graduate.agentLeaves(card.program) : t.graduate.workflowLeaves(card.b) }}</dd>
                  </div>
                </dl>
              </template>
            </li>
          </ul>
          <details class="fold printed">
            <summary>{{ t.graduate.printed(printedCount) }}</summary>
            <section v-for="g in groups" :key="g.kind" class="group" :class="`kind-${g.kind}`" :aria-labelledby="`loss-${g.kind}`">
              <h4 :id="`loss-${g.kind}`">
                <span class="kind">{{ t.graduate.groups[g.kind] }}</span>
                <span class="count">{{ g.lines.length }}</span>
              </h4>
              <ul>
                <li v-for="(line, i) in g.lines" :key="i">
                  <span v-if="gloss(g.kind, i)" class="gloss">{{ gloss(g.kind, i) }}</span>
                  <span :lang="locale === 'en' ? undefined : 'en'" class="said">{{ line }}</span>
                </li>
              </ul>
            </section>
          </details>
        </div>
      </div>
      <p class="honest">
        <RichText tag="span" :text="t.graduate.honest" />
        <a :href="site.docs.graduate">docs/graduate.md</a>
        <a :href="site.kohakuTerrarium">KohakuTerrarium</a>
      </p>
    </div>
  </section>
</template>

<style scoped>
/*
 * The opening is one picture: the heading and the four steps on the left, the case on the right,
 * its command and "Again" under it. The case is drawn to fit the screen below the header (its
 * labels are measured at the size it is drawn), so it is whole whenever the section is in view.
 * Then one pair of real lines: what the team file said, an arrow, what the terrarium file says.
 */
.opening {
  display: grid;
  gap: var(--space-3);
}

.intro {
  display: grid;
  gap: var(--space-3);
  align-content: start;
}

.intro .section-head {
  margin: 0;
}

.stage-figure {
  margin: 0;
  display: grid;
  gap: 0.8rem;
  scroll-margin-top: 4.5rem;
}

/*
 * Landing on the section (by link, or the header's menu) puts its top 5rem down and its padding
 * after that: the case, level with the heading, is whole above the screen's bottom edge.
 */
.stage-figure :deep(.terrarium) {
  max-height: calc(100svh - 5rem - var(--space-5) - 1.5rem);
}

.steps {
  list-style: none;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.5rem;
  margin: 0;
  padding: 0;
  font-size: var(--step--1);
  color: var(--ink-3);
}

.steps li {
  padding-top: 0.5rem;
  border-top: 3px solid var(--line);
  line-height: 1.35;
}

.steps li.past {
  border-top-color: color-mix(in oklab, var(--teal) 45%, var(--line));
  color: var(--ink-2);
}

.steps li.now {
  border-top-color: var(--teal);
  color: var(--ink);
}

.step-n {
  margin-right: 0.6rem;
  font-family: var(--font-code);
  font-variation-settings: 'MONO' 1;
  font-weight: 700;
  color: var(--teal-ink);
}

.still {
  display: grid;
  padding-left: 0.9rem;
  /* The rule is there from the start (unseen), so the words' width never changes when it shows. */
  border-left: 2px solid transparent;
  color: var(--ink-2);
  font-size: var(--step--1);
  line-height: 1.5;
}

.still > span {
  grid-area: 1 / 1;
}

.still-room {
  visibility: hidden;
}

.still.shown {
  border-left-color: var(--teal);
}

@media (min-width: 1100px) {
  .opening {
    grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr);
    gap: var(--space-4);
    align-items: start;
  }

  .steps {
    grid-template-columns: 1fr;
    gap: 0;
  }

  .steps li {
    padding: 0.5rem 0 0.5rem 0.9rem;
    border-top: 0;
    border-left: 3px solid var(--line);
  }

  .steps li.past {
    border-left-color: color-mix(in oklab, var(--teal) 45%, var(--line));
  }

  .steps li.now {
    border-left-color: var(--teal);
  }

  .map ol li {
    display: grid;
    grid-template-columns: minmax(11rem, 0.42fr) minmax(0, 2fr);
    gap: var(--space-3);
    align-items: start;
  }

  .map h4 {
    padding-top: 0.55rem;
  }
}

/* Under the case, on its axis: the command that does it, and the way to watch it again. */
.stage-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.6rem 1rem;
}

.cmd-line code {
  background: var(--term-bg);
  color: var(--term-fg);
  padding: 0.35em 0.8em;
  font-size: var(--step--1);
}

.again {
  min-height: 2.75rem;
  padding: 0.3rem 1rem;
  border: 1.5px solid var(--line-2);
  border-radius: 999px;
  background: transparent;
  color: var(--ink);
  font-size: var(--step--1);
  cursor: pointer;
}

.again:hover {
  border-color: var(--teal);
}

/* The map: one pair of real lines; it lights once the lid is down. */
.map {
  margin-top: var(--space-5);
}

.map h3 {
  font-size: var(--step-0);
}

.files {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem 0.6rem;
  align-items: baseline;
  margin: 0.4rem 0 1rem;
  font-size: 0.78rem;
  color: var(--ink-3);
}

.map ol {
  list-style: none;
  display: grid;
  gap: 1.1rem;
}

.map h4 {
  font-size: var(--step--1);
  font-weight: 600;
  /* A row label of two lines reads as text, not as a heading's tight block. */
  line-height: 1.4;
  margin-bottom: 0.3rem;
  color: var(--ink-2);
}

.more-pairs {
  margin-top: 0.8rem;
}

.more-pairs > summary {
  margin-bottom: 0.8rem;
}

.pair {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 2.2rem minmax(0, 1fr);
  border-radius: var(--screen-radius);
  overflow: hidden;
  border: 1px solid var(--screen-edge);
  box-shadow: var(--screen-shadow);
  background: var(--term-bg);
}

/* Each line wraps under its own indentation (hang.ts), as the file is written. */
.pair pre {
  margin: 0;
  padding: 0.5rem 0.7rem;
  font-family: var(--font-code);
  font-variation-settings: 'MONO' 1, 'CASL' 0;
  font-size: 0.74rem;
  line-height: 1.5;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.pair .from {
  background: var(--term-bg-2);
  color: color-mix(in oklab, var(--term-fg) 82%, transparent);
}

.arrow {
  display: grid;
  place-items: center;
  background: var(--term-bg-2);
  color: #9fdccf;
  font-weight: 700;
}

.pair .to {
  background: var(--term-bg);
  color: var(--term-fg);
  border-left: 3px solid var(--teal);
  transition: border-left-color 0.5s ease;
}

.motion:not(.done) .pair .to {
  border-left-color: var(--line-2);
}

.motion.done .pair .to {
  animation: grad-glow 1.6s ease both;
}

@keyframes grad-glow {
  35% {
    box-shadow: inset 0 0 0 999px rgb(124 198 185 / 0.16);
  }
}

/* In Chinese each lost line carries its gloss above the captured words: that column is wider. */
@media (min-width: 1100px) {
  .after:lang(zh) {
    grid-template-columns: minmax(0, 0.72fr) minmax(0, 1.28fr);
  }
}

.after {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: var(--space-4);
  margin-top: var(--space-5);
  align-items: start;
}

.keeps h3,
.losses h3 {
  font-size: var(--step-0);
  margin-bottom: 0.9rem;
}

.keeps ul {
  list-style: none;
  display: grid;
  gap: 0.55rem;
}

.keeps li {
  padding-left: 1.6rem;
  position: relative;
}

.keeps li::before {
  content: '';
  position: absolute;
  left: 0.1rem;
  top: 0.6em;
  width: 0.8rem;
  height: 0.45rem;
  border-left: 2px solid var(--teal);
  border-bottom: 2px solid var(--teal);
  transform: rotate(-45deg) translateY(-30%);
}

.why-title {
  margin-top: var(--space-3);
}

.why {
  color: var(--ink-2);
}

.group {
  margin-bottom: var(--space-3);
}

.group h4 {
  display: flex;
  align-items: baseline;
  gap: 0.6rem;
  padding-bottom: 0.4rem;
  border-bottom: 2px solid var(--line);
  font-size: var(--step-0);
}

.kind {
  font-weight: 700;
}

.count {
  font-family: var(--font-code);
  font-variation-settings: 'MONO' 1;
  font-size: 0.85em;
  color: var(--ink-3);
}

.kind-lost h4 {
  border-bottom-color: var(--koi);
}

.kind-lost .kind {
  color: var(--koi);
}

.kind-changed .kind {
  color: var(--ink);
}

.kind-renamed .kind {
  color: var(--teal-ink);
}

.group ul {
  list-style: none;
}

.gloss {
  display: block;
  margin-bottom: 0.2rem;
  color: var(--ink);
  font-size: var(--step-0);
  line-height: 1.55;
}

.said {
  display: block;
}

/*
 * The lost lines as cards: for each agent (and the workflow), what carries over beside what stays
 * behind; the exact printed lines are one disclosure away.
 */
.cards {
  list-style: none;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.9rem;
  margin: 0 0 var(--space-3);
  padding: 0;
}

.card {
  padding: 0.9rem 1rem 1rem;
  border: 1px solid var(--line);
  border-top: 3px solid var(--koi);
  border-radius: var(--radius);
  background: var(--surface);
  box-shadow: var(--card-shadow);
}

.card-head {
  margin-bottom: 0.7rem;
  font-family: var(--font-code);
  font-variation-settings: 'MONO' 1;
  font-weight: 650;
  font-size: var(--step--1);
}

.card dl {
  display: grid;
  gap: 0.55rem;
  margin: 0;
}

.card dt {
  font-size: var(--step--1);
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.card .kept dt {
  color: var(--teal-ink);
}

.card .left dt {
  color: var(--koi);
}

.card dd {
  margin: 0.1rem 0 0;
  font-size: var(--step--1);
  line-height: 1.45;
  color: var(--ink-2);
}

.printed > summary {
  margin-bottom: var(--space-2);
}

@media (max-width: 640px) {
  .cards {
    grid-template-columns: minmax(0, 1fr);
  }
}

.group li {
  padding: 0.6rem 0;
  border-bottom: 1px solid var(--line);
  font-size: var(--step--1);
  line-height: 1.55;
  color: var(--ink-2);
  max-width: 48em;
}

.details {
  display: grid;
  gap: 0.6rem;
  margin-top: var(--space-3);
}

/* The disclosures' "+" marker is the page's one (details.fold, base.css). */
details .term {
  margin-top: 0.4rem;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.honest {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem 1.2rem;
  margin-top: var(--space-3);
  padding-left: 0.9rem;
  border-left: 2px solid var(--koi);
  font-size: var(--step--1);
  color: var(--ink-2);
  max-width: 62em;
}

@media (max-width: 1099px) {
  .after {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  /* On a phone the case is drawn from edge to edge of the screen: its labels need the room. */
  .stage-figure :deep(.terrarium) {
    width: calc(100% + 2 * var(--gutter));
    max-width: none;
    margin-inline: calc(-1 * var(--gutter));
  }

}

@media (max-width: 560px) {
  .pair {
    grid-template-columns: 1fr;
  }

  .pair .to {
    border-left: 0;
    border-top: 3px solid var(--teal);
  }

  .arrow {
    display: none;
  }

}
</style>
