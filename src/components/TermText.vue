<script setup lang="ts">
/**
 * Terminal text as pondlet printed it. Characters outside ASCII (state glyphs, arrows) are each
 * set in a cell one column wide, so a column never drifts when the font has to borrow a glyph
 * from another. Box-drawing characters are drawn the way a terminal draws them: by the cell, not
 * by a font. Each sits in a cell one column wide and one line tall, and its lines are painted
 * by CSS from edge to edge of that cell (`.bx`, styles/base.css), so they always meet the next
 * cell's, whatever font the page has and whatever the line height. The character itself stays
 * in the text (invisible ink), so copying and reading it aloud give exactly what was captured.
 * With `ansi`, SGR colours are drawn as styles; all of it stays text.
 */
import { computed } from 'vue'
import { parseAnsi, type Run } from '@/content/ansi'

const props = defineProps<{ text: string; ansi?: boolean }>()

/** The box-drawing characters pondlet's TUI prints, by the lines each one has from its centre. */
const BOX: Record<string, string> = {
  '─': 'h',
  '│': 'v',
  '┌': 'dr',
  '┐': 'dl',
  '└': 'ur',
  '┘': 'ul',
  '├': 'vr',
  '┤': 'vl',
  '┬': 'hd',
  '┴': 'hu',
  '┼': 'hv',
  '╭': 'adr',
  '╮': 'adl',
  '╰': 'aur',
  '╯': 'aul',
  '▌': 'left',
  '▐': 'right',
  '█': 'full',
}

interface Piece {
  text: string
  cell: boolean
  box?: string
}

function pieces(text: string): Piece[] {
  const out: Piece[] = []
  let buf = ''
  for (const ch of text) {
    if ((ch.codePointAt(0) ?? 0) > 0x7e) {
      if (buf) out.push({ text: buf, cell: false })
      buf = ''
      const box = BOX[ch]
      const last = out[out.length - 1]
      // A run of horizontal lines is one stroke across all its cells, so no seam shows between them.
      if (box === 'h' && last?.box === 'h') last.text += ch
      else out.push({ text: ch, cell: true, box })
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
  <span class="term-text" lang="en"><template v-for="(line, li) in lines" :key="li"><template v-for="(run, ri) in line" :key="ri"><span v-if="run.styled" :class="run.classes"><template v-for="(p, pi) in run.pieces" :key="pi"><span v-if="p.box" :class="`bx bx-${p.box}`"><span v-for="(c, ci) in [...p.text]" :key="ci" class="cell">{{ c }}</span></span><span v-else-if="p.cell" class="cell">{{ p.text }}</span><template v-else>{{ p.text }}</template></template></span><template v-else><template v-for="(p, pi) in run.pieces" :key="pi"><span v-if="p.box" :class="`bx bx-${p.box}`"><span v-for="(c, ci) in [...p.text]" :key="ci" class="cell">{{ c }}</span></span><span v-else-if="p.cell" class="cell">{{ p.text }}</span><template v-else>{{ p.text }}</template></template></template></template><template v-if="li < lines.length - 1">{{ '\n' }}</template></template></span>
</template>

<style>
.term-text .b {
  font-weight: 700;
}

.term-text .d {
  opacity: 0.62;
}
</style>
