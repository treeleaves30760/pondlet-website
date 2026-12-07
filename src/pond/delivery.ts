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

const C: Point = { x: 530, y: 350 }
/** Where the fish rests, idle, near your bank. */
export const REST: Point = { x: 640, y: 625 }
export const PAD: Point = { x: 868, y: 188 }
export const PAD_R = 46
export const YOU: Point = { x: 270, y: 846 }
const B1: Point = { x: 335, y: 716 }
const B2: Point = { x: 392, y: 708 }
/** The gathered message, at the bank. */
export const CARD: Point = { x: 388, y: 630 }
/** The agent's prompt, drawn above the fish (and above its state). */
export const PROMPT: Point = { x: 548, y: 328 }
/** The action's bounds: every label and thing of the scene, at any moment, lies inside (tested). */
export const ACTION = { x: 150, y: 80, w: 800, h: 825 }

/** The moments of the rule, in scene time. */
export const T = {
  m1: [0.1, 0.7],
  m2: [0.5, 1.5],
  idle: 1.75,
  quiet: [1.85, 2.4],
  gather: [2.6, 3.4],
  card: [3.0, 3.8],
  prompt: [5.0, 5.4],
  paste: [5.5, 6.1],
  shown: 6.2,
  enter: [7.7, 8.1],
  working: 8.3,
  delivered: 8.6,
} as const

const LOOP = 1.5
const W = (2 * Math.PI) / LOOP
const loop = (tau: number): Point => ({ x: C.x + 170 * Math.sin(W * tau), y: C.y + 70 * Math.sin(2 * W * tau) })

/** The developer koi's head through the scene. */
export const head: HeadPath = (tau) => {
  if (tau <= LOOP) return loop(tau)
  if (tau <= 1.85) return bezier(C, { x: C.x + 150, y: C.y + 110 }, { x: REST.x + 110, y: REST.y - 90 }, REST, smooth((tau - LOOP) / 0.35))
  if (tau <= 8.4) return { x: REST.x + Math.sin(tau * 2) * 2, y: REST.y + Math.cos(tau * 1.7) * 1.5 }
  return bezier(REST, { x: REST.x - 130, y: REST.y + 40 }, { x: REST.x - 190, y: REST.y - 200 }, { x: C.x - 40, y: C.y - 20 }, smooth((tau - 8.4) / 1.6))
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
  /** The gathered message: how far it is built (0..1), where it is and its size (it goes in, at the bank). */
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
  // From you: it rises off your bank, above your name.
  const s1 = { x: YOU.x, y: YOU.y - 66 }
  const m1 = { x: s1.x + (B1.x - s1.x) * u1 + (CARD.x - 20 - B1.x) * g, y: s1.y + (B1.y - s1.y) * u1 + (CARD.y + 40 - B1.y) * g, o: tau < T.m1[0] ? 0 : 1 - span(tau, [3.0, 3.3]) }
  // From #review: it leaves the pad's foot and drifts down the right of the water, under the fish's loop.
  const s2 = { x: PAD.x, y: PAD.y + PAD_R + 30 }
  const c2 = { x: 930, y: 690 }
  const m2 = {
    x: (1 - u2) * (1 - u2) * s2.x + 2 * (1 - u2) * u2 * c2.x + u2 * u2 * B2.x + (CARD.x + 20 - B2.x) * g,
    y: (1 - u2) * (1 - u2) * s2.y + 2 * (1 - u2) * u2 * c2.y + u2 * u2 * B2.y + (CARD.y + 40 - B2.y) * g,
    o: tau < T.m2[0] ? 0 : Math.min(1, span(tau, [T.m2[0], T.m2[0] + 0.15])) * (1 - span(tau, [3.0, 3.3])),
  }
  const build = smooth(span(tau, T.card))
  // Pasted: the message lifts a little off the bank and is gone, as it shows in the prompt.
  const go = smooth(span(tau, T.paste))
  const card = {
    o: tau < T.card[0] ? 0 : Math.min(build * 1.5, 1) * (1 - go),
    build,
    at: { x: CARD.x, y: CARD.y - 24 * go },
    scale: 1 - 0.06 * go,
  }
  const enterIn = span(tau, [T.enter[0], T.enter[0] + 0.2])
  return {
    beat: beatOf(tau),
    fish,
    quiet: q,
    quietShown: tau < T.quiet[0] - 0.1 ? 0 : 1 - span(tau, [2.55, 2.8]),
    m1,
    m2,
    waitingChip: span(tau, [0.7, 0.9]) * (1 - span(tau, [2.4, 2.58])),
    card,
    gatheredChip: span(tau, [3.6, 3.9]) * (1 - span(tau, [5.2, 5.45])),
    prompt: span(tau, T.prompt) * (1 - span(tau, [8.28, 8.4])),
    shown: tau >= T.shown ? 1 - span(tau, [8.15, 8.35]) : 0,
    pastedChip: span(tau, [6.2, 6.4]) * (1 - span(tau, [7.5, 7.7])),
    enter: enterIn * (1 - span(tau, [8.28, 8.4])),
    enterPressed: tau >= T.enter[1],
    delivered: span(tau, [T.delivered, T.delivered + 0.25]),
    ripple: tau >= T.working ? Math.min(1.6, tau - T.working) : -1,
  }
}

/* ---------- Labels and things: where each is, as a box, so none touches another ---------- */

/** Width of a label at `size` units (mono, 0.6 em; a Han character 1 em; U+200B none). */
export const textW = (text: string, size = 22) => [...text].reduce((w, c) => w + (c === '\u200b' ? 0 : (c.codePointAt(0) ?? 0) > 0x2e80 ? size : size * 0.6), 0)
/** A chip's width at scale 1: its text and its padding (`extra` for a mark before the text). */
export const pill = (text: string, extra = 0) => textW(text) + 36 + extra

