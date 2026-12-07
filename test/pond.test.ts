import { describe, expect, it } from 'vitest'
import { teamFiles } from '@/content/captures'
import { readTeam } from '@/content/teamfile'
import { inside, koiShape, pondShape, rng } from '@/pond/geometry'
import { formation, varietyOf } from '@/pond/formation'
import { restingFish, spineOf, step } from '@/pond/sim'

describe('the pond', () => {
  it('is the same pond for the same seed', () => {
    expect(pondShape(7, 1000, 640).path).toBe(pondShape(7, 1000, 640).path)
    expect(rng(1)()).toBe(rng(1)())
  })

  it('puts every fish and every lily pad in the water, for every example team', () => {
    for (const source of Object.values(teamFiles)) {
      const plan = formation(readTeam(source))
      for (const fish of plan.fish) expect(inside(fish.home, plan.pond.outline), fish.name).toBe(true)
      for (const pad of plan.pads) expect(inside(pad, plan.pond.outline), pad.channel).toBe(true)
    }
  })

  it('draws the conductor as a stone, not a fish', () => {
    const plan = formation(readTeam(teamFiles.conductor))
    expect(plan.stone?.name).toBe('conductor')
    expect(plan.fish.map((f) => f.name)).toEqual(['coder', 'tester'])
  })

  it('patterns follow the program', () => {
    expect([varietyOf('claude'), varietyOf('codex'), varietyOf('gemini'), varietyOf('powershell')]).toEqual(['kohaku', 'shiro', 'ogon', 'asagi'])
  })

  it('a blocked fish swims to the bank, a working one keeps moving', () => {
    const plan = formation(readTeam(teamFiles['review-team']))
    const reviewer = plan.fish.find((f) => f.name === 'reviewer')!
    const fish = restingFish(reviewer, 'idle', plan.bank)
    for (let t = 0; t < 12; t += 1 / 60) step(fish, 'blocked', t, 1 / 60, plan.bank, null)
    expect(Math.hypot(fish.x - plan.bank.x, fish.y - plan.bank.y)).toBeLessThan(60)
    const dev = restingFish(plan.fish.find((f) => f.name === 'developer')!, 'working', plan.bank)
    const start = { x: dev.x, y: dev.y }
    for (let t = 0; t < 2; t += 1 / 60) step(dev, 'working', t, 1 / 60, plan.bank, null)
    expect(Math.hypot(dev.x - start.x, dev.y - start.y)).toBeGreaterThan(20)
  })

  it('a koi has a body, a tail, fins, eyes and its patches', () => {
    const plan = formation(readTeam(teamFiles['review-team']))
    const fish = restingFish(plan.fish[0]!, 'idle', plan.bank)
    const shape = koiShape(spineOf(fish), fish.plan.width, 0, fish.plan.patches)
    for (const d of [shape.body, shape.tail, shape.fins, shape.eyes, ...shape.patches]) expect(d).toMatch(/^M[\d.-]/)
    expect(shape.patches).toHaveLength(fish.plan.patches.length)
  })
})
