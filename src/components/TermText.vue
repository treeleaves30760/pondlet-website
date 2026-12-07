<script setup lang="ts">
/**
 * Terminal text as pondlet printed it. Characters outside ASCII (box lines, state glyphs,
 * arrows) are each set in a cell one character wide, so a column never drifts when the font
 * has to borrow a glyph from another. With `ansi`, SGR colours are drawn as styles; all of it
 * stays text.
 */
import { computed } from 'vue'
import { parseAnsi, type Run } from '@/content/ansi'

const props = defineProps<{ text: string; ansi?: boolean }>()

interface Piece {
  text: string
  cell: boolean
}

function pieces(text: string): Piece[] {
  const out: Piece[] = []
  let buf = ''
  for (const ch of text) {
    if ((ch.codePointAt(0) ?? 0) > 0x7e) {
      if (buf) out.push({ text: buf, cell: false })
      buf = ''
      out.push({ text: ch, cell: true })
    } else buf += ch
  }
  if (buf) out.push({ text: buf, cell: false })
  return out
}

const lines = computed(() => {
  const runs: Run[][] = props.ansi
    ? parseAnsi(props.text)
    : props.text.split('\n').map((line) => [{ text: line, fg: null, bg: null, bold: false, dim: false }])
  // Indexed colours are classes (src/styles/ansi.css), so nothing needs an inline style.
  return runs.map((line) =>
    line.map((run) => ({
      classes: [
        run.fg?.startsWith('i') ? `f-${run.fg.slice(1)}` : '',
        run.bg?.startsWith('i') ? `k-${run.bg.slice(1)}` : '',
        run.bold ? 'b' : '',
        run.dim ? 'd' : '',
      ].filter(Boolean),
      styled: Boolean(run.fg || run.bg || run.bold || run.dim),
      pieces: pieces(run.text),
    })),
  )
})
</script>

<template>
  <span class="term-text" lang="en"><template v-for="(line, li) in lines" :key="li"><template v-for="(run, ri) in line" :key="ri"><span v-if="run.styled" :class="run.classes"><template v-for="(p, pi) in run.pieces" :key="pi"><span v-if="p.cell" class="cell">{{ p.text }}</span><template v-else>{{ p.text }}</template></template></span><template v-else><template v-for="(p, pi) in run.pieces" :key="pi"><span v-if="p.cell" class="cell">{{ p.text }}</span><template v-else>{{ p.text }}</template></template></template></template><template v-if="li < lines.length - 1">{{ '\n' }}</template></template></span>
</template>

<style>
.term-text .b {
  font-weight: 700;
}

.term-text .d {
  opacity: 0.62;
}
</style>
