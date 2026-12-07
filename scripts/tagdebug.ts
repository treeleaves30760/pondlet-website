// Draws what the label rule sees at given moments of the hero replay (or a still), as SVG:
//   npx vite-node scripts/tagdebug.ts -- <width> <locale> <out.svg> [t1,t2,...]
// Fish discs grey, pads green, labels and panels blue boxes, tags orange (red when breaking the rule).
import { writeFileSync } from 'node:fs'
import { teamFiles } from '@/content/captures'
import { chapters, endStates } from '@/content/replay'
import { readTeam } from '@/content/teamfile'
import { MESSAGES } from '@/i18n/all'
import { formation } from '@/pond/formation'
import { spineOf, type AgentState } from '@/pond/sim'
import { bodyOf, makeStage, obstaclesOf, School, stillPose, stillTags, type StageInput } from '@/pond/school'
import type { Box } from '@/pond/tags'

const args = process.argv.slice(2).filter((a) => a !== '--')
const width = Number(args[0] ?? 360)
const locale = (args[1] ?? 'en') as 'en' | 'zh-TW'
const out = args[2] ?? 'tagdebug.svg'
const times = (args[3] ?? '').split(',').filter(Boolean).map(Number)
const HERO: Record<number, { box: { w: number; h: number }; keepOut: Box[] }> = {
  360: { box: { w: 360, h: 320 }, keepOut: [] },
  768: { box: { w: 768, h: 522.2 }, keepOut: [{ x: 30, y: 514, w: 709, h: 225 }] },
  1440: { box: { w: 1440, h: 838.9 }, keepOut: [{ x: 47, y: 27, w: 660, h: 221 }, { x: 47, y: 238, w: 660, h: 270 }, { x: 47, y: 553, w: 660, h: 260 }] },
  2560: { box: { w: 2560, h: 1371.2 }, keepOut: [{ x: 497, y: 41, w: 767, h: 349 }, { x: 497, y: 373, w: 767, h: 345 }, { x: 497, y: 949, w: 767, h: 386 }] },
}
const h = HERO[width]!
const input = (states: Record<string, AgentState>): StageInput => ({
  plan: formation(readTeam(teamFiles['review-team']), 7),
  box: h.box,
  full: true,
  anchor: 0.69,
  showStates: true,
  showYou: true,
  states,
  words: { you: MESSAGES[locale].pond.you, states: MESSAGES[locale].pond.states as Record<string, string> },
  keepOut: h.keepOut,
})

const panels: string[] = []
function draw(label: string, stage: ReturnType<typeof makeStage>, fishes: ReturnType<typeof stillPose>, tags: Array<{ x: number; y: number }>, states: Record<string, AgentState>) {
  const v = stage.view
  const ob = obstaclesOf(stage, fishes, states)
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${v.x} ${v.y} ${v.w} ${v.h}" width="${h.box.w}" height="${h.box.h}" style="background:#123;display:block;margin:4px"><text x="${v.x + 10}" y="${v.y + 30}" fill="#fff" font-size="${20 * stage.k}">${label}</text>`
  for (const d of ob.discs) s += `<circle cx="${d.x}" cy="${d.y}" r="${d.r}" fill="#3a6" opacity="0.6"/>`
  for (const b of ob.boxes) s += `<rect x="${b.x - b.w / 2}" y="${b.y - b.h / 2}" width="${b.w}" height="${b.h}" fill="#36c" opacity="0.5"/>`
  for (const f of fishes) {
    for (const d of bodyOf(f, states[f.plan.name] ?? 'idle')) s += `<circle cx="${d.x}" cy="${d.y}" r="${d.r}" fill="#ccc" opacity="0.5"/>`
    const p = spineOf(f)[0]!
    s += `<text x="${p.x}" y="${p.y}" fill="#ff0" font-size="${14 * stage.k}">${f.plan.name}</text>`
  }
  const names = [...fishes.map((f) => f.plan.name)]
  tags.forEach((t, i) => {
    const sz = stage.tagSize(names[i] ?? '')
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
writeFileSync(out, `<!doctype html><body style="margin:0;background:#000">${panels.join('')}</body>`)
console.log(out, panels.length)
