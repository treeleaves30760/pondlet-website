<script setup lang="ts">
/**
 * A team file, highlighted; lines that belong to the word being pointed at are lit. With
 * `excerpt`, the lines no word lights (role texts, comments) are marked `rest` and each run of
 * them is preceded by a `gap` line saying how many: the section shows the excerpt and opens the
 * whole file in place (CSS, TeamSection.vue). Every line is in the HTML either way.
 */
import { computed } from 'vue'
import { markLines, type Mark } from '@/content/tomlmarks'
import { hangClass } from '@/content/hang'

/** `litLabel` names the word whose lines are lit, in the file's own bar. */
const props = defineProps<{ source: string; root: string | null; lit: Mark | null; label: string; litLabel?: string | null; excerpt?: boolean; gapLabel?: (n: number) => string }>()

interface Row {
  kind: 'line' | 'gap'
  marks: Mark[]
  tokens: Array<{ kind: string; text: string }>
  hang: string
  rest: boolean
  count: number
}

const rows = computed(() => {
  const lines = markLines(props.source, props.root).map((l) => {
    const text = l.tokens.map((t) => t.text).join('')
    // Kept in the excerpt: what a word lights, each table's header and each agent's name; never a
    // comment or a line inside a long string (a role text's body).
    const prose = l.tokens.every((t) => t.kind === 'comment' || t.kind === 'string' || (t.kind === 'text' && !t.text.trim()))
    const keep = !prose && (l.marks.length > 0 || l.tokens.some((t) => t.kind === 'table') || /^\s*name\s*=/.test(text))
    return { kind: 'line' as const, marks: l.marks, tokens: l.tokens, hang: hangClass(text), rest: Boolean(props.excerpt) && !keep, count: 0 }
  })
  const out: Row[] = []
  lines.forEach((l, i) => {
    if (l.rest && !lines[i - 1]?.rest) {
      let n = 0
      while (lines[i + n]?.rest) n += 1
      out.push({ kind: 'gap', marks: [], tokens: [], hang: '', rest: false, count: n })
    }
    out.push(l)
  })
  return out
})
</script>

<template>
  <div class="toml" :class="{ focusing: lit !== null }">
    <p class="file-name">
      <span>{{ label }}</span>
      <span v-if="lit !== null && litLabel" class="lit-label">{{ litLabel }}</span>
    </p>
    <pre class="code" tabindex="0" :aria-label="label" lang="en"><code><template v-for="(row, i) in rows" :key="i"><span v-if="row.kind === 'gap'" class="gap" aria-hidden="true">{{ row.count < 3 ? '⋯' : gapLabel ? gapLabel(row.count) : `… ${row.count}` }}</span><span v-else class="line" :class="{ lit: lit !== null && row.marks.includes(lit), rest: row.rest }"><span :class="row.hang"><span v-for="(tok, j) in row.tokens" :key="j" :class="`t-${tok.kind}`">{{ tok.text }}</span></span></span></template></code></pre>
  </div>
</template>
<style scoped>
/* The team file is a screen like every other code block: dark in both themes, in the dark theme's own (tested) colours. */
.toml {
  --surface: var(--term-bg);
  --ink: #dde8e2;
  --ink-2: #a3bab3;
  --ink-3: #8fa69e;
  --line: rgb(211 224 218 / 0.14);
  --teal: #7cc6b9;
  --teal-ink: #8fd2c5;
  --koi: #ff8466;
  --ginkgo: #e9bd4c;

  display: flex;
  flex-direction: column;
  min-width: 0;
  border: 1px solid var(--screen-edge);
  border-radius: var(--screen-radius);
  box-shadow: var(--screen-shadow);
  background: var(--surface);
  color: var(--ink);
  overflow: hidden;
}

.file-name {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0.2rem 1rem;
  padding: 0.6rem 1rem;
  border-bottom: 1px solid var(--line);
  font-family: var(--font-code);
  font-variation-settings: 'MONO' 1;
  font-size: var(--step--1);
  color: var(--ink-3);
}

/* The same teal bar as the lit word above and the lit lines below. */
.lit-label {
  padding-left: 0.5rem;
  border-left: 5px solid var(--teal);
  color: var(--ink);
}

.code {
  margin: 0;
  padding: 0.9rem 0;
  overflow: hidden;
  font-family: var(--font-code);
  font-variation-settings: 'MONO' 1, 'CASL' 0;
  font-size: clamp(0.74rem, 0.7rem + 0.15vw, 0.95rem);
  line-height: 1.6;
  color: var(--ink);
}

.line {
  display: block;
  /* Long lines wrap and hang at their own indentation (hang.ts), so nothing is cut at the edge. */
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  padding-inline: calc(1rem - 3px) 1rem;
  min-height: 1lh;
  border-left: 3px solid transparent;
  transition: background 0.25s var(--ease);
}

/* A run of lines left out of the excerpt: how many, in the comments' colour. */
.gap {
  display: block;
  padding-inline: 1rem;
  color: var(--ink-3);
  font-variation-settings: 'MONO' 1, 'CASL' 1;
}

/*
 * A lit line is marked by a bar and a background; the other lines keep their full colours, so
 * every line stays readable at its normal contrast while a word is pointed at.
 */
.focusing .line.lit {
  background: color-mix(in srgb, var(--teal) 10%, var(--surface));
  border-left-color: var(--teal);
  border-left-width: 5px;
  padding-left: calc(1rem - 5px);
}

.lit :is(.t-comment, .t-punct) {
  color: var(--ink-2);
}

.t-comment {
  color: var(--ink-3);
  font-variation-settings: 'MONO' 1, 'CASL' 1;
}

.t-table {
  color: var(--koi);
  font-weight: 650;
}

.t-key {
  color: var(--teal-ink);
}

.t-string {
  color: var(--ink);
}

.t-punct {
  color: var(--ink-3);
}

.t-bool {
  color: var(--ginkgo);
  font-weight: 600;
}
</style>
