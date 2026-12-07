/**
 * How a fish moves for each agent state. Pure and deterministic given the time step, so the
 * still frame (no script, reduced motion) is the same pose the animation starts from.
 */
import type { Point } from './geometry'
import type { FishPlan } from './formation'

export type AgentState = 'blocked' | 'working' | 'done' | 'idle' | 'unknown'

export const SEGMENTS = 11

export interface Fish {
  plan: FishPlan
  x: number
  y: number
  heading: number
  speed: number
  phase: number
  /**
   * The body as a chain of SEGMENTS points, nose first, a fixed distance apart. Each point
   * follows the one in front of it and may bend from it by at most MAX_BEND, so however the
   * head turns (even on the spot) the body curves smoothly behind it and never folds.
   */
  segs: Point[]
  /** 0..1: how far it has surfaced (unknown fish stay deep). */
  depth: number
}

export function bodyLength(plan: FishPlan): number {
  return plan.width * 7.4
}

/** The most one joint of the body may bend from the one in front of it, in radians. */
export const MAX_BEND = 0.16

/** The body laid along a gentle curve behind a nose at `at` heading `heading`. */
export function layBody(at: Point, heading: number, length: number, curl: number): Point[] {
  const seg = length / (SEGMENTS - 1)
  const segs: Point[] = [{ ...at }]
  let a = heading + Math.PI
  for (let i = 1; i < SEGMENTS; i += 1) {
    a += curl
    const prev = segs[i - 1] as Point
    segs.push({ x: prev.x + Math.cos(a) * seg, y: prev.y + Math.sin(a) * seg })
  }
  return segs
}

/** A fish at rest at its home, its body laid along a gentle curve behind it. */
export function restingFish(plan: FishPlan, state: AgentState, bank: Point): Fish {
  const at = state === 'blocked' ? { x: bank.x + ((plan.seed % 3) - 1) * 40, y: bank.y } : plan.home
  const heading = state === 'blocked' ? -Math.PI / 2 + ((plan.seed % 5) - 2) * 0.12 : plan.heading
  const curl = (plan.seed % 2 ? 1 : -1) * 0.05
  return { plan, x: at.x, y: at.y, heading, speed: 0, phase: plan.seed % 7, segs: layBody(at, heading, bodyLength(plan), curl), depth: state === 'unknown' ? 0 : 1 }
}

/** Drags the chain after the head: each point keeps its distance and its limited bend. */
export function follow(fish: Fish): void {
  const segs = fish.segs
  const seg = bodyLength(fish.plan) / (SEGMENTS - 1)
  segs[0] = { x: fish.x, y: fish.y }
  let prevAngle = fish.heading + Math.PI
  for (let i = 1; i < segs.length; i += 1) {
    const a = segs[i - 1] as Point
    const b = segs[i] as Point
    let ang = Math.atan2(b.y - a.y, b.x - a.x)
    let d = ang - prevAngle
    while (d > Math.PI) d -= Math.PI * 2
    while (d < -Math.PI) d += Math.PI * 2
    ang = prevAngle + Math.max(-MAX_BEND, Math.min(MAX_BEND, d))
    segs[i] = { x: a.x + Math.cos(ang) * seg, y: a.y + Math.sin(ang) * seg }
    prevAngle = ang
  }
}

/**
 * The spine (nose first) with the swimming wave: a sideways travelling wave that grows towards
 * the tail and runs faster when the fish is fast. The head barely moves.
 */
export function spineOf(fish: Fish): Point[] {
  const points = fish.segs
  const amp = fish.plan.width * (0.12 + Math.min(fish.speed, 90) / 330)
  return points.map((p, i) => {
    if (i === 0) return p
    const a = points[i - 1] as Point
    const dx = p.x - a.x
    const dy = p.y - a.y
    const len = Math.hypot(dx, dy) || 1
    const s = i / (SEGMENTS - 1)
    const off = Math.sin(fish.phase - s * 3.4) * amp * Math.pow(s, 1.6)
    return { x: p.x + (-dy / len) * off, y: p.y + (dx / len) * off }
  })
}

interface Behaviour {
  target: Point
  speed: number
  turn: number
}

