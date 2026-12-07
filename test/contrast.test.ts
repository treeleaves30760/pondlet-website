import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const css = readFileSync(join(__dirname, '..', 'src', 'styles', 'tokens.css'), 'utf8')
const darkStart = css.indexOf('@media (prefers-color-scheme: dark)')

function tokens(block: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const m of block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\s*;/gi)) out[m[1] as string] = (m[2] as string).toLowerCase()
  return out
}
const light = tokens(css.slice(0, darkStart))
const dark = { ...light, ...tokens(css.slice(darkStart)) }

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0)
}
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05)
}

/** [text, background, minimum]: body text 4.5:1; marks and large text 3:1. */
const pairs: Array<[string, string, number]> = [
  ['ink', 'bg', 4.5], ['ink-2', 'bg', 4.5], ['ink-3', 'bg', 4.5], ['teal-ink', 'bg', 4.5], ['koi', 'bg', 4.5], ['ginkgo', 'bg', 4.5],
  ['ink', 'surface', 4.5], ['ink-2', 'surface', 4.5], ['ink-3', 'surface', 4.5], ['teal-ink', 'surface', 4.5], ['koi', 'surface', 4.5],
  ['ink-2', 'bg-2', 4.5], ['ink-3', 'bg-2', 4.5], ['teal-ink', 'bg-2', 4.5],
  ['term-fg', 'term-bg', 4.5], ['term-dim', 'term-bg', 4.5], ['term-prompt', 'term-bg', 4.5], ['term-cmd', 'term-bg', 4.5],
  ['bg', 'ink', 4.5], ['teal', 'bg', 3], ['line-2', 'bg', 1.5],
  ['pad-label', 'water-mid', 4.5], ['tag-ink', 'water-deep', 4.5],
]

describe('contrast', () => {
  for (const [name, theme] of [['light', light], ['dark', dark]] as const) {
    for (const [fg, bg, min] of pairs) {
      it(`${name}: --${fg} on --${bg} is at least ${min}:1`, () => {
        expect(theme[fg], fg).toBeTruthy()
        expect(theme[bg], bg).toBeTruthy()
        expect(contrast(theme[fg] as string, theme[bg] as string)).toBeGreaterThanOrEqual(min)
      })
    }
  }
})
