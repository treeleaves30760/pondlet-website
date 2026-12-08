/**
 * The Chinese headline's face is cut to the headline's characters: if the headline changes, the
 * cut (and its unicode-range) must change with it, or a character would fall back to another face.
 */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { MESSAGES } from '@/i18n/all'

const css = readFileSync(resolve(__dirname, '../src/styles/fonts.css'), 'utf8')

describe('the Chinese headline face', () => {
  const face = /font-family: 'GenSen Headline';[\s\S]*?src: url\('\.\.\/assets\/fonts\/([^']+)'\)[\s\S]*?unicode-range: ([^;]+);/.exec(css)

  it('is declared, and its file and licence are there', () => {
    expect(face).not.toBeNull()
    expect(existsSync(resolve(__dirname, '../src/assets/fonts', face![1]!))).toBe(true)
    expect(existsSync(resolve(__dirname, '../src/assets/fonts/GenSenRounded-OFL.txt'))).toBe(true)
  })

  it('covers exactly the Han characters of the headline (and its full stop)', () => {
    const range = new Set(face![2]!.split(',').map((u) => String.fromCodePoint(parseInt(u.trim().slice(2), 16))))
    const title = (MESSAGES['zh-TW'].hero.title as readonly string[]).join('').replace(/​/g, '')
    const han = new Set([...title].filter((c) => (c.codePointAt(0) ?? 0) > 0x2e80))
    expect([...han].sort()).toEqual([...range].sort())
  })
})
