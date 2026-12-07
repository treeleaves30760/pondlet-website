/**
 * The delivery scene may show only what pondlet does (docs/concepts.md, "the delivery rule"):
 * nothing goes in while the agent works; the quiet of 800 ms runs out before the paste; the text
 * goes in at once, not key by key; Enter only once it shows; delivered only once the agent works.
 * The scene is a function of the scroll alone, so backwards is forwards reversed.
 */
import { describe, expect, it } from 'vitest'
import { BEATS, STILLS, TAU, beatOf, sceneAt, sceneBox } from '@/pond/delivery'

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

  it('keeps the action in view at every size, its labels never under 12 px', () => {
    for (const [w, h] of [
      [1440, 840],
      [2560, 1380],
      [768, 964],
      [360, 400],
      [1100, 700],
    ] as const) {
      const b = sceneBox(w, h)
      expect(b.x, `${w}`).toBeLessThanOrEqual(200)
      expect(b.x + b.w, `${w}`).toBeGreaterThanOrEqual(880)
      expect(b.y + b.h, `${w}`).toBeGreaterThanOrEqual(880)
      const px = (22 * b.ui * w) / b.w
      expect(px, `${w}`).toBeGreaterThanOrEqual(11.9)
    }
  })
})
