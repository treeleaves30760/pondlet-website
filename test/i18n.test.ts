import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { MESSAGES } from '@/i18n/all'

function shape(value: unknown, path = ''): string[] {
  if (typeof value === 'string') return [path]
  if (typeof value === 'function') return [`${path}()`]
  if (Array.isArray(value)) return [`${path}[${value.length}]`, ...value.flatMap((v, i) => shape(v, `${path}[${i}]`))]
  if (value && typeof value === 'object') return Object.entries(value).flatMap(([k, v]) => shape(v, `${path}.${k}`))
  return [path]
}

function strings(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  if (Array.isArray(value)) return value.flatMap(strings)
  if (value && typeof value === 'object') return Object.values(value).flatMap(strings)
  return []
}

describe('copy', () => {
  it('both languages say the same things, item for item', () => {
    // The loss glosses exist only where pondlet's English output is not the page's language.
    const own = (paths: string[]) => paths.filter((p) => !p.startsWith('.graduate.glosses'))
    expect(own(shape(MESSAGES['zh-TW']))).toEqual(own(shape(MESSAGES.en)))
  })

  it('the Chinese page glosses every line of the graduation output it shows', async () => {
    const { lossGroups } = await import('@/content/graduation')
    const { capture } = await import('@/content/captures')
    for (const g of lossGroups(capture('gradReviewTeam'))) {
      expect(MESSAGES['zh-TW'].graduate.glosses[g.kind].length, g.kind).toBe(g.lines.length)
      expect(MESSAGES.en.graduate.glosses[g.kind].length, g.kind).toBe(0)
    }
  })

  it('no string is empty, and inline code marks are paired', () => {
    for (const messages of Object.values(MESSAGES)) {
      for (const s of strings(messages)) {
        expect(s.trim().length, s).toBeGreaterThan(0)
        expect((s.match(/`/g) ?? []).length % 2, s).toBe(0)
      }
    }
  })

  it('the Chinese copy uses full-width punctuation, not ASCII commas between Chinese', () => {
    for (const s of strings(MESSAGES['zh-TW'])) expect(s, s).not.toMatch(/[一-鿿],[一-鿿]/)
  })

  it('the Chinese subset holds every character the Chinese page uses', () => {
    const root = join(__dirname, '..')
    const chars = new Set(readFileSync(join(root, 'src', 'assets', 'fonts', 'noto-tc.chars.txt'), 'utf8'))
    const copy = readFileSync(join(root, 'src', 'i18n', 'messages', 'zh-TW.ts'), 'utf8')
    const missing = [...new Set(copy)].filter((c) => (c.codePointAt(0) ?? 0) >= 0x2e80 && !chars.has(c))
    expect(missing, 'run `npm run fonts`').toEqual([])
  })

  it('claims nobody can act on wrongly: no install command but building from source', () => {
    for (const s of strings(MESSAGES)) {
      expect(s).not.toMatch(/npm i(nstall)? |brew install|curl .*\| *sh|winget|scoop install|cargo install pondlet/)
    }
  })
})
