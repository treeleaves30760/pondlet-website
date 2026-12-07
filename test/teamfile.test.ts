import { describe, expect, it } from 'vitest'
import { teamFiles } from '@/content/captures'
import { parentOf, readTeam } from '@/content/teamfile'
import { markLines } from '@/content/tomlmarks'

describe('reading the example teams', () => {
  it('review-team: a lead over a developer and a reviewer, four channels, one wire, one workflow', () => {
    const team = readTeam(teamFiles['review-team'])
    expect(team.root).toBe('lead')
    expect(team.agents.map((a) => [a.name, a.program])).toEqual([['lead', 'claude'], ['developer', 'codex'], ['reviewer', 'gemini']])
    expect(team.channels.map((c) => c.name)).toEqual(['tasks', 'review', 'feedback', 'approved'])
    expect(team.wires).toEqual([{ from: 'developer', to: 'reviewer' }])
    expect(team.workflows).toEqual([{ name: 'review', enter: '#tasks', finish: '#approved' }])
    const developer = team.agents[1]!
    expect(developer.listen).toEqual(['tasks', 'feedback'])
    expect(parentOf(team, developer)).toBe('lead')
  })

  it('conductor: the root is the built-in conductor', () => {
    const team = readTeam(teamFiles.conductor)
    expect(team.root).toBe('conductor')
    expect(team.agents.find((a) => a.name === 'conductor')).toMatchObject({ conductor: true, program: 'conductor' })
  })

  it('hierarchy: a privileged architect over a coder and a tester', () => {
    const team = readTeam(teamFiles.hierarchy)
    expect(team.agents.find((a) => a.name === 'architect')?.privileged).toBe(true)
    expect(team.agents.filter((a) => a.parent === 'architect').map((a) => a.name)).toEqual(['coder', 'tester'])
    expect(team.wires).toHaveLength(2)
  })

  it('dev-and-reviewer: flat, no root', () => {
    const team = readTeam(teamFiles['dev-and-reviewer'])
    expect(team.root).toBeNull()
    expect(team.agents.map((a) => parentOf(team, a))).toEqual([null, null])
  })
})

describe('marking lines', () => {
  it('lights the channel tables and the listen/can_send keys, not the comments after them', () => {
    const source = teamFiles['review-team']
    const lines = markLines(source, 'lead')
    const text = source.split('\n')
    const lit = lines.map((l, i) => (l.marks.includes('channel') ? text[i] : null)).filter((l): l is string => l !== null)
    expect(lit).toContain('[[channel]]')
    expect(lit).toContain('listen = ["tasks", "feedback"]')
    expect(lit.some((l) => l.startsWith('#'))).toBe(false)
  })

  it('every line keeps its text', () => {
    for (const source of Object.values(teamFiles)) {
      const lines = markLines(source, null)
      expect(lines.map((l) => l.tokens.map((t) => t.text).join('')).join('\n')).toBe(source.replace(/\n$/, ''))
    }
  })
})