/** Where the fish wants to go now, and how fast, for its state. */
export function behaviour(fish: Fish, state: AgentState, time: number, bank: Point, leader: Point | null): Behaviour {
  const { home, seed } = fish.plan
  const s = seed * 0.37
  switch (state) {
    case 'working': {
      // Laps of a figure of eight around its place: fast, always heading somewhere.
      const r = 70
      const a = time * 0.62 + s
      return { target: { x: home.x + Math.sin(a) * r * 1.4, y: home.y + Math.sin(a * 2) * r * 0.5 }, speed: 92, turn: 3.4 }
    }
    case 'blocked': {
      const spot = { x: bank.x + ((seed % 3) - 1) * 40, y: bank.y }
      return { target: spot, speed: 70, turn: 3 }
    }
    case 'done':
      return { target: { x: home.x + Math.cos(time * 0.18 + s) * 14, y: home.y + Math.sin(time * 0.21 + s) * 10 }, speed: 12, turn: 1.4 }
    case 'unknown':
      return { target: { x: home.x + Math.cos(time * 0.09 + s) * 26, y: home.y + Math.sin(time * 0.12 + s) * 18 }, speed: 10, turn: 0.9 }
    default: {
      // Idle: drift near home, leaning towards the lead.
      const lean = leader ? { x: (leader.x - home.x) * 0.06, y: (leader.y - home.y) * 0.06 } : { x: 0, y: 0 }
      return {
        target: { x: home.x + lean.x + Math.cos(time * 0.16 + s) * 34, y: home.y + lean.y + Math.sin(time * 0.13 + s * 1.7) * 24 },
        speed: 15,
        turn: 1.1,
      }
    }
  }
}

/** One step of `dt` seconds. */
export function step(fish: Fish, state: AgentState, time: number, dt: number, bank: Point, leader: Point | null): void {
  const b = behaviour(fish, state, time, bank, leader)
  const dx = b.target.x - fish.x
  const dy = b.target.y - fish.y
  const dist = Math.hypot(dx, dy)
  const want = Math.atan2(dy, dx)
  let diff = want - fish.heading
  while (diff > Math.PI) diff -= Math.PI * 2
  while (diff < -Math.PI) diff += Math.PI * 2
  const settle = state === 'blocked' && dist < 12
  if (settle) {
    // At the bank: face the water, hang still, fins working.
    let up = -Math.PI / 2 - fish.heading
    while (up > Math.PI) up -= Math.PI * 2
    while (up < -Math.PI) up += Math.PI * 2
    fish.heading += Math.max(-1, Math.min(1, up)) * dt * 1.2
  } else {
    // A koi cannot turn tighter than about half its length: slower means a gentler turn,
    // so the body never folds over itself.
    const turn = Math.min(b.turn, Math.max(fish.speed, 6) / (bodyLength(fish.plan) * 0.45))
    fish.heading += Math.max(-turn * dt, Math.min(turn * dt, diff))
  }
  const slow = Math.min(1, dist / 40)
  // Blocked and arrived: it holds still, only its fins and tail move.
  const target = settle ? 0 : b.speed * (0.35 + 0.65 * slow)
  fish.speed += (target - fish.speed) * Math.min(1, dt * 1.6)
  fish.x += Math.cos(fish.heading) * fish.speed * dt
  fish.y += Math.sin(fish.heading) * fish.speed * dt
  fish.phase += dt * (settle ? 1.6 : 2.2 + fish.speed * 0.09)
  const surface = state === 'unknown' ? 0 : 1
  fish.depth += (surface - fish.depth) * Math.min(1, dt * 1.5)
  follow(fish)
}

/**
 * Keeps the school apart: two fish never come closer than about their two half-lengths plus
 * room for a name tag, so a tag never lands on a body. A fish that has settled at the bank
 * (blocked, holding still) is not pushed; the other one gives way.
 */
export function separate(fishes: Fish[], dt: number): void {
  const k = Math.min(1, dt * 4)
  for (let i = 0; i < fishes.length; i += 1) {
    for (let j = i + 1; j < fishes.length; j += 1) {
      const a = fishes[i] as Fish
      const b = fishes[j] as Fish
      const min = (bodyLength(a.plan) + bodyLength(b.plan)) * 0.5 + Math.max(a.plan.width, b.plan.width) * 2.5
      const dx = b.x - a.x
      const dy = b.y - a.y
      const d = Math.hypot(dx, dy) || 0.01
      if (d >= min) continue
      const push = (min - d) * k
      const aFixed = a.speed < 1
      const bFixed = b.speed < 1
      const shareA = aFixed && !bFixed ? 0 : bFixed && !aFixed ? 1 : 0.5
      a.x -= (dx / d) * push * shareA
      a.y -= (dy / d) * push * shareA
      b.x += (dx / d) * push * (1 - shareA)
      b.y += (dy / d) * push * (1 - shareA)
    }
  }
  for (const f of fishes) follow(f)
}

/** Where a fish's "done" leaf floats: small, well clear of the body, off its middle. */
export function leafSpot(fish: Fish): Point {
  const a = fish.segs[4] ?? { x: fish.x, y: fish.y }
  const b = fish.segs[6] ?? a
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1
  const mid = fish.segs[5] ?? a
  const r = fish.plan.width * 2.6
  return { x: mid.x + ((b.y - a.y) / len) * r, y: mid.y - ((b.x - a.x) / len) * r }
}
