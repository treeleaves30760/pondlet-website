import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ansiCss, color256, parseAnsi, stripAnsi } from '@/content/ansi'
import { raw } from '@/content/captures'

const captured = (name: string) => readFileSync(join(__dirname, '..', 'src', 'content', 'captured', name), 'utf8')

describe('ansi', () => {
  it('the coloured TUI frame is the plain one, with colours (taken a second apart: ages may differ)', () => {
    const same = (t: string) => t.replace(/\n+$/, '').replace(/\d+s\b/g, 'Ns').replace(/ +$/gm, '')
    expect(same(stripAnsi(raw.tuiAnsi))).toBe(same(captured('tui-states.txt')))
    expect(same(stripAnsi(raw.tuiPhone))).toBe(same(captured('tui-phone.txt')))
  })

  it('reads indexed colours, bold and dim, and resets', () => {
    const [line] = parseAnsi('\x1b[0;1;38;5;79mpondlet\x1b[0m \x1b[2mdim\x1b[0m')
    expect(line?.[0]).toMatchObject({ text: 'pondlet', fg: 'i79', bold: true })
    expect(line?.[1]).toMatchObject({ text: ' ', fg: null, bold: false })
    expect(line?.[2]).toMatchObject({ text: 'dim', dim: true })
  })

  it('the captured frames use indexed colours only, so no inline style is needed', () => {
    for (const text of [raw.tuiAnsi, raw.tuiPhone]) {
      for (const run of parseAnsi(text).flat()) {
        for (const c of [run.fg, run.bg]) if (c) expect(c).toMatch(/^i\d+$/)
      }
    }
  })

  it('the xterm cube and greys', () => {
    expect(color256(16)).toBe('#000000')
    expect(color256(231)).toBe('#ffffff')
    expect(color256(79)).toBe('#5fd7af')
    expect(color256(240)).toBe('#585858')
  })

  it('src/styles/ansi.css is what ansiCss() writes', () => {
    expect(readFileSync(join(__dirname, '..', 'src', 'styles', 'ansi.css'), 'utf8')).toBe(ansiCss())
  })
})
