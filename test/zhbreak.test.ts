/**
 * Where the Chinese copy may break a line (src/i18n/zhbreak.ts, run by the build): between
 * words, never inside one, never between a numeral, its measure word and its noun. The page
 * itself is measured in Chrome at 360, 390, 768 and 1440 (review/round-12).
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { breakSource, EXTRA_WORDS, zhBreak } from '@/i18n/zhbreak'

const show = (s: string) => s.replace(/​/g, '|').replace(/ /g, '_')

describe('Chinese line breaks', () => {
  it('break between words, not inside one, and keep a counted noun whole', () => {
    expect(show(zhBreak('組成一個團隊'))).toBe('組成|一個團隊')
    expect(show(zhBreak('池塘裡有三尾錦鯉'))).not.toMatch(/三\|尾|尾\|錦/)
    expect(show(zhBreak('這則訊息'))).toBe('這則訊息')
  })

  it('hold a numeral and its measure word to the Latin word or number after them', () => {
    expect(show(zhBreak('目前只實測過 Codex 一個 agent CLI。'))).toContain('一個_agent')
    expect(show(zhBreak('終端機已經安靜 800 毫秒'))).toContain('800_毫秒')
  })

  it('keep a term of Latin words whole: agent CLI, coding agent', () => {
    expect(show(zhBreak('目前只實測過 Codex 一個 agent CLI。'))).toContain('一個_agent_CLI')
    expect(show(zhBreak('把你手上的 coding agent 組成一個團隊'))).toContain('coding_agent')
    expect(show(zhBreak('多個 coding agent CLI 組成'))).toContain('coding_agent_CLI')
  })

  it('never cut inside a word of the copy the dictionary splits', () => {
    for (const word of EXTRA_WORDS) expect(show(zhBreak(`的${word}的`)), word).toContain(word)
  })

  it('leave the head, comments and hand-broken headings as written', () => {
    const src = ["  meta: {", "    title: '組成一個團隊的工具',", '  },', '  // 註解裡的中文', "  title: '一個檔案，\\u200b說清楚',", "  lede: '組成一個團隊'"].join('\n')
    const out = breakSource(src).split('\n')
    expect(out.slice(0, 5)).toEqual(src.split('\n').slice(0, 5))
    expect(show(out[5] ?? '')).toBe("  lede: '組成|一個團隊'")
  })

  it('change nothing but the break marks in the whole Chinese copy', () => {
    const src = readFileSync('src/i18n/messages/zh-TW.ts', 'utf8')
    const out = breakSource(src)
    expect(out.replace(/​/g, '').replace(/ /g, ' ')).toBe(src)
  })
})
