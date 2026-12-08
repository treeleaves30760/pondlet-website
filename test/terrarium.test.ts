/**
 * The glass case (graduation): everything it draws at any moment of its seven seconds, the lid
 * lifted included, lies inside its view box; its labels never overlap each other or any outline
 * or pad (the ones they name included) and are never under 11 CSS pixels. Held at the widths the
 * case is drawn at, measured in Chrome on the built site (2026-12-07): its svg is 360 px wide at
 * a 360 px window (edge to edge, round 12), 709 at 768, 511 at 1100, 675 at 1440 and 782 at 2560. That the svg lies inside
 * its column and the screen is checked in the browser (review/round-10, audit.json).
 *
 * Every label but the limits (which are on the plinth) lies inside the case's front glass, so none
 * sticks out past the glass's right-hand edge (round 13; the fifth review saw #approved there).
 *
 * The finished picture's labels are held at every svg width from 340 to 900 px (whatever window
 * draws it: on a phone it runs from edge to edge, so a 360 px window draws it 360 wide): apart from each other by 4 CSS px and from every outline, pad and the wire's line
 * by 2, and no leader crosses another label or thing.
 */
import { describe, expect, it } from 'vitest'
import { teamFiles } from '@/content/captures'
import { readTeam } from '@/content/teamfile'
import { MESSAGES } from '@/i18n/all'
import {
  corners,
  END,
  extent,
  floorShapes,
  floorTeam,
  FRONT,
  insideCase,
  labelsFor,
  leaderSamples,
  ownedShapes,
  lidAt,
  MIN_PX,
  minLabelSize,
  overlap,
  plinthFor,
  ROOM,
  shadowFor,
  skinAt,
  at,
  up,
  viewBoxFor,
  type Box,
} from '@/pond/terrarium'

const SVG_WIDTHS: Record<number, number> = { 360: 360, 768: 708.9, 1100: 510.6, 1440: 675.2, 2560: 782.2 }
const team = readTeam(teamFiles['review-team'])
const { plan, fish } = floorTeam(team)

/** The case as Terrarium.vue draws it at an svg `width` px wide: it measures, sizes its labels, measures again, until it settles. */
function settle(width: number, locale: 'en' | 'zh-TW') {
  const g = MESSAGES[locale].graduate
  let min = 0
  for (let i = 0; i < 12; i += 1) {
    const labels = labelsFor(plan, fish, { wire: g.stays.wire }, g.limits, min)
    const box = viewBoxFor(extent(fish, labels, min, g.limits))
    const next = minLabelSize(width / box.w)
    if (next === min) return { min, labels, box, limits: g.limits }
    min = next
  }
  throw new Error('the case never settles')
}

const inside = (p: { x: number; y: number }, b: Box, pad = 0) => p.x - pad >= b.x && p.x + pad <= b.x + b.w && p.y - pad >= b.y && p.y + pad <= b.y + b.h

describe('the glass case, finished, at every width', () => {
  const shapes = ownedShapes(plan, fish)
  const inBox = (p: { x: number; y: number }, b: Box) => Math.abs(p.x - b.x) <= b.w / 2 && Math.abs(p.y - b.y) <= b.h / 2
  for (const locale of ['en', 'zh-TW'] as const) {
    it(`${locale}: no label touches another label or thing, and no leader crosses one`, () => {
      const problems: string[] = []
      for (let width = 340; width <= 900; width += 10) {
        const c = settle(width, locale)
        const unit = c.box.w / width // picture units per CSS pixel
        c.labels.forEach((a, i) => {
          c.labels.forEach((b, j) => {
            if (j > i && overlap(a, b, 4 * unit) > 0) problems.push(`${width}px: ${a.text} touches ${b.text}`)
          })
          if (a.kind === 'limits') return
          // Inside the front glass: never over the right-hand wall, past the glass's front edge.
          if (!insideCase(a, 0)) problems.push(`${width}px: ${a.text} lies outside the front glass`)
          if (shapes.some((s) => overlap(a, s, 2 * unit) > 0)) problems.push(`${width}px: ${a.text} touches an outline, a pad or the wire`)
          // A leader may pass over the thing it names (its own koi's outline), nothing else.
          const to = a.leader
          if (to) {
            for (const p of leaderSamples(a, to)) {
              if (c.labels.some((o) => o !== a && inBox(p, o))) problems.push(`${width}px: ${a.text}'s leader crosses a label`)
              else if (shapes.some((s) => s.owner !== a.text && inBox(p, s))) problems.push(`${width}px: ${a.text}'s leader crosses a thing`)
            }
          }
        })
      }
      expect([...new Set(problems)]).toEqual([])
      // Some 60 widths, each laid out until it settles: slow on CI's runners.
    }, 120_000)
  }
})

