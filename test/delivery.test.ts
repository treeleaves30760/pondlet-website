/**
 * The delivery scene may show only what pondlet does (docs/concepts.md, "the delivery rule"):
 * nothing goes in while the agent works; the quiet of 800 ms runs out before the paste; the text
 * goes in at once, not key by key; Enter only once it shows; delivered only once the agent works.
 * The scene is a function of the scroll alone, so backwards is forwards reversed.
 */
import { describe, expect, it } from 'vitest'
import { ACTION, BEATS, FISH_W, STILLS, TAU, beatOf, head, sceneAt, sceneBox, sceneItems } from '@/pond/delivery'
import { koiAt, speedAt } from '@/pond/path'
import { MESSAGES } from '@/i18n/all'

const frames = Array.from({ length: 2001 }, (_, i) => (i / 2000) * TAU)

describe('the delivery scene', () => {
  it('types nothing while the agent works, nor before the 800 ms of quiet have run out', () => {
    for (const tau of frames) {
      const s = sceneAt(tau)
      if (s.card.at.x !== sceneAt(0).card.at.x || s.prompt > 0) {
        expect(sceneAt(Math.min(tau, 8.29)).fish, `t=${tau}`).toBe('idle')
      }
    }
    const quietDone = frames.find((tau) => sceneAt(tau).quiet === 1)!
    const firstIn = frames.find((tau) => sceneAt(tau).shown > 0)!
    expect(quietDone).toBeLessThan(firstIn)
    expect(sceneAt(quietDone).fish).toBe('idle')
  })

  it('pastes in one go: the text shows whole from its first frame', () => {
    const first = frames.find((tau) => sceneAt(tau).shown > 0)!
    expect(sceneAt(first).shown).toBe(1)
  })

  it('presses Enter only once the text shows, and says delivered only once the agent works', () => {
    for (const tau of frames) {
      const s = sceneAt(tau)
      if (s.enterPressed) expect(sceneAt(Math.min(tau, 8.1)).shown, `t=${tau}`).toBe(1)
      if (s.delivered > 0) {
        expect(s.enterPressed).toBe(true)
        expect(s.fish).toBe('working')
      }
    }
  })

  it('gathers before it types: one message, from two', () => {
    const built = frames.find((tau) => sceneAt(tau).card.build === 1)!
    const typed = frames.find((tau) => sceneAt(tau).shown > 0)!
    expect(built).toBeLessThan(typed)
    expect(sceneAt(built).m1.o + sceneAt(built).m2.o).toBe(0)
  })

  it('plays one beat per quarter, and each still shows its own beat', () => {
    expect(beatOf(0)).toBe(0)
    expect(beatOf(TAU)).toBe(BEATS - 1)
    STILLS.forEach((tau, i) => expect(beatOf(tau)).toBe(i))
  })

  it('keeps the action inside its slot, centred, its labels never under 12 px', () => {
    for (const [w, h, slot] of [
      [1440, 840, { x: 620, y: 40, w: 760, h: 760 }],
      [2560, 1380, { x: 1250, y: 60, w: 900, h: 1260 }],
      [768, 700, { x: 0, y: 0, w: 768, h: 700 }],
      [360, 470, { x: 0, y: 0, w: 360, h: 470 }],
    ] as const) {
      const b = sceneBox(w, h, slot)
      const s = w / b.w
      // The action's corners, on the screen, lie inside the slot.
      expect((ACTION.x - b.x) * s, `${w}`).toBeGreaterThanOrEqual(slot.x - 0.5)
      expect((ACTION.x + ACTION.w - b.x) * s, `${w}`).toBeLessThanOrEqual(slot.x + slot.w + 0.5)
      expect((ACTION.y - b.y) * s, `${w}`).toBeGreaterThanOrEqual(slot.y - 0.5)
      expect((ACTION.y + ACTION.h - b.y) * s, `${w}`).toBeLessThanOrEqual(slot.y + slot.h + 0.5)
      expect(22 * b.ui * s, `${w}`).toBeGreaterThanOrEqual(11.9)
    }
  })

  /*
   * No label touches another label or a thing, and the message card never touches the prompt, at
   * any moment, at any label scale a screen asks for (1 on a wide one, 1.21 on a 360 px phone,
   * measured in Chrome, the stills included: they are drawn large enough, see DeliverySection.vue), in both languages: clear by 4 CSS px at the smallest the scene is drawn.
   */
  for (const locale of ['en', 'zh-TW'] as const) {
    it(`${locale}: no label touches another label or thing, at any moment`, () => {
      const m = MESSAGES[locale]
      const words = { ...m.delivery.scene, you: m.pond.you }
      const problems = new Set<string>()
      for (let ui = 1; ui <= 1.25 + 1e-9; ui += 0.05) {
        const kb = Math.min(ui, 1.12)
        const px = 12 / (22 * ui) // CSS px per unit when labels are held at 12 px
        const gap = 4 / Math.min(px, 12 / 22)
        for (let tau = 0; tau <= TAU + 1e-9; tau += 0.005) {
          const v = speedAt(head, tau)
          const spine = koiAt(head, tau, FISH_W, 'kohaku', tau * (3 + Math.min(v / 60, 6)), 0.06 + Math.min(v / 1800, 0.2), -10).spine
          const items = sceneItems(tau, spine, ui, kb, words)
          for (const it of items) {
            if (it.x - it.w / 2 < ACTION.x || it.x + it.w / 2 > ACTION.x + ACTION.w || it.y - it.h / 2 < ACTION.y || it.y + it.h / 2 > ACTION.y + ACTION.h) problems.add(`${it.name} leaves the action's bounds`)
          }
          items.forEach((a, i) =>
            items.forEach((b, j) => {
              if (j <= i) return
              const both = a.kind === 'thing' && b.kind === 'thing'
              if (both && !['card prompt', 'prompt card', 'pad prompt', 'prompt pad'].includes(`${a.name} ${b.name}`)) return
              const ox = (a.w + b.w) / 2 + gap - Math.abs(a.x - b.x)
              const oy = (a.h + b.h) / 2 + gap - Math.abs(a.y - b.y)
              if (ox > 0 && oy > 0) problems.add(`${a.name} touches ${b.name} (ui ${ui.toFixed(2)}, t ${tau.toFixed(2)})`)
            }),
          )
        }
      }
      // One line per pair is enough to read.
      const pairs = new Map<string, string>()
      for (const p of problems) pairs.set(p.replace(/ \(.*$/, ''), p)
      expect([...pairs.values()]).toEqual([])
    }, 120_000)
  }
})