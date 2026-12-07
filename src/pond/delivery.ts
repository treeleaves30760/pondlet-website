/**
 * The delivery scene's choreography, apart from its drawing, so a test can hold it to pondlet's
 * delivery rule (docs/concepts.md, "Inbox, messages and the delivery rule"):
 *
 *   1. Wait: nothing is typed while the agent is working; it says idle, its terminal stays quiet
 *      for 800 ms, and only then may anything go in.
 *   2. Gather: everything waiting becomes one message, each part under its header.
 *   3. Type: the text goes into the agent's prompt in one go (a paste, not key by key).
 *   4. Confirm: Enter only once the screen shows the text; delivered once the agent says working.
 *
 * Scene time `tau` runs 0..10, a beat each 2.5. Stage units: 1000 × 900, the bank along the
 * bottom; everything that matters lies in x 200..880 so a phone's crop keeps it.
 */
import { bezier, smooth, type HeadPath } from './path'
import type { Point } from './geometry'

export const BEATS = 4
export const TAU = 10
export const beatOf = (tau: number) => Math.max(0, Math.min(BEATS - 1, Math.floor(tau / (TAU / BEATS))))

const C: Point = { x: 560, y: 330 }
/** Where the fish rests, idle, near your bank. */
export const REST: Point = { x: 640, y: 600 }
export const PAD: Point = { x: 820, y: 215 }
export const YOU: Point = { x: 270, y: 846 }
const B1: Point = { x: 335, y: 716 }
const B2: Point = { x: 392, y: 708 }
/** The gathered message, at the bank. */
export const CARD: Point = { x: 388, y: 630 }
/** The agent's prompt, drawn above the fish. */
export const PROMPT: Point = { x: 622, y: 400 }

/** The moments of the rule, in scene time. */
export const T = {
  m1: [0.1, 0.7],
  m2: [0.5, 1.5],
  idle: 1.75,
  quiet: [1.85, 2.4],
  gather: [2.6, 3.4],
  card: [3.0, 3.8],
  prompt: [5.0, 5.4],
  paste: [5.5, 6.2],
  shown: 6.2,
  enter: [7.7, 8.1],
  working: 8.3,
  delivered: 8.6,
} as const

const LOOP = 1.5
const W = (2 * Math.PI) / LOOP
const loop = (tau: number): Point => ({ x: C.x + 210 * Math.sin(W * tau), y: C.y + 80 * Math.sin(2 * W * tau) })

/** The developer koi's head through the scene. */
export const head: HeadPath = (tau) => {
  if (tau <= LOOP) return loop(tau)
  if (tau <= 2.1) return bezier(C, { x: C.x + 170, y: C.y + 110 }, { x: REST.x + 120, y: REST.y - 90 }, REST, smooth((tau - LOOP) / 0.6))
  if (tau <= 8.4) return { x: REST.x + Math.sin(tau * 2) * 2, y: REST.y + Math.cos(tau * 1.7) * 1.5 }
  return bezier(REST, { x: REST.x - 130, y: REST.y + 40 }, { x: REST.x - 170, y: REST.y - 230 }, { x: C.x + 60, y: C.y - 60 }, smooth((tau - 8.4) / 1.6))
}

const span = (tau: number, [a, b]: readonly [number, number]) => Math.max(0, Math.min(1, (tau - a) / (b - a)))

export interface SceneState {
  beat: number
  fish: 'working' | 'idle'
  /** The 800 ms of quiet, 0..1 as it runs out; null outside it. */
  quiet: number | null
  quietShown: number
  /** The two messages before they gather: position, opacity. */
  m1: Point & { o: number }
  m2: Point & { o: number }
  waitingChip: number
  /** The gathered message: how far it is built (0..1) and where it is (it flies into the prompt). */
  card: { o: number; build: number; at: Point; scale: number }
  gatheredChip: number
  /** The prompt and what it shows. */
  prompt: number
  shown: number
  pastedChip: number
  /** Enter: 0 not yet, appears, then pressed (1). */
  enter: number
  enterPressed: boolean
  delivered: number
  ripple: number
}

