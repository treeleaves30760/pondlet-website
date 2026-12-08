// Draws what the label rule sees at given moments of the hero replay (or the stills), as SVG in an HTML page:
//   npx vite-node scripts/tagdebug.ts -- <width> <locale> <out.html> [t1,t2,...]
// (or import `tagDebug` from a scratch test). The hero's boxes come from test/fixtures/hero-boxes.ts.
// Fish envelopes grey, pads green, labels and panels blue boxes, tags orange, leaders white.
import { writeFileSync } from 'node:fs'
import { teamFiles } from '@/content/captures'
import { chapters, endStates } from '@/content/replay'
import { readTeam } from '@/content/teamfile'
import { MESSAGES } from '@/i18n/all'
import { formation } from '@/pond/formation'
import { type AgentState } from '@/pond/sim'
import { bodyOf, makeStage, obstaclesOf, School, stillPose, stillTags, type StageInput } from '@/pond/school'
import type { TagPlace } from '@/pond/tags'
import { HERO, HERO_ZH } from '../test/fixtures/hero-boxes'

export function tagDebug(width: number, locale: 'en' | 'zh-TW', times: number[]): string {
  const h = (locale === 'zh-TW' ? HERO_ZH : HERO)[width]!
  const input = (states: Record<string, AgentState>): StageInput => ({
    plan: formation(readTeam(teamFiles['review-team']), 7),
    box: h.box,
    full: true,
    anchor: 0.69,
    showStates: true,
    showYou: true,
    states,
    words: { you: MESSAGES[locale].pond.youHere, states: MESSAGES[locale].pond.states as Record<string, string> },
    keepOut: h.keepOut,
    ink: h.ink,
    visible: h.visible,
  })
  const panels: string[] = []
  const draw = (label: string, stage: ReturnType<typeof makeStage>, fishes: ReturnType<typeof stillPose>, tags: TagPlace[], states: Record<string, AgentState>) => {
    const v = stage.view
    const ob = obstaclesOf(stage, fishes, states)
    let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${v.x} ${v.y} ${v.w} ${v.h}" width="${h.box.w}" height="${h.box.h}" style="background:#123;display:block;margin:4px"><text x="${v.x + 10}" y="${v.y + 30}" fill="#fff" font-size="${20 * stage.k}">${label}</text>`
    for (const d of ob.discs) s += `<circle cx="${d.x}" cy="${d.y}" r="${d.r}" fill="#3a6" opacity="0.6"/>`
    for (const b of ob.boxes) s += `<rect x="${b.x - b.w / 2}" y="${b.y - b.h / 2}" width="${b.w}" height="${b.h}" fill="#36c" opacity="0.5"/>`
    for (const f of fishes) {
      for (const d of bodyOf(f, states[f.plan.name] ?? 'idle')) s += `<circle cx="${d.x}" cy="${d.y}" r="${d.r}" fill="#ccc" opacity="0.35"/>`
      s += `<text x="${f.x}" y="${f.y}" fill="#ff0" font-size="${14 * stage.k}">${f.plan.name} ${states[f.plan.name] ?? 'idle'}</text>`
    }
    const names = fishes.map((f) => f.plan.name)
    tags.forEach((t, i) => {
      const sz = stage.tagSize(names[i] ?? '')
      s += `<line x1="${t.from.x}" y1="${t.from.y}" x2="${t.to.x}" y2="${t.to.y}" stroke="#fff" stroke-width="${1.5 * stage.k}"/>`
      s += `<rect x="${t.x - sz.w / 2}" y="${t.y - sz.h / 2}" width="${sz.w}" height="${sz.h}" fill="none" stroke="#f80" stroke-width="${2 * stage.k}"/><text x="${t.x - sz.w / 2 + 4}" y="${t.y + 5}" fill="#f80" font-size="${12 * stage.k}">${names[i]}</text>`
    })
    panels.push(s + '</svg>')
  }

  if (!times.length) {
    for (const c of chapters) {
      const st = endStates(c)
      const stage = makeStage(input(st))
      const f = stillPose(stage, st)
      draw(`still ${c.id}`, stage, f, stillTags(stage, f, st), st)
    }
  } else {
    const dt = 1 / 60
    let states = endStates(chapters[0]!)
    let stage = makeStage(input(states))
    const school = new School(stillPose(stage, states))
    const want = [...times]
    outer: for (let round = 0; round < 2; round += 1) {
      for (const c of chapters) {
        states = { ...c.from }
        for (const st of c.steps) {
          if (st.states) states = { ...states, ...st.states }
          stage = makeStage(input(states))
          for (let t = 0; t < st.hold; t += dt) {
            const { tags } = school.advance(dt, states, stage)
            if (want.length && school.clock >= want[0]!) {
              draw(`${c.id} t=${school.clock.toFixed(2)}`, stage, school.fishes, tags, states)
              want.shift()
              if (!want.length) break outer
            }
          }
        }
      }
    }
  }
  return `<!doctype html><body style="margin:0;background:#000">${panels.join('')}</body>`
}

const args = process.argv.slice(2).filter((a) => a !== '--')
if (args.length && /^\d+$/.test(args[0] ?? '')) {
  const out = args[2] ?? 'tagdebug.html'
  writeFileSync(out, tagDebug(Number(args[0]), (args[1] ?? 'en') as 'en' | 'zh-TW', (args[3] ?? '').split(',').filter(Boolean).map(Number)))
  console.log(out)
}
