import { describe, expect, it } from 'vitest'
import { capture } from '@/content/captures'
import { lossGroups, MAP, mapLines } from '@/content/graduation'

/** Each pair of line ranges must still hold what it is about, in both real files. */
const expects: Record<string, { toml: RegExp; yaml: RegExp }> = {
  root: { toml: /root = "lead"/, yaml: /root:/ },
  creature: { toml: /name = "developer"/, yaml: /- name: developer/ },
  channels: { toml: /listen = \["tasks", "feedback"\]/, yaml: /listen:[\s\S]*feedback[\s\S]*can_send:[\s\S]*review/ },
  wire: { toml: /\[\[wire\]\][\s\S]*to = "reviewer"/, yaml: /output_wiring:[\s\S]*to: reviewer/ },
  limits: { toml: /max_rounds = 6[\s\S]*timeout = "45m"/, yaml: /max_turns: 6[\s\S]*max_duration: 2700/ },
  described: { toml: /description = "Coding tasks for the developer"/, yaml: /description: Coding tasks for the developer/ },
}

describe('the graduation map', () => {
  it('shows real lines that say what each pair is about', () => {
    for (const m of MAP) {
      const { toml, yaml } = mapLines(m.id)
      expect(toml.join('\n'), m.id).toMatch(expects[m.id]?.toml as RegExp)
      expect(yaml.join('\n'), m.id).toMatch(expects[m.id]?.yaml as RegExp)
    }
  })

  it('groups all fourteen printed lines by kind, lost first', () => {
    const groups = lossGroups(capture('gradReviewTeam'))
    expect(groups.map((g) => g.kind)).toEqual(['lost', 'changed', 'renamed'])
    expect(groups.reduce((n, g) => n + g.lines.length, 0)).toBe(14)
    expect(capture('gradReviewTeam')).toContain('lost or changed (14')
  })
})
