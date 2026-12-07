<script setup lang="ts">
import { onMounted, ref } from 'vue'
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

const canCopy = ref(false)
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
</script>

<template>
  <section id="start" class="section start" aria-labelledby="start-title">
    <div class="wrap">
      <div class="section-head">
        <h2 id="start-title">{{ t.start.title }}</h2>
        <RichText :text="t.start.lede" />
      </div>

      <ol class="steps">
        <li v-for="(s, i) in t.start.steps" :key="s.id" class="step">
          <div class="words">
            <span class="n" aria-hidden="true">{{ String(i + 1).padStart(2, '0') }}</span>
            <h3>{{ s.title }}</h3>
            <RichText :text="s.text" />
          </div>
          <div class="blocks">
            <div v-for="(b, k) in blocks[s.id] ?? []" :key="k" class="block" :class="{ table: b.table }">
              <pre
                class="term"
                :tabindex="b.table ? 0 : undefined"
                :role="b.table ? 'region' : undefined"
                :aria-label="b.table ? t.start.outputOf(b.cmds.join(' && ')) : undefined"
              ><template v-for="(c, j) in b.cmds" :key="j"><span class="cmd">{{ c }}</span>{{ j < b.cmds.length - 1 || (b.out && !b.fold) ? '\n' : '' }}</template><template v-if="b.out && !b.fold"><TermText :text="capture(b.out)" /></template></pre>
              <details v-if="b.out && b.fold" class="out">
                <summary>{{ t.start.output(capture(b.out).split('\n').length) }}</summary>
                <pre class="term"><TermText :text="capture(b.out)" /></pre>
              </details>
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
          </div>
        </li>
      </ol>

      <div class="after">
        <RichText class="skill" :text="t.start.skill" />
        <p class="note">{{ t.start.note }}<a class="fn" href="#stand-ins" :aria-label="t.footer.standInsMark">*</a></p>
        <p class="more"><a :href="site.docs.gettingStarted">{{ t.start.docs }}</a></p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.steps {
  list-style: none;
  display: grid;
  column-gap: var(--space-4);
  border-top: 1px solid var(--line);
}

.step {
  display: grid;
  grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.45fr);
  gap: var(--space-2) var(--space-4);
  padding-block: var(--space-3);
  border-bottom: 1px solid var(--line);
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

/* Commands and short outputs wrap: nothing is cut at the edge. Room on the right for Copy. */
.block:not(.table) .term {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  padding-right: 5.5rem;
}

.out summary {
  width: fit-content;
  min-height: 2.75rem;
  padding: 0.6rem 0;
  color: var(--ink-2);
  font-size: var(--step--1);
  cursor: pointer;
}

.out .term {
  padding-right: 1.15rem;
}

/*
 * A table that is wider than its block fades at the right edge while there is more to see.
 * The fade follows the block's own scroll; where the block does not scroll it is not drawn.
 */
.block.table {
  timeline-scope: --out;
}

.block.table .term {
  scroll-timeline: --out inline;
}

.block.table::after {
  content: '';
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: 2.5rem;
  border-radius: 0 12px 12px 0;
  background: linear-gradient(90deg, transparent, var(--term-bg));
  pointer-events: none;
  opacity: 0;
  animation: start-more linear both;
  animation-timeline: --out;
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

/* The asterisk stays small in the line; its hit area is 44 x 44 px around it. */
.fn {
  position: relative;
}

.fn::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  width: 44px;
  height: 44px;
  transform: translate(-50%, -50%);
}

.note {
  font-size: var(--step--1);
  color: var(--ink-3);
}

/* Wide: the steps in two columns, words over output; the two steps of a row share their lines. */
@media (min-width: 1100px) {
  .steps {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .step {
    grid-row: span 2;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: subgrid;
    row-gap: var(--space-2);
  }
}

@media (max-width: 899px) {
  .step {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 640px) {
  /* The copy button goes under the block, where it covers nothing. */
  .block {
    display: grid;
  }

  .block .copy {
    position: static;
    justify-self: end;
    margin-top: 0.45rem;
    min-height: 2.75rem;
  }

  .block:not(.table) .term {
    padding-right: 1.15rem;
  }

  .block.table::after {
    bottom: 3.2rem;
  }
}

/* Without scroll-linked animation, a table fades where it is known to scroll: on a phone. */
@supports not (animation-timeline: scroll()) {
  @media (max-width: 640px) {
    .block.table::after {
      opacity: 1;
    }
  }
}
</style>