export interface SceneWords {
  waiting: string
  gathered: string
  pasted: string
  delivered: string
  working: string
  idle: string
  quiet: string
  you: string
}

export interface Item {
  name: string
  kind: 'label' | 'thing'
  x: number
  y: number
  w: number
  h: number
}

/** The koi's width (KoiArt) and how far its fins reach past its spine. */
export const FISH_W = 19
const FISH_REACH = FISH_W * 1.7

/** The fish's state chip: above the highest point of the fish, whichever way it swims. */
export function chipAt(spine: Point[], k: number): Point {
  const mid = spine[5] ?? REST
  const top = Math.min(...spine.map((p) => p.y)) - FISH_REACH
  return { x: mid.x, y: top - 10 - 17 * k }
}

/**
 * Every label and thing drawn at scene time `tau`, at label scale `k` (and `kb` for the card
 * and the prompt), as boxes in stage units. Only what can be seen (opacity over 0.02).
 */
export function sceneItems(tau: number, spine: Point[], k: number, kb: number, words: SceneWords): Item[] {
  const s = sceneAt(tau)
  const out: Item[] = []
  const add = (name: string, kind: Item['kind'], o: number, x: number, y: number, w: number, h: number) => {
    if (o > 0.02) out.push({ name, kind, x, y, w, h })
  }
  // The fish: its spine, fins included.
  const xs = spine.map((p) => p.x)
  const ys = spine.map((p) => p.y)
  const fx0 = Math.min(...xs) - FISH_REACH
  const fx1 = Math.max(...xs) + FISH_REACH
  const fy0 = Math.min(...ys) - FISH_REACH
  const fy1 = Math.max(...ys) + FISH_REACH
  add('fish', 'thing', 1, (fx0 + fx1) / 2, (fy0 + fy1) / 2, fx1 - fx0, fy1 - fy0)
  const chip = chipAt(spine, k)
  add('state', 'label', 1, chip.x, chip.y, pill(words.working, 22) * k, 34 * k)
  if (s.fish === 'idle') add('quiet', 'label', s.quietShown, chip.x, chip.y - 46 * k, pill(words.quiet, 34) * k, 34 * k)
  add('delivered', 'label', s.delivered, chip.x, chip.y - 46 * k, pill(words.delivered, 34) * k, 38 * k)
  add('pad', 'thing', 1, PAD.x, PAD.y, PAD_R * 2, PAD_R * 2)
  add('#review', 'label', 1, PAD.x, padLabelY(k), textW('#review') * k, 26 * k)
  add('you', 'label', 1, YOU.x, YOU.y, (pill(words.you) + 12) * k, 46 * k)
  add('letter 1', 'thing', s.m1.o, s.m1.x, s.m1.y, 52, 36)
  add('letter 2', 'thing', s.m2.o, s.m2.x, s.m2.y, 52, 36)
  add('waiting', 'label', s.waitingChip, WAITING.x, WAITING.y, pill(words.waiting) * k, 34 * k)
  const b = s.card.build
  const cs = s.card.scale * kb
  add('card', 'thing', s.card.o, s.card.at.x, s.card.at.y, (380 * b + 52 * (1 - b)) * cs, (156 * b + 36 * (1 - b)) * cs)
  add('gathered', 'label', s.gatheredChip, CARD.x, CARD.y - 118, pill(words.gathered) * k, 34 * k)
  add('prompt', 'thing', s.prompt, PROMPT.x, PROMPT.y, 460 * kb, 164 * kb)
  add('pasted', 'label', s.pastedChip, PROMPT.x - 60, pastedY(kb, k), pill(words.pasted) * k, 34 * k)
  return out
}

/** Where the waiting chip sits: over the two letters at the bank. */
export const WAITING: Point = { x: (B1.x + B2.x) / 2, y: 650 }
/** The pad's label, above the pad (its text's middle). */
export const padLabelY = (k: number) => PAD.y - PAD_R - 10 - 13 * k
/** Where the pasted chip sits (over the prompt's top edge, at its left). */
export const pastedY = (kb: number, k: number) => PROMPT.y - 82 * kb - 14 - 17 * k

/**
 * The view box for a box of w × h CSS px: the action (ACTION) scaled to fit `slot` (a part of
 * the box, in CSS px from its corner: the stage in the content grid) and centred in it, or set on
 * its bottom edge (`bottom`, a narrow screen, where the words stand on the bank under it). `ui`
 * scales the labels so they never draw under 12 px.
 */
export function sceneBox(w: number, h: number, slot?: { x: number; y: number; w: number; h: number }, bottom = false): { x: number; y: number; w: number; h: number; ui: number } {
  const sl = slot ?? (w / Math.max(1, h) >= 1.15 ? { x: w * 0.42, y: 0, w: w * 0.55, h } : { x: 0, y: 0, w, h })
  const s = Math.max(0.05, Math.min(sl.w / ACTION.w, sl.h / ACTION.h))
  const vw = w / s
  const vh = h / s
  const x = ACTION.x + ACTION.w / 2 - (sl.x + sl.w / 2) / s
  const y = bottom ? ACTION.y + ACTION.h - (sl.y + sl.h) / s : ACTION.y + ACTION.h / 2 - (sl.y + sl.h / 2) / s
  return { x, y, w: vw, h: vh, ui: Math.max(1, 12 / (22 * s)) }
}

/** The four stills (reduced motion, no script): the telling moment of each beat. */
export const STILLS = [2.3, 4.6, 7.0, 9.2] as const
export const STILL_BOX = { x: ACTION.x, y: ACTION.y + 10, w: ACTION.w, h: ACTION.h - 10 }