export function sceneAt(tau: number): SceneState {
  const fish = tau >= T.idle && tau < T.working ? 'idle' : 'working'
  const q = tau >= T.quiet[0] && tau <= 2.5 ? span(tau, T.quiet) : null
  const u1 = smooth(span(tau, T.m1))
  const u2 = smooth(span(tau, T.m2))
  const g = smooth(span(tau, T.gather))
  const m1 = { x: YOU.x + (B1.x - YOU.x) * u1 + (CARD.x - 20 - B1.x) * g, y: YOU.y + (B1.y - YOU.y) * u1 + (CARD.y + 40 - B1.y) * g, o: tau < T.m1[0] ? 0 : 1 - span(tau, [3.0, 3.3]) }
  const m2 = {
    x: PAD.x + (B2.x - PAD.x) * u2 + (CARD.x + 20 - B2.x) * g,
    y: PAD.y + 70 + (B2.y - PAD.y - 70) * u2 - Math.sin(u2 * Math.PI) * 40 + (CARD.y + 40 - B2.y) * g,
    o: tau < T.m2[0] ? 0 : Math.min(1, span(tau, [T.m2[0], T.m2[0] + 0.15])) * (1 - span(tau, [3.0, 3.3])),
  }
  const build = smooth(span(tau, T.card))
  const fly = smooth(span(tau, T.paste))
  const card = {
    o: tau < T.card[0] ? 0 : Math.min(build * 1.5, 1) * (1 - span(tau, [6.0, 6.2])),
    build,
    at: { x: CARD.x + (PROMPT.x - CARD.x) * fly, y: CARD.y + (PROMPT.y - CARD.y) * fly },
    scale: 1 - 0.25 * fly,
  }
  const enterIn = span(tau, [T.enter[0], T.enter[0] + 0.2])
  return {
    beat: beatOf(tau),
    fish,
    quiet: q,
    quietShown: tau < T.quiet[0] - 0.1 ? 0 : 1 - span(tau, [2.55, 2.8]),
    m1,
    m2,
    waitingChip: span(tau, [0.7, 0.9]) * (1 - span(tau, [3.0, 3.2])),
    card,
    gatheredChip: span(tau, [3.6, 3.9]) * (1 - span(tau, [5.4, 5.6])),
    prompt: span(tau, T.prompt) * (1 - span(tau, [8.3, 8.6])),
    shown: tau >= T.shown ? 1 - span(tau, [8.15, 8.35]) : 0,
    pastedChip: span(tau, [6.2, 6.4]) * (1 - span(tau, [7.5, 7.7])),
    enter: enterIn * (1 - span(tau, [8.4, 8.6])),
    enterPressed: tau >= T.enter[1],
    delivered: span(tau, [T.delivered, T.delivered + 0.25]),
    ripple: tau >= T.working ? Math.min(1.6, tau - T.working) : -1,
  }
}

/**
 * The view box for a box of w × h CSS px. Wide: the whole height, the action to the right (the
 * words sit over the left). Narrow: the action's width, anchored to the bank. `ui` scales the
 * labels so they never draw under 12 px.
 */
export function sceneBox(w: number, h: number): { x: number; y: number; w: number; h: number; ui: number } {
  const r = w / Math.max(1, h)
  if (r >= 1.15) {
    const vh = 780
    const vw = vh * r
    return { x: 925 - vw, y: 905 - vh, w: vw, h: vh, ui: Math.max(1, 12 / ((22 * w) / vw)) }
  }
  const vw = 740
  const vh = vw / r
  return { x: 165, y: 905 - vh, w: vw, h: vh, ui: Math.max(1, 12.5 / ((22 * w) / vw)) }
}

/** The four stills (reduced motion, no script): the telling moment of each beat. */
export const STILLS = [2.3, 4.6, 7.0, 9.2] as const
export const STILL_BOX = { x: 170, y: 120, w: 760, h: 790 }
