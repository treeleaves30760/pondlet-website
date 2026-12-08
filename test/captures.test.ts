import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { capture, raw, shown, teamFiles, type CaptureKey } from '@/content/captures'
import { chapters, statesFromLs, transcriptOf } from '@/content/replay'
import { stripAnsi } from '@/content/ansi'

const dir = join(__dirname, '..', 'src', 'content', 'captured')
const commands = readFileSync(join(dir, '_commands.txt'), 'utf8')
  .replace(/^\uFEFF/, '')
  .split(/\r?\n/)
  .filter(Boolean)
  .map((line) => line.split('\t'))

const squash = (text: string) => text.replace(/[ \t]+/g, ' ').replace(/\s+$/g, '')

describe('captured output', () => {
  it('every capture on the page is the file, unchanged, and names nothing private', () => {
    for (const key of Object.keys(raw) as CaptureKey[]) {
      const page = capture(key)
      expect(squash(page)).toBe(squash(raw[key].replace(/\r\n/g, '\n').replace(/\n+$/, '')))
      expect(page).not.toMatch(/Users\\|AppData|scratchpad|website-run|Temp\\|DESKTOP-|pondlet-website|all-code-program|\\\.demo\\|[A-Za-z]:\\Github\\/i)
    }
  })

  it('a TUI frame keeps its width', () => {
    const lines = stripAnsi(capture('tuiAnsi')).split('\n')
    const widths = new Set(lines.filter((l) => l.length > 0).map((l) => [...l].length))
    expect([...widths]).toEqual([100])
    const narrow = stripAnsi(capture('tuiPhone')).split('\n')
    expect(new Set(narrow.filter((l) => l.length > 0).map((l) => [...l].length))).toEqual(new Set([46]))
  })

  it('every captured file was written by a command listed with exit code 0 (or its documented code)', () => {
    const files = readdirSync(dir).filter((f) => f.endsWith('.txt') && !f.startsWith('_'))
    const names = new Set(commands.map(([name]) => name))
    const extra = ['down', 'serve-stop', 'grad-review-team', 'grad-dev-and-reviewer', 'grad-conductor', 'grad-hierarchy']
    for (const file of files) {
      const name = file.replace(/\.txt$/, '')
      expect(names.has(name) || extra.includes(name), name).toBe(true)
    }
    for (const [name, code] of commands) {
      expect(code, name).toBe('0')
    }
  })

  it('every command the replay types was really run', () => {
    const run = new Set(commands.map(([, , cmd]) => cmd))
    for (const chapter of chapters) {
      for (const step of chapter.steps) {
        for (const line of step.lines) {
          if (line.kind === 'command') expect(run.has(line.text), line.text).toBe(true)
        }
      }
    }
  })

  it('every line the replay shows as output is in a capture', () => {
    const all = (Object.keys(raw) as CaptureKey[]).map((k) => capture(k)).join('\n')
    const sends = ['send-lead', 'send-dev-work', 'send-rev-ask', 'reports-1'].map((f) => shown(readFileSync(join(dir, `${f}.txt`), 'utf8'))).join('\n')
    for (const chapter of chapters) {
      for (const line of transcriptOf(chapter).split('\n')) {
        if (line.startsWith('$ ')) continue
        expect(all.includes(line) || sends.includes(line), line).toBe(true)
      }
    }
  })

  it('each chapter ends in the states its own `pondlet ls` printed', () => {
    const ends = { idle: raw.lsIdle, run: raw.lsAfterRun, blocked: raw.lsStates } as const
    for (const chapter of chapters) {
      const ls = ends[chapter.id as keyof typeof ends]
      if (!ls) continue
      let states = { ...chapter.from }
      for (const s of chapter.steps) if (s.states) states = { ...states, ...s.states }
      expect(states).toEqual(statesFromLs(ls))
    }
  })

  it('the example teams are the files pondlet ships (their own first lines)', () => {
    expect(teamFiles['review-team']).toMatch(/^# The design's review team/)
    expect(teamFiles.conductor).toMatch(/conductor = \{ brain = \["claude", "-p"\]/)
    expect(teamFiles.hierarchy).toMatch(/max_agents = 6/)
    expect(teamFiles['dev-and-reviewer']).toMatch(/^# One developer and one reviewer, no lead/)
  })
})
