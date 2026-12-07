/**
 * Turns terminal text with SGR colour codes (what `pondlet tui --snapshot --ansi` prints) into
 * styled runs, so the page can draw a real frame in its real colours as text, never as markup.
 * Only SGR (`ESC [ … m`) is understood; any other escape sequence is dropped.
 */
export interface Style {
  /** A colour: `i<n>` for one of the 256 indexed colours (drawn by a class), else `#rrggbb`. */
  fg: string | null
  bg: string | null
  bold: boolean
  dim: boolean
}

export interface Run extends Style {
  text: string
}

const BASE16 = [
  '#1b2b2a', '#e5674d', '#5fbf73', '#d9a93a', '#5e9be0', '#b67ad1', '#46b8b0', '#c9d1cc',
  '#5b6f6c', '#ff8a70', '#82dc95', '#f0c85a', '#86b6f0', '#d39be8', '#6fd6cd', '#f2f5f3',
]

/** The xterm 256-colour palette; the first sixteen are this site's terminal colours. */
export function color256(index: number): string {
  if (index < 16) return BASE16[index] ?? '#c9d1cc'
  if (index < 232) {
    const i = index - 16
    const level = (n: number) => (n === 0 ? 0 : 55 + n * 40)
    const r = level(Math.floor(i / 36))
    const g = level(Math.floor(i / 6) % 6)
    const b = level(i % 6)
    return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`
  }
  const grey = 8 + (index - 232) * 10
  const hex = grey.toString(16).padStart(2, '0')
  return `#${hex}${hex}${hex}`
}

function plain(): Style {
  return { fg: null, bg: null, bold: false, dim: false }
}

function apply(style: Style, params: number[]): Style {
  const next = { ...style }
  if (params.length === 0) params = [0]
  for (let i = 0; i < params.length; i += 1) {
    const p = params[i] ?? 0
    if (p === 0) Object.assign(next, plain())
    else if (p === 1) next.bold = true
    else if (p === 2) next.dim = true
    else if (p === 22) { next.bold = false; next.dim = false }
    else if (p >= 30 && p <= 37) next.fg = `i${p - 30}`
    else if (p >= 90 && p <= 97) next.fg = `i${p - 90 + 8}`
    else if (p === 39) next.fg = null
    else if (p >= 40 && p <= 47) next.bg = `i${p - 40}`
    else if (p >= 100 && p <= 107) next.bg = `i${p - 100 + 8}`
    else if (p === 49) next.bg = null
    else if ((p === 38 || p === 48) && params[i + 1] === 5) {
      const c = `i${params[i + 2] ?? 0}`
      if (p === 38) next.fg = c
      else next.bg = c
      i += 2
    } else if ((p === 38 || p === 48) && params[i + 1] === 2) {
      const [r, g, b] = [params[i + 2] ?? 0, params[i + 3] ?? 0, params[i + 4] ?? 0]
      const c = `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`
      if (p === 38) next.fg = c
      else next.bg = c
      i += 4
    }
  }
  return next
}

/** One line of runs per line of text. */
export function parseAnsi(text: string): Run[][] {
  const lines: Run[][] = []
  let style = plain()
  for (const line of text.replace(/\r/g, '').split('\n')) {
    const runs: Run[] = []
    const pattern = /\x1b\[([0-9;]*)([A-Za-z])|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b./g
    let last = 0
    for (let match = pattern.exec(line); match; match = pattern.exec(line)) {
      if (match.index > last) runs.push({ ...style, text: line.slice(last, match.index) })
      if (match[2] === 'm') style = apply(style, (match[1] ?? '').split(';').filter((s) => s !== '').map(Number))
      last = match.index + match[0].length
    }
    if (last < line.length) runs.push({ ...style, text: line.slice(last) })
    lines.push(runs)
  }
  return lines
}

/** The text alone, codes removed. */
export function stripAnsi(text: string): string {
  return parseAnsi(text)
    .map((runs) => runs.map((run) => run.text).join(''))
    .join('\n')
}

/**
 * The style sheet for indexed colours: `.f-<n>` and `.k-<n>` (background). Kept as a file
 * (src/styles/ansi.css) so the page needs no inline styles under its CSP; test/ansi.test.ts
 * holds the file to this function.
 */
export function ansiCss(): string {
  let css = '/* Generated from src/content/ansi.ts (ansiCss); test/ansi.test.ts keeps it in step. */\n'
  for (let i = 0; i < 256; i += 1) css += `.f-${i}{color:${color256(i)}}.k-${i}{background-color:${color256(i)}}\n`
  return css
}