describe('the glass case', () => {
  it('has a front glass that is a rectangle on the screen', () => {
    expect(FRONT.map((p) => Math.round(p.x))).toEqual([Math.round(corners.fl.x), Math.round(corners.fr.x), Math.round(corners.fr.x), Math.round(corners.fl.x)])
  })

  for (const locale of ['en', 'zh-TW'] as const) {
    for (const [window, width] of Object.entries(SVG_WIDTHS)) {
      describe(`${locale}, ${window} px window`, () => {
        const c = settle(width, locale)
        const pxPerUnit = width / c.box.w

        it('draws everything inside its view box, at every moment', () => {
          const pl = plinthFor(c.limits, c.min)
          for (const p of [corners.fl, corners.fr, corners.bl, corners.br]) {
            expect(inside(p, c.box, 2)).toBe(true)
            expect(inside(up(p, ROOM), c.box, 2)).toBe(true)
            expect(inside({ x: p.x, y: p.y + pl.height }, c.box)).toBe(true)
          }
          const sh = shadowFor(c.min, c.limits)
          expect(inside({ x: sh.cx - sh.rx, y: sh.cy - sh.ry }, c.box)).toBe(true)
          expect(inside({ x: sh.cx + sh.rx, y: sh.cy + sh.ry }, c.box)).toBe(true)
          for (let t = 0; t <= END; t += 0.05) {
            const lid = lidAt(t)
            for (const p of [lid.bl, lid.br, lid.fl, lid.fr]) expect(inside(p, c.box, 2), `lid at ${t.toFixed(2)} s`).toBe(true)
            expect(inside({ x: lid.fl.x, y: lid.fl.y + 12 }, c.box)).toBe(true)
            for (const f of fish) {
              const s = skinAt(f.index, t)
              if (s.opacity <= 0) continue
              for (const p of f.spine) {
                for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
                  const q = at(p.x + dx * f.width * 2.4, p.y + dy * f.width * 2.4)
                  expect(inside({ x: q.x + s.dx, y: q.y + s.dy }, c.box), `${f.name}'s skin at ${t.toFixed(2)} s`).toBe(true)
                }
              }
            }
          }
          for (const l of c.labels) {
            expect(inside({ x: l.x - l.w / 2, y: l.y - l.h / 2 }, c.box), l.text).toBe(true)
            expect(inside({ x: l.x + l.w / 2, y: l.y + l.h / 2 }, c.box), l.text).toBe(true)
          }
        })

        it('sets every label at 11 CSS pixels or more', () => {
          for (const l of c.labels) expect(l.size * pxPerUnit, l.text).toBeGreaterThanOrEqual(MIN_PX - 1e-6)
        })

        it('keeps its labels apart, and off every outline and pad', () => {
          const shapes = floorShapes(plan, fish)
          c.labels.forEach((a, i) => {
            c.labels.forEach((b, j) => {
              if (j > i) expect(overlap(a, b), `${a.text} on ${b.text}`).toBe(0)
            })
            if (a.kind === 'limits') return
            for (const s of shapes) expect(overlap(a, s), `${a.text} on an outline or pad`).toBe(0)
          })
        })
      })
    }
  }
})
